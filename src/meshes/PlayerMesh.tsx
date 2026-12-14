import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WEAPONS, type WeaponId } from '../data/weapons';
import { useGameStore } from '../store/useGameStore';
import { WeaponMesh } from './WeaponMesh';
import { SHADOW_DISC_GEO, SHADOW_DISC_MAT, UNIT_PLANE_GEO } from './sharedAssets';
import { getSoftCharShadowMat } from './bakedLighting';
import {
  getMergedForearmGeo,
  getMergedHeadGeo,
  getMergedShinBootGeo,
  getMergedThighGeo,
  getMergedTorsoGearGeo,
  getMergedUpperArmGeo,
  getTacticalArchetypeLook,
  TACTICAL_HEX,
  VERTEX_PLAYER_STD_MAT,
} from './TacticalHumanParts';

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
  castShadow?: boolean;
}

/**
 * Stylized faceted low-poly tactical human third-person player rig.
 * Collapses 46 sub-meshes into 10 cached vertex-colored articulated segments + 1 merged weapon,
 * retaining flat-shaded PBR MeshStandardMaterial (roughness 0.78) on the close player silhouette.
 */
export const PlayerMesh = memo(function PlayerMesh({
  weaponId,
  animRef,
  enableWeaponSpotLight = false,
  useSoftShadow = true,
  castShadow = false,
}: PlayerMeshProps) {
  const rootRef = useRef<THREE.Group>(null);
  const pelvisRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);

  const leftThighRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightThighRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);

  const leftShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);
  const muzzleRef = useRef<THREE.Mesh>(null);

  const walkPhase = useRef(0);
  const selectedArchetype = useGameStore((s) => s.selectedArchetype);
  const look = getTacticalArchetypeLook(selectedArchetype);
  const isHeavy = selectedArchetype === 'heavy';

  const weaponDef = weaponId ? WEAPONS[weaponId] : null;
  const isRanged = weaponDef?.kind === 'ranged';

  useFrame((_, rawDelta) => {
    if (rootRef.current && !rootRef.current.visible) return;
    const dt = Math.min(rawDelta, 0.05);
    const anim = animRef.current;

    if (muzzleRef.current) {
      muzzleRef.current.visible = anim.muzzleFlashTimer > 0 && isRanged;
    }

    const moving = anim.speedRatio > 0.05 && anim.isGrounded;
    const freq = anim.isSprinting ? 12.8 : 8.4;
    if (moving) {
      walkPhase.current += dt * freq * Math.max(0.45, anim.speedRatio);
    } else {
      walkPhase.current += dt * 1.9;
    }

    const strideAmp = moving
      ? (anim.isSprinting ? 0.72 : 0.48) * Math.min(1, anim.speedRatio)
      : 0;
    const sinP = Math.sin(walkPhase.current);
    const cosP = Math.cos(walkPhase.current);
    const k16 = 1 - Math.exp(-16 * dt);
    const k12 = 1 - Math.exp(-12 * dt);

    // Bent-knee athletic combat stance + sprint lean + melee torso twist
    if (pelvisRef.current) {
      const stanceDrop = moving
        ? Math.abs(cosP) * (anim.isSprinting ? 0.055 : 0.032)
        : Math.sin(walkPhase.current) * 0.012;
      const baseHeight = anim.isGrounded ? (moving ? 0.81 : 0.82) : 0.86;
      pelvisRef.current.position.y = THREE.MathUtils.lerp(
        pelvisRef.current.position.y,
        baseHeight + stanceDrop,
        k16
      );
    }

    if (torsoRef.current) {
      let targetLeanX = !anim.isGrounded ? -0.14 : moving ? (anim.isSprinting ? -0.22 : -0.12) : -0.07;
      let targetTwistY = moving ? sinP * strideAmp * 0.14 : isRanged ? 0.18 : 0.1;

      if (!isRanged && anim.swingProgress > 0) {
        const p = anim.swingProgress;
        if (p < 0.28) {
          const t = p / 0.28;
          targetTwistY = THREE.MathUtils.lerp(0.1, -0.35, t);
          targetLeanX = THREE.MathUtils.lerp(-0.07, 0.08, t);
        } else if (p < 0.62) {
          const t = (p - 0.28) / 0.34;
          targetTwistY = THREE.MathUtils.lerp(-0.35, 0.45, t);
          targetLeanX = THREE.MathUtils.lerp(0.08, -0.24, t);
        } else {
          const t = (p - 0.62) / 0.38;
          targetTwistY = THREE.MathUtils.lerp(0.45, 0.1, t);
          targetLeanX = THREE.MathUtils.lerp(-0.24, -0.07, t);
        }
      }

      torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, targetLeanX, k12);
      torsoRef.current.rotation.y = THREE.MathUtils.lerp(torsoRef.current.rotation.y, targetTwistY, k16);
    }

    if (headRef.current && torsoRef.current) {
      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        -torsoRef.current.rotation.y * 0.72,
        k16
      );
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        -torsoRef.current.rotation.x * 0.65,
        k12
      );
    }

    // Articulated Thigh & Knee Flexion
    if (leftThighRef.current && leftKneeRef.current && rightThighRef.current && rightKneeRef.current) {
      let lHip = 0.22;
      let lKnee = -0.34;
      let rHip = -0.06;
      let rKnee = -0.24;

      if (!anim.isGrounded) {
        lHip = 0.52;
        lKnee = -0.78;
        rHip = -0.18;
        rKnee = -0.55;
      } else if (moving) {
        lHip = 0.14 + sinP * strideAmp;
        rHip = 0.14 - sinP * strideAmp;
        lKnee = -0.24 - Math.max(0, -cosP) * (anim.isSprinting ? 0.85 : 0.52);
        rKnee = -0.24 - Math.max(0, cosP) * (anim.isSprinting ? 0.85 : 0.52);
      }

      leftThighRef.current.rotation.x = THREE.MathUtils.lerp(leftThighRef.current.rotation.x, lHip, k16);
      leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, lKnee, k16);
      rightThighRef.current.rotation.x = THREE.MathUtils.lerp(rightThighRef.current.rotation.x, rHip, k16);
      rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, rKnee, k16);
    }

    // Articulated Left Arm
    if (leftShoulderRef.current && leftElbowRef.current) {
      let lShX = 0.16 - sinP * strideAmp * 0.75;
      let lShY = 0;
      let lShZ = -0.08;
      let lElbX = moving ? 0.62 + Math.max(0, -sinP) * 0.45 : 0.48;

      if (!anim.isGrounded) {
        lShX = 0.42;
        lElbX = 0.75;
      } else if (isRanged) {
        lShX = 0.56;
        lShY = -0.34;
        lShZ = 0.14;
        lElbX = 0.96;
      }

      leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, lShX, k16);
      leftShoulderRef.current.rotation.y = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.y, lShY, k16);
      leftShoulderRef.current.rotation.z = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.z, lShZ, k16);
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, lElbX, k16);
    }

    // Articulated Right Arm + Weapon Grip
    if (rightShoulderRef.current && rightElbowRef.current) {
      let rShX = 0.22 + sinP * strideAmp * 0.55;
      let rShY = 0;
      let rShZ = 0.08;
      let rElbX = moving ? 0.68 + Math.max(0, sinP) * 0.35 : 0.62;

      if (isRanged) {
        const recoil = anim.muzzleFlashTimer > 0 ? 0.22 : 0;
        rShX = 0.46 + recoil;
        rShY = 0.1;
        rShZ = -0.04;
        rElbX = 1.11 - recoil * 0.35;
      } else if (anim.swingProgress > 0) {
        const p = anim.swingProgress;
        if (p < 0.26) {
          const t = p / 0.26;
          rShX = THREE.MathUtils.lerp(0.32, 1.85, t);
          rShZ = THREE.MathUtils.lerp(0.08, 0.36, t);
          rElbX = THREE.MathUtils.lerp(0.66, 0.85, t);
        } else if (p < 0.6) {
          const t = (p - 0.26) / 0.34;
          rShX = THREE.MathUtils.lerp(1.85, 0.12, t);
          rShY = THREE.MathUtils.lerp(-0.25, 0.55, t);
          rShZ = THREE.MathUtils.lerp(0.36, -0.22, t);
          rElbX = THREE.MathUtils.lerp(0.85, 0.28, t);
        } else {
          const t = (p - 0.6) / 0.4;
          rShX = THREE.MathUtils.lerp(0.12, 0.28, t);
          rShY = THREE.MathUtils.lerp(0.55, 0, t);
          rShZ = THREE.MathUtils.lerp(-0.22, 0.08, t);
          rElbX = THREE.MathUtils.lerp(0.28, 0.66, t);
        }
      } else if (weaponId) {
        rShX = 0.26 + sinP * strideAmp * 0.35;
        rElbX = 0.74;
      }

      const snap = anim.swingProgress > 0 ? 1 - Math.exp(-26 * dt) : k16;
      rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, rShX, snap);
      rightShoulderRef.current.rotation.y = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.y, rShY, snap);
      rightShoulderRef.current.rotation.z = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.z, rShZ, snap);
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, rElbX, snap);
    }
  });

  const softShadowMat = useSoftShadow ? getSoftCharShadowMat() : SHADOW_DISC_MAT;
  const headgearType =
    selectedArchetype === 'marksman'
      ? 'hood'
      : selectedArchetype === 'heavy'
        ? 'helmet_visor'
        : 'cap';

  const thighGeo = getMergedThighGeo(look.hex.pants);
  const shinGeo = getMergedShinBootGeo(look.hex.pants, true);
  const upperArmGeo = getMergedUpperArmGeo(look.hex.jacket);
  const forearmGeo = getMergedForearmGeo(look.hex.jacket, look.hex.jacket, TACTICAL_HEX.glove);
  const torsoGeo = getMergedTorsoGearGeo({
    archetypeId: selectedArchetype,
    jacketHex: look.hex.jacket,
    vestHex: look.hex.vest,
    packHex: look.hex.pack,
    accentHex: look.hex.accent,
    showBackpack: true,
  });
  const headGeo = getMergedHeadGeo({
    skinHex: look.hex.skin,
    hairHex: look.hex.hair,
    hairStyle: look.hairStyle,
    headgear: headgearType,
    headgearHex: look.hex.headgear,
    visorHex: look.hex.visor,
  });

  return (
    <group ref={rootRef}>
      {/* Contact Shadow */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.018, 0]}
        scale={useSoftShadow ? [1.38, 1.38, 1] : [0.56, 0.56, 1]}
        geometry={useSoftShadow ? UNIT_PLANE_GEO : SHADOW_DISC_GEO}
        material={softShadowMat}
      />

      {/* Articulated Pelvis Root */}
      <group
        ref={pelvisRef}
        position={[0, 0.82, 0]}
        scale={isHeavy ? [1.06, 1.03, 1.06] : [1, 1, 1]}
      >
        {/* Left Leg (2 merged draw calls) */}
        <group ref={leftThighRef} position={[-0.125, -0.04, 0]}>
          <mesh castShadow={castShadow} geometry={thighGeo} material={VERTEX_PLAYER_STD_MAT} />
          <group ref={leftKneeRef} position={[0, -0.37, 0]}>
            <mesh castShadow={castShadow} geometry={shinGeo} material={VERTEX_PLAYER_STD_MAT} />
          </group>
        </group>

        {/* Right Leg (2 merged draw calls) */}
        <group ref={rightThighRef} position={[0.125, -0.04, 0]}>
          <mesh castShadow={castShadow} geometry={thighGeo} material={VERTEX_PLAYER_STD_MAT} />
          <group ref={rightKneeRef} position={[0, -0.37, 0]}>
            <mesh castShadow={castShadow} geometry={shinGeo} material={VERTEX_PLAYER_STD_MAT} />
          </group>
        </group>

        {/* Upper Body Torso + Per-Archetype Gear (1 merged draw call) */}
        <group ref={torsoRef} position={[0, 0.04, 0]}>
          <mesh castShadow={castShadow} geometry={torsoGeo} material={VERTEX_PLAYER_STD_MAT} />

          {/* Sculpted Low-Poly Head + Faceted Hair & Headgear (1 merged draw call) */}
          <group ref={headRef} position={[0, 0.72, -0.01]}>
            <mesh castShadow={castShadow} geometry={headGeo} material={VERTEX_PLAYER_STD_MAT} />
          </group>

          {/* Left Arm (2 merged draw calls) */}
          <group ref={leftShoulderRef} position={[-0.285, 0.42, 0]}>
            <mesh castShadow={castShadow} geometry={upperArmGeo} material={VERTEX_PLAYER_STD_MAT} />
            <group ref={leftElbowRef} position={[0, -0.28, 0]}>
              <mesh geometry={forearmGeo} material={VERTEX_PLAYER_STD_MAT} />
            </group>
          </group>

          {/* Right Arm + Clean Right-Hand Weapon Grip Pivot (2 merged draw calls + 1 weapon) */}
          <group ref={rightShoulderRef} position={[0.285, 0.42, 0]}>
            <mesh castShadow={castShadow} geometry={upperArmGeo} material={VERTEX_PLAYER_STD_MAT} />
            <group ref={rightElbowRef} position={[0, -0.28, 0]}>
              <mesh geometry={forearmGeo} material={VERTEX_PLAYER_STD_MAT} />
              {weaponId && (
                <group
                  position={[0, -0.285, -0.015]}
                  rotation={[isRanged ? -Math.PI / 2 : -Math.PI * 0.88, 0, 0]}
                >
                  <WeaponMesh
                    weaponId={weaponId}
                    muzzleFlashRef={muzzleRef}
                    enableSpotLight={enableWeaponSpotLight}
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
