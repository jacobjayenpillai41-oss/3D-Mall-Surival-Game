import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WORLD_TELEMETRY } from '../scene/worldTelemetry';
import {
  getBasicMat,
  getBoxGeo,
  getCircleGeo,
  getConeGeo,
  getCylGeo,
  getIcoGeo,
  getOctGeo,
  getRingGeo,
  HP_BG_MAT,
  SHADOW_DISC_GEO,
  SHADOW_DISC_MAT,
  UNIT_BOX_GEO,
  UNIT_PLANE_GEO,
} from './sharedAssets';
import { getSoftCharShadowMat } from './bakedLighting';
import {
  getCachedMergedGeo,
  VERTEX_HIT_FLASH_MAT,
  VERTEX_LAMBERT_MAT,
  type ColoredGeoPart,
} from './geometryMerge';

export interface GuardianLiveState {
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  threat: number;
  isMoving: boolean;
  hitFlashTimer: number;
  attackAnim: number;
  aoeTimer: number;
  aoeRadius: number;
  sleeping: boolean;
}

export interface EnemyMeshProps {
  live: GuardianLiveState;
  floor: number;
  floorY: number;
  scale: number;
  tier: 1 | 2 | 3 | 4;
  accentColor: string;
  aoeDuration?: number;
  hasMarksman?: boolean;
  marksmanTagDistSq?: number;
  guardianName?: string;
  useSoftShadow?: boolean;
  enableShadows?: boolean;
}

// Faceted low-poly juggernaut guardian primitives
const G_THIGH_GEO = getCylGeo(0.145, 0.115, 0.39, 8);
const G_KNEE_GEO = getIcoGeo(0.115, 0);
const G_KNEE_GUARD_GEO = getCylGeo(0.125, 0.115, 0.14, 6);
const G_SHIN_GEO = getCylGeo(0.118, 0.088, 0.39, 6);
const G_BOOT_GEO = getBoxGeo(0.2, 0.12, 0.3);

const G_PELVIS_GEO = getCylGeo(0.25, 0.22, 0.2, 8);
const G_BELT_GEO = getCylGeo(0.27, 0.26, 0.09, 8);
const G_UPPER_ARM_GEO = getCylGeo(0.125, 0.1, 0.34, 6);
const G_ELBOW_GEO = getIcoGeo(0.098, 0);
const G_FOREARM_GEO = getCylGeo(0.105, 0.085, 0.32, 6);
const G_GAUNTLET_GEO = getCylGeo(0.135, 0.11, 0.22, 6);
const G_PAULDRON_GEO = getCylGeo(0.17, 0.21, 0.24, 6);

const G_HEAD_GEO = getIcoGeo(0.23, 1);
const G_JAW_GEO = getCylGeo(0.16, 0.12, 0.13, 6);
const G_EYE_GEO = getBoxGeo(0.085, 0.045, 0.03);
const G_HORN_GEO = getConeGeo(0.065, 0.28, 5);
const G_CORE_GEO = getOctGeo(0.13);

const G_JAW_HEX = '#1E222C';
const G_BELT_HEX = '#282E3A';
const G_CORE_HEX = '#EF4444';

const HP_RED_MAT = getBasicMat('#EF4444');
const HP_ORANGE_MAT = getBasicMat('#F97316');
const AOE_RING_MAT = getBasicMat('#EF4444', 0.92, true, false);
const AOE_DISC_MAT = getBasicMat('#DC2626', 0.45, false, false);
const UNIT_CIRCLE_GEO = getCircleGeo(1, 20);

const FAR_LOD_DIST_SQ = 20 * 20;
const SHADOW_CAST_DIST_SQ = 16 * 16;

function getGuardianBaseHex(tier: 1 | 2 | 3 | 4): string {
  return tier === 4 ? '#342E45' : tier === 3 ? '#3F394D' : tier === 2 ? '#465061' : '#556070';
}

function getGuardianShoulderSpan(tier: 1 | 2 | 3 | 4): number {
  return tier >= 4 ? 0.56 : tier === 3 ? 0.48 : 0.41;
}

function buildGuardianUpperParts(tier: 1 | 2 | 3 | 4, accentColor: string): ColoredGeoPart[] {
  const baseHex = getGuardianBaseHex(tier);
  const eyeHex = tier >= 3 ? '#EF4444' : '#EAB308';
  const span = getGuardianShoulderSpan(tier);
  const torsoGeo = getCylGeo(span * 0.76, span * 0.56, 0.58, 8);
  const chestPlateGeo = getCylGeo(span * 0.8, span * 0.62, 0.36, 8);

  const parts: ColoredGeoPart[] = [
    { geo: G_PELVIS_GEO, color: baseHex, pos: [0, -0.05, 0], scale: [1.08, 1, 0.78] },
    { geo: G_BELT_GEO, color: G_BELT_HEX, pos: [0, 0.03, 0], scale: [1.08, 1, 0.8] },
    { geo: torsoGeo, color: baseHex, pos: [0, 0.34, 0], scale: [1.08, 1, 0.78] },
    { geo: chestPlateGeo, color: accentColor, pos: [0, 0.36, -0.03], scale: [1.08, 1, 0.82] },
    // Helmeted head
    { geo: G_HEAD_GEO, color: baseHex, pos: [0, 0.82, -0.04], scale: [1.02, 1.06, 1.0] },
    { geo: G_JAW_GEO, color: G_JAW_HEX, pos: [0, 0.7, -0.08] },
    { geo: G_EYE_GEO, color: eyeHex, pos: [-0.095, 0.85, -0.26] },
    { geo: G_EYE_GEO, color: eyeHex, pos: [0.095, 0.85, -0.26] },
  ];

  if (tier >= 4) {
    parts.push({
      geo: G_CORE_GEO,
      color: G_CORE_HEX,
      pos: [0, 0.38, -span * 0.64],
      rot: [0, Math.PI / 4, 0],
    });
  }
  if (tier >= 3) {
    parts.push(
      { geo: G_PAULDRON_GEO, color: accentColor, pos: [-span * 0.92, 0.56, 0], rot: [0, 0, 0.28] },
      { geo: G_PAULDRON_GEO, color: accentColor, pos: [span * 0.92, 0.56, 0], rot: [0, 0, -0.28] }
    );
  }
  if (tier >= 2) {
    parts.push(
      { geo: G_HORN_GEO, color: accentColor, pos: [-0.18, 1.06, -0.04], rot: [0, 0, 0.38] },
      { geo: G_HORN_GEO, color: accentColor, pos: [0.18, 1.06, -0.04], rot: [0, 0, -0.38] }
    );
  }
  return parts;
}

function getMergedGuardianUpperGeo(tier: 1 | 2 | 3 | 4, accentColor: string): THREE.BufferGeometry {
  return getCachedMergedGeo(`g_upper:${tier}:${accentColor}`, () =>
    buildGuardianUpperParts(tier, accentColor)
  );
}

function getMergedGuardianThighGeo(baseHex: string): THREE.BufferGeometry {
  return getCachedMergedGeo(`g_thigh:${baseHex}`, () => [
    { geo: G_THIGH_GEO, color: baseHex, pos: [0, -0.195, 0] },
  ]);
}

function getMergedGuardianShinGeo(baseHex: string, accentColor: string): THREE.BufferGeometry {
  return getCachedMergedGeo(`g_shin:${baseHex}:${accentColor}`, () => [
    { geo: G_KNEE_GEO, color: baseHex, pos: [0, 0, 0] },
    { geo: G_KNEE_GUARD_GEO, color: accentColor, pos: [0, 0, -0.075] },
    { geo: G_SHIN_GEO, color: baseHex, pos: [0, -0.195, 0] },
    { geo: G_BOOT_GEO, color: G_BELT_HEX, pos: [0, -0.4, -0.05] },
  ]);
}

function getMergedGuardianUpperArmGeo(baseHex: string): THREE.BufferGeometry {
  return getCachedMergedGeo(`g_uarm:${baseHex}`, () => [
    { geo: G_UPPER_ARM_GEO, color: baseHex, pos: [0, -0.17, 0] },
  ]);
}

function getMergedGuardianForearmGeo(baseHex: string, accentColor: string): THREE.BufferGeometry {
  return getCachedMergedGeo(`g_farm:${baseHex}:${accentColor}`, () => [
    { geo: G_ELBOW_GEO, color: baseHex, pos: [0, 0, 0] },
    { geo: G_FOREARM_GEO, color: baseHex, pos: [0, -0.16, 0] },
    { geo: G_GAUNTLET_GEO, color: accentColor, pos: [0, -0.32, -0.02] },
  ]);
}

function getMergedFarGuardianGeo(tier: 1 | 2 | 3 | 4, accentColor: string): THREE.BufferGeometry {
  return getCachedMergedGeo(`g_far:${tier}:${accentColor}`, () => {
    const baseHex = getGuardianBaseHex(tier);
    const span = getGuardianShoulderSpan(tier);
    const parts: ColoredGeoPart[] = [];
    for (const p of buildGuardianUpperParts(tier, accentColor)) {
      parts.push({
        ...p,
        pos: [p.pos ? p.pos[0] : 0, (p.pos ? p.pos[1] : 0) + 0.91, p.pos ? p.pos[2] : 0],
      });
    }
    for (const sx of [-0.19, 0.19]) {
      parts.push(
        { geo: G_THIGH_GEO, color: baseHex, pos: [sx, 0.62, 0] },
        { geo: G_SHIN_GEO, color: baseHex, pos: [sx, 0.25, 0] },
        { geo: G_BOOT_GEO, color: G_BELT_HEX, pos: [sx, 0.06, -0.05] }
      );
    }
    const armX = span * 0.84 + 0.08;
    for (const sx of [-armX, armX]) {
      parts.push(
        { geo: G_UPPER_ARM_GEO, color: baseHex, pos: [sx, 1.24, 0], rot: [0.3, 0, 0] },
        { geo: G_FOREARM_GEO, color: baseHex, pos: [sx, 0.96, -0.1], rot: [0.7, 0, 0] },
        { geo: G_GAUNTLET_GEO, color: accentColor, pos: [sx, 0.82, -0.18], rot: [0.7, 0, 0] }
      );
    }
    return parts;
  });
}

/**
 * Pure Three.js billboarded sprite for Marksman recon HP & threat tags.
 * Updates visibility and redraws its cached 512x84 canvas directly inside useFrame
 * ONLY when in range and when the displayed text string changes (zero React re-renders).
 */
const MarksmanReconSprite = memo(function MarksmanReconSprite({
  live,
  floorY,
  yOffset,
  guardianName,
  tier,
  marksmanTagDistSq,
}: {
  live: GuardianLiveState;
  floorY: number;
  yOffset: number;
  guardianName: string;
  tier: number;
  marksmanTagDistSq: number;
}) {
  const spriteRef = useRef<THREE.Sprite>(null);
  const lastRenderedKeyRef = useRef('');

  const canvasAndTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 84;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return { canvas, texture };
  }, []);

  useEffect(() => {
    return () => {
      canvasAndTexture.texture.dispose();
    };
  }, [canvasAndTexture]);

  useFrame(() => {
    if (!spriteRef.current) return;
    const dx = live.x - WORLD_TELEMETRY.playerX;
    const dz = live.z - WORLD_TELEMETRY.playerZ;
    const sameElev = Math.abs(floorY - WORLD_TELEMETRY.playerY) < 3.8;
    const show = sameElev && dx * dx + dz * dz <= marksmanTagDistSq;
    spriteRef.current.visible = show;
    if (!show) return;

    const hpDisplay = Math.ceil(live.hp);
    const aggroQuant = live.threat > 10 ? Math.max(10, Math.round(live.threat / 10) * 10) : 0;
    const isAggro = aggroQuant > 0;
    const aggroDisplay = isAggro ? `AGGRO ${aggroQuant}` : `T${tier} IDLE`;
    const renderKey = `${guardianName}|${hpDisplay}/${live.maxHp}|${aggroDisplay}`;
    if (lastRenderedKeyRef.current === renderKey) return;
    lastRenderedKeyRef.current = renderKey;

    const { canvas, texture } = canvasAndTexture;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const x = 10;
    const y = 10;
    const w = canvas.width - 20;
    const h = canvas.height - 20;
    const r = 14;

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.8)';
    ctx.stroke();

    ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    ctx.textBaseline = 'middle';

    const sep = ' · ';
    const hpText = `${hpDisplay}/${live.maxHp}`;
    const nameText = guardianName.length > 16 ? `${guardianName.slice(0, 15)}…` : guardianName;

    const wName = ctx.measureText(nameText).width;
    const wSep = ctx.measureText(sep).width;
    const wHp = ctx.measureText(hpText).width;
    const wAggro = ctx.measureText(aggroDisplay).width;
    const totalW = wName + wSep + wHp + wSep + wAggro;

    let cursorX = (canvas.width - totalW) / 2;
    const centerY = canvas.height / 2 + 1;

    ctx.fillStyle = '#C4B5FD';
    ctx.fillText(nameText, cursorX, centerY);
    cursorX += wName;

    ctx.fillStyle = '#64748B';
    ctx.fillText(sep, cursorX, centerY);
    cursorX += wSep;

    ctx.fillStyle = '#FCA5A5';
    ctx.fillText(hpText, cursorX, centerY);
    cursorX += wHp;

    ctx.fillStyle = '#64748B';
    ctx.fillText(sep, cursorX, centerY);
    cursorX += wSep;

    ctx.fillStyle = isAggro ? '#FCD34D' : '#CBD5E1';
    ctx.fillText(aggroDisplay, cursorX, centerY);

    texture.needsUpdate = true;
  });

  return (
    <sprite ref={spriteRef} visible={false} position={[0, yOffset, 0]} scale={[3.4, 0.56, 1]}>
      <spriteMaterial
        map={canvasAndTexture.texture}
        transparent
        depthTest={false}
        depthWrite={false}
      />
    </sprite>
  );
});

/**
 * High-FPS Faceted Low-Poly Armored Store Guardian Juggernaut.
 * - Off-floor sleeping guardians are culled on ALL presets (hidden behind concrete floor slabs).
 * - Close Rig (<20m same floor): 9 merged vertex-colored Lambert meshes (down from 32+).
 * - Far LOD (>=20m or off-floor): 1 single draw call!
 * - Zero React re-renders: reads live mutable `GuardianLiveState` in useFrame.
 */
export const EnemyMesh = memo(function EnemyMesh({
  live,
  floor,
  floorY,
  scale,
  tier,
  accentColor,
  aoeDuration = 1.5,
  hasMarksman = false,
  marksmanTagDistSq = 784,
  guardianName = 'Guardian',
  useSoftShadow = true,
  enableShadows = false,
}: EnemyMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const closeRigRef = useRef<THREE.Group>(null);
  const farMeshRef = useRef<THREE.Mesh>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftThighRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightThighRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);
  const leftShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);

  const aoeGroupRef = useRef<THREE.Group>(null);
  const aoeDiscRef = useRef<THREE.Mesh>(null);
  const hpGroupRef = useRef<THREE.Group>(null);
  const hpFillRef = useRef<THREE.Mesh>(null);

  const bodyMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const shadowMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lastHitRef = useRef(false);
  const lastCastRef = useRef(false);
  const phase = useRef(Math.random() * Math.PI * 2);

  const hpBarFullW = Math.max(0.96, 0.86 * scale);
  const hpBarHalfW = Math.max(0.48, 0.43 * scale);

  useFrame((_, rawDelta) => {
    if (!rootRef.current) return;

    // Hidden store-interior culling on ALL presets (sleeping off-floor guardians are behind solid floor slabs)
    if (floor !== WORLD_TELEMETRY.playerFloor && live.sleeping) {
      rootRef.current.visible = false;
      return;
    }
    rootRef.current.visible = true;

    const dx = live.x - WORLD_TELEMETRY.playerX;
    const dz = live.z - WORLD_TELEMETRY.playerZ;
    const distSq = dx * dx + dz * dz;
    const dy = Math.abs(floorY - WORLD_TELEMETRY.playerY);
    const isFar = distSq > FAR_LOD_DIST_SQ || dy > 3.8;

    if (closeRigRef.current) closeRigRef.current.visible = !isFar;
    if (farMeshRef.current) farMeshRef.current.visible = isFar;

    // Strict shadow budget (<16m same floor)
    const shouldCast = enableShadows && !isFar && distSq < SHADOW_CAST_DIST_SQ;
    if (shouldCast !== lastCastRef.current) {
      lastCastRef.current = shouldCast;
      for (let i = 0; i < shadowMeshRefs.current.length; i++) {
        const m = shadowMeshRefs.current[i];
        if (m) m.castShadow = shouldCast;
      }
    }

    // Live HP bar & AoE slam telegraph
    const hpRatio = Math.max(0.01, Math.min(1, live.hp / Math.max(1, live.maxHp)));
    const nearRecon = hasMarksman && dy < 3.8 && distSq <= marksmanTagDistSq;
    if (hpGroupRef.current) {
      hpGroupRef.current.visible = hpRatio < 0.999 || nearRecon;
    }
    if (hpFillRef.current && hpGroupRef.current?.visible) {
      hpFillRef.current.scale.x = hpBarFullW * hpRatio;
      hpFillRef.current.position.x = -(1 - hpRatio) * hpBarHalfW;
      hpFillRef.current.material = hpRatio > 0.4 ? HP_RED_MAT : HP_ORANGE_MAT;
    }

    const aoeProgress = live.aoeTimer > 0 ? Math.min(1, live.aoeTimer / aoeDuration) : 0;
    if (aoeGroupRef.current) {
      aoeGroupRef.current.visible = aoeProgress > 0;
      if (aoeProgress > 0 && aoeDiscRef.current) {
        const r = Math.max(0.15, live.aoeRadius * aoeProgress);
        aoeDiscRef.current.scale.set(r, r, 1);
      }
    }

    const hitFlash = live.hitFlashTimer > 0;
    if (hitFlash !== lastHitRef.current) {
      lastHitRef.current = hitFlash;
      const mat = hitFlash ? VERTEX_HIT_FLASH_MAT : VERTEX_LAMBERT_MAT;
      for (let i = 0; i < bodyMeshRefs.current.length; i++) {
        const m = bodyMeshRefs.current[i];
        if (m) m.material = mat;
      }
      if (farMeshRef.current) farMeshRef.current.material = mat;
    }

    if (live.sleeping || isFar) return;

    const dt = Math.min(rawDelta, 0.05);
    const isMoving = live.isMoving;
    const attackProgress = live.attackAnim;
    phase.current += dt * (isMoving ? 5.6 : 1.7);
    const s = Math.sin(phase.current);
    const c = Math.cos(phase.current);
    const k14 = 1 - Math.exp(-14 * dt);
    const stride = isMoving ? 0.48 : 0;

    if (closeRigRef.current) {
      const bob = isMoving ? Math.abs(c) * 0.045 : Math.sin(phase.current) * 0.012;
      closeRigRef.current.position.y = 0.86 + bob;
    }

    if (bodyRef.current) {
      const lean = aoeProgress > 0 ? (aoeProgress < 0.85 ? 0.14 : -0.35) : isMoving ? -0.14 : -0.09;
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, lean, k14);
    }

    if (leftThighRef.current && leftKneeRef.current && rightThighRef.current && rightKneeRef.current) {
      const lHip = 0.16 + s * stride;
      const rHip = 0.16 - s * stride;
      const lKnee = -0.28 - (isMoving ? Math.max(0, -c) * 0.48 : 0.04);
      const rKnee = -0.28 - (isMoving ? Math.max(0, c) * 0.48 : 0.04);
      leftThighRef.current.rotation.x = THREE.MathUtils.lerp(leftThighRef.current.rotation.x, lHip, k14);
      leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, lKnee, k14);
      rightThighRef.current.rotation.x = THREE.MathUtils.lerp(rightThighRef.current.rotation.x, rHip, k14);
      rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, rKnee, k14);
    }

    let lSh = 0.25 - s * stride * 0.65;
    let rSh = 0.25 + s * stride * 0.65;
    let lElb = 0.52;
    let rElb = 0.52;

    if (aoeProgress > 0) {
      if (aoeProgress < 0.86) {
        const up = THREE.MathUtils.clamp(aoeProgress / 0.52, 0, 1);
        lSh = THREE.MathUtils.lerp(0.3, 2.45, up);
        rSh = THREE.MathUtils.lerp(0.3, 2.45, up);
        lElb = 0.35;
        rElb = 0.35;
      } else {
        lSh = -0.15;
        rSh = -0.15;
        lElb = 0.2;
        rElb = 0.2;
      }
    } else if (attackProgress > 0) {
      const sw = Math.sin(attackProgress * Math.PI);
      rSh = 0.3 + sw * 1.75;
      rElb = 0.45 - sw * 0.2;
      lSh = 0.25 + sw * 0.55;
    }

    if (
      leftShoulderRef.current &&
      leftElbowRef.current &&
      rightShoulderRef.current &&
      rightElbowRef.current
    ) {
      leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, lSh, k14);
      rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, rSh, k14);
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, lElb, k14);
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, rElb, k14);
    }
  });

  const baseHex = getGuardianBaseHex(tier);
  const shoulderSpan = getGuardianShoulderSpan(tier);

  const upperGeo = getMergedGuardianUpperGeo(tier, accentColor);
  const thighGeo = getMergedGuardianThighGeo(baseHex);
  const shinGeo = getMergedGuardianShinGeo(baseHex, accentColor);
  const upperArmGeo = getMergedGuardianUpperArmGeo(baseHex);
  const forearmGeo = getMergedGuardianForearmGeo(baseHex, accentColor);
  const farLodGeo = getMergedFarGuardianGeo(tier, accentColor);
  const aoeRingGeo = getRingGeo(Math.max(0.5, live.aoeRadius - 0.22), Math.max(0.75, live.aoeRadius), 24);

  return (
    <group ref={rootRef}>
      {/* 1.5s Glowing Red Ground AoE Slam Telegraph (visibility driven by ref) */}
      <group ref={aoeGroupRef} visible={false} position={[0, 0.05, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} geometry={aoeRingGeo} material={AOE_RING_MAT} />
        <mesh
          ref={aoeDiscRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.01, 0]}
          geometry={UNIT_CIRCLE_GEO}
          material={AOE_DISC_MAT}
        />
      </group>

      {/* Floating Health Bar above guardian */}
      <group ref={hpGroupRef} visible={false} position={[0, 2.2 * scale + 0.42, 0]}>
        <mesh
          geometry={UNIT_BOX_GEO}
          material={HP_BG_MAT}
          scale={[Math.max(1.0, 0.9 * scale), 0.14, 0.04]}
        />
        <mesh
          ref={hpFillRef}
          position={[0, 0, 0.025]}
          geometry={UNIT_BOX_GEO}
          material={HP_RED_MAT}
          scale={[hpBarFullW, 0.09, 0.02]}
        />
      </group>

      {/* Marksman Recon: Pure Three.js Cached Billboard Sprite */}
      {hasMarksman && (
        <MarksmanReconSprite
          live={live}
          floorY={floorY}
          yOffset={2.2 * scale + 0.88}
          guardianName={guardianName}
          tier={tier}
          marksmanTagDistSq={marksmanTagDistSq}
        />
      )}

      {/* Scaled Faceted Juggernaut Rig */}
      <group scale={[scale, scale, scale]}>
        {/* Contact Shadow */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.018, 0]}
          scale={useSoftShadow ? [1.75, 1.75, 1] : [0.72, 0.72, 1]}
          geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
          material={useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT}
        />

        {/* 1-Draw-Call Far LOD Silhouette */}
        <mesh ref={farMeshRef} visible={false} geometry={farLodGeo} material={VERTEX_LAMBERT_MAT} />

        {/* Close Articulated Juggernaut Rig (9 merged meshes, down from 32+) */}
        <group ref={closeRigRef} position={[0, 0.86, 0]}>
          {/* Left Armored Leg */}
          <group ref={leftThighRef} position={[-0.19, -0.04, 0]}>
            <mesh
              ref={(el) => {
                bodyMeshRefs.current[0] = el;
                shadowMeshRefs.current[0] = el;
              }}
              geometry={thighGeo}
              material={VERTEX_LAMBERT_MAT}
            />
            <group ref={leftKneeRef} position={[0, -0.39, 0]}>
              <mesh
                ref={(el) => {
                  bodyMeshRefs.current[1] = el;
                }}
                geometry={shinGeo}
                material={VERTEX_LAMBERT_MAT}
              />
            </group>
          </group>

          {/* Right Armored Leg */}
          <group ref={rightThighRef} position={[0.19, -0.04, 0]}>
            <mesh
              ref={(el) => {
                bodyMeshRefs.current[2] = el;
                shadowMeshRefs.current[1] = el;
              }}
              geometry={thighGeo}
              material={VERTEX_LAMBERT_MAT}
            />
            <group ref={rightKneeRef} position={[0, -0.39, 0]}>
              <mesh
                ref={(el) => {
                  bodyMeshRefs.current[3] = el;
                }}
                geometry={shinGeo}
                material={VERTEX_LAMBERT_MAT}
              />
            </group>
          </group>

          {/* Armored Tapered Torso + Helmeted Head + Horns + Pauldrons (1 merged mesh!) */}
          <group ref={bodyRef} position={[0, 0.05, 0]}>
            <mesh
              ref={(el) => {
                bodyMeshRefs.current[4] = el;
                shadowMeshRefs.current[2] = el;
              }}
              geometry={upperGeo}
              material={VERTEX_LAMBERT_MAT}
            />

            {/* Articulated Left & Right Armored Arms */}
            <group ref={leftShoulderRef} position={[-(shoulderSpan * 0.84 + 0.08), 0.52, 0]}>
              <mesh
                ref={(el) => {
                  bodyMeshRefs.current[5] = el;
                }}
                geometry={upperArmGeo}
                material={VERTEX_LAMBERT_MAT}
              />
              <group ref={leftElbowRef} position={[0, -0.34, 0]}>
                <mesh
                  ref={(el) => {
                    bodyMeshRefs.current[6] = el;
                  }}
                  geometry={forearmGeo}
                  material={VERTEX_LAMBERT_MAT}
                />
              </group>
            </group>
            <group ref={rightShoulderRef} position={[shoulderSpan * 0.84 + 0.08, 0.52, 0]}>
              <mesh
                ref={(el) => {
                  bodyMeshRefs.current[7] = el;
                }}
                geometry={upperArmGeo}
                material={VERTEX_LAMBERT_MAT}
              />
              <group ref={rightElbowRef} position={[0, -0.34, 0]}>
                <mesh
                  ref={(el) => {
                    bodyMeshRefs.current[8] = el;
                  }}
                  geometry={forearmGeo}
                  material={VERTEX_LAMBERT_MAT}
                />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
});
