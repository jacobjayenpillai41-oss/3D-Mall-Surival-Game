import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ARCHETYPES, type ArchetypeId } from '../data/archetypes';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { WeaponMesh } from './WeaponMesh';
import type { SquadmateStatus } from '../store/useGameStore';
import {
  getBasicMat,
  getBoxGeo,
  getLambertMat,
  getOctGeo,
  getRingGeo,
  HP_BG_MAT,
  SHADOW_DISC_GEO,
  SHADOW_DISC_MAT,
  UNIT_BOX_GEO,
  UNIT_PLANE_GEO,
} from './sharedAssets';
import { getSoftCharShadowMat } from './bakedLighting';

export interface SquadmateMeshProps {
  isCore: boolean;
  archetypeId: ArchetypeId | null;
  accentColor: string;
  weaponId: WeaponId;
  usingBackupMelee: boolean;
  status: SquadmateStatus;
  hpRatio: number;
  bleedoutRatio: number;
  isMoving: boolean;
  isBeingDragged: boolean;
  attackAnim: number;
  muzzleFlash: boolean;
  hitFlash: boolean;
  medicHealingAura: boolean;
  useSoftShadow?: boolean;
}

const LEG_GEO = getBoxGeo(0.28, 0.68, 0.32);
const TORSO_GEO = getBoxGeo(0.7, 0.72, 0.38);
const TRIM_GEO = getBoxGeo(0.73, 0.12, 0.41);
const PACK_NORMAL_GEO = getBoxGeo(0.46, 0.52, 0.2);
const PACK_SCAV_GEO = getBoxGeo(0.56, 0.62, 0.28);
const HEAD_GEO = getBoxGeo(0.46, 0.46, 0.46);
const CAP_GEO = getBoxGeo(0.5, 0.18, 0.5);
const VISOR_GEO = getBoxGeo(0.38, 0.12, 0.04);
const EYE_GEO = getBoxGeo(0.07, 0.07, 0.02);
const ARM_GEO = getBoxGeo(0.25, 0.64, 0.26);
const SLEEVE_GEO = getBoxGeo(0.28, 0.26, 0.29);
const SOS_H_GEO = getBoxGeo(0.46, 0.14, 0.14);
const SOS_V_GEO = getBoxGeo(0.14, 0.46, 0.14);
const MEDIC_RING_GEO = getRingGeo(0.72, 0.95, 18);
const DOWNED_RING_GEO = getRingGeo(0.85, 1.15, 20);
const PERK_CRYSTAL_GEO = getOctGeo(0.12);

const PANTS_MAT = getLambertMat('#1E293B');
const SKIN_MAT = getLambertMat('#FACC15');
const FLASH_MAT = getLambertMat('#FFFFFF');
const HELMET_MAT = getLambertMat('#0F172A');
const EYE_MAT = getLambertMat('#0F172A');
const PACK_NORMAL_MAT = getLambertMat('#334155');
const PACK_SCAV_MAT = getLambertMat('#713F12');
const SOS_RED_MAT = getLambertMat('#EF4444', '#EF4444', 2.0);
const SOS_AMBER_MAT = getLambertMat('#F59E0B', '#F59E0B', 2.0);
const MEDIC_RING_MAT = getBasicMat('#10B981', 0.65, true);

/**
 * Modular Roblox R6-style Squadmate / Recruited Survivor rig using shared
 * module-level geometries & MeshLambertMaterial with flat contact shadow discs.
 */
export const SquadmateMesh = memo(function SquadmateMesh({
  isCore,
  archetypeId,
  accentColor,
  weaponId,
  usingBackupMelee,
  status,
  hpRatio,
  bleedoutRatio,
  isMoving,
  isBeingDragged,
  attackAnim,
  muzzleFlash,
  hitFlash,
  medicHealingAura,
  useSoftShadow = true,
}: SquadmateMeshProps) {
  const rigRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const sosRef = useRef<THREE.Group>(null);
  const phase = useRef(Math.random() * Math.PI * 2);

  const displayedWeaponId: WeaponId = usingBackupMelee ? 'crowbar' : weaponId;
  const isRangedVisual = WEAPONS[displayedWeaponId].kind === 'ranged';

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    phase.current += dt * (isMoving ? 9.0 : 2.2);
    const s = Math.sin(phase.current);

    if (rigRef.current) {
      const targetRotX = status === 'downed' ? -Math.PI / 2 : 0;
      const targetY = status === 'downed' ? 0.24 : 0;
      rigRef.current.rotation.x = THREE.MathUtils.damp(rigRef.current.rotation.x, targetRotX, 12, dt);
      rigRef.current.position.y = THREE.MathUtils.damp(rigRef.current.position.y, targetY, 12, dt);
    }

    if (sosRef.current && status === 'downed') {
      sosRef.current.rotation.y = state.clock.elapsedTime * 2.6;
      sosRef.current.position.y = 1.45 + Math.sin(state.clock.elapsedTime * 5.2) * 0.14;
    }

    if (leftLegRef.current && rightLegRef.current) {
      const stride = status === 'alive' && isMoving ? 0.62 : 0;
      leftLegRef.current.rotation.x = s * stride;
      rightLegRef.current.rotation.x = -s * stride;
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (status === 'downed') {
        leftArmRef.current.rotation.x = -0.35;
        rightArmRef.current.rotation.x = -0.35;
      } else if (isRangedVisual) {
        leftArmRef.current.rotation.x = -0.88;
        rightArmRef.current.rotation.x = -1.42 - (muzzleFlash ? 0.25 : 0);
      } else {
        const stride = isMoving ? 0.55 : 0;
        leftArmRef.current.rotation.x = -s * stride * 0.7;
        rightArmRef.current.rotation.x =
          attackAnim > 0 ? Math.sin(attackAnim * Math.PI) * -1.95 : -0.35 + s * stride * 0.45;
      }
    }
  });

  if (status === 'dead') return null;

  const arch = archetypeId ? ARCHETYPES[archetypeId] : null;
  const vestMat = hitFlash
    ? FLASH_MAT
    : getLambertMat(arch ? arch.vestColor : '#1E293B');
  const sleeveMat = hitFlash
    ? FLASH_MAT
    : getLambertMat(arch ? arch.sleeveColor : '#334155');
  const trimColor = status === 'downed' ? '#EF4444' : arch ? arch.accentColor : accentColor;
  const trimMat = getLambertMat(trimColor);
  const visorMat = getLambertMat(trimColor, trimColor, 1.15);
  const capMat = isCore ? HELMET_MAT : getLambertMat(arch ? arch.capColor : accentColor);
  const isHeavy = archetypeId === 'heavy';
  const isScavenger = archetypeId === 'scavenger';

  return (
    <group>
      {/* Medic Passive Healing Floor Aura */}
      {medicHealingAura && status === 'alive' && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.04, 0]}
          geometry={MEDIC_RING_GEO}
          material={MEDIC_RING_MAT}
        />
      )}

      {/* DOWNED Overhead Red/Amber SOS Beacon & Bleedout Bar (Core Quad only) */}
      {status === 'downed' && isCore && (
        <group>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.04, 0]}
            geometry={DOWNED_RING_GEO}
            material={getBasicMat(isBeingDragged ? '#38BDF8' : '#EF4444', 0.85, true)}
          />
          <group ref={sosRef} position={[0, 1.45, 0]}>
            <mesh geometry={SOS_H_GEO} material={SOS_RED_MAT} />
            <mesh geometry={SOS_V_GEO} material={SOS_AMBER_MAT} />
          </group>
          <group position={[0, 1.98, 0]}>
            <mesh geometry={UNIT_BOX_GEO} material={HP_BG_MAT} scale={[1.05, 0.14, 0.04]} />
            <mesh
              position={[-(1 - bleedoutRatio) * 0.5, 0, 0.025]}
              geometry={UNIT_BOX_GEO}
              material={getBasicMat(bleedoutRatio > 0.35 ? '#F59E0B' : '#EF4444')}
              scale={[Math.max(0.01, bleedoutRatio), 0.09, 0.02]}
            />
          </group>
        </group>
      )}

      {/* Alive HP bar & Squad Overhead Crystal */}
      {status === 'alive' && (
        <group position={[0, 2.38, 0]}>
          <mesh geometry={UNIT_BOX_GEO} material={HP_BG_MAT} scale={[0.92, 0.11, 0.04]} />
          <mesh
            position={[-(1 - hpRatio) * 0.44, 0, 0.025]}
            geometry={UNIT_BOX_GEO}
            material={getBasicMat(trimColor)}
            scale={[0.88 * Math.max(0.01, hpRatio), 0.07, 0.02]}
          />
          {!isCore && (
            <mesh
              position={[0, 0.22, 0]}
              rotation={[0, Math.PI / 4, 0]}
              geometry={PERK_CRYSTAL_GEO}
              material={visorMat}
            />
          )}
        </group>
      )}

      {/* Contact Shadow (Soft Radial Decal in BALANCED/NORMAL, Flat Disc in POTATO) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.018, 0]}
        scale={useSoftShadow ? [1.42, 1.42, 1] : [0.58, 0.58, 1]}
        geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
        material={useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT}
      />

      {/* Main R6 Rig */}
      <group ref={rigRef} scale={isHeavy ? [1.08, 1.04, 1.08] : [1, 1, 1]}>
        <group ref={leftLegRef} position={[-0.17, 0.7, 0]}>
          <mesh position={[0, -0.35, 0]} geometry={LEG_GEO} material={PANTS_MAT} />
        </group>
        <group ref={rightLegRef} position={[0.17, 0.7, 0]}>
          <mesh position={[0, -0.35, 0]} geometry={LEG_GEO} material={PANTS_MAT} />
        </group>

        <group position={[0, 1.05, 0]}>
          <mesh geometry={TORSO_GEO} material={vestMat} />
          <mesh position={[0, 0.28, 0]} geometry={TRIM_GEO} material={trimMat} />
          <mesh
            position={[0, 0.04, isScavenger ? 0.32 : 0.27]}
            geometry={isScavenger ? PACK_SCAV_GEO : PACK_NORMAL_GEO}
            material={isScavenger ? PACK_SCAV_MAT : PACK_NORMAL_MAT}
          />

          {/* Head */}
          <group position={[0, 0.6, 0]}>
            <mesh geometry={HEAD_GEO} material={hitFlash ? FLASH_MAT : SKIN_MAT} />
            <mesh position={[0, 0.18, 0]} geometry={CAP_GEO} material={capMat} />
            {isCore ? (
              <mesh position={[0, 0.06, -0.24]} geometry={VISOR_GEO} material={visorMat} />
            ) : (
              <>
                <mesh position={[-0.09, 0.04, -0.235]} geometry={EYE_GEO} material={EYE_MAT} />
                <mesh position={[0.09, 0.04, -0.235]} geometry={EYE_GEO} material={EYE_MAT} />
              </>
            )}
          </group>

          {/* Left Arm */}
          <group ref={leftArmRef} position={[-0.49, 0.22, 0]}>
            <mesh position={[0, -0.26, 0]} geometry={ARM_GEO} material={SKIN_MAT} />
            <mesh position={[0, -0.06, 0]} geometry={SLEEVE_GEO} material={sleeveMat} />
          </group>

          {/* Right Arm + Dynamic Equipped Weapon */}
          <group ref={rightArmRef} position={[0.49, 0.22, 0]}>
            <mesh position={[0, -0.26, 0]} geometry={ARM_GEO} material={SKIN_MAT} />
            <mesh position={[0, -0.06, 0]} geometry={SLEEVE_GEO} material={sleeveMat} />
            {status === 'alive' && (
              <group position={[0, -0.52, -0.1]}>
                <WeaponMesh
                  weaponId={displayedWeaponId}
                  muzzleFlash={muzzleFlash && isRangedVisual}
                  enableSpotLight={false}
                />
              </group>
            )}
          </group>
        </group>
      </group>
    </group>
  );
});
