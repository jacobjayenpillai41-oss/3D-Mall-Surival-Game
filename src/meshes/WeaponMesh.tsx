import { memo } from 'react';
import * as THREE from 'three';
import type { WeaponId } from '../data/weapons';
import { getBasicMat, getBoxGeo, getCylGeo, getOctGeo } from './sharedAssets';
import { getCachedMergedGeo, VERTEX_LAMBERT_MAT, type ColoredGeoPart } from './geometryMerge';

export interface WeaponMeshProps {
  weaponId: WeaponId;
  muzzleFlash?: boolean;
  muzzleFlashRef?: React.RefObject<THREE.Mesh | null>;
  enableSpotLight?: boolean;
}

const FLASH_SMALL = getOctGeo(0.08);
const FLASH_BIG = getOctGeo(0.18);
const MAT_FLASH_CYAN = getBasicMat('#67E8F9');
const MAT_FLASH_GOLD = getBasicMat('#FEF08A');

function getMergedWeaponGeometry(weaponId: WeaponId): THREE.BufferGeometry {
  return getCachedMergedGeo(`weapon:${weaponId}`, (): ColoredGeoPart[] => {
    switch (weaponId) {
      case 'crowbar':
        return [
          { geo: getBoxGeo(0.065, 0.78, 0.065), color: '#DC2626', pos: [0, 0.24, 0] },
          { geo: getBoxGeo(0.08, 0.22, 0.08), color: '#1E293B', pos: [0, -0.05, 0] },
          { geo: getBoxGeo(0.065, 0.18, 0.16), color: '#CBD5E1', pos: [0, 0.65, -0.09], rot: [0.6, 0, 0] },
          { geo: getBoxGeo(0.075, 0.1, 0.04), color: '#CBD5E1', pos: [0, -0.18, 0.02] },
        ];
      case 'bat':
        return [
          { geo: getCylGeo(0.036, 0.04, 0.34, 8), color: '#1E293B', pos: [0, 0.06, 0] },
          { geo: getCylGeo(0.055, 0.055, 0.05, 8), color: '#0F172A', pos: [0, -0.12, 0] },
          { geo: getCylGeo(0.072, 0.038, 0.72, 8), color: '#D99B52', pos: [0, 0.56, 0] },
          { geo: getCylGeo(0.073, 0.071, 0.07, 8), color: '#EF4444', pos: [0, 0.76, 0] },
        ];
      case 'fire_axe':
        return [
          { geo: getBoxGeo(0.06, 1.15, 0.085), color: '#B45309', pos: [0, 0.42, 0] },
          { geo: getBoxGeo(0.075, 0.28, 0.1), color: '#0F172A', pos: [0, -0.02, 0] },
          { geo: getBoxGeo(0.075, 0.24, 0.34), color: '#DC2626', pos: [0, 0.92, -0.12] },
          { geo: getBoxGeo(0.035, 0.25, 0.08), color: '#E2E8F0', pos: [0, 0.92, -0.3] },
          { geo: getBoxGeo(0.045, 0.07, 0.2), color: '#94A3B8', pos: [0, 0.94, 0.14], rot: [-0.25, 0, 0] },
        ];
      case 'sledgehammer':
        return [
          { geo: getBoxGeo(0.07, 1.2, 0.07), color: '#EAB308', pos: [0, 0.44, 0] },
          { geo: getBoxGeo(0.085, 0.3, 0.085), color: '#18181B', pos: [0, -0.04, 0] },
          { geo: getBoxGeo(0.18, 0.22, 0.44), color: '#334155', pos: [0, 1.0, 0] },
          { geo: getBoxGeo(0.16, 0.18, 0.03), color: '#CBD5E1', pos: [0, 1.0, -0.23] },
          { geo: getBoxGeo(0.16, 0.18, 0.03), color: '#CBD5E1', pos: [0, 1.0, 0.23] },
        ];
      case 'toy_blaster':
        return [
          { geo: getBoxGeo(0.08, 0.22, 0.1), color: '#B45309', pos: [0, -0.1, 0.12], rot: [0.25, 0, 0] },
          { geo: getBoxGeo(0.11, 0.15, 0.48), color: '#D97706', pos: [0, 0.02, -0.05] },
          { geo: getCylGeo(0.042, 0.042, 0.22, 8), color: '#F97316', pos: [0, 0.05, -0.34] },
          { geo: getCylGeo(0.025, 0.025, 0.08, 6), color: '#38BDF8', pos: [0, 0.05, -0.45], rot: [Math.PI / 2, 0, 0] },
        ];
      case 'pistol_9mm':
        return [
          { geo: getBoxGeo(0.07, 0.21, 0.095), color: '#1E293B', pos: [0, -0.1, 0.1], rot: [0.22, 0, 0] },
          { geo: getBoxGeo(0.075, 0.07, 0.36), color: '#334155', pos: [0, 0, -0.04] },
          { geo: getBoxGeo(0.082, 0.075, 0.4), color: '#94A3B8', pos: [0, 0.06, -0.05] },
          { geo: getCylGeo(0.022, 0.022, 0.06, 6), color: '#0F172A', pos: [0, 0.055, -0.27], rot: [Math.PI / 2, 0, 0] },
        ];
      case 'tactical_45':
        return [
          { geo: getBoxGeo(0.078, 0.22, 0.105), color: '#0F172A', pos: [0, -0.1, 0.1], rot: [0.2, 0, 0] },
          { geo: getBoxGeo(0.09, 0.085, 0.46), color: '#475569', pos: [0, 0.065, -0.06] },
          { geo: getBoxGeo(0.075, 0.07, 0.2), color: '#1E293B', pos: [0, -0.015, -0.18] },
          { geo: getBoxGeo(0.055, 0.05, 0.02), color: '#E0F2FE', pos: [0, -0.015, -0.29] },
        ];
      case 'ak_rifle':
        return [
          { geo: getBoxGeo(0.08, 0.14, 0.34), color: '#9A3412', pos: [0, -0.02, 0.36] },
          { geo: getBoxGeo(0.07, 0.19, 0.09), color: '#7C2D12', pos: [0, -0.13, 0.12], rot: [0.25, 0, 0] },
          { geo: getBoxGeo(0.1, 0.13, 0.44), color: '#334155', pos: [0, 0.02, 0.02] },
          { geo: getBoxGeo(0.068, 0.28, 0.11), color: '#B45309', pos: [0, -0.14, -0.09], rot: [-0.28, 0, 0] },
          { geo: getBoxGeo(0.092, 0.11, 0.28), color: '#C2410C', pos: [0, 0.02, -0.32] },
          { geo: getCylGeo(0.024, 0.026, 0.36, 8), color: '#1E293B', pos: [0, 0.04, -0.58], rot: [Math.PI / 2, 0, 0] },
        ];
      case 'suppressed_ar':
      default:
        return [
          { geo: getBoxGeo(0.08, 0.14, 0.32), color: '#1E293B', pos: [0, -0.01, 0.36] },
          { geo: getBoxGeo(0.07, 0.18, 0.085), color: '#0F172A', pos: [0, -0.13, 0.12], rot: [0.22, 0, 0] },
          { geo: getBoxGeo(0.1, 0.13, 0.48), color: '#334155', pos: [0, 0.02, 0] },
          { geo: getBoxGeo(0.105, 0.035, 0.28), color: '#14B8A6', pos: [0, 0.03, -0.06] },
          { geo: getBoxGeo(0.065, 0.24, 0.1), color: '#0F172A', pos: [0, -0.13, -0.07] },
          { geo: getCylGeo(0.042, 0.042, 0.28, 8), color: '#0F172A', pos: [0, 0.145, 0.02], rot: [Math.PI / 2, 0, 0] },
          { geo: getBoxGeo(0.05, 0.05, 0.02), color: '#5EEAD4', pos: [0, 0.145, -0.125] },
          { geo: getCylGeo(0.042, 0.042, 0.42, 8), color: '#0F172A', pos: [0, 0.03, -0.52], rot: [Math.PI / 2, 0, 0] },
        ];
    }
  });
}

const WEAPON_MOUNT_OFFSETS: Record<
  WeaponId,
  { pos: [number, number, number]; rot: [number, number, number] }
> = {
  crowbar: { pos: [0, 0, -0.12], rot: [Math.PI * 0.45, 0, 0] },
  bat: { pos: [0, 0, -0.12], rot: [Math.PI * 0.45, 0, 0] },
  fire_axe: { pos: [0, 0, -0.16], rot: [Math.PI * 0.45, 0, 0] },
  sledgehammer: { pos: [0, 0, -0.18], rot: [Math.PI * 0.45, 0, 0] },
  toy_blaster: { pos: [0, 0.04, -0.22], rot: [0, 0, 0] },
  pistol_9mm: { pos: [0, 0.04, -0.2], rot: [0, 0, 0] },
  tactical_45: { pos: [0, 0.04, -0.22], rot: [0, 0, 0] },
  ak_rifle: { pos: [0, 0.04, -0.32], rot: [0, 0, 0] },
  suppressed_ar: { pos: [0, 0.04, -0.34], rot: [0, 0, 0] },
};

/**
 * Single-draw-call merged vertex-colored WeaponMesh (collapses 4–8 weapon parts into 1 mesh).
 */
export const WeaponMesh = memo(function WeaponMesh({
  weaponId,
  muzzleFlash = false,
  muzzleFlashRef,
}: WeaponMeshProps) {
  const geo = getMergedWeaponGeometry(weaponId);
  const mount = WEAPON_MOUNT_OFFSETS[weaponId];
  const isRanged =
    weaponId === 'toy_blaster' ||
    weaponId === 'pistol_9mm' ||
    weaponId === 'tactical_45' ||
    weaponId === 'ak_rifle' ||
    weaponId === 'suppressed_ar';

  return (
    <group>
      <mesh
        position={mount.pos}
        rotation={mount.rot}
        geometry={geo}
        material={VERTEX_LAMBERT_MAT}
      />
      {(muzzleFlash || (muzzleFlashRef && isRanged)) && (
        <mesh
          ref={muzzleFlashRef}
          visible={muzzleFlash}
          position={[0, 0.05, weaponId === 'ak_rifle' || weaponId === 'suppressed_ar' ? -0.82 : -0.45]}
          geometry={weaponId === 'suppressed_ar' ? FLASH_SMALL : FLASH_BIG}
          material={weaponId === 'suppressed_ar' ? MAT_FLASH_CYAN : MAT_FLASH_GOLD}
        />
      )}
    </group>
  );
});
