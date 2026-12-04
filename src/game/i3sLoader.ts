import * as THREE from 'three';
import { TSUKUBA_ORIGIN, webMercatorToLocal } from './rules';
import { BuildingCollider, FacilityDef } from './types';

const SCENESERVER_LAYER_URL =
  'https://tiles.arcgis.com/tiles/wlVTGRSYTzAbjjiC/arcgis/rest/services/08220_tsukuba_shi/SceneServer/layers/0';

interface I3SNodeMeta {
  index: number;
  parentIndex?: number;
  obb: {
    center: [number, number, number];
    halfSize: [number, number, number];
    quaternion: [number, number, number, number];
  };
  mesh?: {
    material?: { definition: number; resource: number };
    geometry?: { definition: number; resource: number; vertexCount: number; featureCount: number };
  };
  children?: number[];
}

export interface LoadedI3SResult {
  group: THREE.Group;
  colliders: BuildingCollider[];
  materials: THREE.MeshStandardMaterial[];
  loadedNodes: number;
  buildingsCount: number;
}

function isNearRoadOrFacility(
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  facilities: FacilityDef[],
): boolean {
  // Keep Tsukuba Station spawn plaza & landmark arch (z=-44) clear
  if (Math.abs(cx) < 28 + halfW && cz > -68 - halfD && cz < 28 + halfD) return true;

  // Keep primary arterial roads clear (16m road width -> 8.2m half-width)
  const roadHalf = 8.2;
  if (Math.abs(cx) < roadHalf + halfW || Math.abs(cz) < roadHalf + halfD) return true;
  const modX = Math.abs(((cx % 160) + 160) % 160);
  const modZ = Math.abs(((cz % 160) + 160) % 160);
  if (modX < roadHalf + halfW || modX > 160 - (roadHalf + halfW)) return true;
  if (modZ < roadHalf + halfW || modZ > 160 - (roadHalf + halfW)) return true;

  // Keep hero facilities & Hyakuri-Tsukuba Air Base runway/apron clear
  for (const f of facilities) {
    const padX = f.kind === 'jsdf_base' ? 175 : 26;
    const padZ = f.kind === 'jsdf_base' ? 125 : 26;
    if (Math.abs(cx - f.x) < padX + halfW && Math.abs(cz - f.z) < padZ + halfD) {
      return true;
    }
  }
  return false;
}

/**
 * Parses an ArcGIS I3S uncompressed binary geometry buffer (definition 0 or 1).
 * Layout:
 *   UInt32 vertexCount, UInt32 featureCount
 *   Float32[vertexCount * 3] position (relative to obb.center)
 *   Float32[vertexCount * 3] normal
 *   Float32[vertexCount * 2] uv0
 *   UInt8[vertexCount * 4]   color
 *   UInt16[vertexCount * 4]  uvRegion (when hasUvRegion)
 *   UInt64[featureCount]     featureId
 *   UInt32[featureCount * 2] faceRange (startFace, faceCount)
 */
function parseI3SGeometryAndColliders(
  buffer: ArrayBuffer,
  obbCenter: [number, number, number],
  hasUvRegion: boolean,
  facilities: FacilityDef[],
  nodeIndex: number,
): {
  geometry: THREE.BufferGeometry;
  colliders: BuildingCollider[];
} | null {
  const dv = new DataView(buffer);
  const vertexCount = dv.getUint32(0, true);
  const featureCount = dv.getUint32(4, true);

  const posOffset = 8;
  const normalOffset = posOffset + vertexCount * 12;
  const uvOffset = normalOffset + vertexCount * 12;
  const colorOffset = uvOffset + vertexCount * 8;
  const regionOffset = colorOffset + vertexCount * 4;
  const featureIdOffset = regionOffset + (hasUvRegion ? vertexCount * 8 : 0);
  const faceRangeOffset = featureIdOffset + featureCount * 8;

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  const cx = obbCenter[0];
  const cy = obbCenter[1];
  const cz = obbCenter[2];

  for (let i = 0; i < vertexCount; i++) {
    const pIdx = posOffset + i * 12;
    const rx = dv.getFloat32(pIdx, true);
    const ry = dv.getFloat32(pIdx + 4, true);
    const rz = dv.getFloat32(pIdx + 8, true);

    const local = webMercatorToLocal(cx + rx, cy + ry, cz + rz, TSUKUBA_ORIGIN);
    positions[i * 3] = local.x;
    positions[i * 3 + 1] = local.y;
    positions[i * 3 + 2] = local.z;

    const nIdx = normalOffset + i * 12;
    const nx = dv.getFloat32(nIdx, true);
    const ny = dv.getFloat32(nIdx + 4, true);
    const nz = dv.getFloat32(nIdx + 8, true);
    normals[i * 3] = nx;
    normals[i * 3 + 1] = nz; // Z up -> Y up
    normals[i * 3 + 2] = -ny;

    const uIdx = uvOffset + i * 8;
    let u = dv.getFloat32(uIdx, true);
    let v = dv.getFloat32(uIdx + 4, true);

    // Apply UV region atlas mapping if present
    if (hasUvRegion && regionOffset + i * 8 + 8 <= buffer.byteLength) {
      const rIdx = regionOffset + i * 8;
      const uMin = dv.getUint16(rIdx, true) / 65535;
      const vMin = dv.getUint16(rIdx + 2, true) / 65535;
      const uMax = dv.getUint16(rIdx + 4, true) / 65535;
      const vMax = dv.getUint16(rIdx + 6, true) / 65535;
      const uSpan = uMax - uMin;
      const vSpan = vMax - vMin;
      if (uSpan > 0 && vSpan > 0) {
        u = uMin + (u - Math.floor(u)) * uSpan;
        v = vMin + (v - Math.floor(v)) * vSpan;
      }
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = 1 - v; // flip V for Three.js Image/Canvas UV
  }

  const colliders: BuildingCollider[] = [];
  const validIndices: number[] = [];

  if (faceRangeOffset + featureCount * 8 <= buffer.byteLength && featureCount > 0) {
    for (let f = 0; f < featureCount; f++) {
      const frIdx = faceRangeOffset + f * 8;
      const firstFace = dv.getUint32(frIdx, true);
      const lastFace = dv.getUint32(frIdx + 4, true);
      // I3S faceRange is [inclusiveStartFace, inclusiveEndFace] or [start, count]
      const startFace = firstFace;
      const endFace = lastFace >= firstFace ? lastFace : firstFace;

      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      let maxY = 0;

      const startV = startFace * 3;
      const endV = Math.min(vertexCount - 1, endFace * 3 + 2);
      if (startV >= vertexCount) continue;

      for (let vi = startV; vi <= endV; vi++) {
        const vx = positions[vi * 3];
        const vy = positions[vi * 3 + 1];
        const vz = positions[vi * 3 + 2];
        if (vx < minX) minX = vx;
        if (vx > maxX) maxX = vx;
        if (vz < minZ) minZ = vz;
        if (vz > maxZ) maxZ = vz;
        if (vy > maxY) maxY = vy;
      }

      const bCx = (minX + maxX) * 0.5;
      const bCz = (minZ + maxZ) * 0.5;
      const halfW = (maxX - minX) * 0.5;
      const halfD = (maxZ - minZ) * 0.5;

      // Filter out buildings overlapping roads/facilities or out of playable bounds
      if (
        Math.abs(bCx) > 1150 ||
        Math.abs(bCz) > 1150 ||
        maxY < 2.2 ||
        isNearRoadOrFacility(bCx, bCz, halfW, halfD, facilities)
      ) {
        continue;
      }

      // Keep triangles for this building
      for (let vi = startV; vi <= endV; vi++) {
        validIndices.push(vi);
      }

      // Register physical building collider
      if (halfW > 1.2 && halfD > 1.2 && halfW < 95 && halfD < 95) {
        colliders.push({
          id: `i3s_${nodeIndex}_${f}`,
          minX,
          maxX,
          minZ,
          maxZ,
          height: maxY,
          source: 'i3s',
        });
      }
    }
  }

  if (validIndices.length === 0) {
    return null;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(validIndices);
  geometry.computeBoundingSphere();

  return { geometry, colliders };
}

/**
 * Streams real Tsukuba City 3D I3S building nodes around Tsukuba Station from ArcGIS SceneServer.
 */
export async function loadTsukubaI3SCity(
  facilities: FacilityDef[],
  maxAnisotropy: number,
  onNodeLoaded?: (partial: LoadedI3SResult) => void,
): Promise<LoadedI3SResult> {
  const group = new THREE.Group();
  group.name = 'TsukubaI3SCity';
  const colliders: BuildingCollider[] = [];
  const materials: THREE.MeshStandardMaterial[] = [];

  let loadedNodes = 0;
  let buildingsCount = 0;

  try {
    const pageIndices = [0, 1, 2, 3, 4, 5, 6];
    const pagePayloads = await Promise.all(
      pageIndices.map(async (p) => {
        try {
          const res = await fetch(`${SCENESERVER_LAYER_URL}/nodepages/${p}?f=json`);
          if (!res.ok) return null;
          return (await res.json()) as { nodes: I3SNodeMeta[] };
        } catch {
          return null;
        }
      }),
    );

    const seenGeom = new Set<number>();
    const scoredNodes: { meta: I3SNodeMeta; dist: number }[] = [];

    for (const page of pagePayloads) {
      if (!page?.nodes) continue;
      for (const n of page.nodes) {
        if (!n.mesh?.geometry) continue;
        if (seenGeom.has(n.mesh.geometry.resource)) continue;
        const localCenter = webMercatorToLocal(
          n.obb.center[0],
          n.obb.center[1],
          n.obb.center[2],
          TSUKUBA_ORIGIN,
        );
        const dist = Math.hypot(localCenter.x, localCenter.z);
        // Load central Node 1 + high-detail leaf nodes across Tsukuba within 1200m
        const isLeaf = (n.children?.length ?? 0) === 0;
        if (n.index === 1 || (dist < 1200 && isLeaf)) {
          seenGeom.add(n.mesh.geometry.resource);
          scoredNodes.push({ meta: n, dist: n.index === 1 ? -1 : dist });
        }
      }
    }

    scoredNodes.sort((a, b) => a.dist - b.dist);
    const nodesToFetch = scoredNodes.slice(0, 44).map((s) => s.meta);

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');

    // Stream nodes in parallel batches of 12 so Tsukuba center loads immediately while outer blocks fill in
    for (let i = 0; i < nodesToFetch.length; i += 12) {
      const batch = nodesToFetch.slice(i, i + 12);
      await Promise.all(
        batch.map(async (meta) => {
          if (!meta.mesh?.geometry) return;
          const geomResId = meta.mesh.geometry.resource;
          const hasUvRegion = meta.mesh.geometry.definition === 1;
          const texResId = meta.mesh.material?.resource ?? geomResId;

          const geomUrl = `${SCENESERVER_LAYER_URL}/nodes/${geomResId}/geometries/0`;
          const texUrl = `${SCENESERVER_LAYER_URL}/nodes/${texResId}/textures/0`;

          const resp = await fetch(geomUrl);
          if (!resp.ok) return;
          const buf = await resp.arrayBuffer();

        const parsed = parseI3SGeometryAndColliders(
          buf,
          meta.obb.center,
          hasUvRegion,
          facilities,
          meta.index,
        );
        if (!parsed) return;
        const { geometry, colliders: nodeColliders } = parsed;

        const mat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.72,
          metalness: 0.08,
          emissive: new THREE.Color(0x1e293b),
          emissiveIntensity: 0.0,
        });

        // Load real JPEG texture atlas from ArcGIS asynchronously
        textureLoader.load(
          texUrl,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = maxAnisotropy;
            mat.map = tex;
            mat.color.setHex(0xffffff);
            mat.needsUpdate = true;
          },
          undefined,
          () => {
            // Keep clean untextured architectural finish on texture failure
          },
        );

        const mesh = new THREE.Mesh(geometry, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.name = `i3s_node_${meta.index}`;

        group.add(mesh);
        materials.push(mat);
        colliders.push(...nodeColliders);
        loadedNodes++;
        buildingsCount += nodeColliders.length;

        onNodeLoaded?.({
          group,
          colliders,
          materials,
          loadedNodes,
          buildingsCount,
        });
        }),
      );
    }
  } catch (err) {
    console.warn('ArcGIS I3S SceneServer fallback mode active:', err);
  }

  return { group, colliders, materials, loadedNodes, buildingsCount };
}
