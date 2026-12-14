import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ARCHETYPES, type ArchetypeId } from '../data/archetypes';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { WeaponMesh } from './WeaponMesh';
import type { SquadmateStatus } from '../store/useGameStore';
import { WORLD_TELEMETRY } from '../scene/worldTelemetry';
import {
  getBasicMat,
  getBoxGeo,
  getFlatStdMat,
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
  getMergedFarTacticalHumanGeo,
  getMergedForearmGeo,
  getMergedHeadGeo,
  getMergedShinBootGeo,
  getMergedThighGeo,
  getMergedTorsoGearGeo,
  getMergedUpperArmGeo,
  getTacticalArchetypeLook,
  SHOULDER_LAMP_GEO,
  TACTICAL_HEX,
  TACTICAL_MATS,
  VERTEX_LAMBERT_MAT,
  type HeadGeoSpec,
  type TorsoGearSpec,
} from './TacticalHumanParts';
import { VERTEX_HIT_FLASH_MAT } from './geometryMerge';

export interface SquadmateLiveState {
  x: number;
  y: number;
  z: number;
  floor: number;
  hp: number;
  maxHp: number;
  bleedoutTime: number;
  isMoving: boolean;
  isBeingDragged: boolean;
  draggedByBotId: string | null;
  attackAnim: number;
  muzzleFlashTimer: number;
  hitFlashTimer: number;
  medicAuraActive: boolean;
}

export interface SquadmateMeshProps {
  live: SquadmateLiveState;
  bleedoutDuration?: number;
  isCore: boolean;
  archetypeId: ArchetypeId | null;
  accentColor: string;
  weaponId: WeaponId;
  usingBackupMelee: boolean;
  status: SquadmateStatus;
  useSoftShadow?: boolean;
  enableShadows?: boolean;
  shoulderLightOn?: boolean;
}

const SOS_H_GEO = getBoxGeo(0.42, 0.12, 0.12);
const SOS_V_GEO = getBoxGeo(0.12, 0.42, 0.12);
const MEDIC_RING_GEO = getRingGeo(0.72, 0.95, 18);
const DOWNED_RING_GEO = getRingGeo(0.85, 1.15, 20);
const PERK_CRYSTAL_GEO = getOctGeo(0.11);

const SOS_RED_MAT = getFlatStdMat('#DC2626', 0.4, 0.1, '#EF4444', 1.8);
const SOS_AMBER_MAT = getFlatStdMat('#D97706', 0.4, 0.1, '#F59E0B', 1.8);
const MEDIC_RING_MAT = getBasicMat('#10B981', 0.58, true, false);
const DOWNED_RED_MAT = getBasicMat('#EF4444', 0.8, true, false);
const DOWNED_DRAG_MAT = getBasicMat('#38BDF8', 0.8, true, false);
const BLEED_AMBER_MAT = getBasicMat('#F59E0B');
const BLEED_RED_MAT = getBasicMat('#EF4444');

const FAR_LOD_DIST_SQ = 18 * 18;
const SHADOW_CAST_DIST_SQ = 16 * 16;

/**
 * High-FPS Stylized Faceted Low-Poly Tactical Human for Core AI Squadmates & Recruited Survivors.
 * - Close Rig (<18m same floor): 10 merged vertex-colored Lambert meshes + 1 merged weapon.
 * - Far LOD (>=18m or off-floor balcony): 1 single full-body draw call!
 * - Zero React re-renders during combat: reads live mutable `SquadmateLiveState` in useFrame.
 */
export const SquadmateMesh = memo(function SquadmateMesh({
  live,
  bleedoutDuration = 45,
  isCore,
  archetypeId,
  accentColor,
  weaponId,
  usingBackupMelee,
  status,
  useSoftShadow = true,
  enableShadows = false,
  shoulderLightOn = false,
}: SquadmateMeshProps) {
  const closeRigRef = useRef<THREE.Group>(null);
  const farMeshRef = useRef<THREE.Mesh>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const leftThighRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightThighRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);
  const leftShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);
  const sosRef = useRef<THREE.Group>(null);

  // Ref-driven visuals (zero React re-renders)
  const hpFillRef = useRef<THREE.Mesh>(null);
  const bleedFillRef = useRef<THREE.Mesh>(null);
  const downedRingRef = useRef<THREE.Mesh>(null);
  const medicAuraRef = useRef<THREE.Mesh>(null);
  const muzzleRef = useRef<THREE.Mesh>(null);

  // Mesh refs for live hit-flash material swap & dynamic shadow gating
  const bodyMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const shadowMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const lastHitRef = useRef(false);
  const lastCastRef = useRef(false);
  const phase = useRef(Math.random() * Math.PI * 2);

  const displayedWeaponId: WeaponId = usingBackupMelee ? 'crowbar' : weaponId;
  const isRangedVisual = WEAPONS[displayedWeaponId].kind === 'ranged';

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const isMoving = live.isMoving;
    const attackAnim = live.attackAnim;
    const muzzleFlash = live.muzzleFlashTimer > 0;
    const hitFlash = live.hitFlashTimer > 0;

    // Live HP & bleedout bars + aura + muzzle flash (zero React work)
    if (hpFillRef.current && status === 'alive') {
      const hpRatio = Math.max(0.01, Math.min(1, live.hp / Math.max(1, live.maxHp)));
      hpFillRef.current.scale.x = 0.84 * hpRatio;
      hpFillRef.current.position.x = -(1 - hpRatio) * 0.42;
    }
    if (medicAuraRef.current) {
      medicAuraRef.current.visible = live.medicAuraActive && status === 'alive';
    }
    if (status === 'downed') {
      if (bleedFillRef.current) {
        const bRatio = Math.max(0.01, Math.min(1, live.bleedoutTime / bleedoutDuration));
        bleedFillRef.current.scale.x = bRatio;
        bleedFillRef.current.position.x = -(1 - bRatio) * 0.5;
        bleedFillRef.current.material = bRatio > 0.35 ? BLEED_AMBER_MAT : BLEED_RED_MAT;
      }
      if (downedRingRef.current) {
        const dragged = live.isBeingDragged || live.draggedByBotId !== null;
        downedRingRef.current.material = dragged ? DOWNED_DRAG_MAT : DOWNED_RED_MAT;
      }
      if (sosRef.current) {
        sosRef.current.rotation.y = state.clock.elapsedTime * 2.6;
        sosRef.current.position.y = 1.42 + Math.sin(state.clock.elapsedTime * 5.2) * 0.12;
      }
    }

    // Smart Distance LOD + Strict Shadow Budget
    const dx = live.x - WORLD_TELEMETRY.playerX;
    const dz = live.z - WORLD_TELEMETRY.playerZ;
    const distSq = dx * dx + dz * dz;
    const dy = Math.abs(live.y - WORLD_TELEMETRY.playerY);
    const isFar = status !== 'downed' && (distSq > FAR_LOD_DIST_SQ || dy > 3.8);

    if (closeRigRef.current) closeRigRef.current.visible = !isFar;
    if (farMeshRef.current) farMeshRef.current.visible = isFar;
    if (muzzleRef.current) {
      muzzleRef.current.visible = !isFar && muzzleFlash && isRangedVisual && status === 'alive';
    }

    // Dynamic hit-flash material swap (only mutates on state change)
    if (hitFlash !== lastHitRef.current) {
      lastHitRef.current = hitFlash;
      const mat = hitFlash ? VERTEX_HIT_FLASH_MAT : VERTEX_LAMBERT_MAT;
      for (let i = 0; i < bodyMeshRefs.current.length; i++) {
        const m = bodyMeshRefs.current[i];
        if (m) m.material = mat;
      }
      if (farMeshRef.current) farMeshRef.current.material = mat;
    }

    // Restrict real-time shadow casting strictly to Close-LOD humanoids within 16m
    const shouldCast = enableShadows && !isFar && distSq < SHADOW_CAST_DIST_SQ;
    if (shouldCast !== lastCastRef.current) {
      lastCastRef.current = shouldCast;
      for (let i = 0; i < shadowMeshRefs.current.length; i++) {
        const m = shadowMeshRefs.current[i];
        if (m) m.castShadow = shouldCast;
      }
    }

    phase.current += dt * (isMoving ? 9.2 : 2.1);

    // Far LOD fast-path: skip all 10 limb articulation lerps!
    if (isFar) {
      if (farMeshRef.current) {
        farMeshRef.current.position.y = isMoving ? Math.abs(Math.cos(phase.current)) * 0.04 : 0;
      }
      return;
    }

    const s = Math.sin(phase.current);
    const c = Math.cos(phase.current);
    const k14 = 1 - Math.exp(-14 * dt);

    if (closeRigRef.current) {
      const targetRotX = status === 'downed' ? -Math.PI / 2 : 0;
      const targetY =
        status === 'downed'
          ? 0.22
          : 0.82 + (isMoving ? Math.abs(c) * 0.04 : Math.sin(phase.current) * 0.01);
      closeRigRef.current.rotation.x = THREE.MathUtils.damp(closeRigRef.current.rotation.x, targetRotX, 12, dt);
      closeRigRef.current.position.y = THREE.MathUtils.damp(closeRigRef.current.position.y, targetY, 12, dt);
    }

    if (torsoRef.current) {
      const targetLean = status === 'downed' ? 0 : isMoving ? -0.14 : -0.07;
      const targetTwist = status === 'downed' ? 0 : isMoving ? s * 0.1 : isRangedVisual ? 0.16 : 0.08;
      torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, targetLean, k14);
      torsoRef.current.rotation.y = THREE.MathUtils.lerp(torsoRef.current.rotation.y, targetTwist, k14);
    }

    // Articulated Bent-Knee Legs
    if (leftThighRef.current && leftKneeRef.current && rightThighRef.current && rightKneeRef.current) {
      let lHip = 0.2;
      let lKnee = -0.32;
      let rHip = -0.05;
      let rKnee = -0.22;

      if (status === 'downed') {
        lHip = 0.15;
        lKnee = -0.45;
        rHip = -0.05;
        rKnee = -0.35;
      } else if (isMoving) {
        const stride = 0.56;
        lHip = 0.12 + s * stride;
        rHip = 0.12 - s * stride;
        lKnee = -0.22 - Math.max(0, -c) * 0.62;
        rKnee = -0.22 - Math.max(0, c) * 0.62;
      }

      leftThighRef.current.rotation.x = THREE.MathUtils.lerp(leftThighRef.current.rotation.x, lHip, k14);
      leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, lKnee, k14);
      rightThighRef.current.rotation.x = THREE.MathUtils.lerp(rightThighRef.current.rotation.x, rHip, k14);
      rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, rKnee, k14);
    }

    // Articulated Arms & Right-Hand Weapon Grip
    if (
      leftShoulderRef.current &&
      leftElbowRef.current &&
      rightShoulderRef.current &&
      rightElbowRef.current
    ) {
      let lShX = 0.15 - (isMoving ? s * 0.45 : 0);
      let lShY = 0;
      let lElbX = 0.52;
      let rShX = 0.24 + (isMoving ? s * 0.35 : 0);
      let rElbX = 0.72;

      if (status === 'downed') {
        lShX = 0.45;
        lElbX = 0.6;
        rShX = 0.35;
        rElbX = 0.55;
      } else if (isRangedVisual) {
        lShX = 0.54;
        lShY = -0.32;
        lElbX = 0.96;
        const recoil = muzzleFlash ? 0.2 : 0;
        rShX = 0.46 + recoil;
        rElbX = 1.11 - recoil * 0.3;
      } else if (attackAnim > 0) {
        const swing = Math.sin(attackAnim * Math.PI);
        rShX = 0.25 + swing * 1.45;
        rElbX = 0.65 - swing * 0.3;
      }

      leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, lShX, k14);
      leftShoulderRef.current.rotation.y = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.y, lShY, k14);
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, lElbX, k14);
      rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, rShX, k14);
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, rElbX, k14);
    }
  });

  if (status === 'dead') return null;

  const arch = archetypeId ? ARCHETYPES[archetypeId] : null;
  const look = getTacticalArchetypeLook(archetypeId);
  const trimColor = status === 'downed' ? '#EF4444' : arch ? arch.accentColor : accentColor;
  const jacketHex = isCore ? look.hex.jacket : TACTICAL_HEX.olive;
  const vestHex = isCore ? look.hex.vest : TACTICAL_HEX.charcoal;
  const isHeavy = archetypeId === 'heavy';
  const headgearType = !isCore
    ? 'cap'
    : archetypeId === 'marksman'
      ? 'hood'
      : 'helmet_visor';

  const torsoSpec: TorsoGearSpec = {
    archetypeId,
    jacketHex,
    vestHex,
    packHex: look.hex.pack,
    accentHex: trimColor,
    showBackpack: true,
  };
  const headSpec: HeadGeoSpec = {
    skinHex: look.hex.skin,
    hairHex: look.hex.hair,
    hairStyle: look.hairStyle,
    headgear: headgearType,
    headgearHex: look.hex.headgear,
    visorHex: isCore ? look.hex.visor : undefined,
  };

  const thighGeo = getMergedThighGeo(look.hex.pants);
  const shinGeo = getMergedShinBootGeo(look.hex.pants, true);
  const upperArmGeo = getMergedUpperArmGeo(jacketHex);
  const forearmGeo = getMergedForearmGeo(jacketHex, jacketHex, TACTICAL_HEX.glove);
  const torsoGeo = getMergedTorsoGearGeo(torsoSpec);
  const headGeo = getMergedHeadGeo(headSpec);
  const farLodGeo = getMergedFarTacticalHumanGeo(torsoSpec, headSpec, look.hex.pants);
  const crystalMat = getBasicMat(trimColor);

  const rigScale: [number, number, number] = isHeavy ? [1.07, 1.04, 1.07] : [1, 1, 1];

  return (
    <group>
      {/* Medic Passive Healing Floor Aura (visibility driven by ref) */}
      <mesh
        ref={medicAuraRef}
        visible={live.medicAuraActive && status === 'alive'}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.04, 0]}
        geometry={MEDIC_RING_GEO}
        material={MEDIC_RING_MAT}
      />

      {/* DOWNED Overhead Red/Amber SOS Beacon & Bleedout Bar (Core Quad only) */}
      {status === 'downed' && isCore && (
        <group>
          <mesh
            ref={downedRingRef}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.04, 0]}
            geometry={DOWNED_RING_GEO}
            material={DOWNED_RED_MAT}
          />
          <group ref={sosRef} position={[0, 1.42, 0]}>
            <mesh geometry={SOS_H_GEO} material={SOS_RED_MAT} />
            <mesh geometry={SOS_V_GEO} material={SOS_AMBER_MAT} />
          </group>
          <group position={[0, 1.94, 0]}>
            <mesh geometry={UNIT_BOX_GEO} material={HP_BG_MAT} scale={[1.05, 0.14, 0.04]} />
            <mesh
              ref={bleedFillRef}
              position={[0, 0, 0.025]}
              geometry={UNIT_BOX_GEO}
              material={BLEED_AMBER_MAT}
              scale={[1, 0.09, 0.02]}
            />
          </group>
        </group>
      )}

      {/* Alive HP bar & Recruit Overhead Crystal */}
      {status === 'alive' && (
        <group position={[0, 2.06, 0]}>
          <mesh geometry={UNIT_BOX_GEO} material={HP_BG_MAT} scale={[0.88, 0.1, 0.04]} />
          <mesh
            ref={hpFillRef}
            position={[0, 0, 0.025]}
            geometry={UNIT_BOX_GEO}
            material={getBasicMat(trimColor)}
            scale={[0.84, 0.065, 0.02]}
          />
          {!isCore && (
            <mesh
              position={[0, 0.2, 0]}
              rotation={[0, Math.PI / 4, 0]}
              geometry={PERK_CRYSTAL_GEO}
              material={crystalMat}
            />
          )}
        </group>
      )}

      {/* Contact Shadow */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.018, 0]}
        scale={useSoftShadow ? [1.36, 1.36, 1] : [0.54, 0.54, 1]}
        geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
        material={useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT}
      />

      {/* 1-Draw-Call Far LOD Silhouette (>=18m or off-floor balcony) */}
      <mesh
        ref={farMeshRef}
        visible={false}
        scale={rigScale}
        geometry={farLodGeo}
        material={VERTEX_LAMBERT_MAT}
      />

      {/* Close Articulated Low-Poly Tactical Human Rig (10 merged meshes + 1 weapon) */}
      <group ref={closeRigRef} position={[0, 0.82, 0]} scale={rigScale}>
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

        {/* Upper Torso + Archetype Gear */}
        <group ref={torsoRef} position={[0, 0.04, 0]}>
          <mesh
            ref={(el) => {
              bodyMeshRefs.current[4] = el;
              shadowMeshRefs.current[2] = el;
            }}
            geometry={torsoGeo}
            material={VERTEX_LAMBERT_MAT}
          />

          {/* Glowing Core AI Shoulder Lamp at Night / Power Outage */}
          {isCore && status === 'alive' && shoulderLightOn && (
            <mesh
              position={[-0.22, 0.48, -0.06]}
              geometry={SHOULDER_LAMP_GEO}
              material={TACTICAL_MATS.shoulderLampOn}
            />
          )}

          {/* Sculpted Low-Poly Head + Hair / Tactical Helmet */}
          <group position={[0, 0.72, -0.01]}>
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
          <group ref={leftShoulderRef} position={[-0.285, 0.42, 0]}>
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
          <group ref={rightShoulderRef} position={[0.285, 0.42, 0]}>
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
              {status === 'alive' && (
                <group
                  position={[0, -0.285, -0.015]}
                  rotation={[isRangedVisual ? -Math.PI / 2 : -Math.PI * 0.88, 0, 0]}
                >
                  <WeaponMesh
                    weaponId={displayedWeaponId}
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
