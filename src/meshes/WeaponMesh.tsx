import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { WeaponId } from '../data/weapons';
import {
  getBasicMat,
  getBoxGeo,
  getCylGeo,
  getLambertMat,
  getOctGeo,
} from './sharedAssets';

export interface WeaponMeshProps {
  weaponId: WeaponId;
  muzzleFlash?: boolean;
  enableSpotLight?: boolean;
}

// Shared module-level weapon geometries
const CROWBAR_SHAFT = getBoxGeo(0.065, 0.78, 0.065);
const CROWBAR_GRIP = getBoxGeo(0.08, 0.22, 0.08);
const CROWBAR_HOOK = getBoxGeo(0.065, 0.18, 0.16);
const CROWBAR_TIP = getBoxGeo(0.075, 0.1, 0.04);

const BAT_HANDLE = getCylGeo(0.036, 0.04, 0.34, 8);
const BAT_KNOB = getCylGeo(0.055, 0.055, 0.05, 8);
const BAT_BARREL = getCylGeo(0.072, 0.038, 0.72, 8);
const BAT_STRIPE = getCylGeo(0.073, 0.071, 0.07, 8);

const AXE_HANDLE = getBoxGeo(0.06, 1.15, 0.085);
const AXE_GRIP = getBoxGeo(0.075, 0.28, 0.1);
const AXE_HEAD = getBoxGeo(0.075, 0.24, 0.34);
const AXE_EDGE = getBoxGeo(0.035, 0.25, 0.08);
const AXE_PICK = getBoxGeo(0.045, 0.07, 0.2);

const SLEDGE_HANDLE = getBoxGeo(0.07, 1.2, 0.07);
const SLEDGE_GRIP = getBoxGeo(0.085, 0.3, 0.085);
const SLEDGE_HEAD = getBoxGeo(0.18, 0.22, 0.44);
const SLEDGE_FACE = getBoxGeo(0.16, 0.18, 0.03);

const TOY_GRIP = getBoxGeo(0.08, 0.22, 0.1);
const TOY_BODY = getBoxGeo(0.11, 0.15, 0.48);
const TOY_BARREL = getCylGeo(0.042, 0.042, 0.22, 8);
const TOY_DART = getCylGeo(0.025, 0.025, 0.08, 6);

const P9_GRIP = getBoxGeo(0.07, 0.21, 0.095);
const P9_FRAME = getBoxGeo(0.075, 0.07, 0.36);
const P9_SLIDE = getBoxGeo(0.082, 0.075, 0.4);
const P9_BARREL = getCylGeo(0.022, 0.022, 0.06, 6);

const T45_GRIP = getBoxGeo(0.078, 0.22, 0.105);
const T45_SLIDE = getBoxGeo(0.09, 0.085, 0.46);
const T45_LIGHT = getBoxGeo(0.075, 0.07, 0.2);
const T45_LENS = getBoxGeo(0.055, 0.05, 0.02);

const AK_STOCK = getBoxGeo(0.08, 0.14, 0.34);
const AK_GRIP = getBoxGeo(0.07, 0.19, 0.09);
const AK_REC = getBoxGeo(0.1, 0.13, 0.44);
const AK_MAG = getBoxGeo(0.068, 0.28, 0.11);
const AK_GUARD = getBoxGeo(0.092, 0.11, 0.28);
const AK_BARREL = getCylGeo(0.024, 0.026, 0.36, 8);

const AR_STOCK = getBoxGeo(0.08, 0.14, 0.32);
const AR_GRIP = getBoxGeo(0.07, 0.18, 0.085);
const AR_REC = getBoxGeo(0.1, 0.13, 0.48);
const AR_STRIPE = getBoxGeo(0.105, 0.035, 0.28);
const AR_MAG = getBoxGeo(0.065, 0.24, 0.1);
const AR_SCOPE = getCylGeo(0.042, 0.042, 0.28, 8);
const AR_LENS = getBoxGeo(0.05, 0.05, 0.02);
const AR_SUPP = getCylGeo(0.042, 0.042, 0.42, 8);

const FLASH_SMALL = getOctGeo(0.08);
const FLASH_BIG = getOctGeo(0.18);

// Shared Lambert materials
const MAT_RED = getLambertMat('#DC2626');
const MAT_BRIGHT_RED = getLambertMat('#EF4444');
const MAT_SLATE_DARK = getLambertMat('#1E293B');
const MAT_SLATE_DEEP = getLambertMat('#0F172A');
const MAT_SLATE_MID = getLambertMat('#334155');
const MAT_SLATE_47 = getLambertMat('#475569');
const MAT_STEEL = getLambertMat('#CBD5E1');
const MAT_STEEL_MID = getLambertMat('#94A3B8');
const MAT_STEEL_BRIGHT = getLambertMat('#E2E8F0');
const MAT_WOOD_ASH = getLambertMat('#D99B52');
const MAT_WOOD_BROWN = getLambertMat('#B45309');
const MAT_WOOD_AK = getLambertMat('#9A3412');
const MAT_WOOD_AK_DARK = getLambertMat('#7C2D12');
const MAT_WOOD_AK_GUARD = getLambertMat('#C2410C');
const MAT_YELLOW = getLambertMat('#EAB308');
const MAT_ZINC_DARK = getLambertMat('#18181B');
const MAT_TOY_BODY = getLambertMat('#D97706');
const MAT_ORANGE = getLambertMat('#F97316');
const MAT_SKY = getLambertMat('#38BDF8');
const MAT_TEAL = getLambertMat('#14B8A6');
const MAT_LENS_ICE = getLambertMat('#E0F2FE', '#BAE6FD', 2.0);
const MAT_LENS_TEAL = getLambertMat('#5EEAD4', '#14B8A6', 1.6);
const MAT_FLASH_CYAN = getBasicMat('#67E8F9');
const MAT_FLASH_GOLD = getBasicMat('#FEF08A');

/**
 * Modular procedural WeaponMesh using shared geometries & MeshLambertMaterial.
 * Shadow-casting disabled on weapons for crisp 60 FPS performance.
 */
export const WeaponMesh = memo(function WeaponMesh({
  weaponId,
  muzzleFlash = false,
  enableSpotLight = true,
}: WeaponMeshProps) {
  const spotRef = useRef<THREE.SpotLight | null>(null);
  const targetObj = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    targetObj.position.set(0, -0.15, -14);
    if (spotRef.current) {
      spotRef.current.target = targetObj;
    }
  }, [targetObj, weaponId, enableSpotLight]);

  return (
    <group>
      {weaponId === 'crowbar' && (
        <group rotation={[Math.PI * 0.45, 0, 0]} position={[0, 0, -0.12]}>
          <mesh position={[0, 0.24, 0]} geometry={CROWBAR_SHAFT} material={MAT_RED} />
          <mesh position={[0, -0.05, 0]} geometry={CROWBAR_GRIP} material={MAT_SLATE_DARK} />
          <mesh position={[0, 0.65, -0.09]} rotation={[0.6, 0, 0]} geometry={CROWBAR_HOOK} material={MAT_STEEL} />
          <mesh position={[0, -0.18, 0.02]} geometry={CROWBAR_TIP} material={MAT_STEEL} />
        </group>
      )}

      {weaponId === 'bat' && (
        <group rotation={[Math.PI * 0.45, 0, 0]} position={[0, 0, -0.12]}>
          <mesh position={[0, 0.06, 0]} geometry={BAT_HANDLE} material={MAT_SLATE_DARK} />
          <mesh position={[0, -0.12, 0]} geometry={BAT_KNOB} material={MAT_SLATE_DEEP} />
          <mesh position={[0, 0.56, 0]} geometry={BAT_BARREL} material={MAT_WOOD_ASH} />
          <mesh position={[0, 0.76, 0]} geometry={BAT_STRIPE} material={MAT_BRIGHT_RED} />
        </group>
      )}

      {weaponId === 'fire_axe' && (
        <group rotation={[Math.PI * 0.45, 0, 0]} position={[0, 0, -0.16]}>
          <mesh position={[0, 0.42, 0]} geometry={AXE_HANDLE} material={MAT_WOOD_BROWN} />
          <mesh position={[0, -0.02, 0]} geometry={AXE_GRIP} material={MAT_SLATE_DEEP} />
          <mesh position={[0, 0.92, -0.12]} geometry={AXE_HEAD} material={MAT_RED} />
          <mesh position={[0, 0.92, -0.3]} geometry={AXE_EDGE} material={MAT_STEEL_BRIGHT} />
          <mesh position={[0, 0.94, 0.14]} rotation={[-0.25, 0, 0]} geometry={AXE_PICK} material={MAT_STEEL_MID} />
        </group>
      )}

      {weaponId === 'sledgehammer' && (
        <group rotation={[Math.PI * 0.45, 0, 0]} position={[0, 0, -0.18]}>
          <mesh position={[0, 0.44, 0]} geometry={SLEDGE_HANDLE} material={MAT_YELLOW} />
          <mesh position={[0, -0.04, 0]} geometry={SLEDGE_GRIP} material={MAT_ZINC_DARK} />
          <mesh position={[0, 1.0, 0]} geometry={SLEDGE_HEAD} material={MAT_SLATE_MID} />
          <mesh position={[0, 1.0, -0.23]} geometry={SLEDGE_FACE} material={MAT_STEEL} />
          <mesh position={[0, 1.0, 0.23]} geometry={SLEDGE_FACE} material={MAT_STEEL} />
        </group>
      )}

      {weaponId === 'toy_blaster' && (
        <group position={[0, 0.04, -0.22]}>
          <mesh position={[0, -0.1, 0.12]} rotation={[0.25, 0, 0]} geometry={TOY_GRIP} material={MAT_WOOD_BROWN} />
          <mesh position={[0, 0.02, -0.05]} geometry={TOY_BODY} material={MAT_TOY_BODY} />
          <mesh position={[0, 0.05, -0.34]} geometry={TOY_BARREL} material={MAT_ORANGE} />
          <mesh position={[0, 0.05, -0.45]} rotation={[Math.PI / 2, 0, 0]} geometry={TOY_DART} material={MAT_SKY} />
        </group>
      )}

      {weaponId === 'pistol_9mm' && (
        <group position={[0, 0.04, -0.2]}>
          <mesh position={[0, -0.1, 0.1]} rotation={[0.22, 0, 0]} geometry={P9_GRIP} material={MAT_SLATE_DARK} />
          <mesh position={[0, 0, -0.04]} geometry={P9_FRAME} material={MAT_SLATE_MID} />
          <mesh position={[0, 0.06, -0.05]} geometry={P9_SLIDE} material={MAT_STEEL_MID} />
          <mesh position={[0, 0.055, -0.27]} rotation={[Math.PI / 2, 0, 0]} geometry={P9_BARREL} material={MAT_SLATE_DEEP} />
        </group>
      )}

      {weaponId === 'tactical_45' && (
        <group position={[0, 0.04, -0.22]}>
          <mesh position={[0, -0.1, 0.1]} rotation={[0.2, 0, 0]} geometry={T45_GRIP} material={MAT_SLATE_DEEP} />
          <mesh position={[0, 0.065, -0.06]} geometry={T45_SLIDE} material={MAT_SLATE_47} />
          <mesh position={[0, -0.015, -0.18]} geometry={T45_LIGHT} material={MAT_SLATE_DARK} />
          <mesh position={[0, -0.015, -0.29]} geometry={T45_LENS} material={MAT_LENS_ICE} />
          {enableSpotLight && (
            <>
              <primitive object={targetObj} />
              <spotLight
                ref={spotRef}
                position={[0, -0.015, -0.32]}
                angle={0.44}
                penumbra={0.5}
                intensity={28}
                distance={28}
                decay={1.4}
                color="#E0F2FE"
              />
            </>
          )}
        </group>
      )}

      {weaponId === 'ak_rifle' && (
        <group position={[0, 0.04, -0.32]}>
          <mesh position={[0, -0.02, 0.36]} geometry={AK_STOCK} material={MAT_WOOD_AK} />
          <mesh position={[0, -0.13, 0.12]} rotation={[0.25, 0, 0]} geometry={AK_GRIP} material={MAT_WOOD_AK_DARK} />
          <mesh position={[0, 0.02, 0.02]} geometry={AK_REC} material={MAT_SLATE_MID} />
          <mesh position={[0, -0.14, -0.09]} rotation={[-0.28, 0, 0]} geometry={AK_MAG} material={MAT_WOOD_BROWN} />
          <mesh position={[0, 0.02, -0.32]} geometry={AK_GUARD} material={MAT_WOOD_AK_GUARD} />
          <mesh position={[0, 0.04, -0.58]} rotation={[Math.PI / 2, 0, 0]} geometry={AK_BARREL} material={MAT_SLATE_DARK} />
        </group>
      )}

      {weaponId === 'suppressed_ar' && (
        <group position={[0, 0.04, -0.34]}>
          <mesh position={[0, -0.01, 0.36]} geometry={AR_STOCK} material={MAT_SLATE_DARK} />
          <mesh position={[0, -0.13, 0.12]} rotation={[0.22, 0, 0]} geometry={AR_GRIP} material={MAT_SLATE_DEEP} />
          <mesh position={[0, 0.02, 0]} geometry={AR_REC} material={MAT_SLATE_MID} />
          <mesh position={[0, 0.03, -0.06]} geometry={AR_STRIPE} material={MAT_TEAL} />
          <mesh position={[0, -0.13, -0.07]} geometry={AR_MAG} material={MAT_SLATE_DEEP} />
          <mesh position={[0, 0.145, 0.02]} rotation={[Math.PI / 2, 0, 0]} geometry={AR_SCOPE} material={MAT_SLATE_DEEP} />
          <mesh position={[0, 0.145, -0.125]} geometry={AR_LENS} material={MAT_LENS_TEAL} />
          <mesh position={[0, 0.03, -0.52]} rotation={[Math.PI / 2, 0, 0]} geometry={AR_SUPP} material={MAT_SLATE_DEEP} />
        </group>
      )}

      {/* Brief muzzle flash burst (pure mesh without extra dynamic pointLight overhead) */}
      {muzzleFlash && (
        <mesh
          position={[0, 0.05, weaponId === 'ak_rifle' || weaponId === 'suppressed_ar' ? -0.82 : -0.45]}
          geometry={weaponId === 'suppressed_ar' ? FLASH_SMALL : FLASH_BIG}
          material={weaponId === 'suppressed_ar' ? MAT_FLASH_CYAN : MAT_FLASH_GOLD}
        />
      )}
    </group>
  );
});
