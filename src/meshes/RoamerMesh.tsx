import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WeaponMesh } from './WeaponMesh';
import type { SurvivorDisposition } from '../store/useGameStore';
import {
  getBasicMat,
  getBoxGeo,
  getLambertMat,
  getOctGeo,
  HP_BG_MAT,
  SHADOW_DISC_GEO,
  SHADOW_DISC_MAT,
  UNIT_BOX_GEO,
  UNIT_PLANE_GEO,
} from './sharedAssets';
import { getSoftCharShadowMat } from './bakedLighting';

export type RoamerKind = 'rat' | 'zombie' | 'survivor_helpful' | 'survivor_thief';

export interface RoamerMeshProps {
  kind: RoamerKind;
  disposition?: SurvivorDisposition;
  hostileWeapon?: 'crowbar' | 'pistol_9mm' | null;
  isMoving: boolean;
  isSprinting?: boolean;
  isWaving?: boolean;
  hitFlash: boolean;
  hpRatio: number;
  hasStolenLoot?: boolean;
  muzzleFlash?: boolean;
  attackAnim?: number;
  useSoftShadow?: boolean;
}

const RAT_BODY_GEO = getBoxGeo(0.3, 0.22, 0.54);
const RAT_SNOUT_GEO = getBoxGeo(0.16, 0.13, 0.18);
const RAT_NOSE_GEO = getBoxGeo(0.06, 0.06, 0.04);
const RAT_EAR_GEO = getBoxGeo(0.08, 0.1, 0.05);
const RAT_EYE_GEO = getBoxGeo(0.04, 0.04, 0.04);
const RAT_TAIL_GEO = getBoxGeo(0.05, 0.05, 0.44);

const LEG_GEO = getBoxGeo(0.28, 0.7, 0.32);
const TORSO_GEO = getBoxGeo(0.68, 0.72, 0.36);
const FRIENDLY_PACK_GEO = getBoxGeo(0.42, 0.46, 0.18);
const THIEF_PACK_GEO = getBoxGeo(0.46, 0.48, 0.24);
const HEAD_GEO = getBoxGeo(0.45, 0.45, 0.45);
const EYE_GEO = getBoxGeo(0.07, 0.07, 0.02);
const BANDANA_GEO = getBoxGeo(0.46, 0.16, 0.04);
const FRIENDLY_CAP_GEO = getBoxGeo(0.49, 0.12, 0.49);
const ARM_GEO = getBoxGeo(0.24, 0.64, 0.26);

const OCT_14 = getOctGeo(0.14);
const OCT_16 = getOctGeo(0.16);
const OCT_20 = getOctGeo(0.2);

const RAT_PINK_MAT = getLambertMat('#F472B6');
const RAT_EAR_MAT = getLambertMat('#F9A8D4');
const RAT_EYE_MAT = getLambertMat('#EF4444', '#EF4444', 1.4);
const FRIENDLY_PACK_MAT = getLambertMat('#F8FAFC');
const BANDANA_MAT = getLambertMat('#EF4444');
const FRIENDLY_CAP_MAT = getLambertMat('#38BDF8');
const RED_EYE_MAT = getLambertMat('#DC2626', '#DC2626', 1.5);
const DARK_EYE_MAT = getLambertMat('#0F172A');
const FRIENDLY_BEACON_MAT = getLambertMat('#38BDF8', '#0EA5E9', 1.5);
const HOSTILE_BEACON_MAT = getLambertMat('#EF4444', '#DC2626', 2.0);
const THIEF_IDLE_BEACON_MAT = getLambertMat('#F59E0B', '#D97706', 1.0);
const THIEF_LOOT_BEACON_MAT = getLambertMat('#F59E0B', '#EF4444', 1.8);

/**
 * Modular procedural RoamerMesh using shared module-level geometries & MeshLambertMaterial.
 * Shadow-casting disabled on roamers (uses cheap flat dark shadow disc under feet).
 */
export const RoamerMesh = memo(function RoamerMesh({
  kind,
  disposition,
  hostileWeapon = null,
  isMoving,
  isSprinting = false,
  isWaving = false,
  hitFlash,
  hpRatio,
  hasStolenLoot = false,
  muzzleFlash = false,
  attackAnim = 0,
  useSoftShadow = true,
}: RoamerMeshProps) {
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const phase = useRef(Math.random() * Math.PI * 2);

  const isSurvivor = kind === 'survivor_helpful' || kind === 'survivor_thief';
  const effectiveDisp: SurvivorDisposition =
    disposition ?? (kind === 'survivor_helpful' ? 'friendly' : 'thief');
  const isHostileSurvivor = isSurvivor && effectiveDisp === 'hostile';
  const isFriendlySurvivor = isSurvivor && effectiveDisp === 'friendly';
  const isThiefSurvivor = isSurvivor && effectiveDisp === 'thief';

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const speed = kind === 'rat' ? 16 : isSprinting ? 13 : isMoving ? 7 : 2.2;
    phase.current += dt * speed;
    const s = Math.sin(phase.current);

    if (kind === 'rat') {
      if (bodyRef.current) {
        bodyRef.current.position.y = 0.16 + (isMoving ? Math.abs(s) * 0.05 : 0);
        bodyRef.current.rotation.z = isMoving ? s * 0.12 : 0;
      }
      return;
    }

    const stride = isMoving ? (isSprinting ? 0.85 : 0.55) : 0;
    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = s * stride;
      rightLegRef.current.rotation.x = -s * stride;
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (kind === 'zombie') {
        leftArmRef.current.rotation.x = -1.35 + s * 0.14;
        rightArmRef.current.rotation.x = -1.35 - s * 0.14;
      } else if (isHostileSurvivor && hostileWeapon === 'pistol_9mm') {
        leftArmRef.current.rotation.x = -0.85;
        rightArmRef.current.rotation.x = -1.45 - (muzzleFlash ? 0.25 : 0);
        rightArmRef.current.rotation.z = 0;
      } else if (isHostileSurvivor && hostileWeapon === 'crowbar') {
        leftArmRef.current.rotation.x = -s * stride * 0.6;
        rightArmRef.current.rotation.x =
          attackAnim > 0 ? Math.sin(attackAnim * Math.PI) * -1.9 : -0.45 + s * stride * 0.4;
        rightArmRef.current.rotation.z = 0;
      } else if (isFriendlySurvivor && isWaving) {
        leftArmRef.current.rotation.x = -s * stride * 0.4;
        rightArmRef.current.rotation.x = -2.6;
        rightArmRef.current.rotation.z = -0.3 + Math.sin(phase.current * 2.2) * 0.45;
      } else {
        leftArmRef.current.rotation.x = -s * stride * 0.85;
        rightArmRef.current.rotation.x = s * stride * 0.85;
        rightArmRef.current.rotation.z = 0;
      }
    }
  });

  if (kind === 'rat') {
    const furMat = getLambertMat(hitFlash ? '#FFFFFF' : '#64748B');
    const snoutMat = getLambertMat(hitFlash ? '#FFFFFF' : '#94A3B8');
    return (
      <group>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.018, 0]}
          scale={useSoftShadow ? [0.82, 0.82, 1] : [0.32, 0.32, 1]}
          geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
          material={useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT}
        />
        <group ref={bodyRef} position={[0, 0.16, 0]}>
          <mesh geometry={RAT_BODY_GEO} material={furMat} />
          <mesh position={[0, -0.02, -0.34]} geometry={RAT_SNOUT_GEO} material={snoutMat} />
          <mesh position={[0, -0.02, -0.44]} geometry={RAT_NOSE_GEO} material={RAT_PINK_MAT} />
          <mesh position={[-0.12, 0.13, -0.18]} geometry={RAT_EAR_GEO} material={RAT_EAR_MAT} />
          <mesh position={[0.12, 0.13, -0.18]} geometry={RAT_EAR_GEO} material={RAT_EAR_MAT} />
          <mesh position={[-0.08, 0.03, -0.28]} geometry={RAT_EYE_GEO} material={RAT_EYE_MAT} />
          <mesh position={[0.08, 0.03, -0.28]} geometry={RAT_EYE_GEO} material={RAT_EYE_MAT} />
          <mesh
            position={[0, -0.04, 0.46]}
            rotation={[0.15, 0, 0]}
            geometry={RAT_TAIL_GEO}
            material={RAT_PINK_MAT}
          />
        </group>
      </group>
    );
  }

  const isZombie = kind === 'zombie';
  const skinMat = getLambertMat(hitFlash ? '#FFFFFF' : isZombie ? '#84CC16' : '#FDE047');
  const shirtMat = getLambertMat(
    hitFlash
      ? '#FFFFFF'
      : isZombie
        ? '#4D7C0F'
        : isHostileSurvivor
          ? '#991B1B'
          : isFriendlySurvivor
            ? '#0EA5E9'
            : '#1E293B'
  );
  const pantsMat = getLambertMat(
    hitFlash ? '#FFFFFF' : isZombie ? '#3F3F46' : isFriendlySurvivor ? '#0F172A' : '#334155'
  );
  const eyeMat = isZombie || isHostileSurvivor ? RED_EYE_MAT : DARK_EYE_MAT;
  const thiefPackMat = getLambertMat(hasStolenLoot ? '#F59E0B' : '#78350F');

  return (
    <group>
      {/* Health bar when damaged or hostile */}
      {(hpRatio < 1 || isHostileSurvivor) && (
        <group position={[0, 2.38, 0]}>
          <mesh geometry={UNIT_BOX_GEO} material={HP_BG_MAT} scale={[0.92, 0.12, 0.04]} />
          <mesh
            position={[-(1 - hpRatio) * 0.44, 0, 0.025]}
            geometry={UNIT_BOX_GEO}
            material={getBasicMat(isFriendlySurvivor ? '#38BDF8' : '#EF4444')}
            scale={[0.88 * Math.max(0.01, hpRatio), 0.08, 0.02]}
          />
        </group>
      )}

      {/* Overhead disposition beacon for NPC Survivors */}
      {isFriendlySurvivor && (
        <mesh
          position={[0, 2.15, 0]}
          rotation={[0, Math.PI / 4, 0]}
          geometry={OCT_16}
          material={FRIENDLY_BEACON_MAT}
        />
      )}
      {isHostileSurvivor && (
        <mesh
          position={[0, 2.15, 0]}
          rotation={[0, Math.PI / 4, 0]}
          geometry={OCT_20}
          material={HOSTILE_BEACON_MAT}
        />
      )}
      {isThiefSurvivor && (
        <mesh
          position={[0, 2.15, 0]}
          rotation={[0, Math.PI / 4, 0]}
          geometry={hasStolenLoot ? OCT_20 : OCT_14}
          material={hasStolenLoot ? THIEF_LOOT_BEACON_MAT : THIEF_IDLE_BEACON_MAT}
        />
      )}

      {/* Contact Shadow (Soft Radial Decal in BALANCED/NORMAL, Flat Disc in POTATO) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.018, 0]}
        scale={useSoftShadow ? [1.34, 1.34, 1] : [0.54, 0.54, 1]}
        geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
        material={useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT}
      />

      {/* Legs */}
      <group ref={leftLegRef} position={[-0.17, 0.7, 0]}>
        <mesh position={[0, -0.35, 0]} geometry={LEG_GEO} material={pantsMat} />
      </group>
      <group ref={rightLegRef} position={[0.17, 0.7, 0]}>
        <mesh position={[0, -0.35, 0]} geometry={LEG_GEO} material={pantsMat} />
      </group>

      {/* Torso */}
      <group ref={bodyRef} position={[0, 1.04, 0]}>
        <mesh geometry={TORSO_GEO} material={shirtMat} />

        {isFriendlySurvivor && (
          <mesh position={[0, 0.04, 0.25]} geometry={FRIENDLY_PACK_GEO} material={FRIENDLY_PACK_MAT} />
        )}
        {(isThiefSurvivor || isHostileSurvivor) && (
          <mesh position={[0, 0.02, 0.26]} geometry={THIEF_PACK_GEO} material={thiefPackMat} />
        )}

        {/* Head */}
        <group position={[0, 0.6, 0]}>
          <mesh geometry={HEAD_GEO} material={skinMat} />
          <mesh position={[-0.09, 0.04, -0.23]} geometry={EYE_GEO} material={eyeMat} />
          <mesh position={[0.09, 0.04, -0.23]} geometry={EYE_GEO} material={eyeMat} />
          {(isThiefSurvivor || isHostileSurvivor) && (
            <mesh position={[0, -0.09, -0.235]} geometry={BANDANA_GEO} material={BANDANA_MAT} />
          )}
          {isFriendlySurvivor && (
            <mesh position={[0, 0.22, 0]} geometry={FRIENDLY_CAP_GEO} material={FRIENDLY_CAP_MAT} />
          )}
        </group>

        {/* Arms */}
        <group ref={leftArmRef} position={[-0.48, 0.22, 0]}>
          <mesh position={[0, -0.26, 0]} geometry={ARM_GEO} material={skinMat} />
        </group>
        <group ref={rightArmRef} position={[0.48, 0.22, 0]}>
          <mesh position={[0, -0.26, 0]} geometry={ARM_GEO} material={skinMat} />
          {isHostileSurvivor && hostileWeapon && (
            <group position={[0, -0.52, -0.1]}>
              <WeaponMesh
                weaponId={hostileWeapon}
                muzzleFlash={muzzleFlash}
                enableSpotLight={false}
              />
            </group>
          )}
        </group>
      </group>
    </group>
  );
});
