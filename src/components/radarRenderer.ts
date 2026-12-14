import {
  ATRIUM_HALF_Z,
  ATRIUM_PROPS,
  BALCONY_INNER_Z,
  DOOR_HALF_WIDTH,
  ESCALATOR_RAMPS,
  F3_ENTRY_DECKS,
  LANDING_INNER_X,
  MALL_HALF_W,
  STORES_BY_FLOOR,
  STORE_DEPTH,
  type FloorNumber,
  type StoreDef,
} from '../data/mallLayout';
import { WORLD_TELEMETRY } from '../scene/worldTelemetry';
import { MAX_DAYS, type StoreRuntimeInfo } from '../store/useGameStore';

const WORLD_MIN_X = -MALL_HALF_W;
const WORLD_MAX_X = MALL_HALF_W;
const WORLD_MIN_Z = -(ATRIUM_HALF_Z + STORE_DEPTH); // -27
const WORLD_MAX_Z = ATRIUM_HALF_Z + STORE_DEPTH; // +27
const WORLD_SPAN_X = WORLD_MAX_X - WORLD_MIN_X; // 90
const WORLD_SPAN_Z = WORLD_MAX_Z - WORLD_MIN_Z; // 54

export interface RadarDrawOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  floor: FloorNumber;
  storeStates: Record<string, StoreRuntimeInfo>;
  day: number;
  now: number;
  detailed: boolean;
}

function drawAmberDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fillStyle = '#F59E0B';
  ctx.fill();
  ctx.strokeStyle = '#090C11';
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function drawMedicalCross(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  const arm = size * 0.34;
  ctx.fillStyle = color;
  ctx.fillRect(cx - arm, cy - size, arm * 2, size * 2);
  ctx.fillRect(cx - size, cy - arm, size * 2, arm * 2);
}

function drawBedIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.1;
  // Mattress bar
  ctx.fillRect(cx - size, cy - size * 0.15, size * 2, size * 0.65);
  // Headboard & pillow
  ctx.fillRect(cx - size, cy - size * 0.75, size * 0.55, size * 0.55);
}

function drawStoreWallsWithDoorway(
  ctx: CanvasRenderingContext2D,
  st: StoreDef,
  toX: (wx: number) => number,
  toY: (wz: number) => number
) {
  const x0 = toX(st.minX);
  const x1 = toX(st.maxX);
  const y0 = toY(st.minZ);
  const y1 = toY(st.maxZ);
  const d0 = toX(st.doorX - DOOR_HALF_WIDTH);
  const d1 = toX(st.doorX + DOOR_HALF_WIDTH);

  ctx.beginPath();
  if (st.side === 'north') {
    // Back (top), left, right walls solid; bottom storefront wall has doorway break
    ctx.moveTo(d0, y1);
    ctx.lineTo(x0, y1);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x1, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(d1, y1);
  } else {
    // Back (bottom), left, right walls solid; top storefront wall has doorway break
    ctx.moveTo(d0, y0);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0, y1);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x1, y0);
    ctx.lineTo(d1, y0);
  }
  ctx.stroke();
}

export function renderTacticalRadar({
  ctx,
  width,
  height,
  dpr,
  floor,
  storeStates,
  day,
  now,
  detailed,
}: RadarDrawOptions) {
  const padX = detailed ? 18 : 7;
  const padY = detailed ? 16 : 7;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const toX = (wx: number) => padX + ((wx - WORLD_MIN_X) / WORLD_SPAN_X) * innerW;
  const toY = (wz: number) => padY + ((wz - WORLD_MIN_Z) / WORLD_SPAN_Z) * innerH;
  const toW = (ww: number) => (ww / WORLD_SPAN_X) * innerW;
  const toH = (wd: number) => (wd / WORLD_SPAN_Z) * innerH;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Deep Tactical Charcoal Background
  ctx.fillStyle = '#090C11';
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle Dark Tactical Grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const gridStep = 9;
  for (let gx = WORLD_MIN_X; gx <= WORLD_MAX_X; gx += gridStep) {
    const cx = Math.round(toX(gx)) + 0.5;
    ctx.moveTo(cx, padY);
    ctx.lineTo(cx, height - padY);
  }
  for (let gz = WORLD_MIN_Z; gz <= WORLD_MAX_Z; gz += gridStep) {
    const cy = Math.round(toY(gz)) + 0.5;
    ctx.moveTo(padX, cy);
    ctx.lineTo(width - padX, cy);
  }
  ctx.stroke();

  // 3. Walkable Mall Corridor Floorplate
  const deckX = toX(WORLD_MIN_X);
  const deckY = toY(WORLD_MIN_Z);
  const deckW = toW(WORLD_SPAN_X);
  const deckH = toH(WORLD_SPAN_Z);
  ctx.fillStyle = '#121822';
  ctx.fillRect(deckX, deckY, deckW, deckH);

  // Floor 1 subtle atrium planters / benches architectural silhouettes
  if (floor === 1) {
    ctx.fillStyle = 'rgba(148, 163, 184, 0.11)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < ATRIUM_PROPS.length; i++) {
      const p = ATRIUM_PROPS[i];
      if (p.floor !== 1) continue;
      const px = toX(p.x - p.width / 2);
      const py = toY(p.z - p.depth / 2);
      const pw = toW(p.width);
      const ph = toH(p.depth);
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeRect(px, py, pw, ph);
    }
  }

  // Floors 2 & 3 Open Mezzanine Atrium Void
  if (floor >= 2) {
    const vx = toX(-LANDING_INNER_X);
    const vy = toY(-BALCONY_INNER_Z);
    const vw = toW(LANDING_INNER_X * 2);
    const vh = toH(BALCONY_INNER_Z * 2);
    ctx.fillStyle = '#06080D';
    ctx.fillRect(vx, vy, vw, vh);

    // Subtle diagonal architectural void hatching
    ctx.save();
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1;
    const step = detailed ? 14 : 9;
    ctx.beginPath();
    for (let d = -vh; d < vw + vh; d += step) {
      ctx.moveTo(vx + d, vy);
      ctx.lineTo(vx + d - vh, vy + vh);
    }
    ctx.stroke();
    ctx.restore();

    // Crisp light-slate safety railing border
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.34)';
    ctx.lineWidth = detailed ? 1.2 : 0.9;
    ctx.strokeRect(vx, vy, vw, vh);

    // Floor 3 Escalator Entry Decks
    if (floor === 3) {
      ctx.fillStyle = '#17202D';
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.36)';
      for (let i = 0; i < F3_ENTRY_DECKS.length; i++) {
        const d = F3_ENTRY_DECKS[i];
        const dx = toX(d.minX);
        const dy = toY(d.minZ);
        const dw = toW(d.maxX - d.minX);
        const dh = toH(d.maxZ - d.minZ);
        ctx.fillRect(dx, dy, dw, dh);
        ctx.strokeRect(dx, dy, dw, dh);
      }
    }
  }

  // 4. 10 Architectural Store Outlines, Labels & Unlooted/Bed/Medical Markers
  const stores = STORES_BY_FLOOR[floor];
  for (let i = 0; i < stores.length; i++) {
    const st = stores[i];
    const stState = storeStates[st.id];
    const cleared = Boolean(stState?.cleared);
    const hasUnlooted = Boolean(WORLD_TELEMETRY.storeHasUnlooted[st.id]);

    const sx = toX(st.minX);
    const sy = toY(st.minZ);
    const sw = toW(st.maxX - st.minX);
    const sh = toH(st.maxZ - st.minZ);

    // Subtle store interior fill
    if (cleared) {
      ctx.fillStyle = st.hasBeds
        ? 'rgba(139, 92, 246, 0.14)'
        : st.isMedical
          ? 'rgba(16, 185, 129, 0.16)'
          : 'rgba(16, 185, 129, 0.09)';
    } else {
      ctx.fillStyle = 'rgba(14, 19, 28, 0.92)';
    }
    ctx.fillRect(sx, sy, sw, sh);

    // Crisp thin light-slate architectural store walls (with open doorway gaps)
    ctx.strokeStyle = cleared
      ? 'rgba(16, 185, 129, 0.45)'
      : 'rgba(203, 213, 225, 0.38)';
    ctx.lineWidth = detailed ? 1.25 : 0.95;
    drawStoreWallsWithDoorway(ctx, st, toX, toY);

    const cx = sx + sw * 0.5;
    const cy = sy + sh * 0.5;

    // Store Labels
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (detailed) {
      ctx.font = '700 11px "Barlow Condensed", system-ui, sans-serif';
      ctx.fillStyle = cleared ? '#D1FAE5' : '#E2E8F0';
      const words = st.name.split(' ');
      if (words.length >= 2 && st.name.length > 12) {
        const mid = Math.ceil(words.length / 2);
        const line1 = words.slice(0, mid).join(' ').toUpperCase();
        const line2 = words.slice(mid).join(' ').toUpperCase();
        ctx.fillText(line1, cx, cy - 8);
        ctx.fillText(line2, cx, cy + 4);
      } else {
        ctx.fillText(st.name.toUpperCase(), cx, cy - 3);
      }

      // Status sub-tag
      ctx.font = '600 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = cleared ? '#34D399' : '#94A3B8';
      ctx.fillText(cleared ? 'CLEARED' : `T${st.guardianTier} GUARD`, cx, cy + 18);
    } else {
      ctx.font = '700 7px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = cleared ? 'rgba(167, 243, 208, 0.82)' : 'rgba(203, 213, 225, 0.62)';
      ctx.fillText(st.shortLabel, cx, cy);
    }

    // Cleared Bed / Medical Markers (subtle emerald cross or purple bed icon)
    const iconOffset = detailed ? 11 : 6;
    const iconY = st.side === 'north' ? sy + iconOffset : sy + sh - iconOffset;
    if (st.isMedical && (cleared || detailed)) {
      drawMedicalCross(
        ctx,
        sx + iconOffset,
        iconY,
        detailed ? 4.5 : 2.8,
        cleared ? '#10B981' : 'rgba(16, 185, 129, 0.42)'
      );
    } else if (st.hasBeds && (cleared || detailed)) {
      drawBedIcon(
        ctx,
        sx + iconOffset,
        iconY,
        detailed ? 4.8 : 2.9,
        cleared ? '#A855F7' : 'rgba(168, 85, 247, 0.45)'
      );
    }

    // Unlooted Store Marker: small #F59E0B amber diamond
    if (hasUnlooted) {
      drawAmberDiamond(
        ctx,
        sx + sw - iconOffset,
        iconY,
        detailed ? 4.4 : 2.7
      );
    }
  }

  // Outer Mall Perimeter Crisp Vector Outline
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.44)';
  ctx.lineWidth = detailed ? 1.5 : 1.1;
  ctx.strokeRect(deckX, deckY, deckW, deckH);

  // 5. Escalators: High-Contrast #10B981 Emerald Icons & Directional Chevrons
  for (let i = 0; i < ESCALATOR_RAMPS.length; i++) {
    const ramp = ESCALATOR_RAMPS[i];
    const connectsUp = ramp.fromFloor === floor;
    const connectsDown = ramp.toFloor === floor;
    if (!connectsUp && !connectsDown) continue;

    const rx = toX(ramp.minX);
    const ry = toY(ramp.minZ);
    const rw = toW(ramp.maxX - ramp.minX);
    const rh = toH(ramp.maxZ - ramp.minZ);

    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.fillRect(rx, ry, rw, rh);

    // Subtle escalator step treads inside ramp rectangle
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
    ctx.lineWidth = 0.8;
    const treads = detailed ? 6 : 4;
    ctx.beginPath();
    for (let t = 1; t < treads; t++) {
      const tx = rx + (rw * t) / treads;
      ctx.moveTo(tx, ry + 1);
      ctx.lineTo(tx, ry + rh - 1);
    }
    ctx.stroke();

    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = detailed ? 1.3 : 1.0;
    ctx.strokeRect(rx, ry, rw, rh);

    ctx.fillStyle = '#34D399';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = detailed
      ? '700 9.5px "JetBrains Mono", ui-monospace, monospace'
      : '700 6.8px "JetBrains Mono", ui-monospace, monospace';
    const tag = connectsUp ? `▲F${ramp.toFloor}` : `▼F${ramp.fromFloor}`;
    ctx.fillText(tag, rx + rw * 0.5, ry + rh * 0.5);
  }

  // 6. Active Extraction LZ Beacon (Floor 1 Central Atrium — active pulsing emerald on Day 7, subtle marker in detailed map)
  if (floor === 1 && (day >= MAX_DAYS || detailed)) {
    const ex = toX(0);
    const ey = toY(0);
    const activeExfil = day >= MAX_DAYS;
    const exPulse = (now * 0.0014) % 1;

    if (activeExfil) {
      // 5.5m hold zone perimeter circle on radar
      const zoneRx = toW(5.5);
      const zoneRy = toH(5.5);
      ctx.beginPath();
      ctx.ellipse(ex, ey, zoneRx, zoneRy, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.72)';
      ctx.lineWidth = detailed ? 1.5 : 1.1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ex, ey, (detailed ? 8 : 5) + exPulse * (detailed ? 18 : 10), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${(0.88 * (1 - exPulse)).toFixed(2)})`;
      ctx.lineWidth = detailed ? 1.9 : 1.35;
      ctx.stroke();
    }

    const r = detailed ? 6.5 : 4.2;
    ctx.beginPath();
    ctx.moveTo(ex, ey - r);
    ctx.lineTo(ex + r, ey);
    ctx.lineTo(ex, ey + r);
    ctx.lineTo(ex - r, ey);
    ctx.closePath();
    ctx.fillStyle = activeExfil ? '#10B981' : 'rgba(16, 185, 129, 0.25)';
    ctx.fill();
    ctx.strokeStyle = activeExfil ? '#D1FAE5' : 'rgba(16, 185, 129, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    if (detailed || activeExfil) {
      ctx.font = detailed
        ? '700 9px "JetBrains Mono", ui-monospace, monospace'
        : '700 6.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = activeExfil ? '#6EE7B7' : 'rgba(110, 231, 183, 0.65)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(activeExfil ? 'EXFIL LZ' : 'DAY 7 LZ', ex, ey + r + 2);
    }
  }

  // 6b. Active Thrown Noisemaker Lures (Pulsing Amber Acoustic Pings)
  const lureWave = (now * 0.0024) % 1;
  for (let i = 0; i < WORLD_TELEMETRY.activeLures.length; i++) {
    const lure = WORLD_TELEMETRY.activeLures[i];
    if (lure.floor !== floor) continue;
    const lx = toX(lure.x);
    const ly = toY(lure.z);
    const ringR = (detailed ? 5 : 3) + lureWave * (detailed ? 22 : 12);
    ctx.beginPath();
    ctx.arc(lx, ly, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(245, 158, 11, ${(0.9 * (1 - lureWave)).toFixed(2)})`;
    ctx.lineWidth = detailed ? 1.8 : 1.25;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(lx, ly, detailed ? 4.2 : 2.6, 0, Math.PI * 2);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.strokeStyle = '#090C11';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  // 6c. Active Night Supply Flare Beacon (Pulsing Emerald Sonar Ping)
  const activeFlare = WORLD_TELEMETRY.activeFlare;
  if (activeFlare) {
    const fx = toX(activeFlare.x);
    const fy = toY(activeFlare.z);
    if (activeFlare.floor === floor) {
      const flareWave = (now * 0.0018) % 1;
      const ringR = (detailed ? 7 : 4) + flareWave * (detailed ? 26 : 14);
      ctx.beginPath();
      ctx.arc(fx, fy, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${(0.92 * (1 - flareWave)).toFixed(2)})`;
      ctx.lineWidth = detailed ? 2.0 : 1.4;
      ctx.stroke();

      const r = detailed ? 6.2 : 3.8;
      ctx.beginPath();
      ctx.moveTo(fx, fy - r);
      ctx.lineTo(fx + r, fy);
      ctx.lineTo(fx, fy + r);
      ctx.lineTo(fx - r, fy);
      ctx.closePath();
      ctx.fillStyle = '#10B981';
      ctx.fill();
      ctx.strokeStyle = '#ECFDF5';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.font = detailed
        ? '700 9px "JetBrains Mono", ui-monospace, monospace'
        : '700 6.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = '#6EE7B7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('FLARE', fx, fy + r + 2);
    } else if (detailed) {
      ctx.save();
      ctx.setLineDash([2.5, 2.5]);
      ctx.beginPath();
      ctx.arc(fx, fy, 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      ctx.font = '700 8.5px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(110, 231, 183, 0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(`FLARE F${activeFlare.floor}`, fx, fy + 8);
    }
  }

  // 7. Threats: Store Guardians, Zombies, Rats & Hostiles (Glowing #EF4444 + Expanding Aggro Pulse Ring)
  const aggroWave = (now * 0.0019) % 1;
  for (let i = 0; i < WORLD_TELEMETRY.threats.length; i++) {
    const th = WORLD_TELEMETRY.threats[i];
    if (th.floor !== floor) continue;

    const tx = toX(th.x);
    const ty = toY(th.z);
    const isGuardian = th.kind === 'guardian';
    const isBrute = th.kind === 'brute';
    const baseR = detailed
      ? isGuardian
        ? 4.6
        : isBrute
          ? 3.9
          : th.kind === 'rat'
            ? 2.4
            : 3.2
      : isGuardian
        ? 2.9
        : isBrute
          ? 2.4
          : th.kind === 'rat'
            ? 1.5
            : 2.0;

    // Expanding crimson pulse ring when enemy is alerted by noise/aggro
    if (th.alerted) {
      const ringR = baseR + 1.5 + aggroWave * (detailed ? 15 : 8.5);
      ctx.beginPath();
      ctx.arc(tx, ty, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(239, 68, 68, ${(0.88 * (1 - aggroWave)).toFixed(2)})`;
      ctx.lineWidth = detailed ? 1.7 : 1.25;
      ctx.stroke();
    }

    // Soft crimson glow halo
    ctx.beginPath();
    ctx.arc(tx, ty, baseR + (detailed ? 3.0 : 1.7), 0, Math.PI * 2);
    ctx.fillStyle = th.alerted ? 'rgba(239, 68, 68, 0.36)' : 'rgba(239, 68, 68, 0.22)';
    ctx.fill();

    // Solid crimson core blip
    ctx.beginPath();
    ctx.arc(tx, ty, baseR, 0, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.strokeStyle = '#090C11';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // 8. Squad Blips: Core Archetype Dots with Role Initials + Subtle Slate-Cyan Recruit Dots
  const downPulse = 0.45 + 0.55 * Math.sin(now * 0.009);
  for (let i = 0; i < WORLD_TELEMETRY.bots.length; i++) {
    const bot = WORLD_TELEMETRY.bots[i];
    if (bot.floor !== floor) continue;

    const bx = toX(bot.x);
    const by = toY(bot.z);

    if (bot.downed) {
      ctx.beginPath();
      ctx.arc(bx, by, (detailed ? 10 : 6.5) + downPulse * 2.2, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(239, 68, 68, ${downPulse.toFixed(2)})`;
      ctx.lineWidth = detailed ? 2 : 1.5;
      ctx.stroke();
    }

    if (bot.isCore) {
      const r = detailed ? 7.2 : 4.6;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = bot.downed ? '#EF4444' : bot.accentColor;
      ctx.fill();
      ctx.strokeStyle = '#090C11';
      ctx.lineWidth = detailed ? 1.4 : 1.0;
      ctx.stroke();

      if (bot.roleInitial) {
        ctx.fillStyle = '#090C11';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = detailed
          ? '800 9px "JetBrains Mono", ui-monospace, monospace'
          : '800 6.2px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillText(bot.roleInitial, bx, by + 0.4);
      }

      if (detailed) {
        ctx.fillStyle = bot.downed ? '#FCA5A5' : '#F8FAFC';
        ctx.font = '700 9.5px "Barlow Condensed", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(bot.name.toUpperCase(), bx, by + r + 2);
      }
    } else {
      // Recruit: subtle slate-cyan dot
      const r = detailed ? 3.8 : 2.3;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fillStyle = '#67E8F9';
      ctx.fill();
      ctx.strokeStyle = '#0E1726';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }

  // 9. Player Directional Arrow & Translucent FOV Cone
  const px = toX(WORLD_TELEMETRY.playerX);
  const py = toY(WORLD_TELEMETRY.playerZ);
  const onViewedFloor = WORLD_TELEMETRY.playerFloor === floor;

  if (onViewedFloor) {
    const fwdX = -Math.sin(WORLD_TELEMETRY.playerYaw);
    const fwdY = -Math.cos(WORLD_TELEMETRY.playerYaw);
    const heading = Math.atan2(fwdY, fwdX);
    const coneRadius = detailed ? 42 : 22;

    // Soft radial translucent FOV cone
    const coneGrad = ctx.createRadialGradient(px, py, 2, px, py, coneRadius);
    coneGrad.addColorStop(0, 'rgba(245, 158, 11, 0.34)');
    coneGrad.addColorStop(0.65, 'rgba(245, 158, 11, 0.12)');
    coneGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');

    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, coneRadius, heading - 0.52, heading + 0.52);
    ctx.closePath();
    ctx.fillStyle = coneGrad;
    ctx.fill();

    // Sharp directional player arrow chevron
    const s = detailed ? 1.45 : 1.0;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(6.2 * s, 0);
    ctx.lineTo(-4.0 * s, -3.8 * s);
    ctx.lineTo(-2.1 * s, 0);
    ctx.lineTo(-4.0 * s, 3.8 * s);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = detailed ? 1.5 : 1.15;
    ctx.stroke();
    ctx.restore();
  } else {
    // Subtle ghost indicator showing player's XZ alignment when previewing another floor
    ctx.save();
    ctx.setLineDash([2.5, 2.5]);
    ctx.beginPath();
    ctx.arc(px, py, detailed ? 6.5 : 4.2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.52)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
