import React, { useEffect, useRef } from 'react';
import {
  findRegionalNationAt,
  getRegionalCoastRadius,
  getRegionalTerrainInfo,
  REGIONAL_NATION_DEFS,
} from '../game/nationWarSystem';
import { getBiomeAt, getTerrainHeight, GREAT_LAKE, ISLANDS } from '../game/rules';
import { MinimapBlip } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  cameraYaw: number;
  blips: MinimapBlip[];
}

function lerpChannel(a: number, b: number, t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return Math.round(a + (b - a) * c);
}

function lerpRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
  shade = 1,
): [number, number, number] {
  return [
    Math.max(0, Math.min(255, Math.round(lerpChannel(c1[0], c2[0], t) * shade))),
    Math.max(0, Math.min(255, Math.round(lerpChannel(c1[1], c2[1], t) * shade))),
    Math.max(0, Math.min(255, Math.round(lerpChannel(c1[2], c2[2], t) * shade))),
  ];
}

function hexToRgbTuple(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

/**
 * Computes terrain color matching 3D vertex colors in createTerrainAndOcean() + coastal bathymetry.
 */
function sampleTerrainMinimapRgb(x: number, z: number): [number, number, number] {
  const y = getTerrainHeight(x, z);
  const biome = getBiomeAt(x, z);
  const reg = findRegionalNationAt(x, z);

  // Subtle NW hillshade so dunes, island peaks, and mountains show relief
  const ySample = getTerrainHeight(x + 18, z + 18);
  const slope = Math.max(-0.18, Math.min(0.18, (y - ySample) * 0.032));
  const shade = 1 + slope;

  if (reg) {
    const info = getRegionalTerrainInfo(x, z, reg);
    if (info.surface === 'ocean') {
      if (info.height > -1.6) return [14, 116, 144];
      if (info.height > -5.5) return [12, 74, 110];
      return [10, 50, 82];
    }
    if (info.surface === 'river') {
      return [6, 182, 212];
    }
    if (info.surface === 'lava') {
      return [249, 115, 22];
    }
    if (info.surface === 'volcano') {
      return lerpRgb([55, 48, 52], [120, 53, 15], Math.min(1, info.height / 140), shade);
    }
    if (info.surface === 'desert') {
      return lerpRgb([225, 173, 98], [180, 92, 44], Math.min(0.65, Math.max(0, (info.height - 6) / 14)), shade);
    }
    if (info.surface === 'coral_sand') {
      return lerpRgb([254, 243, 199], [253, 224, 138], 0.4, shade);
    }
    if (info.surface === 'snow') {
      return lerpRgb([219, 234, 254], [248, 250, 252], Math.min(1, (info.height - 10) / 80), shade);
    }
    if (info.surface === 'autumn') {
      return lerpRgb([180, 83, 9], [220, 38, 38], Math.min(0.75, info.height / 70), shade);
    }
    if (info.surface === 'moss') {
      return lerpRgb([34, 120, 62], [74, 148, 86], Math.min(0.8, info.height / 45), shade);
    }
    if (info.surface === 'canyon') {
      return lerpRgb([87, 83, 78], [146, 120, 96], Math.min(0.75, info.height / 75), shade);
    }
    if (info.surface === 'urban' || biome === 'regional_city') {
      return lerpRgb([51, 65, 85], hexToRgbTuple(reg.colorHex), 0.22, shade);
    }
    return lerpRgb([22, 101, 52], [20, 83, 45], Math.min(1, info.height / 24), shade);
  }

  if (biome === 'desert') {
    const rocky = Math.min(1, Math.max(0, (y - 9) / 10));
    return lerpRgb([217, 155, 82], [154, 76, 40], rocky * 0.75, shade);
  }
  if (biome === 'island') {
    if (y < -0.22) return [14, 116, 144];
    if (y < 1.35) {
      return lerpRgb([231, 198, 139], [217, 180, 114], 0.3, shade);
    }
    return lerpRgb([31, 107, 54], [20, 83, 45], Math.min(1, y / 22), shade);
  }
  if (biome === 'ocean') {
    if (y > -1.8) return [2, 132, 199];
    if (y > -6.5) return [12, 74, 110];
    return [9, 48, 82];
  }
  if (biome === 'beach') {
    return lerpRgb([231, 198, 139], [202, 138, 4], 0.25, shade);
  }
  if (biome === 'airbase') {
    return [63, 71, 86];
  }
  if (biome === 'dictatorship') {
    return lerpRgb([39, 39, 42], [120, 53, 15], Math.min(1, y / 10) * 0.55, shade);
  }
  if (biome === 'dictator_base') {
    return [46, 42, 54];
  }
  if (biome === 'dictator_forest') {
    return lerpRgb([22, 101, 52], [20, 83, 45], Math.min(1, y / 14), shade);
  }
  if (biome === 'dictator_lake') {
    return [2, 132, 199];
  }

  // Tsukuba urban concrete + wooded sloped hills
  const slopeShade = Math.min(1, Math.max(0, y / 14));
  return lerpRgb([51, 65, 85], [54, 83, 68], slopeShade * 0.65, shade);
}

const TERRAIN_GRID_SIZE = 54;

export const Minimap: React.FC<MinimapProps> = ({ playerX, playerZ, cameraYaw, blips }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const range = 920; // Broader 920m radar radius matching enlarged minimap
    const scale = cx / range;

    // 1. Render real terrain-colored raster matched pixel-for-pixel to camera orientation
    if (!offscreenRef.current) {
      const off = document.createElement('canvas');
      off.width = TERRAIN_GRID_SIZE;
      off.height = TERRAIN_GRID_SIZE;
      offscreenRef.current = off;
      const offCtx = off.getContext('2d');
      if (offCtx) {
        imageDataRef.current = offCtx.createImageData(TERRAIN_GRID_SIZE, TERRAIN_GRID_SIZE);
      }
    }

    const offCanvas = offscreenRef.current;
    const imgData = imageDataRef.current;
    if (offCanvas && imgData) {
      const offCtx = offCanvas.getContext('2d');
      if (offCtx) {
        const halfG = TERRAIN_GRID_SIZE / 2;
        const stepMeters = range / halfG;
        const cosYaw = Math.cos(cameraYaw);
        const sinYaw = Math.sin(cameraYaw);
        const data = imgData.data;

        for (let gy = 0; gy < TERRAIN_GRID_SIZE; gy++) {
          const uy = (gy + 0.5 - halfG) * stepMeters;
          for (let gx = 0; gx < TERRAIN_GRID_SIZE; gx++) {
            const ux = (gx + 0.5 - halfG) * stepMeters;
            const wx = playerX + ux * cosYaw + uy * sinYaw;
            const wz = playerZ - ux * sinYaw + uy * cosYaw;
            const [r, g, b] = sampleTerrainMinimapRgb(wx, wz);
            const idx = (gy * TERRAIN_GRID_SIZE + gx) * 4;
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            data[idx + 3] = 255;
          }
        }
        offCtx.putImageData(imgData, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(offCanvas, 0, 0, w, h);
      }
    } else {
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Crisp vector overlays: Roads, Runways, Great Lake shoreline, Island Fuel Pads & Nation borders
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(cameraYaw);

    // Hyakuri Air Base runways (550, -360)
    const hyakuriX = (550 - playerX) * scale;
    const hyakuriZ = (-360 - playerZ) * scale;
    if (Math.hypot(hyakuriX, hyakuriZ) < cx + 180) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(hyakuriX - 240 * scale, hyakuriZ - 160 * scale, 480 * scale, 320 * scale);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(hyakuriX - 210 * scale, hyakuriZ - 40 * scale);
      ctx.lineTo(hyakuriX + 210 * scale, hyakuriZ - 40 * scale);
      ctx.moveTo(hyakuriX - 210 * scale, hyakuriZ + 45 * scale);
      ctx.lineTo(hyakuriX + 210 * scale, hyakuriZ + 45 * scale);
      ctx.stroke();
    }

    // Tsukuba avenue grid lines clipped to urban district
    if (Math.abs(playerX) < 2200 && Math.abs(playerZ) < 2300) {
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.3)';
      ctx.lineWidth = 1.6;
      const cityMinX = (-1040 - playerX) * scale;
      const cityMaxX = (1020 - playerX) * scale;
      const cityMinZ = (-1280 - playerZ) * scale;
      const cityMaxZ = (1280 - playerZ) * scale;
      for (let g = -960; g <= 960; g += 160) {
        const rx = (g - playerX) * scale;
        const rz = (g - playerZ) * scale;
        ctx.beginPath();
        ctx.moveTo(rx, cityMinZ);
        ctx.lineTo(rx, cityMaxZ);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cityMinX, rz);
        ctx.lineTo(cityMaxX, rz);
        ctx.stroke();
      }
    }

    // Foreign Nation crimson/gold avenue grid lines
    if (playerX > 1900 && playerX < 5400 && Math.abs(playerZ) < 2200) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.lineWidth = 1.6;
      const cityMinZ = (-1280 - playerZ) * scale;
      const cityMaxZ = (1280 - playerZ) * scale;
      const dictMinX = (3060 - playerX) * scale;
      const dictMaxX = (4220 - playerX) * scale;
      for (let g = 3100; g <= 4200; g += 220) {
        const rx = (g - playerX) * scale;
        ctx.beginPath();
        ctx.moveTo(rx, cityMinZ);
        ctx.lineTo(rx, cityMaxZ);
        ctx.stroke();
      }
      for (let gz = -1100; gz <= 1100; gz += 240) {
        const rz = (gz - playerZ) * scale;
        ctx.beginPath();
        ctx.moveTo(dictMinX, rz);
        ctx.lineTo(dictMaxX, rz);
        ctx.stroke();
      }
    }

    // 10 Regional Japanese City Nation organic coastlines, layout-specific streets & 640x440 military bases
    for (const rn of REGIONAL_NATION_DEFS) {
      const nx = (rn.centerX - playerX) * scale;
      const nz = (rn.centerZ - playerZ) * scale;
      const nr = rn.landRadius * scale;
      if (Math.hypot(nx, nz) > cx + nr + 30) continue;

      // Organic non-circular shoreline outline
      ctx.strokeStyle = rn.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const borderSteps = 36;
      for (let s = 0; s <= borderSteps; s++) {
        const ang = (s / borderSteps) * Math.PI * 2;
        const rr = getRegionalCoastRadius(ang, rn) * scale;
        const bxPos = nx + Math.cos(ang) * rr;
        const bzPos = nz + Math.sin(ang) * rr;
        if (s === 0) ctx.moveTo(bxPos, bzPos);
        else ctx.lineTo(bxPos, bzPos);
      }
      ctx.closePath();
      ctx.stroke();

      // City-layout-specific street & avenue pattern
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      ctx.lineWidth = 1.1;
      if (rn.cityLayout === 'radial_moat' || rn.cityLayout === 'lagoon_ring') {
        for (const rOff of [140, 290, 460]) {
          ctx.beginPath();
          ctx.arc(nx, nz, rOff * scale, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let sp = 0; sp < 4; sp++) {
          const ang = (sp / 4) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(nx - Math.cos(ang) * 560 * scale, nz - Math.sin(ang) * 560 * scale);
          ctx.lineTo(nx + Math.cos(ang) * 560 * scale, nz + Math.sin(ang) * 560 * scale);
          ctx.stroke();
        }
      } else if (rn.cityLayout === 'twin_canal' || rn.cityLayout === 'shrine_axis') {
        for (const roadOff of [-420, -210, 0, 210, 420]) {
          const gx = (rn.centerX + roadOff - playerX) * scale;
          const gz = (rn.centerZ + roadOff - playerZ) * scale;
          ctx.beginPath();
          ctx.moveTo(gx, nz - 580 * scale);
          ctx.lineTo(gx, nz + 580 * scale);
          ctx.moveTo(nx - 580 * scale, gz);
          ctx.lineTo(nx + 580 * scale, gz);
          ctx.stroke();
        }
      } else {
        for (const roadOff of [-360, -240, -120, 0, 120, 240, 360]) {
          const gx = (rn.centerX + roadOff - playerX) * scale;
          const gz = (rn.centerZ + roadOff - playerZ) * scale;
          ctx.beginPath();
          ctx.moveTo(gx, nz - 620 * scale);
          ctx.lineTo(gx, nz + 620 * scale);
          ctx.moveTo(nx - 620 * scale, gz);
          ctx.lineTo(nx + 620 * scale, gz);
          ctx.stroke();
        }
      }

      // 640m x 440m Military Base tarmac & twin 560m runways
      const bx = (rn.baseX - playerX) * scale;
      const bz = (rn.baseZ - playerZ) * scale;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(bx - 320 * scale, bz - 220 * scale, 640 * scale, 440 * scale);
      ctx.strokeStyle = rn.color;
      ctx.lineWidth = 1.1;
      ctx.strokeRect(bx - 320 * scale, bz - 220 * scale, 640 * scale, 440 * scale);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.6)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(bx - 280 * scale, bz - 105 * scale);
      ctx.lineTo(bx + 280 * scale, bz - 105 * scale);
      ctx.moveTo(bx - 280 * scale, bz - 35 * scale);
      ctx.lineTo(bx + 280 * scale, bz - 35 * scale);
      ctx.stroke();
    }

    // Great Lake crisp shoreline ring
    const lakeX = (GREAT_LAKE.x - playerX) * scale;
    const lakeZ = (GREAT_LAKE.z - playerZ) * scale;
    if (Math.hypot(lakeX, lakeZ) < cx + GREAT_LAKE.radius * scale + 15) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(lakeX, lakeZ, GREAT_LAKE.radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Island shoreline rims + Aircraft Fuel Pad aprons
    for (const isl of ISLANDS) {
      const ix = (isl.x - playerX) * scale;
      const iz = (isl.z - playerZ) * scale;
      const ir = isl.radius * scale;
      if (Math.hypot(ix, iz) > cx + ir + 15) continue;

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(ix, iz, ir, 0, Math.PI * 2);
      ctx.stroke();

      const fx = (isl.fuelPadX - playerX) * scale;
      const fz = (isl.fuelPadZ - playerZ) * scale;
      ctx.fillStyle = '#f97316';
      ctx.fillRect(fx - 3.5, fz - 2.5, 7, 5);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1;
      ctx.strokeRect(fx - 3.5, fz - 2.5, 7, 5);
    }

    // Draw radar blips
    for (const b of blips) {
      let dx = (b.x - playerX) * scale;
      let dz = (b.z - playerZ) * scale;
      const d = Math.hypot(dx, dz);
      if (d > cx - 7) {
        if (b.kind !== 'mission' && b.kind !== 'facility' && b.kind !== 'island' && b.kind !== 'warship') continue;
        dx = (dx / d) * (cx - 7);
        dz = (dz / d) * (cx - 7);
      }
      ctx.fillStyle = b.color;
      ctx.beginPath();
      const rad =
        b.kind === 'mission'
          ? 5.2
          : b.kind === 'facility' || b.kind === 'island' || b.kind === 'warship'
            ? 3.8
            : b.kind === 'heli' || b.kind === 'jet' || b.kind === 'bomber' || b.kind === 'shark'
              ? 3.2
              : 2.5;
      ctx.arc(dx, dz, rad, 0, Math.PI * 2);
      ctx.fill();
      if (b.kind === 'mission' || b.kind === 'heli' || b.kind === 'jet' || b.kind === 'bomber' || b.kind === 'warship') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
    ctx.restore();

    // Subtle radar ring & player forward view cone + chevron at center
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, cx * 0.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 32, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx - 5.5, cy + 5.5);
    ctx.lineTo(cx + 5.5, cy + 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }, [playerX, playerZ, cameraYaw, blips]);

  return (
    <div className="relative w-24 h-24 sm:w-44 sm:h-44 shrink-0 rounded-xl overflow-hidden border-2 border-slate-500/85 bg-slate-950 shadow-xl pointer-events-none">
      <canvas ref={canvasRef} width={184} height={184} className="w-full h-full block" />
      <span className="hidden sm:inline absolute bottom-1 right-1.5 text-[9px] font-mono-num text-slate-200 bg-slate-950/85 px-1.5 py-0.5 rounded border border-slate-700/70">
        WORLD MAP 27KM
      </span>
    </div>
  );
};
