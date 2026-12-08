import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { ARCHETYPES } from '../data/archetypes';
import { useGameStore } from '../store/useGameStore';
import { WeaponMesh } from './WeaponMesh';
import {
  getBoxGeo,
  getLambertMat,
  SHADOW_DISC_GEO,
  SHADOW_DISC_MAT,
  UNIT_PLANE_GEO,
} from './sharedAssets';
import { getSoftCharShadowMat } from './bakedLighting';

export interface PlayerAnimState {
  speedRatio: number;
  isSprinting: boolean;
  isGrounded: boolean;
  swingProgress: number;
  aimingRanged: boolean;
  muzzleFlashTimer: number;
  hurtFlashTimer: number;
}

export interface PlayerMeshProps {
  weaponId: WeaponId | null;
  animRef: React.MutableRefObject<PlayerAnimState>;
  enableWeaponSpotLight?: boolean;
  useSoftShadow?: boolean;
}

const LEG_GEO = getBoxGeo(0.3, 0.64, 0.34);
const SNEAKER_GEO = getBoxGeo(0.31, 0.12, 0.42);
const TORSO_GEO = getBoxGeo(0.72, 0.74, 0.38);
const VEST_GEO = getBoxGeo(0.75, 0.48, 0.41);
const STRIPE_GEO = getBoxGeo(0.74, 0.09, 0.42);
const PACK_NORM_GEO = getBoxGeo(0.5, 0.56, 0.22);
const PACK_SCAV_GEO = getBoxGeo(0.62, 0.66, 0.3);
const PACK_TRIM_GEO = getBoxGeo(0.38, 0.12, 0.06);
const HEAD_GEO = getBoxGeo(0.48, 0.48, 0.48);
const CAP_TOP_GEO = getBoxGeo(0.52, 0.14, 0.52);
const CAP_BRIM_GEO = getBoxGeo(0.46, 0.06, 0.2);
const EYE_GEO = getBoxGeo(0.07, 0.09, 0.02);
const ARM_GEO = getBoxGeo(0.26, 0.66, 0.28);
const SLEEVE_GEO = getBoxGeo(0.29, 0.28, 0.31);

const JEANS_MAT = getLambertMat('#1E3A8A');
const SNEAKER_MAT = getLambertMat('#E2E8F0');
const PACK_MAT = getLambertMat('#D97706');
const SKIN_MAT = getLambertMat('#FACC15');
const CAP_DARK_MAT = getLambertMat('#0F172A');

/**
 * Modular Roblox R6-style blocky third-person survivor rig using shared
 * module-level geometries & MeshLambertMaterial.
 */
export const PlayerMesh = memo(function PlayerMesh({
  weaponId,
  animRef,
  enableWeaponSpotLight = false,
  useSoftShadow = true,
}: PlayerMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const walkPhase = useRef(0);
  const selectedArchetype = useGameStore((s) => s.selectedArchetype);
  const arch = ARCHETYPES[selectedArchetype];

  const weaponDef = weaponId ? WEAPONS[weaponId] : null;
  const isRanged = weaponDef?.kind === 'ranged';

  useFrame((_, rawDelta) => {
    if (rootRef.current && !rootRef.current.visible) return;
    const dt = Math.min(rawDelta, 0.05);
    const anim = animRef.current;

    const freq = anim.isSprinting ? 13.5 : 8.5;
    if (anim.speedRatio > 0.05 && anim.isGrounded) {
      walkPhase.current += dt * freq * Math.max(0.45, anim.speedRatio);
    } else {
      walkPhase.current += dt * 1.6;
    }

    const moving = anim.speedRatio > 0.05 && anim.isGrounded;
    const strideAmp = moving ? (anim.isSprinting ? 0.85 : 0.55) * Math.min(1, anim.speedRatio) : 0;
    const sinP = Math.sin(walkPhase.current);
    const cosP = Math.cos(walkPhase.current);
    const k16 = 1 - Math.exp(-16 * dt);

    if (torsoRef.current) {
      const targetBob = moving ? Math.abs(cosP) * (anim.isSprinting ? 0.09 : 0.05) : Math.sin(walkPhase.current) * 0.015;
      torsoRef.current.position.y = THREE.MathUtils.lerp(torsoRef.current.position.y, 1.05 + targetBob, k16);
      const targetLean = !anim.isGrounded ? -0.1 : anim.isSprinting && moving ? -0.14 : 0;
      torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, targetLean, 1 - Math.exp(-12 * dt));
    }

    if (leftLegRef.current && rightLegRef.current) {
      const targetL = !anim.isGrounded ? 0.35 : sinP * strideAmp;
      const targetR = !anim.isGrounded ? -0.25 : -sinP * strideAmp;
      leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, targetL, k16);
      rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, targetR, k16);
    }

    if (leftArmRef.current) {
      let targetLX = -sinP * strideAmp * 0.85;
      let targetLY = 0;
      if (!anim.isGrounded) targetLX = -0.5;
      else if (isRanged) {
        targetLX = -1.15;
        targetLY = -0.35;
      }
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, targetLX, k16);
      leftArmRef.current.rotation.y = THREE.MathUtils.lerp(leftArmRef.current.rotation.y, targetLY, k16);
    }

    if (rightArmRef.current) {
      let targetRX = sinP * strideAmp * 0.7;
      let targetRY = 0;
      let targetRZ = 0;

      if (isRanged) {
        const recoil = anim.muzzleFlashTimer > 0 ? 0.28 : 0;
        targetRX = -1.45 - recoil;
        targetRY = 0.08;
      } else if (anim.swingProgress > 0) {
        const p = anim.swingProgress;
        if (p < 0.25) {
          const t = p / 0.25;
          targetRX = THREE.MathUtils.lerp(-0.4, -2.15, t);
          targetRZ = THREE.MathUtils.lerp(0, -0.4, t);
        } else if (p < 0.6) {
          const t = (p - 0.25) / 0.35;
          targetRX = THREE.MathUtils.lerp(-2.15, 0.55, t);
          targetRY = THREE.MathUtils.lerp(-0.35, 0.65, t);
          targetRZ = THREE.MathUtils.lerp(-0.4, 0.25, t);
        } else {
          const t = (p - 0.6) / 0.4;
          targetRX = THREE.MathUtils.lerp(0.55, -0.3, t);
          targetRY = THREE.MathUtils.lerp(0.65, 0, t);
          targetRZ = THREE.MathUtils.lerp(0.25, 0, t);
        }
      } else if (weaponId) {
        targetRX = -0.32 + sinP * strideAmp * 0.45;
      }

      const snap = anim.swingProgress > 0 ? 1 - Math.exp(-28 * dt) : k16;
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, targetRX, snap);
      rightArmRef.current.rotation.y = THREE.MathUtils.lerp(rightArmRef.current.rotation.y, targetRY, snap);
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, targetRZ, snap);
    }
  });

  const showMuzzle = animRef.current.muzzleFlashTimer > 0;
  const sleeveMat = getLambertMat(arch.sleeveColor);
  const vestMat = getLambertMat(arch.vestColor);
  const accentMat = getLambertMat(arch.accentColor);
  const capMat = getLambertMat(arch.capColor);

  const softShadowMat = useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT;

  return (
    <group ref={rootRef}>
      {/* Contact Shadow (Soft Radial Decal in BALANCED/NORMAL, Flat Disc in POTATO) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.018, 0]}
        scale={useSoftShadow ? [1.45, 1.45, 1] : [0.58, 0.58, 1]}
        geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
        material={softShadowMat}
      />

      {/* Legs */}
      <group ref={leftLegRef} position={[-0.18, 0.72, 0]}>
        <mesh position={[0, -0.34, 0]} geometry={LEG_GEO} material={JEANS_MAT} />
        <mesh position={[0, -0.66, -0.04]} geometry={SNEAKER_GEO} material={SNEAKER_MAT} />
      </group>
      <group ref={rightLegRef} position={[0.18, 0.72, 0]}>
        <mesh position={[0, -0.34, 0]} geometry={LEG_GEO} material={JEANS_MAT} />
        <mesh position={[0, -0.66, -0.04]} geometry={SNEAKER_GEO} material={SNEAKER_MAT} />
      </group>

      {/* Torso Group */}
      <group ref={torsoRef} position={[0, 1.05, 0]}>
        <mesh geometry={TORSO_GEO} material={sleeveMat} />
        <mesh position={[0, 0.04, 0]} geometry={VEST_GEO} material={vestMat} />
        <mesh position={[0, 0.32, 0]} geometry={STRIPE_GEO} material={accentMat} />
        <mesh
          position={[0, 0.06, 0.28]}
          geometry={arch.id === 'scavenger' ? PACK_SCAV_GEO : PACK_NORM_GEO}
          material={PACK_MAT}
        />
        <mesh
          position={[0, 0.22, arch.id === 'scavenger' ? 0.43 : 0.39]}
          geometry={PACK_TRIM_GEO}
          material={accentMat}
        />

        {/* Head */}
        <group ref={headRef} position={[0, 0.62, 0]}>
          <mesh geometry={HEAD_GEO} material={SKIN_MAT} />
          <mesh position={[0, 0.24, 0]} geometry={CAP_TOP_GEO} material={CAP_DARK_MAT} />
          <mesh position={[0, 0.19, -0.3]} geometry={CAP_BRIM_GEO} material={capMat} />
          <mesh position={[-0.1, 0.03, -0.245]} geometry={EYE_GEO} material={CAP_DARK_MAT} />
          <mesh position={[0.1, 0.03, -0.245]} geometry={EYE_GEO} material={CAP_DARK_MAT} />
        </group>

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.51, 0.24, 0]}>
          <mesh position={[0, -0.26, 0]} geometry={ARM_GEO} material={SKIN_MAT} />
          <mesh position={[0, -0.08, 0]} geometry={SLEEVE_GEO} material={sleeveMat} />
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.51, 0.24, 0]}>
          <mesh position={[0, -0.26, 0]} geometry={ARM_GEO} material={SKIN_MAT} />
          <mesh position={[0, -0.08, 0]} geometry={SLEEVE_GEO} material={sleeveMat} />
          {weaponId && (
            <group position={[0, -0.54, -0.1]}>
              <WeaponMesh
                weaponId={weaponId}
                muzzleFlash={showMuzzle}
                enableSpotLight={enableWeaponSpotLight}
              />
            </group>
          )}
        </group>
      </group>
    </group>
  );
});
