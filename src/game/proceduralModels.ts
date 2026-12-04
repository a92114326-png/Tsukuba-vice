import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  findRegionalNationAt,
  getRegionalCoastRadius,
  getRegionalPeakSites,
  getRegionalTerrainInfo,
  getRegionalWaterfallSites,
  NATION_DEFS,
  REGIONAL_NATION_DEFS,
  RegionalSurfaceKind,
} from './nationWarSystem';
import {
  canPlaceCityBuilding,
  getAnalyticalTerrainHeight,
  getBiomeAt,
  getTerrainHeight,
  GREAT_LAKE,
  ISLANDS,
  isWaterAt,
  registerTerrainPatch,
} from './rules';
import {
  BuildingCollider,
  FacilityDef,
  FactionId,
  NationDef,
  ProtagonistId,
  VehicleKind,
  WildlifeSpecies,
} from './types';
import {
  ActiveArenaSim,
  ARENA_ORIGIN_X,
  ARENA_ORIGIN_Z,
} from './interiorArenas';

export function createSignboardMesh(
  text: string,
  bgHex: string,
  textHex: string,
  borderHex: string,
  width: number,
  height: number,
): THREE.Group {
  const group = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  ctx.fillStyle = textHex;
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 42);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.42,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.6,
    metalness: 0.5,
  });

  const board = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.32), [
    backMat,
    backMat,
    backMat,
    backMat,
    faceMat,
    faceMat,
  ]);
  group.add(board);
  return group;
}

export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#262b34';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 30 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(18, 0, 8, 512);
  ctx.fillRect(486, 0, 8, 512);

  ctx.fillStyle = '#f59e0b';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(252, y, 8, 36);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGroundGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(203, 213, 225, 0.12)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(80, 80);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface SkyDomeRefs {
  group: THREE.Group;
  domeMat: THREE.ShaderMaterial;
  cloudLayer: THREE.Mesh;
  cloudMat: THREE.MeshBasicMaterial;
  cloudTex: THREE.CanvasTexture;
  stars: THREE.Points;
  starMat: THREE.PointsMaterial;
}

export function createSkyDomeAndClouds(): SkyDomeRefs {
  const group = new THREE.Group();
  group.name = 'AtmosphericSkyDome';

  const domeGeo = new THREE.SphereGeometry(21500, 32, 20);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x0284c7) },
      uHorizonColor: { value: new THREE.Color(0xbae6fd) },
      uGroundColor: { value: new THREE.Color(0x38bdf8) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.38).normalize() },
      uSunColor: { value: new THREE.Color(0xfff7ed) },
      uSunGlow: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunGlow;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos - cameraPosition);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizonColor, uGroundColor, clamp(-h * 3.0, 0.0, 1.0));
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sunAmt, 14.0) * 0.35 + smoothstep(0.9965, 0.9994, sunAmt) * 1.45) * uSunGlow;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.frustumCulled = false;
  group.add(dome);

  // Soft procedural cumulus cloud canopy
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 512;
  cloudCanvas.height = 512;
  const ctx = cloudCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 64; i++) {
    const cx = ((i * 137) % 480) + 16;
    const cy = ((i * 211) % 480) + 16;
    const rad = 28 + (i % 6) * 14;
    for (const [ox, oy] of [
      [0, 0],
      [-512, 0],
      [512, 0],
      [0, -512],
      [0, 512],
    ]) {
      const g = ctx.createRadialGradient(cx + ox, cy + oy, rad * 0.15, cx + ox, cy + oy, rad);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      g.addColorStop(0.55, 'rgba(241, 245, 249, 0.18)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const cloudTex = new THREE.CanvasTexture(cloudCanvas);
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  cloudTex.wrapS = THREE.RepeatWrapping;
  cloudTex.wrapT = THREE.RepeatWrapping;
  cloudTex.repeat.set(6, 6);

  const cloudGeo = new THREE.PlaneGeometry(32000, 32000);
  cloudGeo.rotateX(-Math.PI / 2);
  const cloudMat = new THREE.MeshBasicMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
  });
  const cloudLayer = new THREE.Mesh(cloudGeo, cloudMat);
  cloudLayer.position.y = 740;
  cloudLayer.frustumCulled = false;
  group.add(cloudLayer);

  // Night Starfield Dome
  const starCount = 900;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = ((i * 2.39996) % (Math.PI * 2));
    const phi = Math.acos(0.08 + ((i * 0.6180339) % 0.91));
    const r = 19500;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 46,
    transparent: true,
    opacity: 0.0,
    fog: false,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  group.add(stars);

  return { group, domeMat, cloudLayer, cloudMat, cloudTex, stars, starMat };
}

export interface TrafficSignalSystemRef {
  group: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export function createUrbanIntersectionsAndSignals(): TrafficSignalSystemRef {
  const group = new THREE.Group();
  group.name = 'TsukubaCrosswalksAndSignals';

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.2,
    roughness: 0.25,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xfacc15,
    emissiveIntensity: 0.1,
    roughness: 0.25,
  });
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  // White Zebra Crosswalks (横断歩道) + Overhead Traffic Signal Gantries (信号機) at central Tsukuba avenues
  const intersections: [number, number][] = [
    [0, 0],
    [-160, 0],
    [160, 0],
    [0, -160],
    [0, 160],
    [-160, -160],
    [160, 160],
  ];

  const stripeTransforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (const [ix, iz] of intersections) {
    const gy = getTerrainHeight(ix, iz);
    // 4-sided crosswalk zebra bars around each intersection box
    for (const side of [-1, 1]) {
      for (let s = -2; s <= 2; s++) {
        // North/South crosswalks (crossing Z road)
        dummy.position.set(ix + s * 2.6, gy + 0.11, iz + side * 10.2);
        dummy.scale.set(1.25, 0.04, 3.8);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        stripeTransforms.push(dummy.matrix.clone());

        // East/West crosswalks (crossing X road)
        dummy.position.set(ix + side * 10.2, gy + 0.11, iz + s * 2.6);
        dummy.scale.set(3.8, 0.04, 1.25);
        dummy.updateMatrix();
        stripeTransforms.push(dummy.matrix.clone());
      }
    }

    // Overhead Signal Gantry at NW & SE corners
    for (const [cx, cz, armRot] of [
      [ix - 9.5, iz - 9.5, 0],
      [ix + 9.5, iz + 9.5, Math.PI],
    ] as [number, number, number][]) {
      const cg = new THREE.Group();
      const cgy = getTerrainHeight(cx, cz);
      cg.position.set(cx, cgy, cz);
      cg.rotation.y = armRot;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 6.2, 8), poleMat);
      post.position.y = 3.1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 0.18), poleMat);
      arm.position.set(3.4, 5.9, 0);
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.34), housingMat);
      box.position.set(4.8, 5.85, 0);

      const gBulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), greenMat);
      gBulb.position.set(4.25, 5.85, 0.18);
      const yBulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), yellowMat);
      yBulb.position.set(4.8, 5.85, 0.18);
      const rBulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), redMat);
      rBulb.position.set(5.35, 5.85, 0.18);

      cg.add(post, arm, box, gBulb, yBulb, rBulb);
      group.add(cg);
    }
  }

  if (stripeTransforms.length > 0) {
    const stripeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), stripeMat, stripeTransforms.length);
    stripeTransforms.forEach((m, i) => stripeInst.setMatrixAt(i, m));
    stripeInst.computeBoundingSphere();
    group.add(stripeInst);
  }

  return { group, redMat, yellowMat, greenMat };
}

export function createClusteredTreeCrownGeometry(): THREE.BufferGeometry {
  const lobe1 = new THREE.DodecahedronGeometry(2.05, 1);
  lobe1.translate(0, 5.6, 0);
  const lobe2 = new THREE.DodecahedronGeometry(1.55, 1);
  lobe2.translate(-1.1, 4.7, 0.7);
  const lobe3 = new THREE.DodecahedronGeometry(1.45, 1);
  lobe3.translate(1.05, 4.9, -0.65);
  const lobe4 = new THREE.DodecahedronGeometry(1.3, 1);
  lobe4.translate(0.15, 7.1, 0.1);
  const merged = mergeGeometries([lobe1, lobe2, lobe3, lobe4], false);
  return merged ?? new THREE.ConeGeometry(2.4, 6.2, 7).translate(0, 5.6, 0);
}

export interface CharacterModelRefs {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  torso: THREE.Mesh;
  head: THREE.Mesh;
  transformAuraGroup?: THREE.Group;
  gunMesh?: THREE.Group;
  knifeMesh?: THREE.Group;
}

export type CharacterVisualRole =
  | ProtagonistId
  | 'kujo'
  | 'kiryu'
  | 'mochizuki'
  | 'civilian'
  | 'police'
  | 'jsdf'
  | 'jsdf_commander'
  | 'dictator_citizen'
  | 'dictator_soldier'
  | 'dictator'
  | 'regional_citizen'
  | 'regional_soldier'
  | 'nation_commander';

export function createCharacterModel(
  role: CharacterVisualRole,
  tintHex?: number,
): CharacterModelRefs {
  const group = new THREE.Group();

  const isKotaro = role === 'kotaro';
  const isYuri = role === 'yuri';
  const isKujo = role === 'kujo';
  const isKiryu = role === 'kiryu';
  const isMochizuki = role === 'mochizuki';
  const isPolice = role === 'police';
  const isJsdf = role === 'jsdf';
  const isJsdfCommander = role === 'jsdf_commander';
  const isDictSoldier = role === 'dictator_soldier';
  const isDictator = role === 'dictator';
  const isDictCitizen = role === 'dictator_citizen';
  const isRegSoldier = role === 'regional_soldier';
  const isNationCommander = role === 'nation_commander';

  const torsoColor = isKotaro
    ? 0x1e293b
    : isYuri
      ? 0x9f1239
      : isKujo
        ? 0x0f172a
        : isKiryu
          ? 0x0f766e
          : isMochizuki
            ? 0x2563eb
            : isPolice
              ? 0x1d4ed8
              : isJsdfCommander
                ? 0x14532d
                : isJsdf
                  ? 0x3f6212
                  : isDictator
                    ? 0xfbbf24
                    : isDictSoldier
                      ? 0x7f1d1d
                      : isNationCommander || isRegSoldier || isDictCitizen
                        ? tintHex ?? 0xd97706
                        : tintHex ?? 0x64748b;

  const pantsColor = isPolice
    ? 0x0f172a
    : isJsdf || isJsdfCommander
      ? 0x365314
      : isDictSoldier || isDictator || isNationCommander || isRegSoldier || isKujo
        ? 0x18181b
        : 0x1e293b;
  const skinColor = 0xf1c27d;

  const shadowGeo = new THREE.CircleGeometry(0.5, 16);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.015;
  group.add(shadow);

  const legGeo = new THREE.BoxGeometry(0.22, 0.78, 0.24);
  legGeo.translate(0, -0.39, 0);
  const legMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.85, metalness: 0.05 });
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.14, 0.78, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.14, 0.78, 0);
  rightLeg.castShadow = true;
  group.add(leftLeg, rightLeg);

  const torsoGeo = new THREE.BoxGeometry(0.52, 0.68, 0.3);
  const torsoMat = new THREE.MeshStandardMaterial({
    color: torsoColor,
    roughness: isDictator ? 0.25 : 0.55,
    metalness: isDictator ? 0.75 : 0.15,
  });
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  group.add(torso);

  if (
    isPolice ||
    isJsdf ||
    isJsdfCommander ||
    isKotaro ||
    isYuri ||
    isKujo ||
    isKiryu ||
    isMochizuki ||
    isDictSoldier ||
    isDictator ||
    isRegSoldier ||
    isNationCommander
  ) {
    const vestGeo = new THREE.BoxGeometry(0.55, 0.34, 0.33);
    const vestMat = new THREE.MeshStandardMaterial({
      color: isPolice
        ? 0x0f172a
        : isJsdfCommander
          ? 0x052e16
          : isJsdf
            ? 0x1a2e05
            : isYuri
              ? 0x4c0519
              : isKujo
                ? 0x1e1b4b
                : isKiryu
                  ? 0x111827
                  : isMochizuki
                    ? 0x1e293b
                    : isDictator
                      ? 0x991b1b
                      : isDictSoldier
                        ? 0x450a0a
                        : 0x0f172a,
      roughness: 0.4,
      metalness: 0.45,
    });
    const vest = new THREE.Mesh(vestGeo, vestMat);
    vest.position.y = 1.18;
    group.add(vest);
  }

  const headGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
  const headMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 1.65;
  head.castShadow = true;
  group.add(head);

  const capColor = isPolice
    ? 0x1e3a8a
    : isJsdfCommander
      ? 0x14532d
      : isJsdf
        ? 0x365314
        : isKujo
          ? 0xcbd5e1
          : isKiryu
            ? 0x111827
            : isMochizuki
              ? 0x78350f
              : isDictSoldier
                ? 0x7f1d1d
                : isDictator
                  ? 0xfbbf24
                  : isNationCommander || isRegSoldier
                    ? tintHex ?? 0x334155
                    : isYuri
                      ? 0xbe123c
                      : 0x0f172a;
  const hairGeo = new THREE.BoxGeometry(
    0.35,
    isPolice || isJsdf || isJsdfCommander || isDictSoldier || isRegSoldier || isNationCommander ? 0.16 : 0.14,
    0.36,
  );
  const hairMat = new THREE.MeshStandardMaterial({
    color: capColor,
    roughness: isDictator || isNationCommander ? 0.2 : 0.5,
    metalness: isDictator || isNationCommander ? 0.85 : 0.2,
  });
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 1.82, -0.01);
  group.add(hair);

  if (isKujo) {
    const cmdEpauletteMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.85,
      roughness: 0.25,
    });
    const epL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.32), cmdEpauletteMat);
    epL.position.set(-0.34, 1.46, 0);
    const epR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.32), cmdEpauletteMat);
    epR.position.set(0.34, 1.46, 0);
    group.add(epL, epR);
  }

  if (isMochizuki) {
    const headsetMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.7,
      roughness: 0.3,
    });
    const earpiece = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.12), headsetMat);
    earpiece.position.set(0.18, 1.66, -0.04);
    group.add(earpiece);
  }

  if (isKiryu) {
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.08, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x020617, metalness: 0.8, roughness: 0.2 }),
    );
    shades.position.set(0, 1.68, -0.15);
    group.add(shades);
  }

  if (isPolice || isJsdf || isJsdfCommander || isDictSoldier || isRegSoldier || isNationCommander) {
    const brim = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.04, 0.14),
      new THREE.MeshStandardMaterial({
        color: isJsdfCommander || isNationCommander ? 0xfacc15 : 0x09090b,
        roughness: 0.3,
      }),
    );
    brim.position.set(0, 1.75, -0.2);
    group.add(brim);
  }

  if (isJsdfCommander || isNationCommander) {
    const cmdGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: isJsdfCommander ? 0x22c55e : tintHex ?? 0x38bdf8,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.25,
    });
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.06), cmdGoldMat);
    badge.position.set(0, 1.85, -0.19);
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.32), cmdGoldMat);
    pL.position.set(-0.36, 1.45, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.32), cmdGoldMat);
    pR.position.set(0.36, 1.45, 0);
    group.add(badge, pL, pR);
    group.scale.setScalar(1.26);
  }

  if (isDictator) {
    // Ornate Golden Crown + Crimson Imperial Cape + Heavy Shoulder Pauldrons
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      metalness: 0.9,
      roughness: 0.2,
    });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.22, 8), goldMat);
    crown.position.set(0, 1.98, 0);
    const cape = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 1.1, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 }),
    );
    cape.position.set(0, 1.0, 0.22);
    cape.rotation.x = 0.14;
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.34), goldMat);
    pL.position.set(-0.38, 1.46, 0);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.34), goldMat);
    pR.position.set(0.38, 1.46, 0);
    group.add(crown, cape, pL, pR);
    group.scale.setScalar(1.32);
  }

  const armGeo = new THREE.BoxGeometry(0.18, 0.62, 0.18);
  armGeo.translate(0, -0.26, 0);
  const armMat = new THREE.MeshStandardMaterial({ color: torsoColor, roughness: 0.6 });
  const leftArm = new THREE.Mesh(armGeo, armMat);
  leftArm.position.set(-0.36, 1.4, 0);
  const rightArm = new THREE.Mesh(armGeo, armMat);
  rightArm.position.set(0.36, 1.4, 0);
  group.add(leftArm, rightArm);

  let gunMesh: THREE.Group | undefined;
  if (isKotaro || isYuri || isPolice || isJsdf || isJsdfCommander || isDictSoldier || isDictator) {
    gunMesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.12, isDictator ? 0.62 : 0.42),
      new THREE.MeshStandardMaterial({
        color: isDictator ? 0xfbbf24 : 0x18181b,
        roughness: 0.3,
        metalness: 0.85,
      }),
    );
    body.position.set(0, -0.45, -0.22);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, isDictator ? 0.38 : 0.25, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 }),
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, -0.42, -0.45);
    gunMesh.add(body, barrel);
    rightArm.add(gunMesh);
  }

  let knifeMesh: THREE.Group | undefined;
  if (isKotaro || isYuri) {
    knifeMesh = new THREE.Group();
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.05, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }),
    );
    grip.position.set(0, -0.46, -0.14);
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.09, 0.025),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.3 }),
    );
    guard.position.set(0, -0.46, -0.23);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.075, 0.34),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.18,
      }),
    );
    blade.position.set(0, -0.45, -0.41);
    knifeMesh.add(grip, guard, blade);
    knifeMesh.visible = false;
    rightArm.add(knifeMesh);
  }

  let transformAuraGroup: THREE.Group | undefined;
  if (isKotaro || isYuri) {
    transformAuraGroup = new THREE.Group();
    const glowColor = isKotaro ? 0x06b6d4 : 0xf43f5e;
    const armorMat = new THREE.MeshStandardMaterial({
      color: glowColor,
      emissive: glowColor,
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.85,
    });

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.12), armorMat);
    visor.position.set(0, 1.67, -0.15);
    transformAuraGroup.add(visor);

    const pauldronGeo = new THREE.BoxGeometry(0.26, 0.18, 0.34);
    const leftP = new THREE.Mesh(pauldronGeo, armorMat);
    leftP.position.set(-0.4, 1.45, 0);
    const rightP = new THREE.Mesh(pauldronGeo, armorMat);
    rightP.position.set(0.4, 1.45, 0);
    transformAuraGroup.add(leftP, rightP);

    const wingGeo = new THREE.BoxGeometry(0.12, 0.72, 0.32);
    const leftW = new THREE.Mesh(wingGeo, armorMat);
    leftW.position.set(-0.28, 1.35, 0.28);
    leftW.rotation.z = 0.35;
    leftW.rotation.x = 0.2;
    const rightW = new THREE.Mesh(wingGeo, armorMat);
    rightW.position.set(0.28, 1.35, 0.28);
    rightW.rotation.z = -0.35;
    rightW.rotation.x = 0.2;
    transformAuraGroup.add(leftW, rightW);

    transformAuraGroup.visible = false;
    group.add(transformAuraGroup);
  }

  return { group, leftLeg, rightLeg, leftArm, rightArm, torso, head, transformAuraGroup, gunMesh, knifeMesh };
}

export interface VehicleModelRefs {
  group: THREE.Group;
  mainRotor?: THREE.Group;
  tailRotor?: THREE.Group;
  lightBar?: THREE.Mesh;
  afterburner?: THREE.Mesh;
  headlights?: THREE.Mesh[];
  damageSmoke?: THREE.Group;
  damageFlame?: THREE.Mesh;
  hullMeshes?: THREE.Mesh[];
}

function attachDamageVisuals(group: THREE.Group, yHeight: number, scale = 1): {
  damageSmoke: THREE.Group;
  damageFlame: THREE.Mesh;
} {
  const damageSmoke = new THREE.Group();
  damageSmoke.position.set(0, yHeight, 0);
  const puffMat = new THREE.MeshBasicMaterial({
    color: 0x1f2937,
    transparent: true,
    opacity: 0.72,
  });
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry((0.65 + i * 0.22) * scale, 8, 8), puffMat);
    puff.position.set((i - 1) * 0.45 * scale, i * 0.75 * scale, 0);
    damageSmoke.add(puff);
  }
  damageSmoke.visible = false;

  const damageFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.55 * scale, 1.45 * scale, 8),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.88 }),
  );
  damageFlame.position.set(0, yHeight + 0.35 * scale, 0);
  damageFlame.visible = false;

  group.add(damageSmoke, damageFlame);
  return { damageSmoke, damageFlame };
}

export interface VehicleSignSpec {
  text: string;
  bg?: string;
  fg?: string;
  border?: string;
}

export function createVehicleModel(
  kind: VehicleKind,
  colorHex?: number,
  faction?: FactionId,
  signSpec?: VehicleSignSpec,
): VehicleModelRefs {
  const group = new THREE.Group();
  const headlights: THREE.Mesh[] = [];
  const hullMeshes: THREE.Mesh[] = [];

  const isNaval = kind === 'jmsdf_ship' || kind === 'battleship' || kind === 'aircraft_carrier';
  if (!isNaval) {
    const shadowRadius =
      kind === 'bomber'
        ? 8.5
        : kind === 'fighter_jet'
          ? 5.2
          : kind === 'helicopter'
            ? 4.2
            : 2.6;
    const shadowGeo = new THREE.CircleGeometry(shadowRadius, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.02;
    group.add(shadow);
  }

  if (kind === 'helicopter') {
    const hullMat = new THREE.MeshStandardMaterial({
      color: colorHex ?? 0x334155,
      roughness: 0.42,
      metalness: 0.55,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.85,
      transparent: true,
      opacity: 0.72,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.4 });

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 4.4), hullMat);
    fuselage.position.y = 1.45;
    fuselage.castShadow = true;
    hullMeshes.push(fuselage);
    group.add(fuselage);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 1.6), glassMat);
    canopy.position.set(0, 1.55, -2.1);
    group.add(canopy);

    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 4.2), hullMat);
    boom.position.set(0, 1.65, 3.9);
    hullMeshes.push(boom);
    group.add(boom);

    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.3, 0.9), hullMat);
    fin.position.set(0, 2.25, 5.7);
    group.add(fin);

    const skidGeo = new THREE.BoxGeometry(0.14, 0.14, 3.8);
    const leftSkid = new THREE.Mesh(skidGeo, darkMat);
    leftSkid.position.set(-1.1, 0.12, -0.2);
    const rightSkid = new THREE.Mesh(skidGeo, darkMat);
    rightSkid.position.set(1.1, 0.12, -0.2);
    group.add(leftSkid, rightSkid);

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.55, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.45, 10), darkMat);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.06, 0.34), darkMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 8.6), darkMat);
    blade1.position.y = 0.2;
    blade2.position.y = 0.2;
    mainRotor.add(hub, blade1, blade2);
    group.add(mainRotor);

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.25, 2.4, 5.7);
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 0.2), darkMat);
    tailRotor.add(tBlade);
    group.add(tailRotor);

    const dmg = attachDamageVisuals(group, 2.6, 1.1);
    return { group, mainRotor, tailRotor, hullMeshes, ...dmg };
  }

  if (kind === 'fighter_jet') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex ?? 0x475569,
      roughness: 0.32,
      metalness: 0.78,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: colorHex ?? 0x334155,
      roughness: 0.45,
      metalness: 0.7,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.08,
      metalness: 0.9,
      transparent: true,
      opacity: 0.78,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 });

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, 9.2), bodyMat);
    fuselage.position.y = 1.4;
    fuselage.castShadow = true;
    hullMeshes.push(fuselage);
    group.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.2, 8), bodyMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 1.4, -6.1);
    group.add(nose);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.14, 3.4), wingMat);
    wing.position.set(0, 1.32, 0.5);
    wing.castShadow = true;
    hullMeshes.push(wing);
    group.add(wing);

    const stabGeo = new THREE.BoxGeometry(0.14, 1.65, 1.6);
    const leftStab = new THREE.Mesh(stabGeo, wingMat);
    leftStab.position.set(-1.1, 2.3, 3.6);
    leftStab.rotation.z = 0.22;
    const rightStab = new THREE.Mesh(stabGeo, wingMat);
    rightStab.position.set(1.1, 2.3, 3.6);
    rightStab.rotation.z = -0.22;
    group.add(leftStab, rightStab);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.78, 2.8), canopyMat);
    canopy.position.set(0, 2.1, -2.1);
    group.add(canopy);

    for (const [lx, lz] of [
      [0, -3.5],
      [-1.5, 1.2],
      [1.5, 1.2],
    ]) {
      const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10), darkMat);
      gear.rotation.z = Math.PI / 2;
      gear.position.set(lx, 0.3, lz);
      group.add(gear);
    }

    const abMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 2.0,
      transparent: true,
      opacity: 0.85,
    });
    const afterburner = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 10), abMat);
    afterburner.rotation.x = Math.PI / 2;
    afterburner.position.set(0, 1.4, 5.4);
    group.add(afterburner);

    const dmg = attachDamageVisuals(group, 2.4, 1.2);
    return { group, afterburner, hullMeshes, ...dmg };
  }

  if (kind === 'bomber') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex ?? 0x1e293b,
      roughness: 0.42,
      metalness: 0.68,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.6,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.9,
      transparent: true,
      opacity: 0.78,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.7 });

    // Heavy Strategic Bomber fuselage + broad wingspan + 4 engines
    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.1, 14.5), bodyMat);
    fuselage.position.y = 2.0;
    fuselage.castShadow = true;
    hullMeshes.push(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.4, 3.6, 8), bodyMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 2.0, -8.8);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.28, 4.6), wingMat);
    wing.position.set(0, 2.25, 0.2);
    wing.castShadow = true;
    hullMeshes.push(wing);

    const tailPlane = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.2, 2.1), wingMat);
    tailPlane.position.set(0, 2.45, 6.4);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 2.4), wingMat);
    tailFin.position.set(0, 4.0, 6.2);

    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 2.6), canopyMat);
    cockpit.position.set(0, 3.0, -5.2);

    // 4 Engine Nacelles
    for (const ex of [-6.4, -3.5, 3.5, 6.4]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 2.8, 10), darkMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(ex, 1.75, -0.4);
      group.add(pod);
    }

    const abMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.85,
    });
    const afterburner = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.6, 10), abMat);
    afterburner.rotation.x = Math.PI / 2;
    afterburner.position.set(0, 1.9, 8.2);

    group.add(fuselage, nose, wing, tailPlane, tailFin, cockpit, afterburner);
    const dmg = attachDamageVisuals(group, 3.6, 1.8);
    return { group, afterburner, hullMeshes, ...dmg };
  }

  if (kind === 'speedboat') {
    const hullMat = new THREE.MeshPhysicalMaterial({
      color: colorHex ?? 0xf8fafc,
      roughness: 0.18,
      metalness: 0.35,
      clearcoat: 0.95,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      roughness: 0.1,
      metalness: 0.85,
    });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 6.2), hullMat);
    hull.position.set(0, 0.38, 0.2);
    hullMeshes.push(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.8, 4), hullMat);
    bow.rotation.y = Math.PI / 4;
    bow.rotation.x = -Math.PI / 2;
    bow.scale.set(1.15, 1, 0.45);
    bow.position.set(0, 0.42, -4.1);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.22, 6.0), stripeMat);
    stripe.position.set(0, 0.62, 0.2);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.25, 3.6), darkMat);
    deck.position.set(0, 0.85, 0.4);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.55, 0.9), glassMat);
    windshield.position.set(0, 1.15, -1.1);
    windshield.rotation.x = 0.45;

    for (const ox of [-0.55, 0.55]) {
      const ob = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.6), darkMat);
      ob.position.set(ox, 0.72, 3.45);
      group.add(ob);
    }

    const wake = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.2),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.42, depthWrite: false }),
    );
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.08, 6.2);

    group.add(hull, bow, stripe, deck, windshield, wake);
    const dmg = attachDamageVisuals(group, 1.6, 1.0);
    return { group, afterburner: wake, hullMeshes, ...dmg };
  }

  if (kind === 'jmsdf_ship') {
    const navalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.45 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.25 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
    });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 16.5), navalMat);
    hull.position.set(0, 0.95, 0);
    hullMeshes.push(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.8, 5.2, 4), navalMat);
    bow.rotation.y = Math.PI / 4;
    bow.rotation.x = -Math.PI / 2;
    bow.scale.set(1.05, 1, 0.52);
    bow.position.set(0, 1.05, -10.5);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.3, 15.6), deckMat);
    deck.position.set(0, 2.1, 0);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 4.8), navalMat);
    bridge.position.set(0, 3.5, -1.2);
    hullMeshes.push(bridge);
    const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.7, 1.8), darkMat);
    bridgeWin.position.set(0, 4.1, -2.9);

    const radarGroup = new THREE.Group();
    radarGroup.position.set(0, 6.1, -0.6);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.4, 8), darkMat);
    const dish = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 0.35), navalMat);
    dish.position.y = 1.1;
    radarGroup.add(mast, dish);

    const turret = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 1.6), navalMat);
    turret.position.set(0, 2.6, -6.5);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.6, 8), darkMat);
    barrel.rotation.x = Math.PI / 2 - 0.18;
    barrel.position.set(0, 2.85, -8.1);

    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.25, 0.35), beaconMat);
    lightBar.position.set(0, 5.1, -1.8);

    // Prominent "海上自衛隊" Signboards mounted on Port & Starboard + Bridge Top
    const signPort = createSignboardMesh('海上自衛隊', '#0f172a', '#38bdf8', '#0ea5e9', 6.4, 1.6);
    signPort.rotation.y = -Math.PI / 2;
    signPort.position.set(-2.35, 2.8, 1.2);
    const signStarboard = createSignboardMesh('海上自衛隊', '#0f172a', '#38bdf8', '#0ea5e9', 6.4, 1.6);
    signStarboard.rotation.y = Math.PI / 2;
    signStarboard.position.set(2.35, 2.8, 1.2);
    const signTop = createSignboardMesh('海上自衛隊', '#0f172a', '#f8fafc', '#38bdf8', 5.4, 1.4);
    signTop.position.set(0, 5.75, 1.0);

    group.add(
      hull,
      bow,
      deck,
      bridge,
      bridgeWin,
      radarGroup,
      turret,
      barrel,
      lightBar,
      signPort,
      signStarboard,
      signTop,
    );
    const dmg = attachDamageVisuals(group, 4.8, 2.0);
    return { group, mainRotor: radarGroup, lightBar, hullMeshes, ...dmg };
  }

  if (kind === 'battleship') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.78 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.35, metalness: 0.8 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.7 });

    // Heavy Dreadnought / Battleship Hull (10.5m x 4.4m x 46m)
    const hull = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.4, 44), steelMat);
    hull.position.set(0, 1.8, 0);
    hullMeshes.push(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(6.2, 11.5, 4), steelMat);
    bow.rotation.y = Math.PI / 4;
    bow.rotation.x = -Math.PI / 2;
    bow.scale.set(1.0, 1, 0.55);
    bow.position.set(0, 2.0, -27.5);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.35, 42), deckMat);
    deck.position.set(0, 4.1, 0);

    // Tall Stepped Pagoda Command Tower
    const tower1 = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.2, 10.5), steelMat);
    tower1.position.set(0, 6.8, 1.5);
    hullMeshes.push(tower1);
    const tower2 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.4, 6.2), steelMat);
    tower2.position.set(0, 11.6, 0.5);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 5.5, 10), darkMat);
    funnel.position.set(0, 7.2, 8.2);
    funnel.rotation.x = 0.14;

    const radarGroup = new THREE.Group();
    radarGroup.position.set(0, 14.8, 0.5);
    const dish = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.6, 0.5), goldMat);
    radarGroup.add(dish);

    // 3 Triple Main Cannon Turrets (2 Fore, 1 Aft)
    for (const [tz, dir] of [
      [-14.5, -1],
      [-8.5, -1],
      [15.5, 1],
    ] as [number, number][]) {
      const turret = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.9, 4.2), steelMat);
      turret.position.set(0, 5.1 + (tz === -8.5 ? 1.5 : 0), tz);
      group.add(turret);
      for (const bx of [-0.95, 0, 0.95]) {
        const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.8, 8), darkMat);
        gun.rotation.x = (Math.PI / 2 - 0.12) * -dir;
        gun.position.set(bx, 5.4 + (tz === -8.5 ? 1.5 : 0), tz + dir * 4.4);
        group.add(gun);
      }
    }

    const shipSignText =
      signSpec?.text ??
      (faction === 'tsukuba' ? '海上自衛隊 イージス戦艦' : '帝国戦艦 ギガント');
    const shipBg = signSpec?.bg ?? (faction === 'tsukuba' ? '#0f172a' : '#450a0a');
    const shipFg = signSpec?.fg ?? (faction === 'tsukuba' ? '#38bdf8' : '#fbbf24');
    const shipBorder = signSpec?.border ?? (faction === 'tsukuba' ? '#0ea5e9' : '#dc2626');
    const signL = createSignboardMesh(shipSignText, shipBg, shipFg, shipBorder, 11, 2.4);
    signL.rotation.y = -Math.PI / 2;
    signL.position.set(-5.4, 3.0, 2);
    const signR = createSignboardMesh(shipSignText, shipBg, shipFg, shipBorder, 11, 2.4);
    signR.rotation.y = Math.PI / 2;
    signR.position.set(5.4, 3.0, 2);

    group.add(hull, bow, deck, tower1, tower2, funnel, radarGroup, signL, signR);
    const dmg = attachDamageVisuals(group, 10.5, 3.2);
    return { group, mainRotor: radarGroup, hullMeshes, ...dmg };
  }

  if (kind === 'aircraft_carrier') {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.45 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.6 });

    // Flight deck texture with angled landing runway & catapult lines
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 1024;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, 256, 1024);
    ctx.strokeStyle = faction === 'tsukuba' ? '#38bdf8' : '#fbbf24';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 12, 236, 1000);
    ctx.fillStyle = '#f8fafc';
    for (let y = 40; y < 980; y += 52) {
      ctx.fillRect(122, y, 12, 30);
    }
    ctx.fillStyle = faction === 'tsukuba' ? '#0ea5e9' : '#ef4444';
    ctx.fillRect(48, 40, 8, 920);
    const deckTex = new THREE.CanvasTexture(c);
    deckTex.colorSpace = THREE.SRGBColorSpace;

    // Lower hull (0 .. 8.8m) + Wide Flight Deck (surface strictly at y = 9.2m)
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(20, 8.6, 98), steelMat);
    lowerHull.position.set(0, 4.3, 0);
    hullMeshes.push(lowerHull);

    const flightDeck = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.8, 108),
      new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.78 }),
    );
    flightDeck.position.set(0, 8.8, 0);
    flightDeck.receiveShadow = true;
    hullMeshes.push(flightDeck);

    // Starboard Control Island Tower (x = +11.2, leaves x = -12..+8 completely open for parked jets/bombers!)
    const island = new THREE.Mesh(new THREE.BoxGeometry(4.8, 8.5, 18), steelMat);
    island.position.set(11.4, 13.4, 4);
    const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.4, 8), darkMat);
    bridgeWin.position.set(11.4, 15.6, -1);

    const radarGroup = new THREE.Group();
    radarGroup.position.set(11.4, 19.2, 4);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 3.2, 8), darkMat);
    const dish = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.8, 0.6), darkMat);
    dish.position.y = 1.6;
    radarGroup.add(mast, dish);

    const carrierSignText =
      signSpec?.text ??
      (faction === 'tsukuba' ? '海上自衛隊 空母 いずも改' : 'アルカディア重空母');
    const carrierBg = signSpec?.bg ?? (faction === 'tsukuba' ? '#0f172a' : '#450a0a');
    const carrierFg = signSpec?.fg ?? (faction === 'tsukuba' ? '#38bdf8' : '#fbbf24');
    const carrierBorder = signSpec?.border ?? (faction === 'tsukuba' ? '#0ea5e9' : '#f59e0b');
    const sign = createSignboardMesh(carrierSignText, carrierBg, carrierFg, carrierBorder, 16, 3.4);
    sign.rotation.y = -Math.PI / 2;
    sign.position.set(8.8, 15.0, 4);

    group.add(lowerHull, flightDeck, island, bridgeWin, radarGroup, sign);
    const dmg = attachDamageVisuals(group, 14.5, 4.0);
    return { group, mainRotor: radarGroup, hullMeshes, ...dmg };
  }

  if (kind === 'desert_buggy') {
    const frameMat = new THREE.MeshStandardMaterial({
      color: colorHex ?? 0xf59e0b,
      roughness: 0.4,
      metalness: 0.6,
    });
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xd6b07a,
      roughness: 0.65,
      metalness: 0.2,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });

    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 3.8), bodyMat);
    tub.position.y = 0.72;
    tub.castShadow = true;
    hullMeshes.push(tub);

    const cageTop = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 2.2), frameMat);
    cageTop.position.set(0, 1.72, 0.15);
    hullMeshes.push(cageTop);
    for (const [px, pz] of [
      [-0.8, -0.85],
      [0.8, -0.85],
      [-0.8, 1.15],
      [0.8, 1.15],
    ]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), frameMat);
      pillar.position.set(px, 1.3, pz);
      group.add(pillar);
    }

    // Oversized Off-road Tires
    const wheelGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.4, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-1.18, -1.35],
      [1.18, -1.35],
      [-1.22, 1.35],
      [1.22, 1.35],
    ]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(wx, 0.56, wz);
      group.add(wheel);
    }

    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 1.0,
    });
    const roofLamp = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.16), hlMat);
    roofLamp.position.set(0, 1.85, -0.9);
    headlights.push(roofLamp);

    group.add(tub, cageTop, roofLamp);
    const dmg = attachDamageVisuals(group, 1.9, 0.9);
    return { group, headlights, hullMeshes, ...dmg };
  }

  // Ground Vehicles: Sedan / Sports / Police Car
  const isPolice = kind === 'police_car';
  const isSports = kind === 'sports';
  const bodyColor = isPolice ? 0xffffff : colorHex ?? (isSports ? 0xef4444 : 0x3b82f6);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyColor,
    roughness: 0.25,
    metalness: 0.55,
    clearcoat: 0.9,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.1,
    metalness: 0.9,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.64, 4.6), paintMat);
  chassis.position.y = 0.62;
  chassis.castShadow = true;
  hullMeshes.push(chassis);
  group.add(chassis);

  // Sculpted tapered front hood & rear bumper lip
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.24, 1.35), paintMat);
  hood.position.set(0, 0.94, -1.48);
  hood.rotation.x = 0.12;
  hullMeshes.push(hood);
  group.add(hood);

  if (isPolice) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.19, 0.34, 4.64), blackMat);
    skirt.position.y = 0.45;
    group.add(skirt);
  }

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.82, isSports ? 0.54 : 0.64, 2.25),
    isPolice ? blackMat : paintMat,
  );
  cabin.position.set(0, isSports ? 1.2 : 1.28, 0.15);
  cabin.castShadow = true;
  hullMeshes.push(cabin);
  group.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.46, 2.34), glassMat);
  windshield.position.set(0, isSports ? 1.18 : 1.26, 0.15);
  group.add(windshield);

  // Side mirrors + alloy metallic rims inside tires
  for (const mx of [-1.14, 1.14]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.18), isPolice ? blackMat : paintMat);
    mirror.position.set(mx, 1.02, -0.58);
    group.add(mirror);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.28, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.88 });
  for (const [wx, wz] of [
    [-1.08, -1.35],
    [1.08, -1.35],
    [-1.08, 1.35],
    [1.08, 1.35],
  ]) {
    const wheel = new THREE.Mesh(wheelGeo, blackMat);
    wheel.position.set(wx, 0.38, wz);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.set(wx, 0.38, wz);
    group.add(wheel, rim);
  }

  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
  });
  const tlMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85,
  });
  for (const hx of [-0.72, 0.72]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.1), hlMat);
    hl.position.set(hx, 0.7, -2.31);
    group.add(hl);
    headlights.push(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.1), tlMat);
    tl.position.set(hx, 0.72, 2.31);
    group.add(tl);
  }

  let lightBar: THREE.Mesh | undefined;
  if (isPolice) {
    const lbMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
    });
    lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.16, 0.28), lbMat);
    lightBar.position.set(0, 1.68, 0.1);
    group.add(lightBar);
  }

  const dmg = attachDamageVisuals(group, 1.75, 0.9);
  return { group, lightBar, headlights, hullMeshes, ...dmg };
}

export function createFacilityExterior(
  facility: FacilityDef,
  colliders: BuildingCollider[],
): THREE.Group {
  const group = new THREE.Group();
  const baseY =
    facility.kind === 'jsdf_base'
      ? 0
      : facility.kind === 'dictator_base' || facility.kind === 'dictator_palace'
        ? 2.4
        : facility.kind === 'dictator_port'
          ? 0.2
          : getTerrainHeight(facility.x, facility.z);
  group.position.set(facility.x, baseY, facility.z);

  const accent = new THREE.Color(facility.accentColor);
  const wallMat = new THREE.MeshStandardMaterial({
    color:
      facility.kind === 'bank'
        ? 0xd6d3d1
        : facility.kind === 'police_hq'
          ? 0xe2e8f0
          : facility.kind === 'jsdf_base'
            ? 0x4b5563
            : facility.kind === 'convenience_store'
              ? 0xf8fafc
              : 0x334155,
    roughness: 0.68,
    metalness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: accent,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });

  if (facility.kind === 'jsdf_base') {
    // Expanded JASDF Hyakuri Air Base (540m x 380m) with COMPLETE 4-sided perimeter wall & ONLY 1 Gate!
    const tarmacMat = new THREE.MeshStandardMaterial({ color: 0x3f4756, roughness: 0.88, metalness: 0.05 });
    const runwayMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.86, metalness: 0.06 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4f32, roughness: 0.72, metalness: 0.25 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
    const stripeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const taxiYellowMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    const apron = new THREE.Mesh(new THREE.PlaneGeometry(540, 380), tarmacMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(0, 0.045, 0);
    apron.receiveShadow = true;
    group.add(apron);

    const makeRunwayLabel = (text: string) => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#181c24';
      ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 78px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 66);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: tex });
    };

    const buildRunway = (rz: number, length: number, width: number, labelW: string, labelE: string) => {
      const rw = new THREE.Mesh(new THREE.PlaneGeometry(length, width), runwayMat);
      rw.rotation.x = -Math.PI / 2;
      rw.position.set(10, 0.058, rz);
      rw.receiveShadow = true;
      group.add(rw);

      for (let sx = -length / 2 + 28; sx <= length / 2 - 28; sx += 20) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 1.1), stripeWhiteMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(10 + sx, 0.064, rz);
        group.add(dash);
      }

      for (const endSign of [-1, 1]) {
        const endX = 10 + endSign * (length / 2 - 8);
        for (let k = -3; k <= 3; k++) {
          const bar = new THREE.Mesh(new THREE.PlaneGeometry(8.0, 1.2), stripeWhiteMat);
          bar.rotation.x = -Math.PI / 2;
          bar.position.set(endX, 0.064, rz + k * 2.8);
          group.add(bar);
        }
        const labelPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(10, 5.5),
          makeRunwayLabel(endSign < 0 ? labelW : labelE),
        );
        labelPlane.rotation.x = -Math.PI / 2;
        labelPlane.rotation.z = endSign < 0 ? -Math.PI / 2 : Math.PI / 2;
        labelPlane.position.set(10 + endSign * (length / 2 - 21), 0.066, rz);
        group.add(labelPlane);
      }

      const edgeLightMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfbbf24,
        emissiveIntensity: 1.6,
      });
      const lightGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
      for (let lx = -length / 2 + 8; lx <= length / 2 - 8; lx += 32) {
        for (const side of [-width / 2 + 0.6, width / 2 - 0.6]) {
          const bulb = new THREE.Mesh(lightGeo, edgeLightMat);
          bulb.position.set(10 + lx, 0.25, rz + side);
          group.add(bulb);
        }
      }
    };

    // Twin Extra-Long Hyakuri Runways
    buildRunway(-118, 456, 34, '03R', '21L');
    buildRunway(118, 440, 26, '03L', '21R');

    for (const tx of [-190, -80, 45, 170]) {
      const tw = new THREE.Mesh(new THREE.PlaneGeometry(15, 224), tarmacMat);
      tw.rotation.x = -Math.PI / 2;
      tw.position.set(tx, 0.05, 0);
      group.add(tw);
      const yLine = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 218), taxiYellowMat);
      yLine.rotation.x = -Math.PI / 2;
      yLine.position.set(tx, 0.06, 0);
      group.add(yLine);
    }

    const makeHelipadMat = () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(128, 128, 102, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(80, 64, 22, 128);
      ctx.fillRect(154, 64, 22, 128);
      ctx.fillRect(80, 117, 96, 22);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map: tex });
    };
    const hpMat = makeHelipadMat();
    for (const hx of [-110, -45, 20, 85, 150]) {
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), hpMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(hx, 0.06, 22);
      group.add(pad);
    }

    // 4 Arched Hardened Aircraft Shelters (掩体壕)
    const archGeo = new THREE.CylinderGeometry(8.4, 8.4, 18, 16, 1, false, 0, Math.PI);
    archGeo.rotateZ(Math.PI / 2);
    archGeo.rotateY(Math.PI / 2);
    const alertBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.8,
    });
    for (const [idx, sx] of [-130, -45, 40, 125].entries()) {
      const sz = -64;
      const arch = new THREE.Mesh(archGeo, oliveMat);
      arch.position.set(sx, 2.5, sz);
      arch.castShadow = true;
      arch.receiveShadow = true;
      group.add(arch);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.2, 18), concreteMat);
      leftWall.position.set(sx - 7.8, 2.6, sz);
      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.2, 18), concreteMat);
      rightWall.position.set(sx + 7.8, 2.6, sz);
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(17.6, 8.2, 2.0), concreteMat);
      backWall.position.set(sx, 4.1, sz - 8.5);
      const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), alertBeaconMat);
      strobe.position.set(sx, 11.0, sz + 8.5);
      group.add(leftWall, rightWall, backWall, strobe);

      colliders.push(
        {
          id: `hyakuri_has_l_${idx}`,
          minX: facility.x + sx - 8.8,
          maxX: facility.x + sx - 6.8,
          minZ: facility.z + sz - 9,
          maxZ: facility.z + sz + 9,
          height: 8,
          source: 'facility',
        },
        {
          id: `hyakuri_has_r_${idx}`,
          minX: facility.x + sx + 6.8,
          maxX: facility.x + sx + 8.8,
          minZ: facility.z + sz - 9,
          maxZ: facility.z + sz + 9,
          height: 8,
          source: 'facility',
        },
        {
          id: `hyakuri_has_b_${idx}`,
          minX: facility.x + sx - 8.8,
          maxX: facility.x + sx + 8.8,
          minZ: facility.z + sz - 9.5,
          maxZ: facility.z + sz - 7.5,
          height: 9,
          source: 'facility',
        },
      );
    }

    // Tall Hyakuri ATC Control Tower at (-220, 22)
    const towerX = -220;
    const towerZ = 22;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(10, 28, 10), concreteMat);
    shaft.position.set(towerX, 14, towerZ);
    shaft.castShadow = true;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 14), darkSteelMat);
    deck.position.set(towerX, 29, towerZ);
    const cab = new THREE.Mesh(
      new THREE.CylinderGeometry(8.5, 6.8, 5.0, 8),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        roughness: 0.1,
        metalness: 0.8,
      }),
    );
    cab.position.set(towerX, 32.5, towerZ);
    const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 9.0, 1.0, 8), darkSteelMat);
    cabRoof.position.set(towerX, 35.4, towerZ);

    const radarSpinner = new THREE.Group();
    radarSpinner.position.set(towerX, 37.2, towerZ);
    radarSpinner.userData.radarSpinner = true;
    const radarMast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.5, 8), darkSteelMat);
    const radarDish = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.9, 0.5), stripeWhiteMat);
    radarDish.position.y = 1.1;
    radarSpinner.add(radarMast, radarDish);
    group.add(shaft, deck, cab, cabRoof, radarSpinner);
    colliders.push({
      id: 'hyakuri_atc_tower',
      minX: facility.x + towerX - 5.2,
      maxX: facility.x + towerX + 5.2,
      minZ: facility.z + towerZ - 5.2,
      maxZ: facility.z + towerZ + 5.2,
      height: baseY + 36,
      source: 'facility',
    });

    // Air-Defense Radome at (-220, -45)
    const radX = -220;
    const radZ = -45;
    const radBunker = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.2, 5.5, 8), concreteMat);
    radBunker.position.set(radX, 2.75, radZ);
    const radome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(5.6, 2),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 }),
    );
    radome.position.set(radX, 9.8, radZ);
    group.add(radBunker, radome);
    colliders.push({
      id: 'hyakuri_radome',
      minX: facility.x + radX - 7,
      maxX: facility.x + radX + 7,
      minZ: facility.z + radZ - 7,
      maxZ: facility.z + radZ + 7,
      height: baseY + 15,
      source: 'facility',
    });

    // JSDF Command HQ (doorX=380, doorZ=-310 -> rx=-170, rz=+50) + Huge "百里基地" Roof Signboard
    const hqX = -170;
    const hqZ = 38;
    const hqBody = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 22), oliveMat);
    hqBody.position.set(hqX, 6.0, hqZ);
    hqBody.castShadow = true;
    const hqTrim = new THREE.Mesh(new THREE.BoxGeometry(28.6, 1.2, 22.6), trimMat);
    hqTrim.position.set(hqX, 11.6, hqZ);
    const hqSign = createSignboardMesh('百里基地・司令部', '#0f172a', '#4ade80', '#22c55e', 24, 5.5);
    hqSign.position.set(hqX, 15.8, hqZ + 10.5);
    const door = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.2, 0.7), doorMat);
    door.position.set(facility.doorX - facility.x, 2.1, facility.doorZ - facility.z);
    const ringGeo = new THREE.RingGeometry(1.5, 2.1, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const doorRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide }),
    );
    doorRing.position.set(facility.doorX - facility.x, 0.08, facility.doorZ - facility.z + 1.2);
    group.add(hqBody, hqTrim, hqSign, door, doorRing);
    colliders.push({
      id: 'hyakuri_command_hq',
      minX: facility.x + hqX - 14,
      maxX: facility.x + hqX + 14,
      minZ: facility.z + hqZ - 11,
      maxZ: facility.z + hqZ + 11,
      height: baseY + 12,
      source: 'facility',
    });

    // Aviation Fuel Farm (+220, +25) & Motor Pool Hangars (+220, -40)
    const fuelX = 220;
    const fuelZ = 25;
    const tankWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.35 });
    const tankOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    for (const dz of [-12, 0, 12]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 8.5, 16), tankWhiteMat);
      tank.position.set(fuelX, 4.25, fuelZ + dz);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 1.1, 16), tankOrangeMat);
      band.position.set(fuelX, 6.4, fuelZ + dz);
      group.add(tank, band);
    }
    colliders.push({
      id: 'hyakuri_fuel_farm',
      minX: facility.x + fuelX - 6.5,
      maxX: facility.x + fuelX + 6.5,
      minZ: facility.z + fuelZ - 17,
      maxZ: facility.z + fuelZ + 17,
      height: baseY + 8.5,
      source: 'facility',
    });

    const mpX = 220;
    const mpZ = -40;
    const mpBuilding = new THREE.Mesh(new THREE.BoxGeometry(28, 10.5, 22), wallMat);
    mpBuilding.position.set(mpX, 5.25, mpZ);
    const mpRoof = new THREE.Mesh(new THREE.BoxGeometry(29, 1.0, 23), oliveMat);
    mpRoof.position.set(mpX, 10.75, mpZ);
    group.add(mpBuilding, mpRoof);
    colliders.push({
      id: 'hyakuri_motor_pool',
      minX: facility.x + mpX - 14,
      maxX: facility.x + mpX + 14,
      minZ: facility.z + mpZ - 11,
      maxZ: facility.z + mpZ + 11,
      height: baseY + 11,
      source: 'facility',
    });

    // COMPLETE 4-SIDED PERIMETER WALL WITH ONLY ONE GATE (West Main Gate at rx = -270, rz = -14..+14)
    const addFenceSegment = (fx: number, fz: number, fw: number, fd: number, id: string) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(fw, 4.6, fd), concreteMat);
      wall.position.set(fx, 2.3, fz);
      const wire = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.3, 1.0, fd + 0.3), darkSteelMat);
      wire.position.set(fx, 5.1, fz);
      group.add(wall, wire);
      colliders.push({
        id,
        minX: facility.x + fx - fw / 2,
        maxX: facility.x + fx + fw / 2,
        minZ: facility.z + fz - fd / 2,
        maxZ: facility.z + fz + fd / 2,
        height: baseY + 5.6,
        source: 'facility',
      });
    };

    // North, South, and FULLY CLOSED East perimeter walls
    addFenceSegment(0, -190, 540, 2.4, 'hyakuri_wall_n');
    addFenceSegment(0, 190, 540, 2.4, 'hyakuri_wall_s');
    addFenceSegment(270, 0, 2.4, 380, 'hyakuri_wall_e');
    // West perimeter split around the SINGLE 28m Main Gate (rz = -14..+14)
    addFenceSegment(-270, -102, 2.4, 176, 'hyakuri_wall_wn');
    addFenceSegment(-270, 102, 2.4, 176, 'hyakuri_wall_ws');

    // Main Guard Gate Arch & Giant "航空自衛隊 百里基地" Signboard
    const boothL = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.2, 4.0), oliveMat);
    boothL.position.set(-270, 2.1, -15);
    const boothR = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.2, 4.0), oliveMat);
    boothR.position.set(-270, 2.1, 15);
    const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.2, 32), trimMat);
    gateBeam.position.set(-270, 8.2, 0);
    const gatePillarL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.0, 2.4), darkSteelMat);
    gatePillarL.position.set(-270, 4.0, -15.2);
    const gatePillarR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.0, 2.4), darkSteelMat);
    gatePillarR.position.set(-270, 4.0, 15.2);

    const gateSign = createSignboardMesh('航空自衛隊 百里基地', '#0f172a', '#4ade80', '#22c55e', 28, 6.2);
    gateSign.rotation.y = -Math.PI / 2;
    gateSign.position.set(-272.2, 12.6, 0);
    group.add(boothL, boothR, gateBeam, gatePillarL, gatePillarR, gateSign);

    return group;
  }

  if (facility.kind === 'police_hq') {
    // Towering 88m Skyscraper Police HQ (taller than surrounding city towers!) + Giant "茨城県警" Signboards
    const w = 34;
    const d = 28;
    const h = 88;
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(w + 6, 16, d + 4),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.2 }),
    );
    podium.position.y = 8;
    podium.castShadow = true;

    const towerMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.35,
      metalness: 0.4,
    });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), towerMat);
    tower.position.y = h / 2;
    tower.castShadow = true;

    const glassBandMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x1e40af,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.85,
    });
    for (let y = 20; y < h; y += 14) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 4.2, d + 0.5), glassBandMat);
      strip.position.y = y;
      group.add(strip);
    }

    const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 3.0, d + 1.2), trimMat);
    crown.position.y = h + 1.5;

    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.65, 16, 8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x3b82f6, emissiveIntensity: 0.7 }),
    );
    antenna.position.y = h + 10;

    // Large "茨城県警" Signboards on Lower Front, High Tower Front, & West Side
    const signLow = createSignboardMesh('茨城県警 つくば警察署', '#0f172a', '#60a5fa', '#3b82f6', 24, 5.2);
    signLow.position.set(0, 12.5, d / 2 + 2.4);
    const signHighFront = createSignboardMesh('茨城県警', '#0f172a', '#93c5fd', '#3b82f6', 28, 7.2);
    signHighFront.position.set(0, 76, d / 2 + 0.6);
    const signHighBack = createSignboardMesh('茨城県警', '#0f172a', '#93c5fd', '#3b82f6', 28, 7.2);
    signHighBack.position.set(0, 76, -d / 2 - 0.6);
    const signSide = createSignboardMesh('茨城県警', '#0f172a', '#93c5fd', '#3b82f6', 24, 6.6);
    signSide.rotation.y = -Math.PI / 2;
    signSide.position.set(-w / 2 - 0.6, 76, 0);

    const door = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.8, 0.5), doorMat);
    door.position.set(0, 1.9, -d / 2 - 2.1);
    const ringGeo = new THREE.RingGeometry(1.5, 2.1, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide }),
    );
    ring.position.set(facility.doorX - facility.x, 0.06, facility.doorZ - facility.z);

    group.add(podium, tower, crown, antenna, signLow, signHighFront, signHighBack, signSide, door, ring);
    colliders.push({
      id: `facility_${facility.id}`,
      minX: facility.x - (w + 6) / 2,
      maxX: facility.x + (w + 6) / 2,
      minZ: facility.z - (d + 4) / 2,
      maxZ: facility.z + (d + 4) / 2,
      height: baseY + h + 4,
      source: 'facility',
    });
    return group;
  }

  if (facility.kind === 'dictator_palace') {
    // World's Tallest & Flashiest Skyscraper (156m): Dictator's Golden & Crimson Imperial Citadel
    const obsidianMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.22, metalness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.92,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xdc2626,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(56, 12, 56), obsidianMat);
    plinth.position.y = 6;
    const redCarpet = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 34), crimsonMat);
    redCarpet.position.set(0, 0.25, 34);
    const mainShaft = new THREE.Mesh(new THREE.BoxGeometry(36, 118, 36), obsidianMat);
    mainShaft.position.y = 65;
    mainShaft.castShadow = true;

    // Alternating glowing Gold & Crimson architectural rings up to 132m
    for (let y = 24; y <= 122; y += 16) {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(38.5, 2.4, 38.5), goldMat);
      ring.position.y = y;
      group.add(ring);
    }
    const crownBase = new THREE.Mesh(new THREE.BoxGeometry(42, 8, 42), crimsonMat);
    crownBase.position.y = 128;
    const goldPyramid = new THREE.Mesh(new THREE.ConeGeometry(22, 28, 4), goldMat);
    goldPyramid.rotation.y = Math.PI / 4;
    goldPyramid.position.y = 146;

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 2.2 }),
    );
    beacon.position.y = 161;

    const signFront = createSignboardMesh('総統府・独裁黄金宮殿（入口）', '#450a0a', '#facc15', '#f59e0b', 34, 7.5);
    signFront.position.set(0, 18, 28.4);
    const signHigh = createSignboardMesh('アルカディア総統府', '#450a0a', '#facc15', '#dc2626', 32, 7.5);
    signHigh.rotation.y = -Math.PI / 2;
    signHigh.position.set(-18.5, 96, 0);

    // Grand Golden Entrance Portal + Glowing Floor Ring on South Face
    const palaceDoor = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 5.4, 0.7),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xd97706,
        emissiveIntensity: 0.75,
        metalness: 0.9,
        roughness: 0.2,
      }),
    );
    palaceDoor.position.set(0, 2.7, 28.3);
    const palaceRingGeo = new THREE.RingGeometry(1.9, 2.7, 28);
    palaceRingGeo.rotateX(-Math.PI / 2);
    const palaceRing = new THREE.Mesh(
      palaceRingGeo,
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
    );
    palaceRing.position.set(facility.doorX - facility.x, 0.52, facility.doorZ - facility.z);

    group.add(plinth, redCarpet, mainShaft, crownBase, goldPyramid, beacon, signFront, signHigh, palaceDoor, palaceRing);
    colliders.push({
      id: `facility_${facility.id}`,
      minX: facility.x - 28,
      maxX: facility.x + 28,
      minZ: facility.z - 28,
      maxZ: facility.z + 28,
      height: baseY + 156,
      source: 'facility',
    });
    return group;
  }

  if (facility.kind === 'dictator_base') {
    // Huge Foreign Dictatorship Grand Military Base (840m x 560m)
    const tarmacMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.85 });
    const runwayMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85 });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.35,
      roughness: 0.48,
    });
    const wallStoneMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.78 });
    const towerGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xef4444,
      emissiveIntensity: 0.5,
      roughness: 0.25,
    });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.55, roughness: 0.35 });
    const stripeGold = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    const apron = new THREE.Mesh(new THREE.PlaneGeometry(840, 560), tarmacMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = 0.05;
    group.add(apron);

    // Dual heavy runways (North & South)
    for (const rz of [-185, 185]) {
      const rw = new THREE.Mesh(new THREE.PlaneGeometry(720, 36), runwayMat);
      rw.rotation.x = -Math.PI / 2;
      rw.position.set(10, 0.07, rz);
      group.add(rw);
      for (let sx = -325; sx <= 345; sx += 26) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.4), stripeGold);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(sx, 0.08, rz);
        group.add(dash);
      }
    }

    // 4 Helipads along inner southern apron
    for (const hx of [-260, -135, -10, 115]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.14, 24), runwayMat);
      pad.position.set(hx, 0.08, 92);
      const ring = new THREE.Mesh(new THREE.RingGeometry(13.5, 15.2, 24), stripeGold);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(hx, 0.16, 92);
      group.add(pad, ring);
    }

    // 6 Reinforced Crimson-Gold Aircraft Hangars & Motor Pool Garages
    const hangarSpots: [number, number][] = [
      [-260, -82],
      [-140, -82],
      [-20, -82],
      [100, -82],
      [220, -82],
      [280, 48],
    ];
    hangarSpots.forEach(([hx, hz], idx) => {
      const hangar = new THREE.Mesh(new THREE.BoxGeometry(42, 14, 28), wallStoneMat);
      hangar.position.set(hx, 7, hz);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(44, 1.6, 30), crimsonMat);
      roof.position.set(hx, 14.6, hz);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(44.2, 0.6, 1.2), stripeGold);
      trim.position.set(hx, 13.8, hz + 15.1);
      group.add(hangar, roof, trim);
      colliders.push({
        id: `dict_hangar_${idx}`,
        minX: facility.x + hx - 21,
        maxX: facility.x + hx + 21,
        minZ: facility.z + hz - 14,
        maxZ: facility.z + hz + 14,
        height: baseY + 15,
        source: 'facility',
      });
    });

    // Tall Imperial Air-Traffic Control & Radar Tower
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(16, 26, 16), wallStoneMat);
    towerBase.position.set(0, 13, 18);
    const towerCab = new THREE.Mesh(new THREE.BoxGeometry(22, 6, 22), towerGlassMat);
    towerCab.position.set(0, 29, 18);
    const towerRoof = new THREE.Mesh(new THREE.BoxGeometry(24, 1.6, 24), crimsonMat);
    towerRoof.position.set(0, 32.8, 18);
    const radarMount = new THREE.Group();
    radarMount.position.set(0, 35.5, 18);
    radarMount.userData.radarSpinner = true;
    const radarDish = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 1.4), stripeGold);
    radarMount.add(radarDish);
    group.add(towerBase, towerCab, towerRoof, radarMount);
    colliders.push({
      id: 'dict_ctrl_tower',
      minX: facility.x - 9,
      maxX: facility.x + 9,
      minZ: facility.z + 9,
      maxZ: facility.z + 27,
      height: baseY + 34,
      source: 'facility',
    });

    // Fuel & Munitions Depot (East Motor Pool)
    for (let i = 0; i < 4; i++) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 11, 14), tankMat);
      tank.position.set(255 + (i % 2) * 26, 5.5, -18 + Math.floor(i / 2) * 24);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(5.65, 5.65, 1.8, 14), crimsonMat);
      band.position.copy(tank.position).setY(6.5);
      group.add(tank, band);
    }

    // Giant Gatehouse Signboard & Aerial Roof Signboard
    const baseSign = createSignboardMesh('アルカディア帝国 巨大軍事基地', '#450a0a', '#fbbf24', '#dc2626', 44, 9);
    baseSign.rotation.y = -Math.PI / 2;
    baseSign.position.set(-416, 15, 0);
    const towerSign = createSignboardMesh('IMPERIAL AIR & ARMOR BASE', '#450a0a', '#fbbf24', '#f59e0b', 34, 6.5);
    towerSign.position.set(0, 22, 26.5);
    group.add(baseSign, towerSign);

    const addWall = (wx: number, wz: number, ww: number, wd: number, id: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, 6.5, wd), wallStoneMat);
      m.position.set(wx, 3.25, wz);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.3, 0.8, wd + 0.3), crimsonMat);
      cap.position.set(wx, 6.8, wz);
      group.add(m, cap);
      colliders.push({
        id,
        minX: facility.x + wx - ww / 2,
        maxX: facility.x + wx + ww / 2,
        minZ: facility.z + wz - wd / 2,
        maxZ: facility.z + wz + wd / 2,
        height: baseY + 7,
        source: 'facility',
      });
    };
    addWall(0, -280, 840, 3.2, 'dict_wall_n');
    addWall(0, 280, 840, 3.2, 'dict_wall_s');
    addWall(420, 0, 3.2, 560, 'dict_wall_e');
    // Single fortified West Gate (gap at z = -22..+22)
    addWall(-420, -151, 3.2, 258, 'dict_wall_wn');
    addWall(-420, 151, 3.2, 258, 'dict_wall_ws');

    // 4 Corner Guard Watchtowers
    for (const [wx, wz] of [
      [-414, -274],
      [414, -274],
      [-414, 274],
      [414, 274],
    ]) {
      const wt = new THREE.Mesh(new THREE.BoxGeometry(10, 18, 10), wallStoneMat);
      wt.position.set(wx, 9, wz);
      const wtTop = new THREE.Mesh(new THREE.BoxGeometry(12, 3, 12), crimsonMat);
      wtTop.position.set(wx, 18.5, wz);
      group.add(wt, wtTop);
    }
    return group;
  }

  if (facility.kind === 'dictator_port') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.78 });
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.6 });
    const quay = new THREE.Mesh(new THREE.BoxGeometry(34, 4.5, 160), stoneMat);
    quay.position.set(10, 1.0, 0);
    group.add(quay);
    for (const jz of [-52, 42]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(72, 3.0, 12), stoneMat);
      pier.position.set(-34, 0.4, jz);
      group.add(pier);
    }
    const crane = new THREE.Mesh(new THREE.BoxGeometry(3.2, 22, 3.2), craneMat);
    crane.position.set(-6, 11, -52);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(36, 2.2, 3.0), craneMat);
    arm.position.set(-22, 21, -52);
    const portSign = createSignboardMesh('アルカディア帝国 軍港', '#450a0a', '#fbbf24', '#f59e0b', 22, 5.0);
    portSign.rotation.y = -Math.PI / 2;
    portSign.position.set(-6, 14, 0);
    group.add(crane, arm, portSign);
    return group;
  }

  // Standard Hero Building Footprint
  const w = facility.kind === 'bank' ? 28 : 18;
  const d = facility.kind === 'bank' ? 24 : 16;
  const h = facility.kind === 'bank' ? 18 : 10;

  if (facility.kind === 'marina') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const pilingMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.5,
    });

    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(10, 0.8, 56), woodMat);
    boardwalk.position.set(2, 0.4, 0);
    group.add(boardwalk);

    for (const pz of [-18, 0, 18]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(44, 0.5, 4.4), woodMat);
      pier.position.set(27, 0.45, pz);
      group.add(pier);
      for (let px = 8; px <= 46; px += 12) {
        for (const side of [-1.9, 1.9]) {
          const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4.2, 8), pilingMat);
          pile.position.set(px, -1.2, pz + side);
          group.add(pile);
        }
      }
    }

    const house = new THREE.Mesh(new THREE.BoxGeometry(11, 5.5, 16), wallMat);
    house.position.set(-8, 2.75, -18);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(12, 0.9, 17), trimMat);
    roof.position.set(-8, 5.8, -18);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 10), beaconMat);
    light.position.set(48, 3.2, 0);
    group.add(house, roof, light);

    colliders.push({
      id: `facility_${facility.id}_house`,
      minX: facility.x - 13.5,
      maxX: facility.x - 2.5,
      minZ: facility.z - 26,
      maxZ: facility.z - 10,
      height: baseY + 6,
      source: 'facility',
    });
    return group;
  }

  if (facility.kind === 'jmsdf_naval_base') {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
    const craneMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.45, metalness: 0.5 });

    const quay = new THREE.Mesh(new THREE.BoxGeometry(24, 3.2, 84), concreteMat);
    quay.position.set(-4, -0.3, 0);
    group.add(quay);

    for (const jz of [-24, 24]) {
      const jetty = new THREE.Mesh(new THREE.BoxGeometry(62, 2.6, 9), concreteMat);
      jetty.position.set(36, -0.1, jz);
      group.add(jetty);
    }

    const hq = new THREE.Mesh(new THREE.BoxGeometry(16, 11, 22), wallMat);
    hq.position.set(-20, 5.5, 0);
    const band = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.0, 22.5), trimMat);
    band.position.set(-20, 10.6, 0);
    const navalSign = createSignboardMesh('海上自衛隊 つくば基地', '#0f172a', '#38bdf8', '#0ea5e9', 18, 4.2);
    navalSign.rotation.y = Math.PI / 2;
    navalSign.position.set(-11.5, 13.2, 0);
    const radar = new THREE.Group();
    radar.position.set(-20, 12.2, 0);
    radar.userData.radarSpinner = true;
    const dish = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.8, 0.5), craneMat);
    radar.add(dish);
    group.add(hq, band, navalSign, radar);

    const cranePillar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 16, 2.2), craneMat);
    cranePillar.position.set(2, 8, -24);
    const craneArm = new THREE.Mesh(new THREE.BoxGeometry(26, 1.6, 2.2), craneMat);
    craneArm.position.set(12, 15.5, -24);
    group.add(cranePillar, craneArm);

    const contColors = [0x3f6212, 0x1d4ed8, 0xb91c1c, 0x475569];
    for (let i = 0; i < 6; i++) {
      const cMesh = new THREE.Mesh(
        new THREE.BoxGeometry(6.5, 2.8, 3.2),
        new THREE.MeshStandardMaterial({ color: contColors[i % contColors.length], roughness: 0.65 }),
      );
      cMesh.position.set(-14 + (i % 2) * 8, 1.4 + Math.floor(i / 4) * 2.8, 28 - (i % 3) * 4.5);
      group.add(cMesh);
    }

    colliders.push({
      id: `facility_${facility.id}_hq`,
      minX: facility.x - 28,
      maxX: facility.x - 12,
      minZ: facility.z - 11,
      maxZ: facility.z + 11,
      height: baseY + 11,
      source: 'facility',
    });
    return group;
  }

  if (facility.kind === 'gas_station') {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.35, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }),
    );
    pad.position.set(0, 0.12, 0);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(20, 1.1, 14), trimMat);
    canopy.position.set(0, 6.2, 0);
    const gasSign = createSignboardMesh('給油ステーション GAS', '#0f172a', '#fb923c', '#f97316', 14, 3.2);
    gasSign.position.set(0, 8.5, 7.2);
    group.add(pad, canopy, gasSign);
    for (const [px, pz] of [
      [-7, -4],
      [7, -4],
      [-7, 4],
      [7, 4],
    ]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 6, 8), wallMat);
      pillar.position.set(px, 3, pz);
      group.add(pillar);
    }
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(6, 3.6, 5), wallMat);
    kiosk.position.set(0, 1.8, -6);
    group.add(kiosk);
    return group;
  }

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 1.1, d + 0.6), trimMat);
  band.position.y = h - 1.2;
  group.add(band);

  if (facility.enterable) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 0.5), doorMat);
    door.position.set(0, 1.6, d / 2 + 0.22);
    group.add(door);

    const ringGeo = new THREE.RingGeometry(1.4, 1.9, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide }),
    );
    ring.position.set(facility.doorX - facility.x, 0.06, facility.doorZ - facility.z);
    group.add(ring);
  }

  colliders.push({
    id: `facility_${facility.id}`,
    minX: facility.x - w / 2,
    maxX: facility.x + w / 2,
    minZ: facility.z - d / 2,
    maxZ: facility.z + d / 2,
    height: baseY + h,
    source: 'facility',
  });

  return group;
}

/**
 * Builds a self-contained furnished 3D Interior Room at world offset (2000, 0, 2000)
 * so the player can walk inside Bank, Police HQ, Convenience Store, Safehouse, Gym, JSDF Hangar!
 */
export function createInteriorRoom(
  kind: string,
  originX: number,
  originZ: number,
): { group: THREE.Group; colliders: BuildingCollider[] } {
  const group = new THREE.Group();
  group.position.set(originX, 0, originZ);

  const colliders: BuildingCollider[] = [];
  const roomW = 24;
  const roomD = 24;
  const wallH = 6.5;

  const floorColors: Record<string, number> = {
    bank: 0x1e293b,
    police_hq: 0x334155,
    convenience_store: 0xe2e8f0,
    safehouse: 0x292524,
    gym_ramen: 0x3f3f46,
    jsdf_base: 0x374151,
    dictator_palace: 0x450a0a,
  };

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(roomW, roomD),
    new THREE.MeshStandardMaterial({ color: floorColors[kind] ?? 0x334155, roughness: 0.7 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.02;
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
  const walls: [number, number, number, number][] = [
    [0, -roomD / 2, roomW, 0.8],
    [0, roomD / 2, roomW, 0.8],
    [-roomW / 2, 0, 0.8, roomD],
    [roomW / 2, 0, 0.8, roomD],
  ];
  walls.forEach(([wx, wz, bw, bd], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, wallH, bd), wallMat);
    m.position.set(wx, wallH / 2, wz);
    group.add(m);
    colliders.push({
      id: `int_wall_${i}`,
      minX: originX + wx - bw / 2,
      maxX: originX + wx + bw / 2,
      minZ: originZ + wz - bd / 2,
      maxZ: originZ + wz + bd / 2,
      height: wallH,
      source: 'interior',
    });
  });

  // Exit Door Glow at South Wall (z = +11)
  const exitPortal = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.2, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.2 }),
  );
  exitPortal.position.set(0, 1.6, 11.4);
  group.add(exitPortal);

  // Room-specific furniture & interactive stations
  if (kind === 'bank') {
    // Bank Vault Door + Gold Stack Table at North Wall
    const vaultMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.9,
      roughness: 0.2,
    });
    const vaultDoor = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.6, 20), vaultMat);
    vaultDoor.rotation.x = Math.PI / 2;
    vaultDoor.position.set(0, 2.4, -11.2);
    group.add(vaultDoor);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.9,
      roughness: 0.15,
      emissive: 0x78350f,
      emissiveIntensity: 0.3,
    });
    for (let gx = -2; gx <= 2; gx += 1.4) {
      const gold = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.6), goldMat);
      gold.position.set(gx, 1.2, -8.5);
      group.add(gold);
    }
  } else if (kind === 'convenience_store') {
    // Checkout Counter + Shelves
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(7, 1.2, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4 }),
    );
    counter.position.set(0, 0.6, -7.5);
    group.add(counter);

    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 });
    for (const sx of [-6, 6]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2, 2.2, 9), shelfMat);
      shelf.position.set(sx, 1.1, 0);
      group.add(shelf);
    }
  } else if (kind === 'safehouse') {
    // Bed + Wardrobe + Laptop Desk
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.7, 4.2),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.8 }),
    );
    bed.position.set(-6, 0.35, -6);
    group.add(bed);

    const wardrobe = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.0, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 }),
    );
    wardrobe.position.set(6, 1.5, -8.5);
    group.add(wardrobe);
  } else if (kind === 'police_hq') {
    // Reception Desk + Armory Rack
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(8, 1.2, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 }),
    );
    desk.position.set(0, 0.6, -6);
    group.add(desk);
  } else if (kind === 'gym_ramen') {
    // Ramen Bar + Bench Press
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(7, 1.2, 1.4),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.5 }),
    );
    bar.position.set(-5, 0.6, -7);
    group.add(bar);
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.8, 3.5),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 }),
    );
    bench.position.set(6, 0.4, -6);
    group.add(bench);
  } else if (kind === 'jsdf_base') {
    // Hyakuri Air Base Tactical Command Room: Glowing Ops Map Table + Armory Weapon Rack + Supply Crates
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 1.1, 4.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 }),
    );
    table.position.set(0, 0.55, -2.5);
    const holoMap = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.14, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.1 }),
    );
    holoMap.position.set(0, 1.18, -2.5);
    group.add(table, holoMap);

    const crateMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.7 });
    for (const cx of [-7, 7]) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 5.5), crateMat);
      rack.position.set(cx, 1.3, -4);
      group.add(rack);
    }
  } else if (kind === 'dictator_palace') {
    // Opulent Golden & Crimson Imperial Throne Room
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      metalness: 0.9,
      roughness: 0.18,
    });
    const crimsonCarpetMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 });
    const runner = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 19), crimsonCarpetMat);
    runner.position.set(0, 0.06, 0.5);
    group.add(runner);

    // 6 Golden Imperial Pillars
    for (const px of [-6.5, 6.5]) {
      for (const pz of [-6, 0, 6]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.72, 6.2, 12), goldMat);
        col.position.set(px, 3.1, pz);
        group.add(col);
      }
    }

    // Raised Golden Dais & Throne at North End
    const dais = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.65, 5.0), goldMat);
    dais.position.set(0, 0.32, -8.5);
    const throneBack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.4, 0.5), goldMat);
    throneBack.position.set(0, 2.35, -9.8);
    const throneSeat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 1.6), crimsonCarpetMat);
    throneSeat.position.set(0, 1.05, -9.0);
    group.add(dais, throneBack, throneSeat);
  }

  return { group, colliders };
}

/**
 * Generates a crisp architectural window-facade CanvasTexture + emissive night-window map
 * so dense procedural Tsukuba buildings look detailed in daylight and glow at night.
 */
function createBuildingFacadeTextures(
  baseHex: string,
  windowDayHex: string,
  windowGlowHex: string,
  maxAnisotropy: number,
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = 256;
  em.height = 512;
  const emCtx = em.getContext('2d')!;

  const rm = document.createElement('canvas');
  rm.width = 256;
  rm.height = 512;
  const rmCtx = rm.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 512);
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, 256, 512);
  // Matte concrete/masonry piers (~0.82 roughness)
  rmCtx.fillStyle = '#d2d2d2';
  rmCtx.fillRect(0, 0, 256, 512);

  // Subtle floor separator bands & vertical concrete mullions
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(0, y, 256, 5);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
  for (let x = 0; x < 256; x += 30) {
    ctx.fillRect(x + 2, 0, 3, 512);
  }

  // Commercial darker ground-floor arcade plinth
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 472, 256, 40);
  rmCtx.fillStyle = '#383838';
  rmCtx.fillRect(8, 478, 240, 28);
  emCtx.fillStyle = windowGlowHex;
  for (let col = 0; col < 4; col++) {
    ctx.fillStyle = windowDayHex;
    ctx.fillRect(14 + col * 62, 480, 42, 24);
    emCtx.fillRect(14 + col * 62, 480, 42, 24);
  }

  // Upper Window Grid with reflective glossy panes (roughness 0x1e)
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 8; col++) {
      const wx = 8 + col * 30;
      const wy = 8 + row * 31;
      ctx.fillStyle = windowDayHex;
      ctx.fillRect(wx, wy, 20, 19);
      rmCtx.fillStyle = '#1e1e1e';
      rmCtx.fillRect(wx, wy, 20, 19);

      if (((row * 7 + col * 13) % 5) < 3) {
        emCtx.fillStyle = windowGlowHex;
        emCtx.fillRect(wx, wy, 20, 19);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(em);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rm);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap, roughnessMap };
}

export interface DenseCityInfillResult {
  group: THREE.Group;
  colliders: BuildingCollider[];
  materials: THREE.MeshStandardMaterial[];
}

/**
 * Populates Tsukuba City blocks with hundreds of dense, collision-enabled architectural
 * buildings using InstancedMesh (3 draw calls total) while respecting all roads,
 * Hyakuri Air Base, facilities, and real ArcGIS I3S buildings.
 */
export function createDenseTsukubaInfill(
  existingColliders: BuildingCollider[],
  facilities: FacilityDef[],
  maxAnisotropy: number,
  maxRadius = 1040,
): DenseCityInfillResult {
  const group = new THREE.Group();
  group.name = 'TsukubaDenseCityInfill';
  const newColliders: BuildingCollider[] = [];
  const allKnownColliders = [...existingColliders];

  const archetypes = [
    {
      // Research Glass Tower
      mapPair: createBuildingFacadeTextures('#475569', '#0ea5e9', '#bae6fd', maxAnisotropy),
      emissiveColor: 0x38bdf8,
      roughness: 0.35,
      metalness: 0.45,
      placements: [] as { x: number; z: number; w: number; h: number; d: number }[],
    },
    {
      // Japanese Urban Mansion / Condo Block
      mapPair: createBuildingFacadeTextures('#cbd5e1', '#1e293b', '#fef08a', maxAnisotropy),
      emissiveColor: 0xfde047,
      roughness: 0.7,
      metalness: 0.1,
      placements: [] as { x: number; z: number; w: number; h: number; d: number }[],
    },
    {
      // Concrete Office / Commercial Complex
      mapPair: createBuildingFacadeTextures('#64748b', '#334155', '#fed7aa', maxAnisotropy),
      emissiveColor: 0xfdba74,
      roughness: 0.65,
      metalness: 0.2,
      placements: [] as { x: number; z: number; w: number; h: number; d: number }[],
    },
  ];

  // Dense deterministic grid across Tsukuba avenues (every 26m inside city blocks for high structural density!)
  const step = 26;
  let idx = 0;
  for (let gx = -maxRadius; gx <= maxRadius; gx += step) {
    for (let gz = -maxRadius; gz <= maxRadius; gz += step) {
      idx++;
      // Leave small courtyard pockets (~10% skip) so streets & alleys read cleanly
      if ((idx * 17 + Math.abs(gx)) % 10 === 0) continue;

      const jitterX = (((idx * 29) % 5) - 2) * 1.1;
      const jitterZ = (((idx * 43) % 5) - 2) * 1.1;
      const cx = gx + jitterX;
      const cz = gz + jitterZ;

      const distFromCenter = Math.hypot(cx, cz);
      const isDowntown = distFromCenter < 520;

      const w = 11 + ((idx * 13) % (isDowntown ? 10 : 8));
      const d = 11 + ((idx * 19) % (isDowntown ? 10 : 8));
      const h = isDowntown
        ? 22 + ((idx * 31) % 48) // 22m - 70m Tsukuba skyline towers
        : 12 + ((idx * 23) % 28); // 12m - 40m mid-rise district blocks

      if (!canPlaceCityBuilding(cx, cz, w / 2, d / 2, facilities, allKnownColliders)) {
        continue;
      }

      const archIdx = (idx + Math.abs(Math.round(cx))) % archetypes.length;
      const baseY = getTerrainHeight(cx, cz);
      archetypes[archIdx].placements.push({ x: cx, z: cz, w, h: h, d });

      const collider: BuildingCollider = {
        id: `infill_${archIdx}_${idx}`,
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
        height: baseY + h,
        source: 'facility',
      };
      newColliders.push(collider);
      allKnownColliders.push(collider);
    }
  }

  const materials: THREE.MeshStandardMaterial[] = [];
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const dummy = new THREE.Object3D();
  const roofPlacements: { x: number; y: number; z: number; w: number; d: number }[] = [];

  for (const arch of archetypes) {
    if (arch.placements.length === 0) continue;
    const mat = new THREE.MeshStandardMaterial({
      map: arch.mapPair.map,
      emissiveMap: arch.mapPair.emissiveMap,
      roughnessMap: arch.mapPair.roughnessMap,
      emissive: new THREE.Color(arch.emissiveColor),
      emissiveIntensity: 0.05,
      roughness: 1.0,
      metalness: arch.metalness,
    });
    materials.push(mat);

    const inst = new THREE.InstancedMesh(unitBox, mat, arch.placements.length);
    inst.castShadow = true;
    inst.receiveShadow = true;

    arch.placements.forEach((p, i) => {
      const groundY = getTerrainHeight(p.x, p.z);
      // Embed foundation 3m into sloped hills so downhill side never floats!
      dummy.position.set(p.x, groundY + p.h / 2 - 1.5, p.z);
      dummy.scale.set(p.w, p.h + 3, p.d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      roofPlacements.push({ x: p.x, y: groundY + p.h + 1.5, z: p.z, w: p.w, d: p.d });
    });
    inst.computeBoundingSphere();
    group.add(inst);
  }

  // Rooftop mechanical penthouses & HVAC units for architectural silhouette realism
  if (roofPlacements.length > 0) {
    const roofInst = new THREE.InstancedMesh(
      unitBox,
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.35 }),
      roofPlacements.length,
    );
    roofPlacements.forEach((rp, i) => {
      dummy.position.set(rp.x + (i % 3 - 1) * rp.w * 0.12, rp.y + 1.4, rp.z);
      dummy.scale.set(rp.w * 0.42, 2.8, rp.d * 0.38);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      roofInst.setMatrixAt(i, dummy.matrix);
    });
    roofInst.computeBoundingSphere();
    group.add(roofInst);
  }

  return { group, colliders: newColliders, materials };
}

/**
 * Populates the opposite Foreign Dictatorship Metropolis (x = 3070..4230, z = -760..760)
 * with distinctly styled gold-obsidian, crimson, and imperial skyscrapers using InstancedMesh.
 */
export function createDenseDictatorshipInfill(
  facilities: FacilityDef[],
  maxAnisotropy: number,
): DenseCityInfillResult {
  const group = new THREE.Group();
  group.name = 'DictatorshipDenseMetropolis';
  const colliders: BuildingCollider[] = [];

  const archetypes = [
    {
      mapPair: createBuildingFacadeTextures('#18181b', '#facc15', '#fde047', maxAnisotropy),
      emissiveColor: 0xf59e0b,
      roughness: 0.28,
      metalness: 0.72,
      placements: [] as { x: number; z: number; w: number; h: number; d: number }[],
    },
    {
      mapPair: createBuildingFacadeTextures('#450a0a', '#fb7185', '#f87171', maxAnisotropy),
      emissiveColor: 0xef4444,
      roughness: 0.42,
      metalness: 0.45,
      placements: [] as { x: number; z: number; w: number; h: number; d: number }[],
    },
    {
      mapPair: createBuildingFacadeTextures('#292524', '#fbbf24', '#fed7aa', maxAnisotropy),
      emissiveColor: 0xf97316,
      roughness: 0.48,
      metalness: 0.35,
      placements: [] as { x: number; z: number; w: number; h: number; d: number }[],
    },
  ];

  const step = 36;
  let idx = 0;
  for (let gx = 3090; gx <= 4210; gx += step) {
    for (let gz = -720; gz <= 720; gz += step) {
      idx++;
      if ((idx * 13) % 7 === 0) continue;
      // Keep avenues at every 180m clear
      const modX = Math.abs(((gx % 180) + 180) % 180);
      const modZ = Math.abs(((gz % 180) + 180) % 180);
      if (modX < 22 || modX > 158 || modZ < 22 || modZ > 158) continue;

      const w = 16 + ((idx * 7) % 10);
      const d = 16 + ((idx * 11) % 10);
      // Skip around Dictator Palace (3750, 0) & Base (3780, -980)
      let blocked = false;
      for (const f of facilities) {
        const px = f.kind === 'dictator_base' ? 450 : 88;
        const pz = f.kind === 'dictator_base' ? 305 : 88;
        if (Math.abs(gx - f.x) < px + w / 2 && Math.abs(gz - f.z) < pz + d / 2) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const distPalace = Math.hypot(gx - 3750, gz);
      const h = distPalace < 320 ? 45 + ((idx * 29) % 58) : 22 + ((idx * 17) % 44);
      const archIdx = idx % archetypes.length;
      archetypes[archIdx].placements.push({ x: gx, z: gz, w, h, d });

      const gy = getTerrainHeight(gx, gz);
      colliders.push({
        id: `dict_bldg_${idx}`,
        minX: gx - w / 2,
        maxX: gx + w / 2,
        minZ: gz - d / 2,
        maxZ: gz + d / 2,
        height: gy + h,
        source: 'facility',
      });
    }
  }

  const materials: THREE.MeshStandardMaterial[] = [];
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const dummy = new THREE.Object3D();

  for (const arch of archetypes) {
    if (arch.placements.length === 0) continue;
    const mat = new THREE.MeshStandardMaterial({
      map: arch.mapPair.map,
      emissiveMap: arch.mapPair.emissiveMap,
      roughnessMap: arch.mapPair.roughnessMap,
      emissive: new THREE.Color(arch.emissiveColor),
      emissiveIntensity: 0.28,
      roughness: 1.0,
      metalness: arch.metalness,
    });
    materials.push(mat);

    const inst = new THREE.InstancedMesh(unitBox, mat, arch.placements.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    arch.placements.forEach((p, i) => {
      const groundY = getTerrainHeight(p.x, p.z);
      dummy.position.set(p.x, groundY + p.h / 2 - 1.5, p.z);
      dummy.scale.set(p.w, p.h + 3, p.d);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.computeBoundingSphere();
    group.add(inst);
  }

  return { group, colliders, materials };
}

/**
 * Generates the 27.6km x 27.6km (6x area) 12-nation multi-biome terrain mesh plus Archipelago Ocean & Great Lake.
 */
export function createTerrainAndOcean(): {
  terrainMesh: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  lakeMesh: THREE.Mesh;
} {
  const size = 27600;
  const segs = 250;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();

  const colorForMainlandVertex = (x: number, z: number, y: number, biome: ReturnType<typeof getBiomeAt>, out: THREE.Color) => {
    if (biome === 'desert') {
      const rocky = Math.min(1, Math.max(0, (y - 9) / 10));
      out.setHex(0xd99b52).lerp(new THREE.Color(0x9a4c28), rocky * 0.75);
    } else if (biome === 'island') {
      if (y < 1.3) out.setHex(0xe7c68b);
      else out.setHex(0x1f6b36).lerp(new THREE.Color(0x14532d), Math.min(1, y / 22));
    } else if (biome === 'ocean') {
      out.setHex(0x0f3b4c);
    } else if (biome === 'beach') {
      out.setHex(0xe7c68b);
    } else if (biome === 'airbase') {
      out.setHex(0x3f4756);
    } else if (biome === 'dictatorship') {
      out.setHex(0x27272a).lerp(new THREE.Color(0x78350f), Math.min(1, y / 10) * 0.5);
    } else if (biome === 'dictator_base') {
      out.setHex(0x2e2a36);
    } else if (biome === 'dictator_forest') {
      out.setHex(0x166534).lerp(new THREE.Color(0x14532d), Math.min(1, y / 14));
    } else if (biome === 'dictator_lake') {
      out.setHex(0x0c4a6e);
    } else {
      const slopeShade = Math.min(1, y / 14);
      out.setHex(0x334155).lerp(new THREE.Color(0x365344), slopeShade * 0.45);
    }
  };

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    let y = getAnalyticalTerrainHeight(x, z);

    const biome = getBiomeAt(x, z);
    const reg = findRegionalNationAt(x, z);
    const inMainlandPatch =
      Math.abs(z) <= 1920 && ((x >= -3040 && x <= 1360) || (x >= 2840 && x <= 5480));
    if (reg) {
      const distR = Math.hypot(x - reg.centerX, z - reg.centerZ);
      const coastR = getRegionalCoastRadius(Math.atan2(z - reg.centerZ, x - reg.centerX), reg);
      // Sink coarse global grid deep beneath the 140x140 high-resolution regional terrain mesh to prevent z-fighting
      if (distR < coastR + 60) {
        y -= 4.5;
      }
      cTmp.setHex(0x0f3b4c);
    } else if (inMainlandPatch || biome === 'island') {
      // Sink coarse outer grid beneath high-resolution mainland patches & radial island discs
      y -= 4.2;
      cTmp.setHex(0x0f3b4c);
    } else {
      colorForMainlandVertex(x, z, y, biome, cTmp);
    }

    posAttr.setY(i, y);
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;

  // High-resolution (~24m cell) heightfield terrain patches for Tsukuba/Desert & Arcadia/Forest
  // registered into rules.ts so physics ground matches rendered triangle faces 1:1
  const buildMainlandPatch = (
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    segsX: number,
    segsZ: number,
  ) => {
    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const pGeo = new THREE.PlaneGeometry(spanX, spanZ, segsX, segsZ);
    pGeo.rotateX(-Math.PI / 2);
    const pPos = pGeo.getAttribute('position') as THREE.BufferAttribute;
    const pCols = new Float32Array(pPos.count * 3);
    const heights = new Float32Array(pPos.count);

    for (let i = 0; i < pPos.count; i++) {
      const wx = pPos.getX(i) + cx;
      const wz = pPos.getZ(i) + cz;
      const wy = getAnalyticalTerrainHeight(wx, wz);
      heights[i] = wy;
      pPos.setY(i, wy);
      colorForMainlandVertex(wx, wz, wy, getBiomeAt(wx, wz), cTmp);
      pCols[i * 3] = cTmp.r;
      pCols[i * 3 + 1] = cTmp.g;
      pCols[i * 3 + 2] = cTmp.b;
    }
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCols, 3));
    pGeo.computeVertexNormals();

    registerTerrainPatch({
      id,
      minX,
      maxX,
      minZ,
      maxZ,
      segsX,
      segsZ,
      heights,
      priority: 1,
    });

    const pMesh = new THREE.Mesh(pGeo, terrainMat);
    pMesh.position.set(cx, 0, cz);
    pMesh.receiveShadow = true;
    terrainMesh.add(pMesh);
  };

  buildMainlandPatch('main_tsukuba_desert', -3020, 1340, -1900, 1900, 180, 160);
  buildMainlandPatch('main_arcadia_forest', 2860, 5460, -1900, 1900, 110, 160);

  // Tileable procedural water wave bump map for sunlit ocean specular shimmer
  const waveCanvas = document.createElement('canvas');
  waveCanvas.width = 256;
  waveCanvas.height = 256;
  const wCtx = waveCanvas.getContext('2d')!;
  wCtx.fillStyle = '#808080';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const wx = (i * 73) % 256;
    const wy = (i * 139) % 256;
    const len = 14 + (i % 18);
    wCtx.strokeStyle = i % 2 === 0 ? 'rgba(235,235,235,0.45)' : 'rgba(40,40,40,0.42)';
    wCtx.lineWidth = 2;
    wCtx.beginPath();
    wCtx.moveTo(wx, wy);
    wCtx.quadraticCurveTo(wx + len * 0.5, wy + ((i % 5) - 2) * 3, wx + len, wy);
    wCtx.stroke();
  }
  const waveBump = new THREE.CanvasTexture(waveCanvas);
  waveBump.wrapS = THREE.RepeatWrapping;
  waveBump.wrapT = THREE.RepeatWrapping;
  waveBump.repeat.set(140, 140);

  // Vast archipelago sea spanning entire 27.6km world at y = -0.18 (strictly below flat city pads at y >= 0)
  const oceanGeo = new THREE.PlaneGeometry(size, size, 48, 48);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.14,
    bumpMap: waveBump,
    bumpScale: 0.42,
    roughness: 0.14,
    metalness: 0.62,
    transparent: true,
    opacity: 0.86,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.set(0, -0.18, 0);

  // Great Lake in Dictatorship Backland Forest
  const lakeGeo = new THREE.CircleGeometry(GREAT_LAKE.radius + 10, 48);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeMesh = new THREE.Mesh(lakeGeo, oceanMat);
  lakeMesh.position.set(GREAT_LAKE.x, -0.05, GREAT_LAKE.z);

  return { terrainMesh, oceanMesh, lakeMesh };
}

/**
 * Creates a sloped road ribbon draped across getTerrainHeight(x, z), automatically bridging across rivers & canals with piers.
 */
export function createDrapedRoadStrip(
  axis: 'x' | 'z',
  fixedCoord: number,
  startCoord: number,
  endCoord: number,
  width: number,
  roadTex: THREE.CanvasTexture,
): THREE.Mesh {
  const length = Math.abs(endCoord - startCoord);
  const segsAlong = Math.max(24, Math.round(length / 12));
  const geo = new THREE.PlaneGeometry(width, length, 2, segsAlong);
  geo.rotateX(-Math.PI / 2);
  if (axis === 'x') geo.rotateY(Math.PI / 2);

  const centerCoord = (startCoord + endCoord) / 2;
  const offsetX = axis === 'x' ? centerCoord : fixedCoord;
  const offsetZ = axis === 'x' ? fixedCoord : centerCoord;

  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const waterBridgeSamples: { lx: number; lz: number }[] = [];
  for (let i = 0; i < posAttr.count; i++) {
    const lx = posAttr.getX(i);
    const lz = posAttr.getZ(i);
    const wx = lx + offsetX;
    const wz = lz + offsetZ;
    const h = getTerrainHeight(wx, wz);
    if (h < -0.22) {
      posAttr.setY(i, 2.55);
      if (Math.abs(axis === 'x' ? lz : lx) < 1.5) {
        waterBridgeSamples.push({ lx, lz });
      }
    } else {
      posAttr.setY(i, h + 0.08);
    }
  }
  geo.computeVertexNormals();

  const texClone = roadTex.clone();
  texClone.needsUpdate = true;
  texClone.repeat.set(1, length / 24);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: texClone, roughness: 0.82, metalness: 0.05 }),
  );
  mesh.position.set(offsetX, 0, offsetZ);
  mesh.receiveShadow = true;

  // Add concrete bridge piers & side guardrails under spans that cross urban canals/rivers
  if (waterBridgeSamples.length > 0) {
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55 });
    const step = Math.max(1, Math.floor(waterBridgeSamples.length / 4));
    for (let k = 0; k < waterBridgeSamples.length; k += step) {
      const pt = waterBridgeSamples[k];
      const pier = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 5.0, 2.6), pierMat);
      if (axis === 'x') pier.rotation.y = Math.PI / 2;
      pier.position.set(pt.lx, 0, pt.lz);
      mesh.add(pier);

      for (const side of [-1, 1]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 28), railMat);
        if (axis === 'x') {
          curb.rotation.y = Math.PI / 2;
          curb.position.set(pt.lx, 2.95, pt.lz + side * (width / 2 - 0.35));
        } else {
          curb.position.set(pt.lx + side * (width / 2 - 0.35), 2.95, pt.lz);
        }
        mesh.add(curb);
      }
    }
  }
  return mesh;
}

/**
 * Populates high-density biome structures outside the urban core:
 * - Rocky Desert: Sandstone Mesas, Giant Boulders (岩場 with colliders), & Cacti
 * - 3 Uninhabited Islands: Dense Forests (Pines & Palms), Island Rocks, & Coastal Lighthouses
 * - Outer Tsukuba Sloped Hills: Additional suburban blocks & roadside trees
 */
export function createBiomeDenseStructures(): {
  group: THREE.Group;
  colliders: BuildingCollider[];
} {
  const group = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  // 1. Desert Rocky Mesas & Boulders (岩場) + Cacti (x in -2880..-1135)
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8c4a27, roughness: 0.92, metalness: 0.04 });
  const mesaGeo = new THREE.CylinderGeometry(0.62, 1.0, 1, 7);
  const boulderGeo = new THREE.DodecahedronGeometry(1, 0);

  const mesaPlacements: { x: number; y: number; z: number; rx: number; h: number; rz: number }[] = [];
  const boulderPlacements: { x: number; y: number; z: number; s: number }[] = [];
  const cactiPlacements: { x: number; y: number; z: number; s: number }[] = [];

  for (let i = 0; i < 420; i++) {
    const rx = -1145 - ((i * 197) % 1720);
    const rz = -2350 + ((i * 389) % 4700);
    // Keep main desert highway z = 0 clear
    if (Math.abs(rz) < 22) continue;

    const gy = getTerrainHeight(rx, rz);
    if (i % 5 === 0 && mesaPlacements.length < 75) {
      const rad = 14 + (i % 18);
      const h = 16 + (i % 26);
      mesaPlacements.push({ x: rx, y: gy, z: rz, rx: rad, h, rz: rad * (0.8 + (i % 3) * 0.2) });
      colliders.push({
        id: `desert_mesa_${i}`,
        minX: rx - rad * 0.85,
        maxX: rx + rad * 0.85,
        minZ: rz - rad * 0.85,
        maxZ: rz + rad * 0.85,
        height: gy + h,
        source: 'facility',
      });
    } else if (boulderPlacements.length < 180) {
      const s = 3.2 + (i % 7) * 1.1;
      boulderPlacements.push({ x: rx, y: gy, z: rz, s });
      colliders.push({
        id: `desert_rock_${i}`,
        minX: rx - s * 0.85,
        maxX: rx + s * 0.85,
        minZ: rz - s * 0.85,
        maxZ: rz + s * 0.85,
        height: gy + s,
        source: 'facility',
      });
    }
  }

  for (let i = 0; i < 190; i++) {
    const cx = -1130 - ((i * 151) % 1700);
    const cz = -2200 + ((i * 271) % 4400);
    if (Math.abs(cz) < 18) continue;
    cactiPlacements.push({ x: cx, y: getTerrainHeight(cx, cz), z: cz, s: 0.85 + (i % 4) * 0.25 });
  }

  if (mesaPlacements.length > 0) {
    const mesaInst = new THREE.InstancedMesh(mesaGeo, rockMat, mesaPlacements.length);
    mesaInst.castShadow = true;
    mesaInst.receiveShadow = true;
    mesaPlacements.forEach((m, idx) => {
      dummy.position.set(m.x, m.y + m.h / 2 - 2, m.z);
      dummy.scale.set(m.rx, m.h + 4, m.rz);
      dummy.rotation.set(0, (idx * 0.7) % Math.PI, 0);
      dummy.updateMatrix();
      mesaInst.setMatrixAt(idx, dummy.matrix);
      colorTmp.setHex(0x9a4d26).offsetHSL(0, 0, ((idx % 5) - 2) * 0.03);
      mesaInst.setColorAt(idx, colorTmp);
    });
    mesaInst.computeBoundingSphere();
    group.add(mesaInst);
  }

  if (boulderPlacements.length > 0) {
    const bInst = new THREE.InstancedMesh(boulderGeo, rockMat, boulderPlacements.length);
    bInst.castShadow = true;
    bInst.receiveShadow = true;
    boulderPlacements.forEach((b, idx) => {
      dummy.position.set(b.x, b.y + b.s * 0.4, b.z);
      dummy.scale.set(b.s, b.s * 0.75, b.s * 0.9);
      dummy.rotation.set(idx * 0.5, idx * 1.1, 0);
      dummy.updateMatrix();
      bInst.setMatrixAt(idx, dummy.matrix);
      colorTmp.setHex(0xa8643a).offsetHSL(0, 0, ((idx % 4) - 1.5) * 0.035);
      bInst.setColorAt(idx, colorTmp);
    });
    bInst.computeBoundingSphere();
    group.add(bInst);
  }

  if (cactiPlacements.length > 0) {
    const cactusGeo = new THREE.CylinderGeometry(0.32, 0.38, 4.2, 7);
    cactusGeo.translate(0, 2.1, 0);
    const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3f7a2c, roughness: 0.85 });
    const cInst = new THREE.InstancedMesh(cactusGeo, cactusMat, cactiPlacements.length);
    cactiPlacements.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.scale.set(c.s, c.s, c.s);
      dummy.rotation.set(0, idx, 0);
      dummy.updateMatrix();
      cInst.setMatrixAt(idx, dummy.matrix);
    });
    cInst.computeBoundingSphere();
    group.add(cInst);
  }

  // 2. Oceanic Islands (18 Islands): High-res Smooth Island Terrain Discs, Forests, Lighthouses & Aircraft Refueling Stands
  const treeSpots: { x: number; y: number; z: number; s: number }[] = [];
  const islandRocks: { x: number; y: number; z: number; s: number }[] = [];

  const padMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.08 });
  const padTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.35,
    roughness: 0.5,
  });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.25 });
  const tankBandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4, metalness: 0.2 });

  for (let islIdx = 0; islIdx < ISLANDS.length; islIdx++) {
    const isl = ISLANDS[islIdx];

    // High-resolution local radial disc mesh sampled from getTerrainHeight so every island (170..270m) has crisp sandy beaches & hills
    const radialSegs = 40;
    const ringSegs = 20;
    const maxDiscR = isl.radius + 36;
    const positions: number[] = [];
    const vertColors: number[] = [];
    const indices: number[] = [];

    // Center vertex
    const cy = getTerrainHeight(isl.x, isl.z) + 0.06;
    positions.push(isl.x, cy, isl.z);
    colorTmp.setHex(0x1f6b36);
    vertColors.push(colorTmp.r, colorTmp.g, colorTmp.b);

    for (let r = 1; r <= ringSegs; r++) {
      const rr = (r / ringSegs) * maxDiscR;
      for (let a = 0; a < radialSegs; a++) {
        const ang = (a / radialSegs) * Math.PI * 2;
        const wx = isl.x + Math.cos(ang) * rr;
        const wz = isl.z + Math.sin(ang) * rr;
        const wy = getTerrainHeight(wx, wz) + 0.06;
        positions.push(wx, wy, wz);
        if (wy < 1.35) {
          colorTmp.setHex(0xe7c68b);
        } else if (Math.hypot(wx - isl.fuelPadX, wz - isl.fuelPadZ) < 28) {
          colorTmp.setHex(0x475569);
        } else {
          colorTmp.setHex(0x1f6b36).lerp(new THREE.Color(0x14532d), Math.min(1, wy / 22));
        }
        vertColors.push(colorTmp.r, colorTmp.g, colorTmp.b);
      }
    }

    for (let a = 0; a < radialSegs; a++) {
      const nextA = (a + 1) % radialSegs;
      indices.push(0, 1 + nextA, 1 + a);
    }
    for (let r = 1; r < ringSegs; r++) {
      const rowA = 1 + (r - 1) * radialSegs;
      const rowB = 1 + r * radialSegs;
      for (let a = 0; a < radialSegs; a++) {
        const nextA = (a + 1) % radialSegs;
        indices.push(rowA + a, rowA + nextA, rowB + nextA);
        indices.push(rowA + a, rowB + nextA, rowB + a);
      }
    }

    const discGeo = new THREE.BufferGeometry();
    discGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    discGeo.setAttribute('color', new THREE.Float32BufferAttribute(vertColors, 3));
    discGeo.setIndex(indices);
    discGeo.computeVertexNormals();
    const discMesh = new THREE.Mesh(
      discGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.03 }),
    );
    discMesh.receiveShadow = true;
    group.add(discMesh);

    const targetTrees =
      islIdx === 0 ? 150 : islIdx === 1 ? 85 : islIdx === 2 ? 48 : isl.sizeClass === 'large' ? 55 : 36;
    let placedTrees = 0;
    for (let i = 0; i < targetTrees * 3 && placedTrees < targetTrees; i++) {
      const ang = (i * 2.39996 + isl.radius) % (Math.PI * 2);
      const rad = isl.radius * (0.06 + ((i * 0.618) % 0.84));
      const tx = isl.x + Math.cos(ang) * rad;
      const tz = isl.z + Math.sin(ang) * rad;
      // Keep Aircraft Refueling Pad & approach lane completely clear of trees/rocks!
      if (Math.hypot(tx - isl.fuelPadX, tz - isl.fuelPadZ) < 38) continue;
      const ty = getTerrainHeight(tx, tz);
      if (ty < 1.3) continue;
      if (i % 8 === 0) {
        const s = 2.2 + (i % 4) * 0.75;
        islandRocks.push({ x: tx, y: ty, z: tz, s });
        colliders.push({
          id: `isl_rock_${isl.id}_${i}`,
          minX: tx - s * 0.7,
          maxX: tx + s * 0.7,
          minZ: tz - s * 0.7,
          maxZ: tz + s * 0.7,
          height: ty + s,
          source: 'facility',
        });
      } else {
        treeSpots.push({ x: tx, y: ty, z: tz, s: 1.0 + (i % 5) * 0.22 });
        placedTrees++;
      }
    }

    // Coastal Lighthouse / Watchtower Beacon on each island peak
    const peakY = getTerrainHeight(isl.x, isl.z);
    const towerH = isl.sizeClass === 'large' ? 18 : isl.sizeClass === 'medium' ? 14 : 10;
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 2.8, towerH, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }),
    );
    tower.position.set(isl.x, peakY + towerH / 2 - 1, isl.z);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xfbbf24,
        emissiveIntensity: 1.9,
      }),
    );
    beacon.position.set(isl.x, peakY + towerH - 0.5, isl.z);
    group.add(tower, beacon);
    colliders.push({
      id: `isl_tower_${isl.id}`,
      minX: isl.x - 2.6,
      maxX: isl.x + 2.6,
      minZ: isl.z - 2.6,
      maxZ: isl.z + 2.6,
      height: peakY + towerH,
      source: 'facility',
    });

    // Aircraft Landing Pad & Aviation Refueling Stand (飛行機 給油スタンド) on EVERY island!
    const fuelGroup = new THREE.Group();
    const padW = isl.sizeClass === 'small' ? 32 : 42;
    const padD = isl.sizeClass === 'small' ? 24 : 30;
    fuelGroup.position.set(isl.fuelPadX, isl.fuelPadElevation + 0.08, isl.fuelPadZ);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(padW, 0.35, padD), padMat);
    apron.position.set(0, 0.1, 0);
    apron.receiveShadow = true;
    fuelGroup.add(apron);

    // Bright yellow H / Runway apron markings so pilots spot fuel pads from the air
    const hBarLeft = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 10), padTrimMat);
    hBarLeft.position.set(-4.5, 0.31, 0);
    const hBarRight = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 10), padTrimMat);
    hBarRight.position.set(4.5, 0.31, 0);
    const hCross = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.06, 1.4), padTrimMat);
    hCross.position.set(0, 0.31, 0);
    const edgeN = new THREE.Mesh(new THREE.BoxGeometry(padW - 2, 0.06, 0.7), padTrimMat);
    edgeN.position.set(0, 0.31, -padD / 2 + 1.2);
    const edgeS = new THREE.Mesh(new THREE.BoxGeometry(padW - 2, 0.06, 0.7), padTrimMat);
    edgeS.position.set(0, 0.31, padD / 2 - 1.2);
    fuelGroup.add(hBarLeft, hBarRight, hCross, edgeN, edgeS);

    // Skip duplicate canopy kiosk on large island where FACILITIES 'island_gas_station' already stands, but keep tanks + aviation sign!
    const tankZ = -padD / 2 + 3.2;
    for (const tx of [-9, 0]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 5.2, 12), tankMat);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(tx, 1.7, tankZ);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.56, 1.6, 12), tankBandMat);
      band.rotation.z = Math.PI / 2;
      band.position.set(tx, 1.7, tankZ);
      fuelGroup.add(tank, band);
    }

    const pumpGantry = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.8, 5.5), canopyMat);
    pumpGantry.position.set(9.5, 5.2, tankZ);
    const pumpSign = createSignboardMesh(
      '飛行機 給油スタンド JET-A1',
      '#0f172a',
      '#38bdf8',
      '#facc15',
      15.5,
      3.4,
    );
    pumpSign.position.set(0, 7.6, tankZ + 0.5);
    fuelGroup.add(pumpGantry, pumpSign);

    for (const px of [5.8, 13.2]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 5.0, 8), tankBandMat);
      pillar.position.set(px, 2.5, tankZ);
      fuelGroup.add(pillar);
    }

    // Glowing cyan/amber beacon pole for high-speed aerial navigation
    const windPole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.5, 8), tankBandMat);
    windPole.position.set(-padW / 2 + 2.5, 4.25, tankZ);
    const padLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 2.0,
      }),
    );
    padLight.position.set(-padW / 2 + 2.5, 8.8, tankZ);
    fuelGroup.add(windPole, padLight);

    group.add(fuelGroup);
    colliders.push({
      id: `isl_fuel_tanks_${isl.id}`,
      minX: isl.fuelPadX - 13,
      maxX: isl.fuelPadX + 14,
      minZ: isl.fuelPadZ + tankZ - 2.6,
      maxZ: isl.fuelPadZ + tankZ + 2.6,
      height: isl.fuelPadElevation + 7.5,
      source: 'facility',
    });
  }

  // Dictatorship Backland Forest Trees around Great Lake (x = 4320..5290)
  let forestTrees = 0;
  for (let i = 0; i < 650 && forestTrees < 440; i++) {
    const fx = 4320 + ((i * 199) % 960);
    const fz = -1380 + ((i * 353) % 2760);
    if (Math.hypot(fx - GREAT_LAKE.x, fz - GREAT_LAKE.z) < GREAT_LAKE.radius + 24) continue;
    const fy = getTerrainHeight(fx, fz);
    if (fy < 0.8) continue;
    treeSpots.push({ x: fx, y: fy, z: fz, s: 1.15 + (i % 5) * 0.28 });
    forestTrees++;
  }

  if (treeSpots.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.5, 4.2, 6);
    trunkGeo.translate(0, 2.1, 0);
    const crownGeo = createClusteredTreeCrownGeometry();
    const tInst = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 }),
      treeSpots.length,
    );
    const cInst = new THREE.InstancedMesh(
      crownGeo,
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
      treeSpots.length,
    );
    treeSpots.forEach((t, idx) => {
      dummy.position.set(t.x, t.y - 0.4, t.z);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.rotation.set(0, idx, 0);
      dummy.updateMatrix();
      tInst.setMatrixAt(idx, dummy.matrix);
      cInst.setMatrixAt(idx, dummy.matrix);
      colorTmp.setHSL(0.34 + ((idx % 5) - 2) * 0.015, 0.62, 0.25 + (idx % 4) * 0.04);
      cInst.setColorAt(idx, colorTmp);
    });
    tInst.computeBoundingSphere();
    cInst.computeBoundingSphere();
    group.add(tInst, cInst);
  }

  if (islandRocks.length > 0) {
    const islRockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
    const rInst = new THREE.InstancedMesh(boulderGeo, islRockMat, islandRocks.length);
    islandRocks.forEach((r, idx) => {
      dummy.position.set(r.x, r.y + r.s * 0.35, r.z);
      dummy.scale.set(r.s, r.s * 0.7, r.s * 0.85);
      dummy.rotation.set(idx, idx * 0.5, 0);
      dummy.updateMatrix();
      rInst.setMatrixAt(idx, dummy.matrix);
    });
    rInst.computeBoundingSphere();
    group.add(rInst);
  }

  void isWaterAt;
  return { group, colliders };
}

export interface WildlifeModelRefs {
  group: THREE.Group;
  limbs: THREE.Object3D[];
}

/**
 * Builds articulated 3D wildlife models: Desert Camels, Ocean Sharks, Ocean Fish,
 * and Island Bears, Boars, Deer, Foxes, and Rabbits.
 */
export function createWildlifeModel(species: WildlifeSpecies): WildlifeModelRefs {
  const group = new THREE.Group();
  const limbs: THREE.Object3D[] = [];

  if (species === 'shark') {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.3 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.82, 3.2), skinMat);
    body.position.y = 0.05;
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.3, 6), skinMat);
    snout.rotation.x = -Math.PI / 2;
    snout.position.set(0, 0.05, -2.2);
    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.25, 2.8), bellyMat);
    belly.position.set(0, -0.32, -0.1);
    // Iconic Tall Dorsal Fin visible above water!
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.15, 4), skinMat);
    dorsal.position.set(0, 0.82, 0.1);
    dorsal.rotation.x = 0.28;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.9), skinMat);
    tail.position.set(0, 0.2, 2.0);
    group.add(body, snout, belly, dorsal, tail);
    limbs.push(tail);
    return { group, limbs };
  }

  if (species === 'fish') {
    const hues = [0xf97316, 0x38bdf8, 0xfacc15, 0xec4899];
    const col = hues[Math.floor(Math.random() * hues.length)];
    const fishMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.72), fishMat);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.38, 0.28), fishMat);
    tail.position.set(0, 0, 0.48);
    group.add(body, tail);
    limbs.push(tail);
    return { group, limbs };
  }

  if (species === 'camel') {
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 2.1), sandMat);
    body.position.y = 1.45;
    const hump1 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), sandMat);
    hump1.position.set(0, 2.1, -0.35);
    const hump2 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), sandMat);
    hump2.position.set(0, 2.1, 0.45);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.38), sandMat);
    neck.position.set(0, 2.0, -1.15);
    neck.rotation.x = 0.45;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.38, 0.65), sandMat);
    head.position.set(0, 2.55, -1.48);
    group.add(body, hump1, hump2, neck, head);

    const legGeo = new THREE.BoxGeometry(0.22, 1.1, 0.22);
    legGeo.translate(0, -0.55, 0);
    for (const [lx, lz] of [
      [-0.32, -0.78],
      [0.32, -0.78],
      [-0.32, 0.78],
      [0.32, 0.78],
    ]) {
      const leg = new THREE.Mesh(legGeo, sandMat);
      leg.position.set(lx, 1.1, lz);
      group.add(leg);
      limbs.push(leg);
    }
    return { group, limbs };
  }

  // Island land mammals: bear, boar, deer, fox, rabbit
  const colorMap: Record<string, number> = {
    bear: 0x3b2314,
    boar: 0x443227,
    deer: 0xa16227,
    fox: 0xea580c,
    rabbit: 0xf1f5f9,
  };
  const scaleMap: Record<string, number> = {
    bear: 1.35,
    boar: 0.85,
    deer: 1.0,
    fox: 0.62,
    rabbit: 0.42,
  };
  const s = scaleMap[species] ?? 1.0;
  const furMat = new THREE.MeshStandardMaterial({ color: colorMap[species] ?? 0x78350f, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.72 * s, 0.66 * s, 1.35 * s), furMat);
  body.position.y = 0.82 * s;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.48 * s, 0.44 * s, 0.56 * s), furMat);
  head.position.set(0, (species === 'deer' ? 1.48 : 0.98) * s, -0.82 * s);
  group.add(body, head);

  if (species === 'deer') {
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.24), furMat);
    neck.position.set(0, 1.18, -0.62);
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0xe7d3b0, roughness: 0.7 });
    const aL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), antlerMat);
    aL.position.set(-0.16, 1.85, -0.8);
    aL.rotation.z = 0.35;
    const aR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), antlerMat);
    aR.position.set(0.16, 1.85, -0.8);
    aR.rotation.z = -0.35;
    group.add(neck, aL, aR);
  } else if (species === 'rabbit') {
    const earL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), furMat);
    earL.position.set(-0.08, 0.68, -0.35);
    const earR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), furMat);
    earR.position.set(0.08, 0.68, -0.35);
    group.add(earL, earR);
  } else if (species === 'fox') {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.65), furMat);
    tail.position.set(0, 0.52, 0.62);
    tail.rotation.x = 0.25;
    group.add(tail);
  } else if (species === 'boar') {
    const tuskMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3 });
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.14), tuskMat);
    tL.position.set(-0.14, 0.72, -1.0);
    const tR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.14), tuskMat);
    tR.position.set(0.14, 0.72, -1.0);
    group.add(tL, tR);
  }

  const legGeo = new THREE.BoxGeometry(0.16 * s, 0.58 * s, 0.16 * s);
  legGeo.translate(0, -0.29 * s, 0);
  for (const [lx, lz] of [
    [-0.24 * s, -0.45 * s],
    [0.24 * s, -0.45 * s],
    [-0.24 * s, 0.45 * s],
    [0.24 * s, 0.45 * s],
  ]) {
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lx, 0.58 * s, lz);
    group.add(leg);
    limbs.push(leg);
  }
  return { group, limbs };
}

export interface AnimatedTrainRef {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  angle: number;
  speed: number;
}

function buildUrbanLandmarkTower(
  x: number,
  z: number,
  name: string,
  height: number,
  accentHex: number,
  towerStyle: 'eiffel' | 'pisa' | 'bigben' | 'pearl' | 'manhattan' | 'obelisk' | 'modern' = 'modern',
): { group: THREE.Group; colliders?: BuildingCollider; collider: BuildingCollider } {
  const g = new THREE.Group();
  const gy = getTerrainHeight(x, z);
  g.position.set(x, gy, z);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.65 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });

  if (towerStyle === 'eiffel') {
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x6b5b4d, roughness: 0.52, metalness: 0.58 });
    const deckTrimMat = new THREE.MeshStandardMaterial({ color: 0x927d6b, roughness: 0.48, metalness: 0.45 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.68,
      roughness: 0.25,
    });

    // 4 concrete masonry foundation piers + gracefully curved Eiffel lattice legs
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4, 5.5), deckTrimMat);
      pier.position.set(sx * 16, 2, sz * 16);
      g.add(pier);

      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 16, 3.5, sz * 16),
        new THREE.Vector3(sx * 10.5, 24, sz * 10.5),
        new THREE.Vector3(sx * 6.8, 46, sz * 6.8),
        new THREE.Vector3(sx * 4.2, 78, sz * 4.2),
        new THREE.Vector3(sx * 1.9, 118, sz * 1.9),
      ]);
      const legMesh = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 14, 1.55, 6, false), ironMat);
      g.add(legMesh);
    }

    // 4 iconic decorative arches under the 1st viewing deck
    for (let a = 0; a < 4; a++) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.85, 6, 14, Math.PI), ironMat);
      const ang = (a * Math.PI) / 2;
      arch.position.set(Math.sin(ang) * 11.2, 16, Math.cos(ang) * 11.2);
      arch.rotation.y = ang;
      g.add(arch);
    }

    // 1st, 2nd, and 3rd observation decks with perimeter railings
    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(20, 2.8, 20), deckTrimMat);
    deck1.position.y = 38;
    const deck1Rail = new THREE.Mesh(new THREE.BoxGeometry(21.2, 1.1, 21.2), goldMat);
    deck1Rail.position.y = 39.8;

    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(12.5, 2.6, 12.5), deckTrimMat);
    deck2.position.y = 76;
    const deck2Rail = new THREE.Mesh(new THREE.BoxGeometry(13.4, 1.0, 13.4), goldMat);
    deck2Rail.position.y = 77.6;

    const upperLattice = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.4, 52, 4, 1, true), ironMat);
    upperLattice.rotation.y = Math.PI / 4;
    upperLattice.position.y = 104;

    const deck3 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.2, 6.8), deckTrimMat);
    deck3.position.y = 131;
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.4, 8, 8), goldMat);
    lantern.position.y = 136;
    const topSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.9, 26, 6), ironMat);
    topSpire.position.y = 152;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 10), goldMat);
    beacon.position.y = 165;
    g.add(deck1, deck1Rail, deck2, deck2Rail, upperLattice, deck3, lantern, topSpire, beacon);
  } else if (towerStyle === 'pisa') {
    const leanPivot = new THREE.Group();
    leanPivot.rotation.z = 0.088; // Authentic ~5-degree Pisa tilt
    const marbleWhite = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.48 });
    const marbleCream = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.56 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x78350f, metalness: 0.72, roughness: 0.35 });

    // Ground blind-arcade plinth drum + engaged half-columns
    const baseCyl = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 12.4, 15, 20), marbleWhite);
    baseCyl.position.y = 7.5;
    leanPivot.add(baseCyl);

    // 6 open colonnaded gallery tiers around a recessed inner stone core!
    const colGeo = new THREE.CylinderGeometry(0.42, 0.48, 10.6, 7);
    const colInst = new THREE.InstancedMesh(colGeo, marbleWhite, 6 * 12);
    const colDummy = new THREE.Object3D();
    let ci = 0;

    for (let t = 0; t < 6; t++) {
      const yBase = 15 + t * 14.2;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(8.9, 9.1, 12.6, 18), marbleCream);
      core.position.y = yBase + 6.3;
      const cornice = new THREE.Mesh(new THREE.CylinderGeometry(11.3, 11.1, 1.8, 20), marbleWhite);
      cornice.position.y = yBase + 13.3;
      leanPivot.add(core, cornice);

      for (let k = 0; k < 12; k++) {
        const ang = (k / 12) * Math.PI * 2;
        colDummy.position.set(Math.cos(ang) * 10.35, yBase + 6.4, Math.sin(ang) * 10.35);
        colDummy.updateMatrix();
        colInst.setMatrixAt(ci++, colDummy.matrix);
      }
    }
    colInst.computeBoundingSphere();
    leanPivot.add(colInst);

    // Narrower open-columned belfry chamber at the summit with central bronze bell
    const belfryCore = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.5, 11, 14), marbleCream);
    belfryCore.position.y = 106;
    const belfryCap = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.4, 1.8, 16), marbleWhite);
    belfryCap.position.y = 112.2;
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.9, 2.8, 10), bronzeMat);
    bell.position.y = 107;
    leanPivot.add(belfryCore, belfryCap, bell);
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2;
      const bCol = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 10.5, 7), marbleWhite);
      bCol.position.set(Math.cos(ang) * 7.6, 106.2, Math.sin(ang) * 7.6);
      leanPivot.add(bCol);
    }
    g.add(leanPivot);
  } else if (towerStyle === 'bigben') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.72 });
    const trimStoneMat = new THREE.MeshStandardMaterial({ color: 0xb8a88a, roughness: 0.78 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.25 });
    const darkHandMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });
    const clockMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.85,
      roughness: 0.22,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.4,
      metalness: 0.75,
      roughness: 0.25,
    });

    // Main stone shaft + 4 Gothic corner buttresses
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(13.6, 94, 13.6), stoneMat);
    shaft.position.y = 47;
    g.add(shaft);
    for (const [bx, bz] of [
      [-6.8, -6.8],
      [6.8, -6.8],
      [-6.8, 6.8],
      [6.8, 6.8],
    ]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(2.2, 98, 2.2), trimStoneMat);
      rib.position.set(bx, 49, bz);
      g.add(rib);
    }

    const collar = new THREE.Mesh(new THREE.BoxGeometry(16.6, 3.4, 16.6), trimStoneMat);
    collar.position.y = 95.5;
    const belfryHead = new THREE.Mesh(new THREE.BoxGeometry(16.2, 18.5, 16.2), stoneMat);
    belfryHead.position.y = 106;
    g.add(collar, belfryHead);

    // 4 Illuminated Clock Dials with gilded frames and clock hands
    for (const [fx, fz, ry] of [
      [0, 8.3, 0],
      [0, -8.3, Math.PI],
      [8.3, 0, Math.PI / 2],
      [-8.3, 0, -Math.PI / 2],
    ]) {
      const dialGroup = new THREE.Group();
      dialGroup.position.set(fx, 106, fz);
      dialGroup.rotation.y = ry;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(11.6, 11.6, 0.7), goldMat);
      const face = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.9, 0.9, 18), clockMat);
      face.rotation.x = Math.PI / 2;
      const handMin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.8, 0.35), darkHandMat);
      handMin.position.set(0, 1.5, 0.55);
      const handHr = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.35), darkHandMat);
      handHr.position.set(1.0, 0, 0.55);
      dialGroup.add(frame, face, handMin, handHr);
      g.add(dialGroup);
    }

    // Lantern stage + steeply pitched Gothic slate roof + 4 corner pinnacles
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(11.5, 10, 11.5), trimStoneMat);
    lantern.position.y = 120;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(9.6, 32, 4), slateMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 141;
    for (const [px, pz] of [
      [-6.8, -6.8],
      [6.8, -6.8],
      [-6.8, 6.8],
      [6.8, 6.8],
    ]) {
      const pin = new THREE.Mesh(new THREE.ConeGeometry(1.3, 9, 4), goldMat);
      pin.position.set(px, 120, pz);
      g.add(pin);
    }
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.85, 11, 8), goldMat);
    finial.position.y = 160;
    g.add(lantern, roof, finial);
  } else if (towerStyle === 'pearl') {
    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.4,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(14, 19, 12, 12), steelMat);
    base.position.y = 6;
    // Iconic 3 slanted concrete/steel tripod legs supporting the lower pearl sphere
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2;
      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(ang) * 24, 2, Math.sin(ang) * 24),
        new THREE.Vector3(Math.cos(ang) * 8, 52, Math.sin(ang) * 8),
      ]);
      const leg = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 8, 2.1, 7, false), steelMat);
      g.add(leg);
    }
    // 3 vertical structural elevator tubes
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + Math.PI / 3;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.2, 120, 8), steelMat);
      shaft.position.set(Math.cos(ang) * 4.5, 68, Math.sin(ang) * 4.5);
      g.add(shaft);
    }
    const lowerSphere = new THREE.Mesh(new THREE.SphereGeometry(16, 18, 16), pearlMat);
    lowerSphere.position.y = 52;
    const upperSphere = new THREE.Mesh(new THREE.SphereGeometry(11.5, 16, 14), pearlMat);
    upperSphere.position.y = 108;
    const topPod = new THREE.Mesh(new THREE.SphereGeometry(5.2, 12, 12), glowMat);
    topPod.position.y = 136;
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, 38, 8), glowMat);
    antenna.position.y = 158;
    g.add(base, lowerSphere, upperSphere, topPod, antenna);
  } else if (towerStyle === 'manhattan') {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.72,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 });
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(28, 16, 28), frameMat);
    lobby.position.y = 8;
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(24, 54, 24), glassMat);
    tier1.position.y = 43;
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(17.5, 48, 17.5), glassMat);
    tier2.position.y = 94;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 9.5, 22, 8), glassMat);
    crown.rotation.y = Math.PI / 8;
    crown.position.y = 129;
    const obsRing = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 2.5, 12), glowMat);
    obsRing.position.y = 140;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.4, 38, 8), glowMat);
    spire.position.y = 160;
    g.add(lobby, tier1, tier2, crown, obsRing, spire);
  } else if (towerStyle === 'obelisk') {
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.72 });
    const goldTipMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      metalness: 0.75,
      roughness: 0.25,
    });
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(20, 6, 20), sandMat);
    step1.position.y = 3;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(14, 10, 14), sandMat);
    plinth.position.y = 11;
    const obShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 5.8, height * 0.74, 4), sandMat);
    obShaft.rotation.y = Math.PI / 4;
    obShaft.position.y = 16 + height * 0.37;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.9, 12, 4), goldTipMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 16 + height * 0.74 + 6;
    g.add(step1, plinth, obShaft, cap);
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(16, 14, 16), steelMat);
    base.position.y = 7;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6.2, height * 0.72, 8), steelMat);
    shaft.position.y = 14 + height * 0.36;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 9.5, 7, 12), glowMat);
    deck.position.y = 14 + height * 0.66;
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.1, height * 0.28, 8), glowMat);
    antenna.position.y = 14 + height * 0.82;
    g.add(base, shaft, deck, antenna);
  }

  const sign = createSignboardMesh(name, '#0f172a', '#f8fafc', `#${accentHex.toString(16).padStart(6, '0')}`, 22, 4.4);
  sign.position.set(0, 16, 15);
  g.add(sign);

  return {
    group: g,
    collider: {
      id: `tower_${name}_${x}_${z}`,
      minX: x - 11,
      maxX: x + 11,
      minZ: z - 11,
      maxZ: z + 11,
      height: gy + height,
      source: 'facility',
    },
  };
}

function buildCityComplexDistrictFeatures(
  centerX: number,
  centerZ: number,
  cityLabel: string,
  accentHex: number,
  highwayName: string,
  trainName: string,
  trainColorHex: number,
  isHistoricShrine: boolean,
): { group: THREE.Group; colliders: BuildingCollider[]; train: AnimatedTrainRef } {
  const group = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const accentStr = `#${accentHex.toString(16).padStart(6, '0')}`;

  // 1. Shopping Street / Commercial Arcade (店)
  const shopColors = [0xf97316, 0x0ea5e9, 0xec4899, 0x10b981];
  for (let s = 0; s < 4; s++) {
    const sx = centerX - 115 + s * 34;
    const sz = centerZ + 88;
    const gy = getTerrainHeight(sx, sz);
    const sg = new THREE.Group();
    sg.position.set(sx, gy, sz);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(22, 10, 14),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 }),
    );
    body.position.y = 5;
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(23, 1.1, 4.5),
      new THREE.MeshStandardMaterial({ color: shopColors[s], roughness: 0.4 }),
    );
    awning.position.set(0, 4.2, -8.2);
    const shopSign = createSignboardMesh(
      s === 0 ? `${cityLabel} マーケット` : s === 1 ? `${cityLabel} デパート` : s === 2 ? 'カフェ＆ベーカリー' : 'ブティック・市場',
      '#0f172a',
      '#fde047',
      accentStr,
      14,
      2.6,
    );
    shopSign.position.set(0, 8.2, -7.2);
    sg.add(body, awning, shopSign);
    group.add(sg);
    colliders.push({
      id: `shop_${cityLabel}_${s}`,
      minX: sx - 11,
      maxX: sx + 11,
      minZ: sz - 7,
      maxZ: sz + 7,
      height: gy + 10,
      source: 'facility',
    });
  }

  // 2. School Campus with Dual Wings, Clock Pediment, & Sports Ground (学校)
  const schX = centerX - 135;
  const schZ = centerZ - 95;
  const schY = getTerrainHeight(schX, schZ);
  const schG = new THREE.Group();
  schG.position.set(schX, schY, schZ);
  const schoolMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.75 });
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(46, 13, 14), schoolMat);
  mainWing.position.y = 6.5;
  const clockTower = new THREE.Mesh(
    new THREE.BoxGeometry(8, 7, 8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }),
  );
  clockTower.position.y = 16.5;
  const track = new THREE.Mesh(
    new THREE.RingGeometry(14, 19, 24),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9, side: THREE.DoubleSide }),
  );
  track.rotation.x = -Math.PI / 2;
  track.position.set(0, 0.14, 26);
  const schSign = createSignboardMesh(`${cityLabel}中央学園`, '#1e3a8a', '#ffffff', '#60a5fa', 18, 3.6);
  schSign.position.set(0, 12.2, 7.2);
  schG.add(mainWing, clockTower, track, schSign);
  group.add(schG);
  colliders.push({
    id: `school_${cityLabel}`,
    minX: schX - 23,
    maxX: schX + 23,
    minZ: schZ - 7,
    maxZ: schZ + 7,
    height: schY + 18,
    source: 'facility',
  });

  // 3. Church with Steeple & Cross (教会) + Traditional Torii/Shrine Gate if Historic City
  const chX = centerX + 135;
  const chZ = centerZ - 88;
  const chY = getTerrainHeight(chX, chZ);
  const chG = new THREE.Group();
  chG.position.set(chX, chY, chZ);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.45 });
  const nave = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 26), stoneMat);
  nave.position.y = 6;
  const steeple = new THREE.Mesh(new THREE.BoxGeometry(6.5, 22, 6.5), stoneMat);
  steeple.position.set(0, 11, -10);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(4.6, 11, 4), roofMat);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 27.5, -10);
  const crossMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.45 });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.2, 0.6), crossMat);
  crossV.position.set(0, 34.5, -10);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, 0.6), crossMat);
  crossH.position.set(0, 35.2, -10);
  const chSign = createSignboardMesh(`${cityLabel}聖堂教会`, '#1e293b', '#fef08a', '#f59e0b', 15, 3.0);
  chSign.position.set(0, 10.5, 13.2);
  chG.add(nave, steeple, spire, crossV, crossH, chSign);
  if (isHistoricShrine) {
    const toriiMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const tL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9, 8), toriiMat);
    tL.position.set(-16, 4.5, 16);
    const tR = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9, 8), toriiMat);
    tR.position.set(-8, 4.5, 16);
    const tTop = new THREE.Mesh(new THREE.BoxGeometry(11.5, 1.1, 1.2), toriiMat);
    tTop.position.set(-12, 9.2, 16);
    chG.add(tL, tR, tTop);
  }
  group.add(chG);
  colliders.push({
    id: `church_${cityLabel}`,
    minX: chX - 8,
    maxX: chX + 8,
    minZ: chZ - 13,
    maxZ: chZ + 13,
    height: chY + 22,
    source: 'facility',
  });

  // 4. Elevated Urban Expressway Viaduct (高速道路) sweeping past the city
  const hwyY = getTerrainHeight(centerX, centerZ + 175) + 12.5;
  const hwyMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 });
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(560, 1.4, 15), hwyMat);
  deck.position.set(centerX, hwyY, centerZ + 175);
  group.add(deck);
  for (let px = -240; px <= 240; px += 60) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 13.5, 4.5), pierMat);
    pier.position.set(centerX + px, hwyY - 6.8, centerZ + 175);
    group.add(pier);
  }
  const hwySign = createSignboardMesh(highwayName, '#065f46', '#ffffff', '#34d399', 22, 3.8);
  hwySign.position.set(centerX, hwyY + 4.2, centerZ + 167.5);
  group.add(hwySign);

  // 5. Elevated Railway Loop + Animated 3-Car Passenger Train (電車)
  const radiusX = 240;
  const radiusZ = 240;
  const railY = getTerrainHeight(centerX, centerZ) + 8.5;
  const railRing = new THREE.Mesh(
    new THREE.TorusGeometry(radiusX, 1.2, 6, 48),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.4 }),
  );
  railRing.rotation.x = Math.PI / 2;
  railRing.position.set(centerX, railY, centerZ);
  group.add(railRing);

  for (let p = 0; p < 12; p++) {
    const ang = (p / 12) * Math.PI * 2;
    const rx = centerX + Math.cos(ang) * radiusX;
    const rz = centerZ + Math.sin(ang) * radiusZ;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 10, 6), pierMat);
    pillar.position.set(rx, railY - 5, rz);
    group.add(pillar);
  }

  const trainGroup = new THREE.Group();
  const carBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.3,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: trainColorHex,
    emissive: trainColorHex,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  for (let c = -1; c <= 1; c++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.1, 12.5), carBodyMat);
    car.position.set(0, 1.8, c * 14);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.7, 12.6), stripeMat);
    stripe.position.set(0, 1.5, c * 14);
    trainGroup.add(car, stripe);
  }
  const trainSign = createSignboardMesh(trainName, '#0f172a', '#ffffff', `#${trainColorHex.toString(16).padStart(6, '0')}`, 10, 2.0);
  trainSign.position.set(0, 4.4, 0);
  trainGroup.add(trainSign);
  trainGroup.position.set(centerX + radiusX, railY + 0.6, centerZ);
  group.add(trainGroup);

  return {
    group,
    colliders,
    train: {
      group: trainGroup,
      centerX,
      centerZ,
      radiusX,
      radiusZ,
      angle: Math.abs(centerX * 0.01) % (Math.PI * 2),
      speed: 0.22,
    },
  };
}

/**
 * Adds complex urban landmarks (Towers, Shops, Schools, Churches, Elevated Highways, & Animated Trains)
 * to Tsukuba & Arcadia so core capitals feel alive and architecturally diverse.
 */
export function createTsukubaAndArcadiaUrbanLandmarks(): {
  group: THREE.Group;
  colliders: BuildingCollider[];
  trains: AnimatedTrainRef[];
} {
  const group = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const trains: AnimatedTrainRef[] = [];

  for (const nid of ['tsukuba', 'arcadia'] as const) {
    const def = NATION_DEFS.find((d) => d.id === nid)!;
    const tx = nid === 'tsukuba' ? -240 : 3520;
    const tz = nid === 'tsukuba' ? 85 : -110;
    const tower = buildUrbanLandmarkTower(tx, tz, def.towerName, def.towerHeight, def.colorHex, 'modern');
    group.add(tower.group);
    colliders.push(tower.collider);

    const feat = buildCityComplexDistrictFeatures(
      def.centerX,
      def.centerZ,
      def.capitalName,
      def.colorHex,
      def.highwayName,
      def.trainName,
      def.trainColorHex,
      false,
    );
    group.add(feat.group);
    colliders.push(...feat.colliders);
    trains.push(feat.train);
  }

  return { group, colliders, trains };
}

export interface EncounterArena3DRefs {
  group: THREE.Group;
  mazeNodes: Map<string, THREE.Object3D>;
  stalkerModel?: CharacterModelRefs;
  coverEnemies: Map<string, { model: CharacterModelRefs; windupRing?: THREE.Mesh }>;
  duelBossModel?: CharacterModelRefs;
  duelBossRing?: THREE.Mesh;
}

export function createEncounterArena3D(arena: ActiveArenaSim): EncounterArena3DRefs {
  const group = new THREE.Group();
  const mazeNodes = new Map<string, THREE.Object3D>();
  const coverEnemies = new Map<string, { model: CharacterModelRefs; windupRing?: THREE.Mesh }>();

  // Dedicated high-visibility indoor illumination
  const amb = new THREE.AmbientLight(0xdbeafe, 0.92);
  group.add(amb);

  if (arena.kind === 'maze_chase') {
    const isCatacomb = arena.variant === 'rome_catacomb';
    const spanX = arena.gridCols * arena.cellSize;
    const spanZ = arena.gridRows * arena.cellSize;

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(spanX + 4, spanZ + 4),
      new THREE.MeshStandardMaterial({
        color: isCatacomb ? 0x292524 : 0x1e293b,
        roughness: 0.85,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(ARENA_ORIGIN_X, 0.01, ARENA_ORIGIN_Z);
    floor.receiveShadow = true;
    group.add(floor);

    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(spanX + 4, spanZ + 4),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.95, side: THREE.DoubleSide }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(ARENA_ORIGIN_X, 5.0, ARENA_ORIGIN_Z);
    group.add(ceil);

    const wallMat = new THREE.MeshStandardMaterial({
      color: isCatacomb ? 0x57534e : 0x334155,
      roughness: 0.78,
      metalness: isCatacomb ? 0.05 : 0.25,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isCatacomb ? 0x991b1b : 0x0ea5e9,
      emissive: isCatacomb ? 0x7f1d1d : 0x0369a1,
      emissiveIntensity: 0.35,
    });

    for (const col of arena.colliders) {
      const w = col.maxX - col.minX;
      const d = col.maxZ - col.minZ;
      const h = col.height;
      const cx = (col.minX + col.maxX) / 2;
      const cz = (col.minZ + col.maxZ) / 2;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
      wall.position.set(cx, h / 2, cz);
      wall.castShadow = true;
      wall.receiveShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.24, d + 0.06), trimMat);
      band.position.set(cx, 1.85, cz);
      group.add(wall, band);
    }

    // Ceiling corridor lights so every path is clearly readable
    for (const pt of [
      { x: ARENA_ORIGIN_X - 14, z: ARENA_ORIGIN_Z - 14 },
      { x: ARENA_ORIGIN_X + 14, z: ARENA_ORIGIN_Z - 14 },
      { x: ARENA_ORIGIN_X, z: ARENA_ORIGIN_Z },
      { x: ARENA_ORIGIN_X - 14, z: ARENA_ORIGIN_Z + 14 },
      { x: ARENA_ORIGIN_X + 14, z: ARENA_ORIGIN_Z + 14 },
    ]) {
      const pl = new THREE.PointLight(isCatacomb ? 0xfbbf24 : 0x38bdf8, 1.4, 34);
      pl.position.set(pt.x, 4.3, pt.z);
      group.add(pl);
    }

    for (const node of arena.nodes) {
      const nGroup = new THREE.Group();
      nGroup.position.set(node.x, 0, node.z);
      const colHex =
        node.kind === 'keycard'
          ? 0xfacc15
          : node.kind === 'breaker'
            ? 0x38bdf8
            : node.kind === 'terminal'
              ? 0xc084fc
              : 0x22c55e;
      const mat = new THREE.MeshStandardMaterial({
        color: colHex,
        emissive: colHex,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });
      const ped = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, node.kind === 'terminal' ? 1.5 : 0.9, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }),
      );
      ped.position.y = node.kind === 'terminal' ? 0.75 : 0.45;
      const core = new THREE.Mesh(
        node.kind === 'keycard'
          ? new THREE.BoxGeometry(0.7, 0.45, 0.14)
          : new THREE.OctahedronGeometry(0.45),
        mat,
      );
      core.position.y = 1.55;
      const ringGeo = new THREE.RingGeometry(1.0, 1.35, 24);
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: colHex, side: THREE.DoubleSide }),
      );
      ring.position.y = 0.06;
      nGroup.add(ped, core, ring);
      group.add(nGroup);
      mazeNodes.set(node.id, nGroup);
    }

    const stalkerModel = createCharacterModel('dictator', 0x7f1d1d);
    stalkerModel.group.scale.set(1.32, 1.32, 1.32);
    stalkerModel.group.position.set(arena.stalker.x, 0, arena.stalker.z);
    const auraRingGeo = new THREE.RingGeometry(0.95, 1.35, 24);
    auraRingGeo.rotateX(-Math.PI / 2);
    const aura = new THREE.Mesh(
      auraRingGeo,
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
    );
    aura.position.y = 0.08;
    stalkerModel.group.add(aura);
    group.add(stalkerModel.group);

    return { group, mazeNodes, stalkerModel, coverEnemies };
  }

  if (arena.kind === 'cover_shootout') {
    const isLiberty = arena.variant === 'liberty_vault';
    const isShanghai = arena.variant === 'shanghai_core';
    const roomW = arena.halfW * 2;
    const roomD = arena.halfD * 2;
    const roomH = 10.0;

    const floorColor = isLiberty ? 0x1e293b : isShanghai ? 0x111827 : 0x1f2937;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW + 6, roomD + 6),
      new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.72, metalness: 0.12 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(ARENA_ORIGIN_X, 0.01, ARENA_ORIGIN_Z);
    floor.receiveShadow = true;
    group.add(floor);

    const gridColor = isLiberty ? 0xfbbf24 : isShanghai ? 0xf43f5e : 0x38bdf8;
    const grid = new THREE.GridHelper(Math.max(roomW, roomD), 44, gridColor, 0x334155);
    grid.position.set(ARENA_ORIGIN_X, 0.03, ARENA_ORIGIN_Z);
    group.add(grid);

    // High enclosed ceiling & structural roof trusses so hall has true indoor depth
    const ceil = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW + 6, roomD + 6),
      new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.9, side: THREE.DoubleSide }),
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(ARENA_ORIGIN_X, roomH, ARENA_ORIGIN_Z);
    group.add(ceil);

    const trussMat = new THREE.MeshStandardMaterial({
      color: isLiberty ? 0x78350f : isShanghai ? 0x312e81 : 0x334155,
      metalness: 0.55,
      roughness: 0.45,
    });
    for (let bz = -arena.halfD + 8; bz <= arena.halfD - 8; bz += 14) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(roomW + 2, 0.55, 0.8), trussMat);
      beam.position.set(ARENA_ORIGIN_X, roomH - 0.35, ARENA_ORIGIN_Z + bz);
      group.add(beam);
    }

    const wallMat = new THREE.MeshStandardMaterial({
      color: isLiberty ? 0x334155 : isShanghai ? 0x1e1b4b : 0x2b3445,
      roughness: 0.76,
    });
    const dadoMat = new THREE.MeshStandardMaterial({
      color: isLiberty ? 0xd97706 : isShanghai ? 0xe11d48 : 0x0284c7,
      emissive: isLiberty ? 0x78350f : isShanghai ? 0x881337 : 0x0369a1,
      emissiveIntensity: 0.28,
    });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78, metalness: 0.15 });
    const concreteDarkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.28 });
    const hazardMat = new THREE.MeshStandardMaterial({
      color: isShanghai ? 0xf43f5e : 0xf59e0b,
      emissive: isShanghai ? 0x9f1239 : 0x92400e,
      emissiveIntensity: 0.4,
    });
    const crateMainMat = new THREE.MeshStandardMaterial({
      color: isLiberty ? 0xb45309 : isShanghai ? 0x1e293b : 0x3f4d3b,
      roughness: 0.48,
      metalness: 0.52,
    });
    const crateTrimMat = new THREE.MeshStandardMaterial({
      color: isLiberty ? 0xfde68a : isShanghai ? 0x38bdf8 : 0x94a3b8,
      metalness: 0.7,
      roughness: 0.32,
    });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xa1885f, roughness: 0.92 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.35 });

    for (const b of arena.boxes) {
      if (b.kind === 'wall') {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), wallMat);
        mesh.position.set(b.x, b.h / 2, b.z);
        mesh.receiveShadow = true;
        group.add(mesh);
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(b.w + 0.08, 0.28, b.d + 0.08),
          dadoMat,
        );
        strip.position.set(b.x, 3.2, b.z);
        group.add(strip);
      } else if (b.kind === 'waist') {
        // Sloped concrete Jersey barrier + sandbag bolsters & steel caution cap (matches [0..b.h] collider)
        const base = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.36, b.d), concreteDarkMat);
        base.position.set(b.x, 0.18, b.z);
        base.castShadow = true;
        base.receiveShadow = true;
        const body = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.14, b.h - 0.36, b.d * 0.62), concreteMat);
        body.position.set(b.x, 0.36 + (b.h - 0.36) / 2, b.z);
        body.castShadow = true;
        body.receiveShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.08, 0.12, b.d * 0.68), hazardMat);
        cap.position.set(b.x, b.h - 0.06, b.z);
        // Corner sandbag stacks along the front/back lips for military realism
        const bagL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, b.d * 0.34), sandbagMat);
        bagL.position.set(b.x - b.w * 0.28, b.h - 0.14, b.z + b.d * 0.22);
        const bagR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, b.d * 0.34), sandbagMat);
        bagR.position.set(b.x + b.w * 0.28, b.h - 0.14, b.z + b.d * 0.22);
        group.add(base, body, cap, bagL, bagR);
      } else if (b.kind === 'crate_stack') {
        // Armored cargo container / vault bullion monolith / server block (matches b.w x b.h x b.d)
        const body = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.1, b.h, b.d - 0.1), crateMainMat);
        body.position.set(b.x, b.h / 2, b.z);
        body.castShadow = true;
        body.receiveShadow = true;
        const midBand = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.18, b.d), crateTrimMat);
        midBand.position.set(b.x, b.h * 0.52, b.z);
        const topFrame = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.14, b.d), concreteDarkMat);
        topFrame.position.set(b.x, b.h - 0.07, b.z);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(b.w * 0.72, 0.16, b.d + 0.02), hazardMat);
        stripe.position.set(b.x, b.h * 0.78, b.z);
        group.add(body, midBand, topFrame, stripe);
      } else {
        // Full-height structural concrete/steel column with footing & beacon band
        const colMesh = new THREE.Mesh(new THREE.BoxGeometry(b.w - 0.16, b.h, b.d - 0.16), pillarMat);
        colMesh.position.set(b.x, b.h / 2, b.z);
        colMesh.castShadow = true;
        colMesh.receiveShadow = true;
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.7, b.d), concreteDarkMat);
        plinth.position.set(b.x, 0.35, b.z);
        const lightRing = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.06, 0.22, b.d + 0.06), dadoMat);
        lightRing.position.set(b.x, 2.5, b.z);
        group.add(colMesh, plinth, lightRing);
      }
    }

    // Multi-zone overhead hangar lights illuminating all 88x76m lanes cleanly
    const lightTint = isLiberty ? 0xfef3c7 : isShanghai ? 0xe0e7ff : 0xe0f2fe;
    for (const [lx, lz] of [
      [ARENA_ORIGIN_X - 24, ARENA_ORIGIN_Z + 22],
      [ARENA_ORIGIN_X + 24, ARENA_ORIGIN_Z + 22],
      [ARENA_ORIGIN_X, ARENA_ORIGIN_Z + 6],
      [ARENA_ORIGIN_X - 24, ARENA_ORIGIN_Z - 6],
      [ARENA_ORIGIN_X + 24, ARENA_ORIGIN_Z - 6],
      [ARENA_ORIGIN_X, ARENA_ORIGIN_Z - 24],
    ]) {
      const pl = new THREE.PointLight(lightTint, 1.55, 58);
      pl.position.set(lx, 8.2, lz);
      group.add(pl);
    }

    for (const e of arena.enemies) {
      const tint =
        e.archetype === 'heavy_suppressor'
          ? 0x9a3412
          : e.archetype === 'flanker'
            ? 0xbe123c
            : 0x1e3a8a;
      const mdl = createCharacterModel(
        e.archetype === 'heavy_suppressor' ? 'dictator_soldier' : 'jsdf',
        tint,
      );
      if (e.archetype === 'heavy_suppressor') {
        mdl.group.scale.set(1.22, 1.22, 1.22);
      }
      mdl.group.position.set(e.x, 0, e.z);
      mdl.group.rotation.y = e.yaw;
      const ringGeo = new THREE.RingGeometry(0.7, 0.95, 20);
      ringGeo.rotateX(-Math.PI / 2);
      const windupRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: e.archetype === 'heavy_suppressor' ? 0xf97316 : 0xef4444,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        }),
      );
      windupRing.position.y = 0.06;
      mdl.group.add(windupRing);
      group.add(mdl.group);
      coverEnemies.set(e.id, { model: mdl, windupRing });
    }

    return { group, mazeNodes, coverEnemies };
  }

  // duel_1v1 enclosed fighting stage
  const isKujo = arena.variant === 'hyakuri_core';
  const stageFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(arena.halfW * 2 + 4, arena.halfD * 2 + 4),
    new THREE.MeshStandardMaterial({
      color: isKujo ? 0x0f172a : 0x450a0a,
      roughness: 0.45,
      metalness: 0.35,
    }),
  );
  stageFloor.rotation.x = -Math.PI / 2;
  stageFloor.position.set(ARENA_ORIGIN_X, 0.01, ARENA_ORIGIN_Z);
  stageFloor.receiveShadow = true;
  group.add(stageFloor);

  const ringLineGeo = new THREE.RingGeometry(7.6, 8.0, 48);
  ringLineGeo.rotateX(-Math.PI / 2);
  const ringLine = new THREE.Mesh(
    ringLineGeo,
    new THREE.MeshBasicMaterial({
      color: isKujo ? 0x38bdf8 : 0xfbbf24,
      side: THREE.DoubleSide,
    }),
  );
  ringLine.position.set(ARENA_ORIGIN_X, 0.04, ARENA_ORIGIN_Z);
  group.add(ringLine);

  const wallMat = new THREE.MeshStandardMaterial({
    color: isKujo ? 0x1e293b : 0x27272a,
    roughness: 0.65,
    metalness: 0.35,
  });
  for (const col of arena.colliders) {
    const w = col.maxX - col.minX;
    const d = col.maxZ - col.minZ;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, col.height, d), wallMat);
    mesh.position.set((col.minX + col.maxX) / 2, col.height / 2, (col.minZ + col.maxZ) / 2);
    group.add(mesh);
  }

  // Dramatic corner stage pillars & overhead spotlights
  const pillarMat = new THREE.MeshStandardMaterial({
    color: isKujo ? 0x0284c7 : 0xd97706,
    emissive: isKujo ? 0x0369a1 : 0x78350f,
    emissiveIntensity: 0.45,
    metalness: 0.7,
    roughness: 0.25,
  });
  for (const [px, pz] of [
    [ARENA_ORIGIN_X - arena.halfW + 0.8, ARENA_ORIGIN_Z - arena.halfD + 0.8],
    [ARENA_ORIGIN_X + arena.halfW - 0.8, ARENA_ORIGIN_Z - arena.halfD + 0.8],
    [ARENA_ORIGIN_X - arena.halfW + 0.8, ARENA_ORIGIN_Z + arena.halfD - 0.8],
    [ARENA_ORIGIN_X + arena.halfW - 0.8, ARENA_ORIGIN_Z + arena.halfD - 0.8],
  ]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 7.2, 12), pillarMat);
    pillar.position.set(px, 3.6, pz);
    group.add(pillar);
  }
  const stageLight = new THREE.PointLight(isKujo ? 0x7dd3fc : 0xfde68a, 2.1, 45);
  stageLight.position.set(ARENA_ORIGIN_X, 7.5, ARENA_ORIGIN_Z + 2);
  group.add(stageLight);

  const duelBossModel = createCharacterModel(isKujo ? 'kujo' : 'dictator', isKujo ? 0x0f172a : 0x7f1d1d);
  duelBossModel.group.scale.set(1.16, 1.16, 1.16);
  duelBossModel.group.position.set(arena.boss.x, 0, arena.boss.z);
  duelBossModel.group.rotation.y = arena.boss.yaw;
  const bRingGeo = new THREE.RingGeometry(0.9, 1.25, 24);
  bRingGeo.rotateX(-Math.PI / 2);
  const duelBossRing = new THREE.Mesh(
    bRingGeo,
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
  );
  duelBossRing.position.y = 0.06;
  duelBossModel.group.add(duelBossRing);
  group.add(duelBossModel.group);

  return { group, mazeNodes, coverEnemies, duelBossModel, duelBossRing };
}


function applyRegionalSurfaceColor(
  surface: RegionalSurfaceKind,
  h: number,
  reg: NationDef,
  out: THREE.Color,
): void {
  switch (surface) {
    case 'ocean':
      out.setHex(0x0f3b4c);
      break;
    case 'river':
      out.setHex(0x0e7490);
      break;
    case 'lava':
      out.setHex(0xf97316);
      break;
    case 'volcano':
      out.setHex(0x3f373a).lerp(new THREE.Color(0x7c2d12), Math.min(1, Math.max(0, (h - 45) / 130)));
      break;
    case 'desert':
      out.setHex(0xe0ad62).lerp(new THREE.Color(0xa84e24), Math.min(0.65, Math.max(0, (h - 6) / 14)));
      break;
    case 'coral_sand':
      out.setHex(0xfef3c7).lerp(new THREE.Color(0xfde68a), 0.35);
      break;
    case 'snow':
      out.setHex(0xdbeafe).lerp(new THREE.Color(0xf8fafc), Math.min(1, Math.max(0.2, (h - 8) / 80)));
      break;
    case 'autumn':
      out.setHex(0xb45309).lerp(new THREE.Color(0xdc2626), Math.min(0.75, Math.max(0, h / 70)));
      break;
    case 'moss':
      out.setHex(0x22783e).lerp(new THREE.Color(0x4ade80), Math.min(0.45, Math.max(0, h / 50)));
      break;
    case 'canyon':
      out.setHex(0x57534e).lerp(new THREE.Color(0x9a7b5c), Math.min(0.75, Math.max(0, h / 75)));
      break;
    case 'urban':
      out.setHex(0x334155).lerp(new THREE.Color(reg.colorHex), 0.16);
      break;
    default:
      out.setHex(0x166534).lerp(new THREE.Color(0x14532d), Math.min(1, Math.max(0, h / 28)));
      break;
  }
}

function buildRegionalHighResTerrainMesh(n: NationDef): THREE.Mesh {
  const span = (n.landRadius + 100) * 2;
  const segs = 140;
  const geo = new THREE.PlaneGeometry(span, span, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const heights = new Float32Array(posAttr.count);
  const col = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i) + n.centerX;
    const wz = posAttr.getZ(i) + n.centerZ;
    const info = getRegionalTerrainInfo(wx, wz, n);
    heights[i] = info.height;
    posAttr.setY(i, info.height);
    applyRegionalSurfaceColor(info.surface, info.height, n, col);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  registerTerrainPatch({
    id: `reg_${n.id}`,
    minX: n.centerX - span * 0.5,
    maxX: n.centerX + span * 0.5,
    minZ: n.centerZ - span * 0.5,
    maxZ: n.centerZ + span * 0.5,
    segsX: segs,
    segsZ: segs,
    heights,
    priority: 2,
    circleMask: { cx: n.centerX, cz: n.centerZ, radius: n.landRadius + 60 },
  });

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04 }),
  );
  mesh.position.set(n.centerX, 0, n.centerZ);
  mesh.receiveShadow = true;
  return mesh;
}

function buildSamuraiCastleKeep(
  x: number,
  z: number,
  label: string,
  accentHex: number,
): { group: THREE.Group; collider: BuildingCollider } {
  const g = new THREE.Group();
  const gy = getTerrainHeight(x, z);
  g.position.set(x, gy, z);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    metalness: 0.75,
    roughness: 0.3,
  });

  const baseStone = new THREE.Mesh(new THREE.CylinderGeometry(24, 30, 14, 4), stoneMat);
  baseStone.rotation.y = Math.PI / 4;
  baseStone.position.y = 7;
  g.add(baseStone);

  for (let tier = 0; tier < 4; tier++) {
    const w = 26 - tier * 4.5;
    const ty = 14 + tier * 10;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, 8, w), plasterMat);
    walls.position.y = ty + 4;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.95, 4.2, 4), slateMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = ty + 9.2;
    g.add(walls, roof);
  }
  for (const sx of [-4.2, 4.2]) {
    const shachi = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.5, 5), goldMat);
    shachi.position.set(sx, 56, 0);
    g.add(shachi);
  }
  const sign = createSignboardMesh(label, '#0f172a', '#fde047', `#${accentHex.toString(16).padStart(6, '0')}`, 22, 4.4);
  sign.position.set(0, 18, 19);
  g.add(sign);

  return {
    group: g,
    collider: {
      id: `castle_${label}_${x}_${z}`,
      minX: x - 20,
      maxX: x + 20,
      minZ: z - 20,
      maxZ: z + 20,
      height: gy + 58,
      source: 'facility',
    },
  };
}

function buildHarborFerrisWheel(x: number, z: number, accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const gy = getTerrainHeight(x, z);
  g.position.set(x, gy, z);
  const legMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.35 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.7,
    roughness: 0.3,
  });
  for (const sx of [-12, 12]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 54, 8), legMat);
    leg.position.set(sx, 25, 0);
    leg.rotation.z = sx < 0 ? -0.22 : 0.22;
    g.add(leg);
  }
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(32, 1.3, 8, 28), rimMat);
  wheel.position.set(0, 48, 0);
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(20, 0.8, 6, 20), legMat);
  innerRim.position.set(0, 48, 0);
  g.add(wheel, innerRim);
  for (let c = 0; c < 12; c++) {
    const ang = (c / 12) * Math.PI * 2;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.6, 3.2),
      new THREE.MeshStandardMaterial({ color: c % 2 === 0 ? 0xfacc15 : 0x38bdf8, emissive: accentHex, emissiveIntensity: 0.3 }),
    );
    cabin.position.set(Math.cos(ang) * 32, 48 + Math.sin(ang) * 32, 0);
    g.add(cabin);
  }
  return g;
}

function buildRegionHeroSpecialtyLandmark(n: NationDef): { group: THREE.Group; colliders: BuildingCollider[] } {
  const group = new THREE.Group();
  const colliders: BuildingCollider[] = [];

  if (n.id === 'usa') {
    // 1. Real Liberty Island in NY Harbor Bay (-5940, -8740) with Granite Seawall, Star Fort Wood, & Ferry Piers
    const lx = n.centerX + 860;
    const lz = n.centerZ - 140;
    const islandY = 4.2;

    const seawallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.82 });
    const graniteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.68 });
    const starFortMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.42, metalness: 0.22 });
    const torchMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.72, roughness: 0.28 });
    const torchGlow = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.65,
      roughness: 0.18,
    });
    const pierWoodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });

    // Sculpted circular seawall & emerald lawn plinth rising cleanly out of harbor bay water
    const islandSeawall = new THREE.Mesh(new THREE.CylinderGeometry(76, 80, 7.6, 28), seawallMat);
    islandSeawall.position.set(lx, 0.2, lz);
    const islandLawn = new THREE.Mesh(new THREE.CylinderGeometry(72, 72, 0.6, 28), lawnMat);
    islandLawn.position.set(lx, islandY - 0.1, lz);
    const plazaPaving = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 0.5, 22), graniteMat);
    plazaPaving.position.set(lx, islandY + 0.15, lz);
    group.add(islandSeawall, islandLawn, plazaPaving);

    // Liberty Island Ferry Pier (West side facing Battery Park) + Battery Park Pier on Manhattan shore
    const libPier = new THREE.Mesh(new THREE.BoxGeometry(30, 1.4, 14), pierWoodMat);
    libPier.position.set(lx - 84, 1.2, lz);
    const batX = n.centerX + 585;
    const batPier = new THREE.Mesh(new THREE.BoxGeometry(36, 1.4, 16), pierWoodMat);
    batPier.position.set(batX, 1.2, lz);
    const batSign = createSignboardMesh('リバティ島 フェリー乗り場', '#0f172a', '#60a5fa', '#3b82f6', 18, 3.4);
    batSign.position.set(batX - 8, 7.5, lz);
    group.add(libPier, batPier, batSign);

    // 11-point Star Fort Wood base + stepped granite pedestal
    const fortStar = new THREE.Mesh(new THREE.CylinderGeometry(28, 30, 7.5, 11), starFortMat);
    fortStar.position.set(lx, islandY + 3.8, lz);
    const pedTier1 = new THREE.Mesh(new THREE.BoxGeometry(24, 10, 24), graniteMat);
    pedTier1.position.set(lx, islandY + 12.5, lz);
    const pedCollar = new THREE.Mesh(new THREE.BoxGeometry(26, 2.4, 26), starFortMat);
    pedCollar.position.set(lx, islandY + 18.5, lz);
    const pedUpper = new THREE.Mesh(new THREE.BoxGeometry(19, 13, 19), graniteMat);
    pedUpper.position.set(lx, islandY + 26, lz);
    const pedPlinth = new THREE.Mesh(new THREE.BoxGeometry(15, 2.5, 15), starFortMat);
    pedPlinth.position.set(lx, islandY + 33.5, lz);
    group.add(fortStar, pedTier1, pedCollar, pedUpper, pedPlinth);

    // Sculpted draped copper robe using LatheGeometry
    const robeProfile = [
      new THREE.Vector2(8.8, 0),
      new THREE.Vector2(8.0, 9),
      new THREE.Vector2(6.8, 19),
      new THREE.Vector2(6.2, 27),
      new THREE.Vector2(6.9, 34),
      new THREE.Vector2(4.4, 39),
      new THREE.Vector2(2.4, 41),
    ];
    const robeMesh = new THREE.Mesh(new THREE.LatheGeometry(robeProfile, 16), copperMat);
    robeMesh.position.set(lx, islandY + 34.5, lz);
    const sash = new THREE.Mesh(new THREE.BoxGeometry(2.8, 22, 11.5), copperMat);
    sash.position.set(lx - 1.5, islandY + 56, lz);
    sash.rotation.z = -0.35;

    // Head & 7-ray sunburst crown
    const head = new THREE.Mesh(new THREE.SphereGeometry(4.0, 12, 10), copperMat);
    head.position.set(lx, islandY + 78.5, lz);
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 1.4, 14), copperMat);
    crownBand.position.set(lx, islandY + 81.2, lz);
    group.add(robeMesh, sash, head, crownBand);
    for (let r = 0; r < 7; r++) {
      const a = -1.1 + (r / 6) * 2.2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.45, 5.2, 5), copperMat);
      spike.position.set(lx + Math.sin(a) * 4.8, islandY + 83.4 + Math.cos(a) * 1.4, lz + 2.2);
      spike.rotation.z = -a * 0.9;
      group.add(spike);
    }

    // Left arm holding Tabula Ansata + Right arm raising Torch above head
    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 11, 8), copperMat);
    leftArm.position.set(lx - 6.6, islandY + 67, lz + 2.4);
    leftArm.rotation.z = 0.35;
    const tablet = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.2, 5.2), copperMat);
    tablet.position.set(lx - 7.8, islandY + 66, lz + 4.4);
    tablet.rotation.z = 0.18;

    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 23, 8), copperMat);
    rightArm.position.set(lx + 6.5, islandY + 83, lz);
    rightArm.rotation.z = -0.22;
    const torchCup = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.4, 3.6, 10), torchMat);
    torchCup.position.set(lx + 8.8, islandY + 95, lz);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(2.4, 6.2, 10), torchGlow);
    flame.position.set(lx + 8.8, islandY + 99.2, lz);

    const sign = createSignboardMesh('リバティ島 自由の女神像', '#0f172a', '#60a5fa', '#3b82f6', 24, 4.4);
    sign.position.set(lx, islandY + 15, lz + 15.5);
    group.add(leftArm, tablet, rightArm, torchCup, flame, sign);

    colliders.push({
      id: 'usa_liberty_pedestal',
      minX: lx - 22,
      maxX: lx + 22,
      minZ: lz - 22,
      maxZ: lz + 22,
      height: islandY + 38,
      source: 'facility',
    });

    // 2. Grand Canyon Layered Red-Ochre Sandstone Mesas & Curved Natural Arch
    const ax = n.centerX - 185;
    const az = n.centerZ + 185;
    const agy = getTerrainHeight(ax, az);
    const strata1 = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.92 });
    const strata2 = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.9 });
    const strata3 = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.88 });
    const mesaBase = new THREE.Mesh(new THREE.CylinderGeometry(28, 38, 12, 9), strata1);
    mesaBase.position.set(ax, agy + 6, az);
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ax - 24, agy + 8, az),
      new THREE.Vector3(ax - 15, agy + 32, az),
      new THREE.Vector3(ax, agy + 39, az),
      new THREE.Vector3(ax + 15, agy + 32, az),
      new THREE.Vector3(ax + 24, agy + 8, az),
    ]);
    const naturalArch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 18, 5.2, 7, false), strata2);
    const hoodoo = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 9.5, 30, 8), strata3);
    hoodoo.position.set(ax - 42, agy + 15, az + 14);
    group.add(mesaBase, naturalArch, hoodoo);
  } else if (n.id === 'france') {
    // 1. Authentic Open-Vaulted Arc de Triomphe
    const ax = n.centerX - 185;
    const az = n.centerZ;
    const agy = getTerrainHeight(ax, az);
    const limeMat = new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.68 });
    const corniceMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.72 });

    const pL = new THREE.Mesh(new THREE.BoxGeometry(13, 30, 18), limeMat);
    pL.position.set(ax - 13.5, agy + 15, az);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(13, 30, 18), limeMat);
    pR.position.set(ax + 13.5, agy + 15, az);
    const archVault = new THREE.Mesh(
      new THREE.TorusGeometry(9.2, 4.4, 8, 16, Math.PI),
      limeMat,
    );
    archVault.scale.set(1, 1.15, 1.8);
    archVault.position.set(ax, agy + 18, az);
    const entablature = new THREE.Mesh(new THREE.BoxGeometry(42, 4.5, 20), corniceMat);
    entablature.position.set(ax, agy + 31.5, az);
    const attic = new THREE.Mesh(new THREE.BoxGeometry(40, 11, 18.5), limeMat);
    attic.position.set(ax, agy + 38.5, az);
    const roofParapet = new THREE.Mesh(new THREE.BoxGeometry(42, 2.2, 20), corniceMat);
    roofParapet.position.set(ax, agy + 44.5, az);
    const arcSign = createSignboardMesh('凱旋門 & シャンゼリゼ', '#1e1b4b', '#fef08a', '#818cf8', 22, 4.0);
    arcSign.position.set(ax, agy + 38.5, az + 10.5);
    group.add(pL, pR, archVault, entablature, attic, roofParapet, arcSign);
    colliders.push(
      { id: 'france_arc_l', minX: ax - 20, maxX: ax - 7, minZ: az - 9, maxZ: az + 9, height: agy + 45, source: 'facility' },
      { id: 'france_arc_r', minX: ax + 7, maxX: ax + 20, minZ: az - 9, maxZ: az + 9, height: agy + 45, source: 'facility' },
    );

    // 2. Louvre U-Wing Palace & Glass Lattice Pyramid over Reflecting Basin
    const lx = n.centerX + 195;
    const lz = n.centerZ + 45;
    const lgy = getTerrainHeight(lx, lz);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x0284c7,
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.78,
      roughness: 0.12,
      metalness: 0.55,
    });
    const diagridMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      wireframe: true,
      roughness: 0.25,
      metalness: 0.85,
    });
    const basin = new THREE.Mesh(
      new THREE.BoxGeometry(62, 0.5, 62),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, metalness: 0.35 }),
    );
    basin.position.set(lx, lgy + 0.2, lz);
    const glassPy = new THREE.Mesh(new THREE.ConeGeometry(26, 21, 4), glassMat);
    glassPy.rotation.y = Math.PI / 4;
    glassPy.position.set(lx, lgy + 10.8, lz);
    const glassGrid = new THREE.Mesh(new THREE.ConeGeometry(26.3, 21.3, 4, 5), diagridMat);
    glassGrid.rotation.y = Math.PI / 4;
    glassGrid.position.set(lx, lgy + 10.8, lz);
    const wingBack = new THREE.Mesh(new THREE.BoxGeometry(72, 16, 14), limeMat);
    wingBack.position.set(lx, lgy + 8, lz - 38);
    const louvreSign = createSignboardMesh('ルーヴル美術館 ガラスのピラミッド', '#0f172a', '#bae6fd', '#6366f1', 22, 3.8);
    louvreSign.position.set(lx, lgy + 26, lz);
    group.add(basin, glassPy, glassGrid, wingBack, louvreSign);
    colliders.push(
      { id: 'france_louvre_py', minX: lx - 18, maxX: lx + 18, minZ: lz - 18, maxZ: lz + 18, height: lgy + 22, source: 'facility' },
      { id: 'france_louvre_wing', minX: lx - 36, maxX: lx + 36, minZ: lz - 45, maxZ: lz - 31, height: lgy + 16, source: 'facility' },
    );
  } else if (n.id === 'italy') {
    // Authentic Elliptical Roman Colosseum with Tiered Arched Bays, Stepped Seating Bowl, & Hypogeum Arena
    const cx = n.centerX - 185;
    const cz = n.centerZ - 165;
    const gy = getTerrainHeight(cx, cz);
    const travertine = new THREE.MeshStandardMaterial({ color: 0xe7dcc8, roughness: 0.78 });
    const innerStone = new THREE.MeshStandardMaterial({ color: 0xb4a48d, roughness: 0.85 });
    const arenaSand = new THREE.MeshStandardMaterial({ color: 0xd6b88d, roughness: 0.9 });

    const colGroup = new THREE.Group();
    colGroup.position.set(cx, gy, cz);
    colGroup.scale.set(1.25, 1, 0.94); // Authentic Roman oval ellipse!

    const outerPiersGeo = new THREE.BoxGeometry(4.2, 22, 3.6);
    const piersInst = new THREE.InstancedMesh(outerPiersGeo, travertine, 24);
    const pDummy = new THREE.Object3D();
    for (let k = 0; k < 24; k++) {
      const ang = (k / 24) * Math.PI * 2;
      pDummy.position.set(Math.cos(ang) * 42, 11, Math.sin(ang) * 42);
      pDummy.rotation.set(0, -ang, 0);
      pDummy.updateMatrix();
      piersInst.setMatrixAt(k, pDummy.matrix);
    }
    piersInst.computeBoundingSphere();

    for (const ty of [7.5, 15, 22.5]) {
      const cornice = new THREE.Mesh(new THREE.TorusGeometry(42, 1.55, 6, 28), travertine);
      cornice.rotation.x = Math.PI / 2;
      cornice.position.y = ty;
      colGroup.add(cornice);
    }
    const atticWall = new THREE.Mesh(new THREE.CylinderGeometry(42.5, 42.5, 6.5, 28, 1, true), travertine);
    atticWall.position.y = 26;

    // Stepped interior seating bowl
    const bowlProfile = [
      new THREE.Vector2(21, 1.5),
      new THREE.Vector2(29, 9),
      new THREE.Vector2(38, 19),
      new THREE.Vector2(40.5, 22),
    ];
    const seatingBowl = new THREE.Mesh(new THREE.LatheGeometry(bowlProfile, 24), innerStone);
    const arenaFloor = new THREE.Mesh(new THREE.CylinderGeometry(21, 21, 1.2, 22), arenaSand);
    arenaFloor.position.y = 0.6;
    const hypogeumA = new THREE.Mesh(new THREE.BoxGeometry(26, 2.2, 2.2), innerStone);
    hypogeumA.position.y = 1.4;
    const hypogeumB = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 26), innerStone);
    hypogeumB.position.y = 1.4;

    const sign = createSignboardMesh('ローマ コロッセオ', '#14532d', '#fef08a', '#4ade80', 22, 4.0);
    sign.position.set(0, 17, 46);
    colGroup.add(piersInst, atticWall, seatingBowl, arenaFloor, hypogeumA, hypogeumB, sign);
    group.add(colGroup);
    for (let k = 0; k < 16; k++) {
      const ang = (k / 16) * Math.PI * 2;
      const px = cx + Math.cos(ang) * 40 * 1.25;
      const pz = cz + Math.sin(ang) * 40 * 0.94;
      colliders.push({
        id: `italy_colosseum_rim_${k}`,
        minX: px - 7,
        maxX: px + 7,
        minZ: pz - 7,
        maxZ: pz + 7,
        height: gy + 29,
        source: 'facility',
      });
    }
  } else if (n.id === 'china') {
    // Forbidden City Hall of Supreme Harmony: 3-Tiered White Marble Terraces + Red Colonnade + Double-Eaved Gold Roofs
    const fx = n.centerX - 180;
    const fz = n.centerZ - 165;
    const gy = getTerrainHeight(fx, fz);
    const crimsonWall = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.62 });
    const imperialGold = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.3,
      roughness: 0.38,
    });
    const marbleDeck = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.62 });

    for (let tier = 0; tier < 3; tier++) {
      const tMesh = new THREE.Mesh(
        new THREE.BoxGeometry(82 - tier * 8, 2.6, 56 - tier * 6),
        marbleDeck,
      );
      tMesh.position.set(fx, gy + 1.3 + tier * 2.5, fz);
      group.add(tMesh);
    }
    const baseTopY = gy + 7.8;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(56, 14, 28), crimsonWall);
    hall.position.set(fx, baseTopY + 7, fz);
    group.add(hall);

    // Front cinnabar timber colonnade
    for (let cxOff = -24; cxOff <= 24; cxOff += 8) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 14, 8), crimsonWall);
      col.position.set(fx + cxOff, baseTopY + 7, fz + 15.2);
      group.add(col);
    }

    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(42, 7.5, 4), imperialGold);
    roof1.rotation.y = Math.PI / 4;
    roof1.scale.set(1.55, 1, 0.92);
    roof1.position.set(fx, baseTopY + 17.5, fz);
    const upperWalls = new THREE.Mesh(new THREE.BoxGeometry(40, 6, 18), crimsonWall);
    upperWalls.position.set(fx, baseTopY + 21, fz);
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(31, 8.5, 4), imperialGold);
    roof2.rotation.y = Math.PI / 4;
    roof2.scale.set(1.48, 1, 0.85);
    roof2.position.set(fx, baseTopY + 26.5, fz);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(28, 1.8, 1.4), imperialGold);
    ridge.position.set(fx, baseTopY + 30.8, fz);
    const sign = createSignboardMesh('紫禁城 太和殿', '#7f1d1d', '#fde047', '#f43f5e', 22, 4.2);
    sign.position.set(fx, baseTopY + 12, fz + 21);
    group.add(roof1, upperWalls, roof2, ridge, sign);
    colliders.push(
      { id: 'china_forbidden_terrace', minX: fx - 41, maxX: fx + 41, minZ: fz - 28, maxZ: fz + 28, height: gy + 8, source: 'facility' },
      { id: 'china_forbidden_hall', minX: fx - 28, maxX: fx + 28, minZ: fz - 14, maxZ: fz + 14, height: baseTopY + 31, source: 'facility' },
    );
  } else if (n.id === 'egypt') {
    // Giza Plateau: Khufu, Khafre (with preserved Tura limestone apex casing), Menkaure + Sculpted Great Sphinx
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xe3b868, roughness: 0.78 });
    const whiteLimestoneMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 });
    const goldCapMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const sphinxHeaddressMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 });

    const pyramids: [number, number, number, number, boolean][] = [
      [-185, -165, 62, 82, false], // Great Pyramid of Khufu
      [-70, -255, 52, 72, true], // Khafre with preserved white limestone summit casing
      [-285, -235, 34, 42, false], // Menkaure
    ];
    pyramids.forEach(([ox, oz, rad, ht, hasWhiteCap], idx) => {
      const px = n.centerX + ox;
      const pz = n.centerZ + oz;
      const gy = getTerrainHeight(px, pz);
      const py = new THREE.Mesh(new THREE.ConeGeometry(rad, ht, 4), sandMat);
      py.rotation.y = Math.PI / 4;
      py.position.set(px, gy + ht / 2 - 2, pz);
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(rad * (hasWhiteCap ? 0.28 : 0.14), ht * (hasWhiteCap ? 0.28 : 0.14), 4),
        hasWhiteCap ? whiteLimestoneMat : goldCapMat,
      );
      cap.rotation.y = Math.PI / 4;
      cap.position.set(px, gy + ht * (hasWhiteCap ? 0.86 : 0.93) - 2, pz);
      group.add(py, cap);
      if (idx === 0) {
        const sign = createSignboardMesh('ギザの大ピラミッド ＆ スフィンクス', '#451a03', '#fde047', '#f59e0b', 24, 4.4);
        sign.position.set(px, gy + 18, pz + rad * 0.78);
        group.add(sign);
      }
      const halfSpan = rad * 0.68;
      colliders.push({
        id: `egypt_pyramid_${idx}`,
        minX: px - halfSpan,
        maxX: px + halfSpan,
        minZ: pz - halfSpan,
        maxZ: pz + halfSpan,
        height: gy + ht,
        source: 'facility',
      });
    });

    // Sculpted Great Sphinx facing east with paws, lion haunches, chest mantle, Pharaoh head & Nemes headdress
    const sx = n.centerX - 185;
    const sz = n.centerZ - 62;
    const sgy = getTerrainHeight(sx, sz);
    const lionBody = new THREE.Mesh(new THREE.BoxGeometry(15, 11, 32), sandMat);
    lionBody.position.set(sx, sgy + 5.5, sz);
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.5, 14, 10), sandMat);
    chest.position.set(sx, sgy + 7, sz + 11);
    for (const pxOff of [-5.2, 5.2]) {
      const paw = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.6, 17), sandMat);
      paw.position.set(sx + pxOff, sgy + 1.8, sz + 22);
      group.add(paw);
    }
    const sphinxHead = new THREE.Mesh(new THREE.SphereGeometry(5.2, 12, 10), sandMat);
    sphinxHead.position.set(sx, sgy + 17.5, sz + 13);
    const nemes = new THREE.Mesh(new THREE.ConeGeometry(8.2, 12, 4), sphinxHeaddressMat);
    nemes.rotation.y = Math.PI / 4;
    nemes.position.set(sx, sgy + 16.5, sz + 11.5);
    group.add(lionBody, chest, sphinxHead, nemes);
    colliders.push({
      id: 'egypt_sphinx',
      minX: sx - 8,
      maxX: sx + 8,
      minZ: sz - 16,
      maxZ: sz + 24,
      height: sgy + 22,
      source: 'facility',
    });
  } else if (n.id === 'uk') {
    // Tower Bridge with 4 corner octagonal turrets + Suspension Catenary Chains + London Eye
    const wheel = buildHarborFerrisWheel(n.centerX + 205, n.centerZ + 45, 0xec4899);
    group.add(wheel);
    const bridgeStone = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.72 });
    const bridgeBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.45 });
    const roofSlate = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

    const bx = n.centerX + 200;
    const bz = n.centerZ - 175;
    const gy = getTerrainHeight(bx, bz);
    for (const tzOff of [-34, 34]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 22), bridgeStone);
      pier.position.set(bx, gy + 5, bz + tzOff);
      const tw = new THREE.Mesh(new THREE.BoxGeometry(15, 38, 15), bridgeStone);
      tw.position.set(bx, gy + 24, bz + tzOff);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(9.8, 14, 4), roofSlate);
      spire.rotation.y = Math.PI / 4;
      spire.position.set(bx, gy + 50, bz + tzOff);
      group.add(pier, tw, spire);

      for (const [cxOff, czOff] of [
        [-7.5, -7.5],
        [7.5, -7.5],
        [-7.5, 7.5],
        [7.5, 7.5],
      ]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 42, 8), bridgeStone);
        turret.position.set(bx + cxOff, gy + 26, bz + tzOff + czOff);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 6, 8), bridgeBlue);
        cap.position.set(bx + cxOff, gy + 50, bz + tzOff + czOff);
        group.add(turret, cap);
      }
    }

    // Twin high glass-truss skywalks & curved suspension cables
    for (const sxOff of [-4.5, 4.5]) {
      const skywalk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.6, 68), bridgeBlue);
      skywalk.position.set(bx + sxOff, gy + 38, bz);
      group.add(skywalk);

      for (const sideDir of [-1, 1]) {
        const chainCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(bx + sxOff, gy + 38, bz + sideDir * 34),
          new THREE.Vector3(bx + sxOff, gy + 22, bz + sideDir * 52),
          new THREE.Vector3(bx + sxOff, gy + 11, bz + sideDir * 72),
        ]);
        const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 10, 0.7, 6, false), bridgeBlue);
        group.add(chain);
      }
    }
    const roadDeck = new THREE.Mesh(new THREE.BoxGeometry(18, 2.8, 136), bridgeBlue);
    roadDeck.position.set(bx, gy + 10, bz);
    const sign = createSignboardMesh('ロンドン タワーブリッジ ＆ アイ', '#1e1b4b', '#f472b6', '#ec4899', 24, 4.2);
    sign.position.set(bx, gy + 18, bz + 52);
    group.add(roadDeck, sign);
    for (const tzOff of [-34, 34]) {
      colliders.push({
        id: `uk_tower_bridge_pier_${tzOff}`,
        minX: bx - 11,
        maxX: bx + 11,
        minZ: bz + tzOff - 11,
        maxZ: bz + tzOff + 11,
        height: gy + 56,
        source: 'facility',
      });
    }
  } else if (n.id === 'germany') {
    // 1. Brandenburg Gate (6x2 Doric Sandstone Columns + Entablature + Sculpted Bronze Quadriga & Horses)
    const gx = n.centerX - 185;
    const gz = n.centerZ;
    const ggy = getTerrainHeight(gx, gz);
    const sandStone = new THREE.MeshStandardMaterial({ color: 0xe7dcc8, roughness: 0.72 });
    const bronze = new THREE.MeshStandardMaterial({ color: 0xca8a04, metalness: 0.75, roughness: 0.28 });
    for (let c = -2.5; c <= 2.5; c += 1) {
      for (const rowZ of [-4, 4]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.85, 22, 10), sandStone);
        col.position.set(gx + c * 9, ggy + 11, gz + rowZ);
        group.add(col);
      }
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(56, 5.5, 14), sandStone);
    lintel.position.set(gx, ggy + 24.5, gz);
    const attic = new THREE.Mesh(new THREE.BoxGeometry(44, 4.2, 11), sandStone);
    attic.position.set(gx, ggy + 29.2, gz);
    const chariot = new THREE.Mesh(new THREE.BoxGeometry(9, 4.5, 6), bronze);
    chariot.position.set(gx, ggy + 33.2, gz - 1);
    for (const hx of [-4.5, -1.5, 1.5, 4.5]) {
      const horse = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4.2, 4.8), bronze);
      horse.position.set(gx + hx, ggy + 33.4, gz + 4.2);
      group.add(horse);
    }
    const sign = createSignboardMesh('ブランデンブルク門', '#0f172a', '#fde047', '#eab308', 22, 4.0);
    sign.position.set(gx, ggy + 24.5, gz + 8.5);
    group.add(lintel, attic, chariot, sign);
    colliders.push(
      { id: 'germany_gate_l', minX: gx - 26, maxX: gx - 18, minZ: gz - 7, maxZ: gz + 7, height: ggy + 34, source: 'facility' },
      { id: 'germany_gate_r', minX: gx + 18, maxX: gx + 26, minZ: gz - 7, maxZ: gz + 7, height: ggy + 34, source: 'facility' },
    );

    // 2. Multi-Wing Fairytale Neuschwanstein Castle
    const nx = n.centerX - 65;
    const nz = n.centerZ - 175;
    const ngy = getTerrainHeight(nx, nz);
    const whiteLime = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
    const blueSlate = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });
    const cliffPed = new THREE.Mesh(new THREE.CylinderGeometry(28, 36, 14, 10), new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 }));
    cliffPed.position.set(nx, ngy + 7, nz);
    const palas = new THREE.Mesh(new THREE.BoxGeometry(36, 26, 18), whiteLime);
    palas.position.set(nx, ngy + 26, nz);
    const palasRoof = new THREE.Mesh(new THREE.ConeGeometry(22, 12, 4), blueSlate);
    palasRoof.rotation.y = Math.PI / 4;
    palasRoof.scale.set(1.5, 1, 0.8);
    palasRoof.position.set(nx, ngy + 45, nz);
    const watchtower = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 54, 12), whiteLime);
    watchtower.position.set(nx + 17, ngy + 38, nz - 7);
    const watchRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 16, 12), blueSlate);
    watchRoof.position.set(nx + 17, ngy + 72, nz - 7);
    const knightTurret = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4, 38, 10), whiteLime);
    knightTurret.position.set(nx - 17, ngy + 31, nz + 6);
    const knightRoof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 12, 10), blueSlate);
    knightRoof.position.set(nx - 17, ngy + 55, nz + 6);
    group.add(cliffPed, palas, palasRoof, watchtower, watchRoof, knightTurret, knightRoof);
    colliders.push({
      id: 'germany_neuschwanstein',
      minX: nx - 30,
      maxX: nx + 30,
      minZ: nz - 24,
      maxZ: nz + 24,
      height: ngy + 72,
      source: 'facility',
    });
  } else if (n.id === 'india') {
    // Taj Mahal: Chamfered White Marble Tomb + Dark Iwan Arch Niches + Lathe Onion Dome + 4 Tiered Minarets + Charbagh Cross Pools
    const tx = n.centerX - 185;
    const tz = n.centerZ - 165;
    const gy = getTerrainHeight(tx, tz);
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.32, metalness: 0.08 });
    const archRecessMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.88 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.25 });
    const poolMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.14, metalness: 0.32 });

    const redTerrace = new THREE.Mesh(new THREE.BoxGeometry(72, 3, 72), sandstoneMat);
    redTerrace.position.set(tx, gy + 1.5, tz);
    const marblePlinth = new THREE.Mesh(new THREE.BoxGeometry(60, 6.5, 60), marbleMat);
    marblePlinth.position.set(tx, gy + 6.2, tz);
    const mainOctagon = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, 22, 8), marbleMat);
    mainOctagon.rotation.y = Math.PI / 8;
    mainOctagon.position.set(tx, gy + 20.5, tz);
    group.add(redTerrace, marblePlinth, mainOctagon);

    // 4 Pishtaq arched portals
    for (const [ix, iz, ry] of [
      [0, 17.5, 0],
      [0, -17.5, Math.PI],
      [17.5, 0, Math.PI / 2],
      [-17.5, 0, -Math.PI / 2],
    ]) {
      const pishtaq = new THREE.Mesh(new THREE.BoxGeometry(15, 25, 4), marbleMat);
      pishtaq.rotation.y = ry;
      pishtaq.position.set(tx + ix, gy + 22, tz + iz);
      const iwan = new THREE.Mesh(new THREE.BoxGeometry(9.5, 17, 4.4), archRecessMat);
      iwan.rotation.y = ry;
      iwan.position.set(tx + ix, gy + 18, tz + iz);
      group.add(pishtaq, iwan);
    }

    // Authentic Mughal Onion Dome with LatheGeometry + Lotus Finial + 4 Corner Chhatris
    const onionProfile = [
      new THREE.Vector2(10.5, 0),
      new THREE.Vector2(11.4, 5),
      new THREE.Vector2(13.6, 11),
      new THREE.Vector2(11.2, 18),
      new THREE.Vector2(5.4, 23),
      new THREE.Vector2(0.8, 26),
    ];
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 11, 7, 18), marbleMat);
    drum.position.set(tx, gy + 34, tz);
    const onionDome = new THREE.Mesh(new THREE.LatheGeometry(onionProfile, 20), marbleMat);
    onionDome.position.set(tx, gy + 37.5, tz);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.9, 8.5, 8), goldMat);
    finial.position.set(tx, gy + 66.5, tz);
    group.add(drum, onionDome, finial);

    for (const [cxOff, czOff] of [
      [-11, -11],
      [11, -11],
      [-11, 11],
      [11, 11],
    ]) {
      const chhatri = new THREE.Mesh(new THREE.SphereGeometry(3.6, 10, 8), marbleMat);
      chhatri.position.set(tx + cxOff, gy + 36, tz + czOff);
      group.add(chhatri);
    }

    // 4 Three-tiered Minarets with balconies
    for (const [mx, mz] of [
      [-25.5, -25.5],
      [25.5, -25.5],
      [-25.5, 25.5],
      [25.5, 25.5],
    ]) {
      const min = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.1, 36, 10), marbleMat);
      min.position.set(tx + mx, gy + 27, tz + mz);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(2.8, 10, 8), marbleMat);
      cap.position.set(tx + mx, gy + 47, tz + mz);
      group.add(min, cap);
      for (const bY of [20, 32, 43]) {
        const balc = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.9, 10), marbleMat);
        balc.position.set(tx + mx, gy + bY, tz + mz);
        group.add(balc);
      }
    }

    const poolLong = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 48), poolMat);
    poolLong.position.set(tx, gy + 0.3, tz + 60);
    const poolCross = new THREE.Mesh(new THREE.BoxGeometry(42, 0.5, 10), poolMat);
    poolCross.position.set(tx, gy + 0.3, tz + 60);
    const sign = createSignboardMesh('タージ・マハル 白大理石宮殿', '#431407', '#fef08a', '#fb923c', 24, 4.2);
    sign.position.set(tx, gy + 22, tz + 32);
    group.add(poolLong, poolCross, sign);
    colliders.push({
      id: 'india_taj_mahal',
      minX: tx - 32,
      maxX: tx + 32,
      minZ: tz - 32,
      maxZ: tz + 32,
      height: gy + 66,
      source: 'facility',
    });
  } else if (n.id === 'brazil') {
    // Christ the Redeemer on Corcovado Granite Peak with Art Deco Base & Draped Soapstone Robe
    const rx = n.centerX + 195;
    const rz = n.centerZ - 135;
    const gy = getTerrainHeight(rx, rz);
    const graniteMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
    const soapstone = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });

    const peak = new THREE.Mesh(new THREE.CylinderGeometry(16, 28, 18, 9), graniteMat);
    peak.position.set(rx, gy + 9, rz);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.8, 14, 8), soapstone);
    ped.position.set(rx, gy + 25, rz);
    const robeProfile = [
      new THREE.Vector2(5.2, 0),
      new THREE.Vector2(4.4, 14),
      new THREE.Vector2(4.8, 25),
      new THREE.Vector2(5.4, 30),
      new THREE.Vector2(2.6, 33),
    ];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(robeProfile, 12), soapstone);
    torso.position.set(rx, gy + 32, rz);
    const armsCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx - 20, gy + 61, rz),
      new THREE.Vector3(rx - 10, gy + 62.5, rz),
      new THREE.Vector3(rx, gy + 62, rz),
      new THREE.Vector3(rx + 10, gy + 62.5, rz),
      new THREE.Vector3(rx + 20, gy + 61, rz),
    ]);
    const arms = new THREE.Mesh(new THREE.TubeGeometry(armsCurve, 12, 2.2, 7, false), soapstone);
    const head = new THREE.Mesh(new THREE.SphereGeometry(3.6, 10, 10), soapstone);
    head.position.set(rx, gy + 67.5, rz);
    const sign = createSignboardMesh('コルコバードのキリスト像', '#064e3b', '#fef08a', '#34d399', 22, 4.0);
    sign.position.set(rx, gy + 24, rz + 12);
    group.add(peak, ped, torso, arms, head, sign);
    colliders.push({
      id: 'brazil_christ_peak',
      minX: rx - 22,
      maxX: rx + 22,
      minZ: rz - 22,
      maxZ: rz + 22,
      height: gy + 70,
      source: 'facility',
    });
  } else if (n.id === 'australia') {
    // Sydney Opera House: Bennelong Concrete Podium + Overlapping White Sail Shells & Dark Bronze Curtain Glass
    const sx = n.centerX + 195;
    const sz = n.centerZ - 125;
    const gy = getTerrainHeight(sx, sz);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.16, side: THREE.DoubleSide });
    const glassCurtainMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.2, metalness: 0.7 });
    const podiumMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });

    const podium = new THREE.Mesh(new THREE.BoxGeometry(74, 7, 48), podiumMat);
    podium.position.set(sx, gy + 3.5, sz);
    group.add(podium);

    const shellSpecs: [number, number, number, number, number][] = [
      [-22, -6, 15, 0.25, 0.35],
      [-10, -4, 19, 0.22, 0.25],
      [3, -2, 16, 0.2, 0.2],
      [-8, 12, 14, -0.22, -0.28],
      [6, 12, 18, -0.2, -0.22],
      [20, 8, 13, -0.18, -0.18],
    ];
    for (const [ox, oz, rad, tiltX, yawY] of shellSpecs) {
      const sail = new THREE.Mesh(
        new THREE.SphereGeometry(rad, 16, 12, 0, Math.PI * 0.92, 0, Math.PI * 0.56),
        shellMat,
      );
      sail.scale.set(0.68, 1.55, 1.05);
      sail.rotation.set(tiltX, yawY, 0);
      sail.position.set(sx + ox, gy + 6.8, sz + oz);
      const glassFill = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.52, rad * 1.1, 8), glassCurtainMat);
      glassFill.position.set(sx + ox, gy + 12, sz + oz);
      group.add(sail, glassFill);
    }
    const sign = createSignboardMesh('シドニー・オペラハウス', '#0f172a', '#99f6e4', '#14b8a6', 22, 4.0);
    sign.position.set(sx, gy + 16, sz + 26);
    group.add(sign);
    colliders.push({
      id: 'australia_opera_podium',
      minX: sx - 37,
      maxX: sx + 37,
      minZ: sz - 24,
      maxZ: sz + 24,
      height: gy + 32,
      source: 'facility',
    });

    // Layered Uluru Red Sandstone Monolith
    const ux = n.centerX - 185;
    const uz = n.centerZ - 165;
    const ugy = getTerrainHeight(ux, uz);
    const uluru = new THREE.Mesh(
      new THREE.CylinderGeometry(34, 44, 24, 14),
      new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.88 }),
    );
    uluru.scale.set(1.42, 1, 0.8);
    uluru.position.set(ux, ugy + 11, uz);
    group.add(uluru);
    colliders.push({
      id: 'australia_uluru',
      minX: ux - 54,
      maxX: ux + 54,
      minZ: uz - 30,
      maxZ: uz + 30,
      height: ugy + 24,
      source: 'facility',
    });
  }

  return { group, colliders };
}

/**
 * Generates all 10 famous world country nations with high-resolution per-nation terrain meshes,
 * 3D Waterfalls, Giant Mountains, Deserts/Canyons, Distinct City Street Layouts,
 * World Architectural Styles, Iconic Landmarks, Grand Military Bases & Naval Ports.
 */
export function createRegionalNationsEnvironment(maxAnisotropy: number): {
  group: THREE.Group;
  colliders: BuildingCollider[];
  trains: AnimatedTrainRef[];
} {
  const group = new THREE.Group();
  const colliders: BuildingCollider[] = [];
  const trains: AnimatedTrainRef[] = [];

  const facadeGlass = createBuildingFacadeTextures('#334155', '#38bdf8', '#bae6fd', maxAnisotropy);
  const facadeWarm = createBuildingFacadeTextures('#e2e8f0', '#334155', '#fef08a', maxAnisotropy);
  const facadeNeon = createBuildingFacadeTextures('#1e1b4b', '#ec4899', '#f472b6', maxAnisotropy);

  const glassMat = new THREE.MeshStandardMaterial({
    map: facadeGlass.map,
    emissiveMap: facadeGlass.emissiveMap,
    roughnessMap: facadeGlass.roughnessMap,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 0.16,
    roughness: 1.0,
    metalness: 0.5,
  });
  const warmMat = new THREE.MeshStandardMaterial({
    map: facadeWarm.map,
    emissiveMap: facadeWarm.emissiveMap,
    roughnessMap: facadeWarm.roughnessMap,
    emissive: new THREE.Color(0xfde047),
    emissiveIntensity: 0.1,
    roughness: 1.0,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    map: facadeNeon.map,
    emissiveMap: facadeNeon.emissiveMap,
    roughnessMap: facadeNeon.roughnessMap,
    emissive: new THREE.Color(0xec4899),
    emissiveIntensity: 0.32,
    roughness: 1.0,
    metalness: 0.35,
  });
  const machiyaWallMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.78 });
  const machiyaRoofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
  const terracottaRoofMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.65 });
  const brickWallMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 });
  const limestoneWallMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd6, roughness: 0.72 });
  const sandstoneWallMat = new THREE.MeshStandardMaterial({ color: 0xd9b37c, roughness: 0.78 });
  const imperialWallMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
  const coralWallMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.68 });
  const alpineRoofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });

  const roadTex = createAsphaltTexture(maxAnisotropy);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitPitchRoof = new THREE.ConeGeometry(0.75, 1, 4);
  unitPitchRoof.rotateY(Math.PI / 4);

  const dummy = new THREE.Object3D();

  const bldgGlassMatrices: THREE.Matrix4[] = [];
  const bldgWarmMatrices: THREE.Matrix4[] = [];
  const bldgNeonMatrices: THREE.Matrix4[] = [];
  const bldgMachiyaWallMatrices: THREE.Matrix4[] = [];
  const bldgMachiyaRoofMatrices: THREE.Matrix4[] = [];
  const bldgTerracottaRoofMatrices: THREE.Matrix4[] = [];
  const bldgBrickMatrices: THREE.Matrix4[] = [];
  const bldgLimestoneMatrices: THREE.Matrix4[] = [];
  const bldgSandstoneMatrices: THREE.Matrix4[] = [];
  const bldgImperialMatrices: THREE.Matrix4[] = [];
  const bldgCoralMatrices: THREE.Matrix4[] = [];
  const bldgAlpineRoofMatrices: THREE.Matrix4[] = [];

  const treeTrunkMatrices: THREE.Matrix4[] = [];
  const treeCrownMatrices: THREE.Matrix4[] = [];
  const treeCrownColors: number[] = [];
  const mountainMatrices: THREE.Matrix4[] = [];
  const mountainColors: number[] = [];
  const regionalMesaMatrices: THREE.Matrix4[] = [];
  const regionalMesaColors: number[] = [];
  const regionalCactiMatrices: THREE.Matrix4[] = [];

  for (const n of REGIONAL_NATION_DEFS) {
    // 1. High-resolution 68x68 colored nation terrain mesh (water, snow, desert, volcano, canyons, olive/moss)
    group.add(buildRegionalHighResTerrainMesh(n));

    // 2. City-Layout-Specific Road Network
    if (n.cityLayout === 'radial_moat' || n.cityLayout === 'lagoon_ring') {
      for (const rOff of [-480, -240, 0, 240, 480]) {
        group.add(createDrapedRoadStrip('x', n.centerZ + rOff, n.centerX - 580, n.centerX + 580, 15, roadTex));
        group.add(createDrapedRoadStrip('z', n.centerX + rOff, n.centerZ - 580, n.centerZ + 580, 15, roadTex));
      }
    } else if (n.cityLayout === 'twin_canal' || n.cityLayout === 'shrine_axis') {
      for (const xOff of [-420, -210, 0, 210, 420]) {
        group.add(createDrapedRoadStrip('z', n.centerX + xOff, n.centerZ - 600, n.centerZ + 600, 16, roadTex));
      }
      for (const zOff of [-480, -180, 0, 180, 480]) {
        group.add(createDrapedRoadStrip('x', n.centerZ + zOff, n.centerX - 600, n.centerX + 600, 16, roadTex));
      }
    } else {
      for (const roadOff of [-360, -240, -120, 0, 120, 240, 360]) {
        if (n.cityLayout === 'boulevard_park' && roadOff === 0) {
          group.add(createDrapedRoadStrip('x', n.centerZ - 48, n.centerX - 620, n.centerX + 620, 14, roadTex));
          group.add(createDrapedRoadStrip('x', n.centerZ + 48, n.centerX - 620, n.centerX + 620, 14, roadTex));
          group.add(createDrapedRoadStrip('z', n.centerX, n.centerZ - 620, n.centerZ + 620, 16, roadTex));
        } else {
          group.add(createDrapedRoadStrip('x', n.centerZ + roadOff, n.centerX - 640, n.centerX + 640, 16, roadTex));
          group.add(createDrapedRoadStrip('z', n.centerX + roadOff, n.centerZ - 640, n.centerZ + 640, 16, roadTex));
        }
      }
    }

    // 3. Country-Iconic Landmark Tower (Eiffel Tower, Leaning Tower of Pisa, Big Ben, Oriental Pearl, etc.)
    const towerStyle =
      n.id === 'france'
        ? 'eiffel'
        : n.id === 'italy'
          ? 'pisa'
          : n.id === 'uk'
            ? 'bigben'
            : n.id === 'china'
              ? 'pearl'
              : n.id === 'usa'
                ? 'manhattan'
                : n.id === 'egypt'
                  ? 'obelisk'
                  : 'modern';
    const tower = buildUrbanLandmarkTower(
      n.centerX + 68,
      n.centerZ - 58,
      n.towerName,
      n.towerHeight,
      n.colorHex,
      towerStyle,
    );
    group.add(tower.group);
    colliders.push(tower.collider);

    // Country Capital Plaza Signboard
    const capY = getTerrainHeight(n.centerX, n.centerZ);
    const capSign = createSignboardMesh(
      `${n.jpName} 首都`,
      '#0f172a',
      n.color,
      n.color,
      28,
      5.5,
    );
    capSign.position.set(n.centerX, capY + 12, n.centerZ - 28);
    group.add(capSign);

    // 4. Rich Urban Features + Country-Specific Hero Landmark
    const feat = buildCityComplexDistrictFeatures(
      n.centerX,
      n.centerZ,
      n.capitalName,
      n.colorHex,
      n.highwayName,
      n.trainName,
      n.trainColorHex,
      false,
    );
    group.add(feat.group);
    colliders.push(...feat.colliders);
    trains.push(feat.train);

    const specialty = buildRegionHeroSpecialtyLandmark(n);
    group.add(specialty.group);
    colliders.push(...specialty.colliders);

    // 5. Grand 640m x 440m Fortified Military Base
    const by = getTerrainHeight(n.baseX, n.baseZ);
    const baseW = 640;
    const baseD = 440;
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(baseW, 0.32, baseD),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }),
    );
    apron.position.set(n.baseX, by + 0.1, n.baseZ);
    apron.receiveShadow = true;
    group.add(apron);

    const runwayMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    for (const rzOff of [-105, -35]) {
      const rw = new THREE.Mesh(new THREE.BoxGeometry(560, 0.36, 32), runwayMat);
      rw.position.set(n.baseX, by + 0.17, n.baseZ + rzOff);
      const cl = new THREE.Mesh(new THREE.BoxGeometry(530, 0.38, 1.4), stripeMat);
      cl.position.set(n.baseX, by + 0.19, n.baseZ + rzOff);
      group.add(rw, cl);
    }

    const hangarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.4 });
    const hangarAccentMat = new THREE.MeshStandardMaterial({ color: n.colorHex, roughness: 0.45, metalness: 0.3 });
    for (let hi = 0; hi < 4; hi++) {
      const hx = n.baseX - 210 + hi * 140;
      const hz = n.baseZ + 115;
      const hangar = new THREE.Mesh(new THREE.BoxGeometry(58, 18, 44), hangarMat);
      hangar.position.set(hx, by + 9, hz);
      const hTrim = new THREE.Mesh(new THREE.BoxGeometry(60, 1.8, 46), hangarAccentMat);
      hTrim.position.set(hx, by + 17.5, hz);
      group.add(hangar, hTrim);
      colliders.push({
        id: `reg_hangar_${n.id}_${hi}`,
        minX: hx - 29,
        maxX: hx + 29,
        minZ: hz - 22,
        maxZ: hz + 22,
        height: by + 18,
        source: 'facility',
      });
    }

    const ctrlX = n.baseX + 240;
    const ctrlZ = n.baseZ + 38;
    const ctrlShaft = new THREE.Mesh(new THREE.BoxGeometry(10, 30, 10), hangarMat);
    ctrlShaft.position.set(ctrlX, by + 15, ctrlZ);
    const ctrlCab = new THREE.Mesh(
      new THREE.CylinderGeometry(8, 6.5, 6, 8),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.25, metalness: 0.6 }),
    );
    ctrlCab.position.set(ctrlX, by + 32, ctrlZ);
    group.add(ctrlShaft, ctrlCab);
    colliders.push({
      id: `reg_ctrl_${n.id}`,
      minX: ctrlX - 6,
      maxX: ctrlX + 6,
      minZ: ctrlZ - 6,
      maxZ: ctrlZ + 6,
      height: by + 35,
      source: 'facility',
    });

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
    const wallH = 7.5;
    const wallThick = 3.2;
    const gateHalf = 28;
    const sideLen = baseW / 2 - gateHalf;
    const wallSpecs: [number, number, number, number][] = [
      [n.baseX, n.baseZ - baseD / 2, baseW, wallThick],
      [n.baseX - baseW / 2, n.baseZ, wallThick, baseD],
      [n.baseX + baseW / 2, n.baseZ, wallThick, baseD],
      [n.baseX - gateHalf - sideLen / 2, n.baseZ + baseD / 2, sideLen, wallThick],
      [n.baseX + gateHalf + sideLen / 2, n.baseZ + baseD / 2, sideLen, wallThick],
    ];
    wallSpecs.forEach(([wx, wz, ww, wd], wi) => {
      const wm = new THREE.Mesh(new THREE.BoxGeometry(ww, wallH, wd), wallMat);
      wm.position.set(wx, by + wallH / 2, wz);
      group.add(wm);
      colliders.push({
        id: `reg_wall_${n.id}_${wi}`,
        minX: wx - ww / 2,
        maxX: wx + ww / 2,
        minZ: wz - wd / 2,
        maxZ: wz + wd / 2,
        height: by + wallH,
        source: 'facility',
      });
    });

    const gateArch = new THREE.Mesh(new THREE.BoxGeometry(gateHalf * 2 + 8, 4.5, 6), hangarMat);
    gateArch.position.set(n.baseX, by + 13.5, n.baseZ + baseD / 2);
    const gatePillarL = new THREE.Mesh(new THREE.BoxGeometry(5, 14, 6), wallMat);
    gatePillarL.position.set(n.baseX - gateHalf - 1.5, by + 7, n.baseZ + baseD / 2);
    const gatePillarR = new THREE.Mesh(new THREE.BoxGeometry(5, 14, 6), wallMat);
    gatePillarR.position.set(n.baseX + gateHalf + 1.5, by + 7, n.baseZ + baseD / 2);
    const baseSign = createSignboardMesh(n.baseName, '#0f172a', n.color, n.color, 36, 7.2);
    baseSign.position.set(n.baseX, by + 19.5, n.baseZ + baseD / 2);
    group.add(gateArch, gatePillarL, gatePillarR, baseSign);

    // 6. Expanded Naval Pier & Dockyard at (n.harborX, n.harborZ)
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(165, 2.6, 36),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82 }),
    );
    pier.position.set(n.harborX, 1.3, n.harborZ);
    const craneL = new THREE.Mesh(new THREE.BoxGeometry(4, 18, 4), hangarAccentMat);
    craneL.position.set(n.harborX - 36, 10, n.harborZ - 10);
    const craneR = new THREE.Mesh(new THREE.BoxGeometry(4, 18, 4), hangarAccentMat);
    craneR.position.set(n.harborX + 36, 10, n.harborZ + 10);
    const portSign = createSignboardMesh(`${n.capitalName} 軍港`, '#0f172a', n.color, n.color, 26, 5.2);
    portSign.position.set(n.harborX, 12.5, n.harborZ);
    group.add(pier, craneL, craneR, portSign);

    // 7. Architecturally Distinct Urban Buildings per World archStyle
    for (let gx = -560; gx <= 560; gx += 48) {
      for (let gz = -560; gz <= 560; gz += 48) {
        const modX = Math.abs(((gx % 120) + 120) % 120);
        const modZ = Math.abs(((gz % 120) + 120) % 120);
        if (modX < 20 || modX > 100 || modZ < 20 || modZ > 100) continue;
        if (Math.hypot(gx, gz) < 95) continue;
        if (n.cityLayout === 'boulevard_park' && Math.abs(gz) < 62) continue;
        if (Math.abs(gx + 135) < 36 && Math.abs(gz + 95) < 34) continue;
        if (Math.abs(gx - 135) < 30 && Math.abs(gz + 88) < 30) continue;
        if (Math.abs(gx - 68) < 28 && Math.abs(gz + 58) < 28) continue;
        if (Math.abs(gz - 88) < 26 && gx > -145 && gx < 45) continue;
        if (Math.abs(gz - 175) < 24) continue;
        if (Math.abs(gx + 65) < 34 && Math.abs(gz + 175) < 34) continue;
        if (Math.abs(gx - 200) < 42 && Math.abs(gz) < 90) continue;
        if (Math.abs(gx + 185) < 52 && Math.abs(gz + 165) < 52) continue;

        const wx = n.centerX + gx;
        const wz = n.centerZ + gz;
        if (Math.abs(wx - n.baseX) < baseW / 2 + 28 && Math.abs(wz - n.baseZ) < baseD / 2 + 28) continue;
        if (isWaterAt(wx, wz)) continue;

        const hash = Math.abs(gx * 7 + gz * 13);
        const w = 17 + (hash % 10);
        const d = 17 + ((hash * 3) % 10);
        let h = 20 + (hash % 48);
        const gy = getTerrainHeight(wx, wz);

        if (n.archStyle === 'haussmann_stone') {
          // Paris Haussmann limestone townhouses with dark slate mansard roofs
          h = 18 + (hash % 16);
          dummy.position.set(wx, gy + h / 2 - 1, wz);
          dummy.scale.set(w + 2, h + 2, d + 2);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          bldgLimestoneMatrices.push(dummy.matrix.clone());
          dummy.position.set(wx, gy + h + 3.2, wz);
          dummy.scale.set(w * 1.24, 6.8, d * 1.24);
          dummy.updateMatrix();
          bldgMachiyaRoofMatrices.push(dummy.matrix.clone());
        } else if (n.archStyle === 'italian_terracotta') {
          // Rome / Tuscany warm stone villas with red-orange terracotta roofs
          h = 14 + (hash % 15);
          dummy.position.set(wx, gy + h / 2 - 1, wz);
          dummy.scale.set(w + 1, h + 2, d + 1);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          bldgLimestoneMatrices.push(dummy.matrix.clone());
          dummy.position.set(wx, gy + h + 3.2, wz);
          dummy.scale.set(w * 1.26, 6.8, d * 1.26);
          dummy.updateMatrix();
          bldgTerracottaRoofMatrices.push(dummy.matrix.clone());
        } else if (n.archStyle === 'bavarian_timber') {
          // Germany Bavarian gables + modern Berlin offices
          if (hash % 2 === 0) {
            h = 15 + (hash % 18);
            dummy.position.set(wx, gy + h / 2 - 1, wz);
            dummy.scale.set(w, h + 2, d);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            bldgWarmMatrices.push(dummy.matrix.clone());
            dummy.position.set(wx, gy + h + 5, wz);
            dummy.scale.set(w * 1.18, 10, d * 1.18);
            dummy.updateMatrix();
            bldgAlpineRoofMatrices.push(dummy.matrix.clone());
          } else {
            h = 34 + (hash % 46);
            dummy.position.set(wx, gy + h / 2 - 1.5, wz);
            dummy.scale.set(w, h + 3, d);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            bldgGlassMatrices.push(dummy.matrix.clone());
          }
        } else if (n.archStyle === 'london_brick') {
          if (hash % 3 !== 0) {
            h = 16 + (hash % 24);
            dummy.position.set(wx, gy + h / 2 - 1, wz);
            dummy.scale.set(w + 3, h + 2, d);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            bldgBrickMatrices.push(dummy.matrix.clone());
          } else {
            h = 38 + (hash % 56);
            dummy.position.set(wx, gy + h / 2 - 1.5, wz);
            dummy.scale.set(w, h + 3, d);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            bldgGlassMatrices.push(dummy.matrix.clone());
          }
        } else if (n.archStyle === 'manhattan_deco') {
          // New York tall skyscrapers
          h = 44 + (hash % 74);
          dummy.position.set(wx, gy + h / 2 - 1.5, wz);
          dummy.scale.set(w, h + 3, d);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          if (hash % 3 === 0) bldgWarmMatrices.push(dummy.matrix.clone());
          else bldgGlassMatrices.push(dummy.matrix.clone());
        } else if (n.archStyle === 'chinese_imperial') {
          if (hash % 3 === 0) {
            h = 16 + (hash % 16);
            dummy.position.set(wx, gy + h / 2 - 1, wz);
            dummy.scale.set(w, h + 2, d);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            bldgImperialMatrices.push(dummy.matrix.clone());
          } else {
            h = 36 + (hash % 68);
            dummy.position.set(wx, gy + h / 2 - 1.5, wz);
            dummy.scale.set(w, h + 3, d);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            if (hash % 2 === 0) bldgNeonMatrices.push(dummy.matrix.clone());
            else bldgGlassMatrices.push(dummy.matrix.clone());
          }
        } else if (n.archStyle === 'egyptian_sandstone') {
          h = 14 + (hash % 26);
          dummy.position.set(wx, gy + h / 2 - 1, wz);
          dummy.scale.set(w + 2, h + 2, d + 2);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          bldgSandstoneMatrices.push(dummy.matrix.clone());
        } else if (n.archStyle === 'mughal_marble') {
          h = 18 + (hash % 32);
          dummy.position.set(wx, gy + h / 2 - 1, wz);
          dummy.scale.set(w + 1, h + 2, d + 1);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          if (hash % 2 === 0) bldgCoralMatrices.push(dummy.matrix.clone());
          else bldgSandstoneMatrices.push(dummy.matrix.clone());
        } else {
          // rio_modern (Brazil) & coral_resort (Australia)
          h = 24 + (hash % 52);
          dummy.position.set(wx, gy + h / 2 - 1.5, wz);
          dummy.scale.set(w + 1, h + 3, d);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          if (hash % 2 === 0) bldgCoralMatrices.push(dummy.matrix.clone());
          else bldgGlassMatrices.push(dummy.matrix.clone());
        }

        colliders.push({
          id: `reg_bldg_${n.id}_${gx}_${gz}`,
          minX: wx - w / 2,
          maxX: wx + w / 2,
          minZ: wz - d / 2,
          maxZ: wz + d / 2,
          height: gy + h,
          source: 'facility',
        });
      }
    }

    // 8. 3D Cascading Waterfalls (崖・滝・滝壺の白波)
    for (const wf of getRegionalWaterfallSites(n)) {
      const wfGroup = new THREE.Group();
      const poolY = 0.08;
      wfGroup.position.set(wf.x, poolY, wf.z);
      wfGroup.rotation.y = wf.facingAngle;

      const cliffRock = new THREE.Mesh(
        new THREE.BoxGeometry(wf.width * 1.45, wf.cliffHeight + 12, 24),
        new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.92 }),
      );
      cliffRock.position.set(0, wf.cliffHeight * 0.5 - 4, 14);

      const fallSheet = new THREE.Mesh(
        new THREE.BoxGeometry(wf.width, wf.cliffHeight, 3.6),
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.55,
          roughness: 0.15,
          transparent: true,
          opacity: 0.86,
        }),
      );
      fallSheet.position.set(0, wf.cliffHeight * 0.5 - 1, 0);

      const foamOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(wf.width * 0.85, wf.width * 0.95, 1.4, 18),
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          emissive: 0x7dd3fc,
          emissiveIntensity: 0.5,
          transparent: true,
          opacity: 0.82,
        }),
      );
      foamOuter.position.set(0, 0.25, -4);
      wfGroup.add(cliffRock, fallSheet, foamOuter);
      group.add(wfGroup);
    }

    // 9. Giant Mountains & Active Magma Volcano Landmarks
    for (const pk of getRegionalPeakSites(n)) {
      if (pk.kind === 'volcano') {
        const lavaMat = new THREE.MeshStandardMaterial({
          color: 0xfb923c,
          emissive: 0xea580c,
          emissiveIntensity: 1.85,
          roughness: 0.25,
        });
        const lavaPool = new THREE.Mesh(new THREE.CylinderGeometry(72, 60, 4, 18), lavaMat);
        lavaPool.position.set(pk.x, pk.height * 0.86 - 24, pk.z);
        group.add(lavaPool);
      } else {
        const spireHex =
          pk.kind === 'snow_peak'
            ? 0xf8fafc
            : pk.kind === 'autumn_peak'
              ? 0xb45309
              : pk.kind === 'cedar_peak'
                ? 0x166534
                : 0x57534e;
        for (let sp = 0; sp < 4; sp++) {
          const ang = (sp / 4) * Math.PI * 2 + 0.4;
          const ox = pk.x + Math.cos(ang) * 95;
          const oz = pk.z + Math.sin(ang) * 95;
          const gy = getTerrainHeight(ox, oz);
          const sh = pk.height * (0.42 + (sp % 2) * 0.12);
          dummy.position.set(ox, gy + sh * 0.35, oz);
          dummy.scale.set(82, sh, 82);
          dummy.rotation.set(0, ang, 0);
          dummy.updateMatrix();
          mountainMatrices.push(dummy.matrix.clone());
          mountainColors.push(spireHex);
        }
      }
    }

    // 10. Region-Specific Desert Mesas/Cacti & Forests across expanded landmasses
    const crownHex =
      n.natureType === 'alpine_forest' || n.natureType === 'monsoon_peaks'
        ? 0xe2e8f0
        : n.natureType === 'outback_coral' || n.natureType === 'amazon_rainforest'
          ? 0x22c55e
          : n.natureType === 'canyon_mesa'
            ? 0x4d7c0f
            : 0x15803d;
    const altCrownHex =
      n.natureType === 'mediterranean_olive'
        ? 0x65a30d
        : n.natureType === 'alpine_forest' || n.natureType === 'monsoon_peaks'
          ? 0x15803d
          : n.natureType === 'amazon_rainforest'
            ? 0x16a34a
            : 0x166534;

    for (let t = 0; t < 90; t++) {
      const ang = (t * 2.39996) % (Math.PI * 2);
      const rad = 740 + ((t * 97) % Math.max(850, n.landRadius - 960));
      const fx = n.centerX + Math.cos(ang) * rad;
      const fz = n.centerZ + Math.sin(ang) * rad;
      if (Math.abs(fx - n.baseX) < baseW / 2 + 55 && Math.abs(fz - n.baseZ) < baseD / 2 + 55) continue;
      const info = getRegionalTerrainInfo(fx, fz, n);
      if (info.height < 0.8 || info.surface === 'ocean' || info.surface === 'river' || info.surface === 'lava') continue;

      if (info.surface === 'desert') {
        if (t % 3 === 0) {
          const radM = 18 + (t % 16);
          const hM = 20 + (t % 24);
          dummy.position.set(fx, info.height + hM / 2 - 3, fz);
          dummy.scale.set(radM, hM + 6, radM * 0.85);
          dummy.rotation.set(0, ang, 0);
          dummy.updateMatrix();
          regionalMesaMatrices.push(dummy.matrix.clone());
          regionalMesaColors.push(0xa84e24);
        } else {
          const sc = 1.0 + (t % 4) * 0.25;
          dummy.position.set(fx, info.height, fz);
          dummy.scale.set(sc, sc, sc);
          dummy.rotation.set(0, ang, 0);
          dummy.updateMatrix();
          regionalCactiMatrices.push(dummy.matrix.clone());
        }
        continue;
      }

      if (n.terrainFeature === 'grand_canyon' && t % 5 === 0) {
        const radM = 18 + (t % 14);
        const hM = 20 + (t % 24);
        dummy.position.set(fx, info.height + hM / 2 - 3, fz);
        dummy.scale.set(radM, hM + 4, radM);
        dummy.rotation.set(0, ang, 0);
        dummy.updateMatrix();
        regionalMesaMatrices.push(dummy.matrix.clone());
        regionalMesaColors.push(0x9a4c28);
        continue;
      }

      const s = 1.25 + (t % 4) * 0.28;
      dummy.position.set(fx, info.height, fz);
      dummy.scale.set(s, s * (n.natureType === 'mediterranean_olive' ? 1.4 : 1.0), s);
      dummy.rotation.set(0, ang, 0);
      dummy.updateMatrix();
      treeTrunkMatrices.push(dummy.matrix.clone());
      treeCrownMatrices.push(dummy.matrix.clone());
      treeCrownColors.push(t % 2 === 0 ? crownHex : altCrownHex);
    }
  }

  // Emit batched InstancedMeshes for crisp 60fps performance across all 10 expanded nations!
  const addBoxInst = (matrices: THREE.Matrix4[], mat: THREE.Material) => {
    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(unitBox, mat, matrices.length);
    matrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.computeBoundingSphere();
    group.add(inst);
  };
  addBoxInst(bldgGlassMatrices, glassMat);
  addBoxInst(bldgWarmMatrices, warmMat);
  addBoxInst(bldgNeonMatrices, neonMat);
  addBoxInst(bldgMachiyaWallMatrices, machiyaWallMat);
  addBoxInst(bldgBrickMatrices, brickWallMat);
  addBoxInst(bldgLimestoneMatrices, limestoneWallMat);
  addBoxInst(bldgSandstoneMatrices, sandstoneWallMat);
  addBoxInst(bldgImperialMatrices, imperialWallMat);
  addBoxInst(bldgCoralMatrices, coralWallMat);

  if (bldgMachiyaRoofMatrices.length > 0) {
    const inst = new THREE.InstancedMesh(unitPitchRoof, machiyaRoofMat, bldgMachiyaRoofMatrices.length);
    bldgMachiyaRoofMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.computeBoundingSphere();
    group.add(inst);
  }
  if (bldgTerracottaRoofMatrices.length > 0) {
    const inst = new THREE.InstancedMesh(unitPitchRoof, terracottaRoofMat, bldgTerracottaRoofMatrices.length);
    bldgTerracottaRoofMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.computeBoundingSphere();
    group.add(inst);
  }
  if (bldgAlpineRoofMatrices.length > 0) {
    const inst = new THREE.InstancedMesh(unitPitchRoof, alpineRoofMat, bldgAlpineRoofMatrices.length);
    bldgAlpineRoofMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.computeBoundingSphere();
    group.add(inst);
  }

  if (treeTrunkMatrices.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 4.2, 6);
    trunkGeo.translate(0, 2.1, 0);
    const crownGeo = createClusteredTreeCrownGeometry();
    const instTr = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }),
      treeTrunkMatrices.length,
    );
    const instCr = new THREE.InstancedMesh(
      crownGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }),
      treeCrownMatrices.length,
    );
    const colTmp = new THREE.Color();
    treeTrunkMatrices.forEach((m, i) => {
      instTr.setMatrixAt(i, m);
      instCr.setMatrixAt(i, treeCrownMatrices[i]);
      colTmp.setHex(treeCrownColors[i]);
      instCr.setColorAt(i, colTmp);
    });
    instTr.computeBoundingSphere();
    instCr.computeBoundingSphere();
    group.add(instTr, instCr);
  }
  if (mountainMatrices.length > 0) {
    const peakGeo = new THREE.ConeGeometry(1, 1, 7);
    const instPk = new THREE.InstancedMesh(
      peakGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
      mountainMatrices.length,
    );
    const colTmp = new THREE.Color();
    mountainMatrices.forEach((m, i) => {
      instPk.setMatrixAt(i, m);
      colTmp.setHex(mountainColors[i]);
      instPk.setColorAt(i, colTmp);
    });
    instPk.computeBoundingSphere();
    group.add(instPk);
  }
  if (regionalMesaMatrices.length > 0) {
    const mGeo = new THREE.CylinderGeometry(0.62, 1.0, 1, 7);
    const instM = new THREE.InstancedMesh(
      mGeo,
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }),
      regionalMesaMatrices.length,
    );
    const colTmp = new THREE.Color();
    regionalMesaMatrices.forEach((m, i) => {
      instM.setMatrixAt(i, m);
      colTmp.setHex(regionalMesaColors[i]);
      instM.setColorAt(i, colTmp);
    });
    instM.computeBoundingSphere();
    group.add(instM);
  }
  if (regionalCactiMatrices.length > 0) {
    const cGeo = new THREE.CylinderGeometry(0.35, 0.42, 4.5, 7);
    cGeo.translate(0, 2.25, 0);
    const instC = new THREE.InstancedMesh(
      cGeo,
      new THREE.MeshStandardMaterial({ color: 0x3f7a2c, roughness: 0.85 }),
      regionalCactiMatrices.length,
    );
    regionalCactiMatrices.forEach((m, i) => instC.setMatrixAt(i, m));
    instC.computeBoundingSphere();
    group.add(instC);
  }

  return { group, colliders, trains };
}

