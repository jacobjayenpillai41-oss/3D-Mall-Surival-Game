import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WeaponMesh } from './WeaponMesh';
import type { SurvivorDisposition } from '../store/useGameStore';
import { ATRIUM_HALF_Z } from '../data/mallLayout';
import { WORLD_TELEMETRY } from '../scene/worldTelemetry';
import {
  getBasicMat,
  getConeGeo,
  getCylGeo,
  getIcoGeo,
  getOctGeo,
  HP_BG_MAT,
  SHADOW_DISC_GEO,
  SHADOW_DISC_MAT,
  UNIT_BOX_GEO,
  UNIT_PLANE_GEO,
} from './sharedAssets';
import { getSoftCharShadowMat } from './bakedLighting';
import {
  BELT_BUCKLE_GEO,
  BELT_GEO,
  BELT_POUCH_GEO,
  BOOT_SOLE_GEO,
  CHEST_PLATE_GEO,
  CHEST_POUCH_GEO,
  FOREARM_GEO,
  getMergedForearmGeo,
  getMergedHeadGeo,
  getMergedShinBootGeo,
  getMergedThighGeo,
  getMergedUpperArmGeo,
  HEAVY_PAULDRON_GEO,
  NECK_GEO,
  PACK_SLIM_GEO,
  PACK_STD_GEO,
  PELVIS_GEO,
  SHIN_GEO,
  TACTICAL_HEX,
  THIGH_GEO,
  TORSO_UPPER_GEO,
  UPPER_ARM_GEO,
  buildHeadParts,
  type HeadGeoSpec,
} from './TacticalHumanParts';
import {
  getCachedMergedGeo,
  VERTEX_HIT_FLASH_MAT,
  VERTEX_LAMBERT_MAT,
  type ColoredGeoPart,
} from './geometryMerge';

export type RoamerKind =
  | 'rat'
  | 'zombie'
  | 'feral_runner'
  | 'infected_brute'
  | 'mall_raider'
  | 'survivor_helpful'
  | 'survivor_thief';

export interface RoamerLiveState {
  x: number;
  y: number;
  z: number;
  floor: number;
  hp: number;
  maxHp: number;
  isMoving: boolean;
  isSprinting: boolean;
  isWaving: boolean;
  hitFlashTimer: number;
  muzzleFlashTimer: number;
  attackAnim: number;
}

export interface RoamerMeshProps {
  live: RoamerLiveState;
  kind: RoamerKind;
  disposition?: SurvivorDisposition;
  hostileWeapon?: 'crowbar' | 'pistol_9mm' | null;
  hasStolenLoot?: boolean;
  useSoftShadow?: boolean;
  enableShadows?: boolean;
  cullOffFloorMode?: 'all' | 'indoor_only';
}

// Faceted low-poly rat primitives (merged into 1 single draw call!)
const RAT_BODY_GEO = getIcoGeo(0.2, 1);
const RAT_SNOUT_GEO = getConeGeo(0.085, 0.2, 6);
const RAT_EAR_GEO = getCylGeo(0.05, 0.04, 0.025, 6);
const RAT_EYE_GEO = getIcoGeo(0.022, 0);
const RAT_TAIL_GEO = getCylGeo(0.026, 0.008, 0.44, 5);
const BRUTE_SPIKE_GEO = getConeGeo(0.065, 0.22, 5);

const OCT_14 = getOctGeo(0.12);
const OCT_16 = getOctGeo(0.14);
const OCT_18 = getOctGeo(0.16);

const FRIENDLY_BEACON_MAT = getBasicMat('#38BDF8');
const HOSTILE_BEACON_MAT = getBasicMat('#EF4444');
const THIEF_IDLE_BEACON_MAT = getBasicMat('#D97706');
const THIEF_LOOT_BEACON_MAT = getBasicMat('#F59E0B');

const FAR_LOD_DIST_SQ = 18 * 18;
const SHADOW_CAST_DIST_SQ = 16 * 16;

function getMergedRatGeo(): THREE.BufferGeometry {
  return getCachedMergedGeo('roamer:rat', () => [
    { geo: RAT_BODY_GEO, color: '#626973', scale: [0.82, 0.65, 1.38] },
    { geo: RAT_SNOUT_GEO, color: '#828A96', pos: [0, -0.02, -0.32], rot: [-Math.PI / 2, 0, 0] },
    { geo: RAT_EAR_GEO, color: '#B5828E', pos: [-0.09, 0.11, -0.15], rot: [0, 0, 0.45] },
    { geo: RAT_EAR_GEO, color: '#B5828E', pos: [0.09, 0.11, -0.15], rot: [0, 0, -0.45] },
    { geo: RAT_EYE_GEO, color: '#EF4444', pos: [-0.06, 0.03, -0.25] },
    { geo: RAT_EYE_GEO, color: '#EF4444', pos: [0.06, 0.03, -0.25] },
    { geo: RAT_TAIL_GEO, color: '#B5828E', pos: [0, -0.04, 0.42], rot: [Math.PI * 0.44, 0, 0] },
  ]);
}

interface RoamerTorsoSpec {
  variantKey: string;
  pantsHex: string;
  shirtHex: string;
  skinHex: string;
  isBrute: boolean;
  isFeral: boolean;
  isRaider: boolean;
  isFriendlySurvivor: boolean;
  isThiefOrHostilePack: boolean;
  hasStolenLoot: boolean;
}

function buildRoamerTorsoParts(spec: RoamerTorsoSpec): ColoredGeoPart[] {
  const parts: ColoredGeoPart[] = [
    { geo: PELVIS_GEO, color: spec.pantsHex, pos: [0, -0.06, 0], scale: [1.02, 1, 0.72] },
    { geo: BELT_GEO, color: TACTICAL_HEX.leatherDark, pos: [0, 0.02, 0], scale: [1.04, 1, 0.74] },
    { geo: BELT_BUCKLE_GEO, color: TACTICAL_HEX.metalHardware, pos: [0, 0.02, -0.14] },
    {
      geo: TORSO_UPPER_GEO,
      color: spec.shirtHex,
      pos: [0, 0.25, 0],
      scale: [spec.isBrute ? 1.24 : spec.isFeral ? 0.92 : 1.02, 1, spec.isBrute ? 0.9 : 0.72],
    },
    { geo: NECK_GEO, color: spec.skinHex, pos: [0, 0.53, 0] },
  ];

  if (spec.isRaider) {
    parts.push(
      { geo: CHEST_PLATE_GEO, color: '#333945', pos: [0, 0.27, 0], scale: [1.06, 1, 0.78] },
      { geo: CHEST_POUCH_GEO, color: TACTICAL_HEX.charcoal, pos: [-0.09, 0.21, -0.19] },
      { geo: CHEST_POUCH_GEO, color: TACTICAL_HEX.charcoal, pos: [0.09, 0.21, -0.19] }
    );
  }
  if (spec.isBrute) {
    parts.push(
      { geo: CHEST_PLATE_GEO, color: '#443159', pos: [0, 0.27, 0], scale: [1.22, 1.02, 0.88] },
      { geo: HEAVY_PAULDRON_GEO, color: '#443159', pos: [-0.34, 0.42, 0], rot: [0, 0, 0.28] },
      { geo: HEAVY_PAULDRON_GEO, color: '#443159', pos: [0.34, 0.42, 0], rot: [0, 0, -0.28] },
      { geo: BRUTE_SPIKE_GEO, color: '#9352FF', pos: [-0.36, 0.56, 0], rot: [0, 0, 0.35] },
      { geo: BRUTE_SPIKE_GEO, color: '#9352FF', pos: [0.36, 0.56, 0], rot: [0, 0, -0.35] }
    );
  }
  if (spec.isFriendlySurvivor) {
    parts.push(
      { geo: PACK_SLIM_GEO, color: '#8C867A', pos: [0, 0.27, 0.22] },
      { geo: BELT_POUCH_GEO, color: TACTICAL_HEX.leather, pos: [-0.18, 0.01, -0.02] }
    );
  }
  if (spec.isThiefOrHostilePack) {
    parts.push({
      geo: PACK_STD_GEO,
      color: spec.hasStolenLoot ? '#B89232' : TACTICAL_HEX.leather,
      pos: [0, 0.26, 0.24],
    });
  }
  return parts;
}

function getMergedRoamerTorsoGeo(spec: RoamerTorsoSpec): THREE.BufferGeometry {
  return getCachedMergedGeo(`roamer_torso:${spec.variantKey}`, () => buildRoamerTorsoParts(spec));
}

function getMergedFarRoamerGeo(
  torso: RoamerTorsoSpec,
  head: HeadGeoSpec,
  forearmHex: string
): THREE.BufferGeometry {
  return getCachedMergedGeo(`roamer_far:${torso.variantKey}`, () => {
    const parts: ColoredGeoPart[] = [];
    for (const p of buildRoamerTorsoParts(torso)) {
      parts.push({
        ...p,
        pos: [p.pos ? p.pos[0] : 0, (p.pos ? p.pos[1] : 0) + 0.86, p.pos ? p.pos[2] : 0],
      });
    }
    for (const p of buildHeadParts(head)) {
      parts.push({
        ...p,
        pos: [
          p.pos ? p.pos[0] : 0,
          (p.pos ? p.pos[1] : 0) + 1.57,
          (p.pos ? p.pos[2] : 0) - 0.01,
        ],
      });
    }
    for (const sx of [-0.125, 0.125]) {
      parts.push(
        { geo: THIGH_GEO, color: torso.pantsHex, pos: [sx, 0.6, 0] },
        { geo: SHIN_GEO, color: torso.pantsHex, pos: [sx, 0.24, 0.02] },
        { geo: BOOT_SOLE_GEO, color: TACTICAL_HEX.boot, pos: [sx, 0.045, -0.02] }
      );
    }
    const armX = torso.isBrute ? 0.34 : 0.275;
    for (const sx of [-armX, armX]) {
      parts.push(
        { geo: UPPER_ARM_GEO, color: torso.shirtHex, pos: [sx, 1.14, -0.02], rot: [0.45, 0, 0] },
        { geo: FOREARM_GEO, color: forearmHex, pos: [sx, 0.96, -0.16], rot: [1.0, 0, 0] }
      );
    }
    return parts;
  });
}

/**
 * High-FPS Faceted Low-Poly Rig for Roaming Survivors, Raiders, Zombies, Feral Runners, Brutes & Rats.
 * - Rats: 1 single merged draw call.
 * - Close Humanoids (<18m same floor): 10 merged Lambert meshes (+1 weapon if armed).
 * - Far LOD (>=18m or off-floor atrium): 1 single draw call!
 * - Off-floor slab occlusion culling: hides off-floor indoor roamers behind solid concrete floor slabs.
 * - Zero React re-renders during combat: reads `RoamerLiveState` in useFrame.
 */
export const RoamerMesh = memo(function RoamerMesh({
  live,
  kind,
  disposition,
  hostileWeapon = null,
  hasStolenLoot = false,
  useSoftShadow = true,
  enableShadows = false,
  cullOffFloorMode = 'indoor_only',
}: RoamerMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const closeRigRef = useRef<THREE.Group>(null);
  const farMeshRef = useRef<THREE.Mesh>(null);
  const ratMeshRef = useRef<THREE.Mesh>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftThighRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightThighRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);
  const leftShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);

  const hpGroupRef = useRef<THREE.Group>(null);
  const hpFillRef = useRef<THREE.Mesh>(null);
  const muzzleRef = useRef<THREE.Mesh>(null);

  const bodyMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const shadowMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lastHitRef = useRef(false);
  const lastCastRef = useRef(false);
  const phase = useRef(Math.random() * Math.PI * 2);

  const isSurvivor = kind === 'survivor_helpful' || kind === 'survivor_thief';
  const isRaider = kind === 'mall_raider';
  const isFeral = kind === 'feral_runner';
  const isBrute = kind === 'infected_brute';
  const isZombie = kind === 'zombie';
  const effectiveDisp: SurvivorDisposition =
    disposition ?? (kind === 'survivor_helpful' ? 'friendly' : isRaider ? 'hostile' : 'thief');
  const isHostileSurvivor = isSurvivor && effectiveDisp === 'hostile';
  const isArmedHostile = isHostileSurvivor || isRaider;
  const isFriendlySurvivor = isSurvivor && effectiveDisp === 'friendly';
  const isThiefSurvivor = isSurvivor && effectiveDisp === 'thief';
  const isRangedHostile = isArmedHostile && hostileWeapon === 'pistol_9mm';

  useFrame((_, rawDelta) => {
    if (!rootRef.current) return;

    // Slab-occlusion off-floor culling (saves hundreds of hidden draw calls across floors 1–3)
    const offFloor = live.floor !== WORLD_TELEMETRY.playerFloor;
    if (offFloor) {
      if (
        cullOffFloorMode === 'all' ||
        kind === 'rat' ||
        Math.abs(live.z) > ATRIUM_HALF_Z - 0.5
      ) {
        rootRef.current.visible = false;
        return;
      }
    }
    rootRef.current.visible = true;

    const dt = Math.min(rawDelta, 0.05);
    const isMoving = live.isMoving;
    const isSprinting = live.isSprinting;
    const isWaving = live.isWaving;
    const hitFlash = live.hitFlashTimer > 0;
    const muzzleFlash = live.muzzleFlashTimer > 0;
    const attackAnim = live.attackAnim;

    const speed =
      kind === 'rat'
        ? 16
        : isFeral && isMoving
          ? 13.5
          : isSprinting
            ? 12.2
            : isBrute && isMoving
              ? 5.4
              : isMoving
                ? 7.2
                : 2.0;
    phase.current += dt * speed;
    const s = Math.sin(phase.current);
    const c = Math.cos(phase.current);

    if (kind === 'rat') {
      if (ratMeshRef.current) {
        ratMeshRef.current.position.y = 0.14 + (isMoving ? Math.abs(s) * 0.04 : 0);
        ratMeshRef.current.rotation.z = isMoving ? s * 0.1 : 0;
        if (hitFlash !== lastHitRef.current) {
          lastHitRef.current = hitFlash;
          ratMeshRef.current.material = hitFlash ? VERTEX_HIT_FLASH_MAT : VERTEX_LAMBERT_MAT;
        }
      }
      return;
    }

    // Live HP bar visibility & scale (zero React re-renders)
    const hpRatio = Math.max(0.01, Math.min(1, live.hp / Math.max(1, live.maxHp)));
    if (hpGroupRef.current) {
      hpGroupRef.current.visible = hpRatio < 0.999 || isArmedHostile || isBrute;
    }
    if (hpFillRef.current && hpGroupRef.current?.visible) {
      hpFillRef.current.scale.x = 0.86 * hpRatio;
      hpFillRef.current.position.x = -(1 - hpRatio) * 0.43;
    }

    // Smart Distance LOD + Strict Shadow Budget
    const dx = live.x - WORLD_TELEMETRY.playerX;
    const dz = live.z - WORLD_TELEMETRY.playerZ;
    const distSq = dx * dx + dz * dz;
    const dy = Math.abs(live.y - WORLD_TELEMETRY.playerY);
    const isFar = distSq > FAR_LOD_DIST_SQ || dy > 3.8;

    if (closeRigRef.current) closeRigRef.current.visible = !isFar;
    if (farMeshRef.current) farMeshRef.current.visible = isFar;
    if (muzzleRef.current) {
      muzzleRef.current.visible = !isFar && muzzleFlash && isRangedHostile;
    }

    if (hitFlash !== lastHitRef.current) {
      lastHitRef.current = hitFlash;
      const mat = hitFlash ? VERTEX_HIT_FLASH_MAT : VERTEX_LAMBERT_MAT;
      for (let i = 0; i < bodyMeshRefs.current.length; i++) {
        const m = bodyMeshRefs.current[i];
        if (m) m.material = mat;
      }
      if (farMeshRef.current) farMeshRef.current.material = mat;
    }

    const shouldCast = enableShadows && !isFar && distSq < SHADOW_CAST_DIST_SQ;
    if (shouldCast !== lastCastRef.current) {
      lastCastRef.current = shouldCast;
      for (let i = 0; i < shadowMeshRefs.current.length; i++) {
        const m = shadowMeshRefs.current[i];
        if (m) m.castShadow = shouldCast;
      }
    }

    // Far LOD fast-path: skip articulated limb math!
    if (isFar) {
      if (farMeshRef.current) {
        farMeshRef.current.position.y = isMoving ? Math.abs(c) * 0.04 : 0;
      }
      return;
    }

    const k14 = 1 - Math.exp(-14 * dt);

    if (closeRigRef.current) {
      const bob = isMoving ? Math.abs(c) * (isFeral ? 0.05 : 0.032) : Math.sin(phase.current) * 0.01;
      const baseH = isFeral ? 0.77 : 0.82;
      closeRigRef.current.position.y = THREE.MathUtils.lerp(closeRigRef.current.position.y, baseH + bob, k14);
    }

    if (bodyRef.current) {
      const targetLean = isFeral
        ? isMoving
          ? -0.34
          : -0.22
        : isZombie
          ? -0.18
          : isBrute
            ? -0.14
            : isMoving
              ? -0.12
              : -0.06;
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, targetLean, k14);
    }

    // Bent-knee articulated legs
    const stride = isMoving ? (isFeral || isSprinting ? 0.74 : isBrute ? 0.42 : 0.5) : 0;
    if (leftThighRef.current && leftKneeRef.current && rightThighRef.current && rightKneeRef.current) {
      const lHip = (isFeral ? 0.28 : 0.16) + s * stride;
      const rHip = (isFeral ? 0.28 : 0.16) - s * stride;
      const lKnee = -(isFeral ? 0.48 : 0.26) - (isMoving ? Math.max(0, -c) * (isFeral ? 0.72 : 0.52) : 0.06);
      const rKnee = -(isFeral ? 0.48 : 0.26) - (isMoving ? Math.max(0, c) * (isFeral ? 0.72 : 0.52) : 0.04);

      leftThighRef.current.rotation.x = THREE.MathUtils.lerp(leftThighRef.current.rotation.x, lHip, k14);
      leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, lKnee, k14);
      rightThighRef.current.rotation.x = THREE.MathUtils.lerp(rightThighRef.current.rotation.x, rHip, k14);
      rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, rKnee, k14);
    }

    // Articulated upper/lower arms
    if (
      leftShoulderRef.current &&
      leftElbowRef.current &&
      rightShoulderRef.current &&
      rightElbowRef.current
    ) {
      let lShX = 0.18 - s * stride * 0.75;
      let lElbX = 0.55;
      let rShX = 0.18 + s * stride * 0.75;
      let rShZ = 0.06;
      let rElbX = 0.55;

      if (isZombie) {
        lShX = 1.08 + s * 0.12;
        rShX = 1.08 - s * 0.12;
        lElbX = 0.36;
        rElbX = 0.36;
      } else if (isFeral) {
        const swipe = attackAnim > 0 ? Math.sin(attackAnim * Math.PI) * 1.15 : 0;
        lShX = 0.82 + s * 0.35 + swipe;
        rShX = 0.82 - s * 0.35 + swipe;
        lElbX = 0.75;
        rElbX = 0.75;
      } else if (isBrute) {
        const slam = attackAnim > 0 ? Math.sin(attackAnim * Math.PI) * 1.85 : 0;
        lShX = 0.55 + s * 0.2 + slam;
        rShX = 0.55 - s * 0.2 + slam;
        lElbX = 0.45;
        rElbX = 0.45;
      } else if (isArmedHostile && hostileWeapon === 'pistol_9mm') {
        lShX = 0.5;
        lElbX = 0.92;
        const recoil = muzzleFlash ? 0.22 : 0;
        rShX = 0.46 + recoil;
        rElbX = 1.11 - recoil * 0.3;
      } else if (isArmedHostile && hostileWeapon === 'crowbar') {
        lShX = 0.16 - s * stride * 0.5;
        lElbX = 0.52;
        const swing = attackAnim > 0 ? Math.sin(attackAnim * Math.PI) * 1.45 : 0;
        rShX = 0.28 + s * stride * 0.35 + swing;
        rElbX = 0.72 - swing * 0.25;
      } else if (isFriendlySurvivor && isWaving) {
        lShX = 0.12;
        lElbX = 0.45;
        rShX = 2.2;
        rShZ = 0.35 + Math.sin(phase.current * 2.2) * 0.4;
        rElbX = 0.55;
      }

      leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, lShX, k14);
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, lElbX, k14);
      rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, rShX, k14);
      rightShoulderRef.current.rotation.z = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.z, rShZ, k14);
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, rElbX, k14);
    }
  });

  if (kind === 'rat') {
    const ratGeo = getMergedRatGeo();
    return (
      <group ref={rootRef}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.018, 0]}
          scale={useSoftShadow ? [0.82, 0.82, 1] : [0.32, 0.32, 1]}
          geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
          material={useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT}
        />
        <mesh ref={ratMeshRef} position={[0, 0.14, 0]} geometry={ratGeo} material={VERTEX_LAMBERT_MAT} />
      </group>
    );
  }

  const bodyScale = isBrute ? 1.24 : isFeral ? 0.94 : 1.0;

  const skinHex = isZombie
    ? '#8B9C7A'
    : isFeral
      ? '#9BA88F'
      : isBrute
        ? '#6E5A82'
        : isFriendlySurvivor
          ? TACTICAL_HEX.skinLight
          : TACTICAL_HEX.skinMed;

  const shirtHex = isZombie
    ? '#586352'
    : isFeral
      ? '#6E3E3E'
      : isBrute
        ? '#443159'
        : isRaider
          ? '#6B3F3F'
          : isHostileSurvivor
            ? '#754040'
            : isFriendlySurvivor
              ? '#456B85'
              : '#4B5461';

  const pantsHex = isZombie
    ? '#424852'
    : isFeral
      ? '#363942'
      : isBrute
        ? '#443159'
        : isRaider
          ? TACTICAL_HEX.charcoalDark
          : isFriendlySurvivor
            ? TACTICAL_HEX.navyPants
            : TACTICAL_HEX.slatePants;

  const eyeHex = isBrute
    ? '#F59E0B'
    : isZombie || isFeral || isArmedHostile
      ? '#EF4444'
      : TACTICAL_HEX.eyeDark;

  const forearmHex = isZombie || isFeral || isBrute ? skinHex : shirtHex;
  const handHex = isZombie || isFeral || isBrute ? skinHex : TACTICAL_HEX.glove;
  const hairStyle = isZombie || isFeral || isBrute ? 'none' : isFriendlySurvivor ? 'swept' : 'cropped';
  const headgear = isRaider ? 'helmet_visor' : isFriendlySurvivor ? 'cap' : 'none';
  const withKneePad = isSurvivor || isRaider || isBrute;

  const torsoSpec: RoamerTorsoSpec = {
    variantKey: `${kind}:${effectiveDisp}:${hasStolenLoot ? 1 : 0}`,
    pantsHex,
    shirtHex,
    skinHex,
    isBrute,
    isFeral,
    isRaider,
    isFriendlySurvivor,
    isThiefOrHostilePack: isThiefSurvivor || isArmedHostile,
    hasStolenLoot,
  };
  const headSpec: HeadGeoSpec = {
    skinHex,
    hairHex: isFriendlySurvivor ? TACTICAL_HEX.hairBrown : TACTICAL_HEX.hairDark,
    eyeHex,
    hairStyle,
    headgear,
    headgearHex: isRaider ? '#333945' : '#437A9E',
    visorHex: isRaider ? '#DC2626' : undefined,
    bandanaHex: isThiefSurvivor || isHostileSurvivor || isRaider ? '#AD3B3B' : undefined,
  };

  const thighGeo = getMergedThighGeo(pantsHex);
  const shinGeo = getMergedShinBootGeo(pantsHex, withKneePad);
  const torsoGeo = getMergedRoamerTorsoGeo(torsoSpec);
  const headGeo = getMergedHeadGeo(headSpec);
  const upperArmGeo = getMergedUpperArmGeo(shirtHex);
  const forearmGeo = getMergedForearmGeo(shirtHex, forearmHex, handHex);
  const farLodGeo = getMergedFarRoamerGeo(torsoSpec, headSpec, forearmHex);

  const hpBarMat = getBasicMat(
    isFriendlySurvivor ? '#38BDF8' : isBrute ? '#A855F7' : '#EF4444'
  );

  return (
    <group ref={rootRef} scale={[bodyScale, bodyScale, bodyScale]}>
      {/* Health bar (visibility & width driven by ref) */}
      <group ref={hpGroupRef} visible={isArmedHostile || isBrute} position={[0, 2.08, 0]}>
        <mesh geometry={UNIT_BOX_GEO} material={HP_BG_MAT} scale={[0.9, 0.11, 0.04]} />
        <mesh
          ref={hpFillRef}
          position={[0, 0, 0.025]}
          geometry={UNIT_BOX_GEO}
          material={hpBarMat}
          scale={[0.86, 0.075, 0.02]}
        />
      </group>

      {/* Overhead disposition beacon for NPC Survivors */}
      {isFriendlySurvivor && (
        <mesh position={[0, 1.98, 0]} rotation={[0, Math.PI / 4, 0]} geometry={OCT_16} material={FRIENDLY_BEACON_MAT} />
      )}
      {isHostileSurvivor && (
        <mesh position={[0, 1.98, 0]} rotation={[0, Math.PI / 4, 0]} geometry={OCT_18} material={HOSTILE_BEACON_MAT} />
      )}
      {isThiefSurvivor && (
        <mesh
          position={[0, 1.98, 0]}
          rotation={[0, Math.PI / 4, 0]}
          geometry={hasStolenLoot ? OCT_18 : OCT_14}
          material={hasStolenLoot ? THIEF_LOOT_BEACON_MAT : THIEF_IDLE_BEACON_MAT}
        />
      )}

      {/* Contact Shadow */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.018, 0]}
        scale={useSoftShadow ? [1.3, 1.3, 1] : [0.52, 0.52, 1]}
        geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
        material={useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT}
      />

      {/* 1-Draw-Call Far LOD Silhouette */}
      <mesh ref={farMeshRef} visible={false} geometry={farLodGeo} material={VERTEX_LAMBERT_MAT} />

      {/* Close Articulated Pelvis Root (10 merged meshes) */}
      <group ref={closeRigRef} position={[0, 0.82, 0]}>
        {/* Left Leg */}
        <group ref={leftThighRef} position={[-0.125, -0.04, 0]}>
          <mesh
            ref={(el) => {
              bodyMeshRefs.current[0] = el;
              shadowMeshRefs.current[0] = el;
            }}
            geometry={thighGeo}
            material={VERTEX_LAMBERT_MAT}
          />
          <group ref={leftKneeRef} position={[0, -0.37, 0]}>
            <mesh
              ref={(el) => {
                bodyMeshRefs.current[1] = el;
              }}
              geometry={shinGeo}
              material={VERTEX_LAMBERT_MAT}
            />
          </group>
        </group>

        {/* Right Leg */}
        <group ref={rightThighRef} position={[0.125, -0.04, 0]}>
          <mesh
            ref={(el) => {
              bodyMeshRefs.current[2] = el;
              shadowMeshRefs.current[1] = el;
            }}
            geometry={thighGeo}
            material={VERTEX_LAMBERT_MAT}
          />
          <group ref={rightKneeRef} position={[0, -0.37, 0]}>
            <mesh
              ref={(el) => {
                bodyMeshRefs.current[3] = el;
              }}
              geometry={shinGeo}
              material={VERTEX_LAMBERT_MAT}
            />
          </group>
        </group>

        {/* Tapered Torso & Class Gear */}
        <group ref={bodyRef} position={[0, 0.04, 0]}>
          <mesh
            ref={(el) => {
              bodyMeshRefs.current[4] = el;
              shadowMeshRefs.current[2] = el;
            }}
            geometry={torsoGeo}
            material={VERTEX_LAMBERT_MAT}
          />

          {/* Sculpted Low-Poly Head */}
          <group position={[0, 0.71, -0.01]}>
            <mesh
              ref={(el) => {
                bodyMeshRefs.current[5] = el;
                shadowMeshRefs.current[3] = el;
              }}
              geometry={headGeo}
              material={VERTEX_LAMBERT_MAT}
            />
          </group>

          {/* Left Arm */}
          <group ref={leftShoulderRef} position={[isBrute ? -0.34 : -0.275, 0.42, 0]}>
            <mesh
              ref={(el) => {
                bodyMeshRefs.current[6] = el;
              }}
              geometry={upperArmGeo}
              material={VERTEX_LAMBERT_MAT}
            />
            <group ref={leftElbowRef} position={[0, -0.28, 0]}>
              <mesh
                ref={(el) => {
                  bodyMeshRefs.current[7] = el;
                }}
                geometry={forearmGeo}
                material={VERTEX_LAMBERT_MAT}
              />
            </group>
          </group>

          {/* Right Arm + Clean Right-Hand Weapon Grip Pivot */}
          <group ref={rightShoulderRef} position={[isBrute ? 0.34 : 0.275, 0.42, 0]}>
            <mesh
              ref={(el) => {
                bodyMeshRefs.current[8] = el;
              }}
              geometry={upperArmGeo}
              material={VERTEX_LAMBERT_MAT}
            />
            <group ref={rightElbowRef} position={[0, -0.28, 0]}>
              <mesh
                ref={(el) => {
                  bodyMeshRefs.current[9] = el;
                }}
                geometry={forearmGeo}
                material={VERTEX_LAMBERT_MAT}
              />
              {isArmedHostile && hostileWeapon && (
                <group
                  position={[0, -0.285, -0.015]}
                  rotation={[isRangedHostile ? -Math.PI / 2 : -Math.PI * 0.88, 0, 0]}
                >
                  <WeaponMesh
                    weaponId={hostileWeapon}
                    muzzleFlashRef={muzzleRef}
                    enableSpotLight={false}
                  />
                </group>
              )}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
});
