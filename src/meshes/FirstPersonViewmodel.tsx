import { memo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { WeaponMesh } from './WeaponMesh';
import type { PlayerAnimState } from './PlayerMesh';
import { useGameStore } from '../store/useGameStore';
import { getBoxGeo, getCylGeo, getIcoGeo } from './sharedAssets';
import { getTacticalArchetypeLook, TACTICAL_MATS } from './TacticalHumanParts';

export interface FirstPersonViewmodelProps {
  weaponId: WeaponId | null;
  animRef: React.MutableRefObject<PlayerAnimState>;
  visible: boolean;
  enableWeaponSpotLight?: boolean;
}

// Faceted low-poly tactical forearm, cuff, watch strap, and gloved hand
const FP_SLEEVE_GEO = getCylGeo(0.088, 0.068, 0.42, 6);
const FP_CUFF_GEO = getCylGeo(0.072, 0.066, 0.075, 6);
const FP_WATCH_BAND_GEO = getCylGeo(0.069, 0.069, 0.036, 6);
const FP_WATCH_DIAL_GEO = getBoxGeo(0.042, 0.032, 0.025);
const FP_WRIST_GEO = getCylGeo(0.056, 0.054, 0.08, 6);
const FP_GLOVE_PALM_GEO = getIcoGeo(0.068, 0);
const FP_GLOVE_THUMB_GEO = getCylGeo(0.024, 0.02, 0.085, 5);

/**
 * Faceted low-poly tactical First-Person Viewmodel (tapered sleeved forearm,
 * tactical glove gripping the weapon, and archetype accent watch/cuff).
 */
export const FirstPersonViewmodel = memo(function FirstPersonViewmodel({
  weaponId,
  animRef,
  visible,
  enableWeaponSpotLight = false,
}: FirstPersonViewmodelProps) {
  const { camera } = useThree();
  const anchorRef = useRef<THREE.Group>(null);
  const rigRef = useRef<THREE.Group>(null);
  const muzzleRef = useRef<THREE.Mesh>(null);
  const bobPhase = useRef(0);
  const recoilKick = useRef(0);
  const selectedArchetype = useGameStore((s) => s.selectedArchetype);
  const look = getTacticalArchetypeLook(selectedArchetype);

  const weaponDef = weaponId ? WEAPONS[weaponId] : null;
  const isRanged = weaponDef?.kind === 'ranged';

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    if (!anchorRef.current || !rigRef.current) return;

    anchorRef.current.visible = visible;
    if (!visible) return;

    anchorRef.current.position.copy(camera.position);
    anchorRef.current.quaternion.copy(camera.quaternion);

    const anim = animRef.current;
    if (muzzleRef.current) {
      muzzleRef.current.visible = anim.muzzleFlashTimer > 0 && isRanged;
    }
    const isReloading = useGameStore.getState().isReloading;

    const moving = anim.speedRatio > 0.05 && anim.isGrounded;
    const freq = anim.isSprinting ? 13.0 : 8.2;
    bobPhase.current += dt * (moving ? freq : 1.7);

    const bobAmpX = moving ? (anim.isSprinting ? 0.032 : 0.018) : 0.003;
    const bobAmpY = moving ? (anim.isSprinting ? 0.028 : 0.015) : 0.004;
    const bobX = Math.cos(bobPhase.current) * bobAmpX;
    const bobY = Math.abs(Math.sin(bobPhase.current)) * -bobAmpY;

    if (anim.muzzleFlashTimer > 0) {
      recoilKick.current = 1.0;
    } else {
      recoilKick.current = THREE.MathUtils.damp(recoilKick.current, 0, 18, dt);
    }

    let targetX = (isRanged ? 0.27 : 0.33) + bobX;
    let targetY = (isRanged ? -0.25 : -0.3) + bobY;
    let targetZ = isRanged ? -0.44 : -0.46;
    let targetRotX = isRanged ? 0.03 : 0.14;
    let targetRotY = isRanged ? 0.06 : -0.18;
    let targetRotZ = isRanged ? 0 : 0.08;

    if (!anim.isGrounded) {
      targetY -= 0.04;
      targetRotX -= 0.08;
    }

    if (isReloading && isRanged) {
      targetY -= 0.14;
      targetRotX -= 0.55;
      targetRotZ += 0.32;
    }

    if (isRanged && recoilKick.current > 0.01) {
      targetZ += recoilKick.current * 0.095;
      targetY += recoilKick.current * 0.025;
      targetRotX += recoilKick.current * 0.24;
    }

    if (!isRanged && anim.swingProgress > 0) {
      const p = anim.swingProgress;
      if (p < 0.24) {
        const t = p / 0.24;
        targetX += THREE.MathUtils.lerp(0, 0.14, t);
        targetY += THREE.MathUtils.lerp(0, 0.16, t);
        targetZ += THREE.MathUtils.lerp(0, 0.06, t);
        targetRotX += THREE.MathUtils.lerp(0, 0.65, t);
        targetRotZ += THREE.MathUtils.lerp(0, -0.42, t);
      } else if (p < 0.58) {
        const t = (p - 0.24) / 0.34;
        targetX += THREE.MathUtils.lerp(0.14, -0.32, t);
        targetY += THREE.MathUtils.lerp(0.16, -0.14, t);
        targetZ += THREE.MathUtils.lerp(0.06, -0.16, t);
        targetRotX += THREE.MathUtils.lerp(0.65, -1.05, t);
        targetRotY += THREE.MathUtils.lerp(0, 0.72, t);
        targetRotZ += THREE.MathUtils.lerp(-0.42, 0.65, t);
      } else {
        const t = (p - 0.58) / 0.42;
        targetX += THREE.MathUtils.lerp(-0.32, 0, t);
        targetY += THREE.MathUtils.lerp(-0.14, 0, t);
        targetZ += THREE.MathUtils.lerp(-0.16, 0, t);
        targetRotX += THREE.MathUtils.lerp(-1.05, 0, t);
        targetRotY += THREE.MathUtils.lerp(0.72, 0, t);
        targetRotZ += THREE.MathUtils.lerp(0.65, 0, t);
      }
    }

    const dampRate = anim.swingProgress > 0 || recoilKick.current > 0.1 ? 26 : 16;
    rigRef.current.position.x = THREE.MathUtils.damp(rigRef.current.position.x, targetX, dampRate, dt);
    rigRef.current.position.y = THREE.MathUtils.damp(rigRef.current.position.y, targetY, dampRate, dt);
    rigRef.current.position.z = THREE.MathUtils.damp(rigRef.current.position.z, targetZ, dampRate, dt);
    rigRef.current.rotation.x = THREE.MathUtils.damp(rigRef.current.rotation.x, targetRotX, dampRate, dt);
    rigRef.current.rotation.y = THREE.MathUtils.damp(rigRef.current.rotation.y, targetRotY, dampRate, dt);
    rigRef.current.rotation.z = THREE.MathUtils.damp(rigRef.current.rotation.z, targetRotZ, dampRate, dt);
  });

  return (
    <group ref={anchorRef} visible={visible}>
      <group ref={rigRef} position={[0.3, -0.28, -0.45]} scale={[0.72, 0.72, 0.72]}>
        {/* Tapered Faceted Tactical Forearm + Gloved Hand */}
        <group position={[0.04, -0.14, 0.2]} rotation={[1.38, -0.12, 0.08]}>
          <mesh position={[0, 0.15, 0]} geometry={FP_SLEEVE_GEO} material={look.jacketMat} />
          <mesh position={[0, -0.05, 0]} geometry={FP_CUFF_GEO} material={look.vestMat} />
          <mesh position={[0, -0.09, 0]} geometry={FP_WATCH_BAND_GEO} material={TACTICAL_MATS.leatherDark} />
          <mesh position={[-0.058, -0.09, -0.02]} geometry={FP_WATCH_DIAL_GEO} material={look.visorEmissiveMat} />
          <mesh position={[0, -0.14, 0]} geometry={FP_WRIST_GEO} material={TACTICAL_MATS.glove} />
          <mesh position={[0, -0.2, -0.01]} scale={[0.92, 1.05, 0.88]} geometry={FP_GLOVE_PALM_GEO} material={TACTICAL_MATS.glove} />
          <mesh
            position={[-0.052, -0.19, -0.045]}
            rotation={[0.45, 0, 0.65]}
            geometry={FP_GLOVE_THUMB_GEO}
            material={TACTICAL_MATS.glove}
          />
        </group>

        {/* Equipped Weapon seated cleanly inside gloved grip */}
        {weaponId && (
          <group
            position={[0.01, isRanged ? 0.015 : -0.04, isRanged ? -0.05 : -0.015]}
            rotation={isRanged ? [0, 0, 0] : [-0.45, 0.18, 0.15]}
          >
            <WeaponMesh
              weaponId={weaponId}
              muzzleFlashRef={muzzleRef}
              enableSpotLight={visible && enableWeaponSpotLight}
            />
          </group>
        )}
      </group>
    </group>
  );
});
