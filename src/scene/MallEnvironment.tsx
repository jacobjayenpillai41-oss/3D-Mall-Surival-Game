import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ATRIUM_HALF_Z,
  ATRIUM_HEIGHT,
  ATRIUM_PROPS,
  BALCONY_INNER_Z,
  DOOR_HALF_WIDTH,
  ESCALATOR_RAMPS,
  F3_ENTRY_DECKS,
  FLOOR_HEIGHT,
  FLOOR_Y,
  LANDING_INNER_X,
  MALL_HALF_W,
  SHELVES_BY_FLOOR,
  STORE_DEPTH,
  STORE_WALL_HEIGHT,
  STORES,
  WALL_THICKNESS,
  type EscalatorRamp,
  type FloorNumber,
  type ShelfSpot,
  type StoreDef,
} from '../data/mallLayout';
import { WEAPONS } from '../data/weapons';
import { useGameStore } from '../store/useGameStore';
import {
  getBasicMat,
  getBoxGeo,
  getLambertMat,
  getOctGeo,
  getPlaneGeo,
  UNIT_PLANE_GEO,
} from '../meshes/sharedAssets';
import {
  getAtriumLightmapMat,
  getBakedWallMat,
  getStaticPropShadowMat,
  getStoreLightmapMat,
} from '../meshes/bakedLighting';

// Shared static geometries & Lambert materials across all 30 stores & 3 floors
const SIGN_BOX_GEO = getBoxGeo(10.6, 2.05, 0.22);
const SIGN_FACE_GEO = getPlaneGeo(10.2, 1.85);
const RAMP_SIGN_BOX_GEO = getBoxGeo(3.6, 1.05, 0.16);
const RAMP_SIGN_FACE_GEO = getPlaneGeo(3.4, 0.9);
const CEILING_PANEL_GEO = getBoxGeo(6.4, 0.16, 1.9);
const NIGHT_LAMP_GEO = getBoxGeo(0.85, 0.28, 0.85);
const BEAM_GEO = getBoxGeo(0.95, 0.72, ATRIUM_HALF_Z * 2 + 1);
const PILLOW_GEO = getBoxGeo(0.85, 0.2, 0.6);
const LOOT_BOX_GREEN_GEO = getBoxGeo(0.52, 0.42, 0.52);
const LOOT_BOX_BLUE_GEO = getBoxGeo(0.48, 0.34, 0.56);
const WEAPON_GEM_GEO = getOctGeo(0.24);
const TREE_TRUNK_GEO = getBoxGeo(0.55, 2.2, 0.55);
const TREE_LEAF_LOW_GEO = getBoxGeo(2.3, 1.4, 2.3);
const TREE_LEAF_TOP_GEO = getBoxGeo(1.5, 0.9, 1.5);
const BENCH_LEG_GEO = getBoxGeo(0.18, 0.5, 0.85);
const DIVIDER_GEO = getBoxGeo(WALL_THICKNESS, STORE_WALL_HEIGHT, STORE_DEPTH);
const STORE_FLOOR_GEO = getPlaneGeo(17.8, STORE_DEPTH - 0.1);
const THRESHOLD_GEO = getPlaneGeo(DOOR_HALF_WIDTH * 2, 0.75);
const LINTEL_GEO = getBoxGeo(DOOR_HALF_WIDTH * 2, 1.9, WALL_THICKNESS);
const FASCIA_GEO = getBoxGeo(18, 0.36, WALL_THICKNESS + 0.16);

const MAT_SIGN_HOUSING = getLambertMat('#0F172A');
const MAT_BEAM = getLambertMat('#334155');
const MAT_SLAB_UNDERSIDE = getLambertMat('#CBD5E1');
const MAT_SLAB_TRIM = getLambertMat('#475569');
const MAT_RAIL_TOP = getLambertMat('#94A3B8');
const MAT_RAIL_POST = getLambertMat('#334155');
const MAT_RAIL_GLASS = getBasicMat('#38BDF8', 0.24, true, false);
const MAT_SHELF_BASE = getLambertMat('#E2E8F0');
const MAT_BED_FRAME = getLambertMat('#78350F');
const MAT_MATTRESS = getLambertMat('#F8FAFC');
const MAT_PILLOW = getLambertMat('#E2E8F0');
const MAT_HEADBOARD = getLambertMat('#581C87');
const MAT_BED_CLEARED = getLambertMat('#8B5CF6', '#7C3AED', 0.35);
const MAT_BED_LOCKED = getLambertMat('#64748B');
const MAT_LOOT_GEM = getLambertMat('#FACC15', '#F59E0B', 1.5);
const MAT_LOOT_GREEN = getLambertMat('#22C55E', '#16A34A', 0.45);
const MAT_LOOT_BLUE = getLambertMat('#38BDF8', '#0284C7', 0.45);
const MAT_SOIL = getLambertMat('#573923');
const MAT_TRUNK = getLambertMat('#78350F');
const MAT_LEAF_LOW = getLambertMat('#16A34A');
const MAT_LEAF_TOP = getLambertMat('#22C55E');
const MAT_BENCH_SEAT = getLambertMat('#B45309');
const MAT_RAMP_BODY = getLambertMat('#334155');
const MAT_RAMP_TRIM = getLambertMat('#0EA5E9', '#0284C7', 0.35);
const MAT_LAMP_DAY = getLambertMat('#F8FAFC', '#FEF3C7', 1.1);
const MAT_LAMP_NIGHT = getLambertMat('#EF4444', '#DC2626', 2.2);
const MAT_CEILING_STRIP_DAY = getLambertMat('#FFFBEB', '#FEF9C3', 1.25);
const MAT_CEILING_STRIP_NIGHT = getLambertMat('#991B1B', '#EF4444', 1.65);

const ESCALATOR_BEACON_SHAFT_GEO = new THREE.CylinderGeometry(0.45, 0.78, 4.4, 12, 1, true);
const ESCALATOR_BEACON_RING_GEO = new THREE.RingGeometry(0.68, 0.96, 20);
const MAT_ESCALATOR_BEACON_SHAFT = new THREE.MeshBasicMaterial({
  color: '#10B981',
  transparent: true,
  opacity: 0.14,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const MAT_ESCALATOR_BEACON_RING = new THREE.MeshBasicMaterial({
  color: '#34D399',
  transparent: true,
  opacity: 0.46,
  side: THREE.DoubleSide,
  depthWrite: false,
});

const CEILING_PANEL_XS = [-36, -24, -12, 0, 12, 24, 36];

// Module-level sign texture cache (never recreated on re-render!)
const signTexCache = new Map<string, THREE.CanvasTexture>();

function createTileTexture(
  baseHex: string,
  lineHex: string,
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(4, 4, 120, 120);
  ctx.fillRect(132, 132, 120, 120);

  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 252);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

function createEscalatorTreadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);

  // Clean metallic step ribs + yellow safety edge stripes
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(16, y, 224, 9);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(16, y + 9, 224, 3);
  }
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(0, 0, 14, 256);
  ctx.fillRect(242, 0, 14, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  tex.anisotropy = 4;
  return tex;
}

function getSignTexture(title: string, subtitle: string, accentHex: string): THREE.CanvasTexture {
  const key = `${title}|${subtitle}|${accentHex}`;
  const existing = signTexCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 512, 144);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 132, 512, 12);
  ctx.fillRect(0, 0, 12, 144);
  ctx.fillRect(500, 0, 12, 144);

  ctx.fillStyle = '#FFFFFF';
  const fontSize = title.length > 16 ? 34 : 42;
  ctx.font = `800 ${fontSize}px Outfit, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.toUpperCase(), 256, 60);

  ctx.fillStyle = accentHex;
  ctx.font = '700 21px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 256, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  signTexCache.set(key, tex);
  return tex;
}

const StoreSign = memo(function StoreSign({ store }: { store: StoreDef }) {
  const tex = useMemo(() => {
    const sub = store.hasBeds
      ? `F${store.floor} · T${store.guardianTier} · ${store.guardianDamage} DMG · BEDS`
      : store.isMedical
        ? `F${store.floor} · T${store.guardianTier} · ${store.guardianDamage} DMG · MED`
        : `F${store.floor} · TIER ${store.guardianTier} · ${store.guardianDamage} DMG`;
    return getSignTexture(store.name, sub, store.accentColor);
  }, [store]);

  const zPos = store.side === 'north' ? -ATRIUM_HALF_Z + 0.42 : ATRIUM_HALF_Z - 0.42;
  const rotY = store.side === 'north' ? 0 : Math.PI;

  return (
    <group position={[store.centerX, store.floorY + STORE_WALL_HEIGHT - 0.85, zPos]} rotation={[0, rotY, 0]}>
      <mesh geometry={SIGN_BOX_GEO} material={MAT_SIGN_HOUSING} />
      <mesh position={[0, 0, 0.13]} geometry={SIGN_FACE_GEO}>
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  );
});

const EscalatorRampVisual = memo(function EscalatorRampVisual({
  ramp,
  treadMat,
  activeFloor,
}: {
  ramp: EscalatorRamp;
  treadMat: THREE.MeshLambertMaterial;
  activeFloor: FloorNumber;
}) {
  const dx = ramp.highX - ramp.lowX;
  const dy = ramp.highY - ramp.lowY;
  const horizLen = Math.abs(dx);
  const slopeLen = Math.hypot(horizLen, dy);
  const midX = (ramp.lowX + ramp.highX) * 0.5;
  const midY = (ramp.lowY + ramp.highY) * 0.5;
  const width = ramp.maxZ - ramp.minZ; // 3.2m
  // Pitch angle around Z axis: positive dx -> rises to +X, negative dx -> rises to -X
  const rotZ = Math.atan2(dy, dx);
  const slopeAngle = Math.atan2(dy, horizLen);
  const dirSign = Math.sign(dx);

  const deckGeo = getBoxGeo(slopeLen + 0.3, 0.42, width);
  const treadGeo = getPlaneGeo(width - 0.12, slopeLen + 0.25);
  const railGeo = getBoxGeo(slopeLen + 0.3, 1.05, 0.18);
  const trimGeo = getBoxGeo(slopeLen + 0.3, 0.12, 0.22);

  const lowBannerTex = useMemo(
    () =>
      getSignTexture(
        `UP TO F${ramp.toFloor}`,
        `FLOOR ${ramp.fromFloor} → FLOOR ${ramp.toFloor}`,
        ramp.toFloor === 3 ? '#38BDF8' : '#34D399'
      ),
    [ramp.fromFloor, ramp.toFloor]
  );
  const highBannerTex = useMemo(
    () =>
      getSignTexture(
        `DOWN TO F${ramp.fromFloor}`,
        `FLOOR ${ramp.toFloor} → FLOOR ${ramp.fromFloor}`,
        '#FACC15'
      ),
    [ramp.fromFloor, ramp.toFloor]
  );

  // Face outward from the ramp entrance
  const lowSignRotY = dirSign > 0 ? -Math.PI / 2 : Math.PI / 2;
  const highSignRotY = dirSign > 0 ? Math.PI / 2 : -Math.PI / 2;

  return (
    <group>
      {/* Sloped walkable escalator truss, tread & glass-steel side balustrades */}
      <group
        position={[midX, midY - 0.22, ramp.zCenter]}
        rotation={[0, 0, dirSign > 0 ? slopeAngle : -slopeAngle]}
      >
        <mesh geometry={deckGeo} material={MAT_RAMP_BODY} />
        <mesh
          position={[0, 0.22, 0]}
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          geometry={treadGeo}
          material={treadMat}
        />
        {/* Left & Right solid escalator guardrails */}
        <mesh position={[0, 0.72, -width / 2 + 0.08]} geometry={railGeo} material={MAT_RAIL_GLASS} />
        <mesh position={[0, 0.72, width / 2 - 0.08]} geometry={railGeo} material={MAT_RAIL_GLASS} />
        <mesh position={[0, 1.26, -width / 2 + 0.08]} geometry={trimGeo} material={MAT_RAMP_TRIM} />
        <mesh position={[0, 1.26, width / 2 - 0.08]} geometry={trimGeo} material={MAT_RAMP_TRIM} />
      </group>

      {/* Directional Overhead Banner at Bottom Entrance */}
      <group position={[ramp.lowX, ramp.lowY + 3.4, ramp.zCenter]} rotation={[0, lowSignRotY, 0]}>
        <mesh geometry={RAMP_SIGN_BOX_GEO} material={MAT_SIGN_HOUSING} />
        <mesh position={[0, 0, 0.1]} geometry={RAMP_SIGN_FACE_GEO}>
          <meshBasicMaterial map={lowBannerTex} />
        </mesh>
      </group>

      {/* Directional Overhead Banner at Top Entrance */}
      <group position={[ramp.highX, ramp.highY + 3.4, ramp.zCenter]} rotation={[0, highSignRotY, 0]}>
        <mesh geometry={RAMP_SIGN_BOX_GEO} material={MAT_SIGN_HOUSING} />
        <mesh position={[0, 0, 0.1]} geometry={RAMP_SIGN_FACE_GEO}>
          <meshBasicMaterial map={highBannerTex} />
        </mesh>
      </group>

      {/* Subtle Vertical #10B981 Emerald Light Beacon on Active Floor Portal */}
      {ramp.fromFloor === activeFloor && (
        <group position={[ramp.lowX, ramp.lowY, ramp.zCenter]}>
          <mesh
            position={[0, 2.25, 0]}
            geometry={ESCALATOR_BEACON_SHAFT_GEO}
            material={MAT_ESCALATOR_BEACON_SHAFT}
          />
          <mesh
            position={[0, 0.04, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={ESCALATOR_BEACON_RING_GEO}
            material={MAT_ESCALATOR_BEACON_RING}
          />
        </group>
      )}
      {ramp.toFloor === activeFloor && (
        <group position={[ramp.highX, ramp.highY, ramp.zCenter]}>
          <mesh
            position={[0, 2.25, 0]}
            geometry={ESCALATOR_BEACON_SHAFT_GEO}
            material={MAT_ESCALATOR_BEACON_SHAFT}
          />
          <mesh
            position={[0, 0.04, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={ESCALATOR_BEACON_RING_GEO}
            material={MAT_ESCALATOR_BEACON_RING}
          />
        </group>
      )}

      {/* Keep rotZ referenced cleanly (used conceptually above) */}
      {rotZ === 999 ? null : null}
    </group>
  );
});

const RailingSegment = memo(function RailingSegment({
  x,
  y,
  z,
  lenX,
  lenZ,
}: {
  x: number;
  y: number;
  z: number;
  lenX: number;
  lenZ: number;
}) {
  const isXSpan = lenX >= lenZ;
  const glassGeo = getBoxGeo(isXSpan ? lenX : 0.08, 0.96, isXSpan ? 0.08 : lenZ);
  const topBarGeo = getBoxGeo(isXSpan ? lenX + 0.08 : 0.18, 0.12, isXSpan ? 0.18 : lenZ + 0.08);
  const baseGeo = getBoxGeo(isXSpan ? lenX + 0.08 : 0.22, 0.16, isXSpan ? 0.22 : lenZ + 0.08);
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0.08, 0]} geometry={baseGeo} material={MAT_RAIL_POST} />
      <mesh position={[0, 0.62, 0]} geometry={glassGeo} material={MAT_RAIL_GLASS} />
      <mesh position={[0, 1.14, 0]} geometry={topBarGeo} material={MAT_RAIL_TOP} />
    </group>
  );
});

interface ShelfMeshProps {
  shelf: ShelfSpot;
  isLooted: boolean;
  isStoreCleared: boolean;
  showPropShadows: boolean;
  propShadowMat: THREE.MeshBasicMaterial;
}

const ShelfVisual = memo(function ShelfVisual({
  shelf,
  isLooted,
  isStoreCleared,
  showPropShadows,
  propShadowMat,
}: ShelfMeshProps) {
  if (shelf.lootType === 'bed') {
    return (
      <group position={[shelf.x, shelf.y, shelf.z]}>
        <mesh
          visible={showPropShadows}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.015, 0]}
          scale={[shelf.width + 1.25, shelf.depth + 1.25, 1]}
          geometry={UNIT_PLANE_GEO}
          material={propShadowMat}
        />
        <mesh
          position={[0, 0.28, 0]}
          geometry={getBoxGeo(shelf.width, 0.45, shelf.depth)}
          material={MAT_BED_FRAME}
        />
        <mesh
          position={[0, 0.62, 0]}
          geometry={getBoxGeo(shelf.width - 0.16, 0.32, shelf.depth - 0.16)}
          material={MAT_MATTRESS}
        />
        <mesh
          position={[0, 0.68, 0.45]}
          geometry={getBoxGeo(shelf.width - 0.1, 0.26, shelf.depth * 0.62)}
          material={isStoreCleared ? MAT_BED_CLEARED : MAT_BED_LOCKED}
        />
        <mesh
          position={[-0.52, 0.86, -shelf.depth / 2 + 0.55]}
          geometry={PILLOW_GEO}
          material={MAT_PILLOW}
        />
        <mesh
          position={[0.52, 0.86, -shelf.depth / 2 + 0.55]}
          geometry={PILLOW_GEO}
          material={MAT_PILLOW}
        />
        <mesh
          position={[0, 0.85, -shelf.depth / 2 + 0.1]}
          geometry={getBoxGeo(shelf.width, 1.1, 0.18)}
          material={MAT_HEADBOARD}
        />
      </group>
    );
  }

  const weaponAccent = shelf.weaponId ? WEAPONS[shelf.weaponId].accentColor : shelf.color;

  return (
    <group position={[shelf.x, shelf.y, shelf.z]}>
      <mesh
        visible={showPropShadows}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.015, 0]}
        scale={[shelf.width + 1.15, shelf.depth + 1.15, 1]}
        geometry={UNIT_PLANE_GEO}
        material={propShadowMat}
      />
      <mesh
        position={[0, shelf.height / 2, 0]}
        geometry={getBoxGeo(shelf.width, shelf.height, shelf.depth)}
        material={MAT_SHELF_BASE}
      />
      <mesh
        position={[0, shelf.height + 0.06, 0]}
        geometry={getBoxGeo(shelf.width + 0.08, 0.12, shelf.depth + 0.08)}
        material={getLambertMat(shelf.color)}
      />
      {!isLooted && (
        <group position={[0, shelf.height + 0.34, 0]}>
          {shelf.lootType === 'weapon' ? (
            <>
              <mesh
                geometry={getBoxGeo(
                  Math.min(1.1, shelf.width * 0.7),
                  0.36,
                  Math.min(1.6, shelf.depth * 0.48)
                )}
                material={getLambertMat(weaponAccent, weaponAccent, 0.8)}
              />
              <mesh
                position={[0, 0.34, 0]}
                rotation={[0, Math.PI / 4, 0]}
                geometry={WEAPON_GEM_GEO}
                material={MAT_LOOT_GEM}
              />
            </>
          ) : (
            <>
              <mesh
                position={[-0.25, 0, -0.55]}
                geometry={LOOT_BOX_GREEN_GEO}
                material={MAT_LOOT_GREEN}
              />
              <mesh
                position={[0.28, -0.04, 0.45]}
                geometry={LOOT_BOX_BLUE_GEO}
                material={MAT_LOOT_BLUE}
              />
            </>
          )}
        </group>
      )}
    </group>
  );
});

export interface MallEnvironmentProps {
  lootedShelves: Record<string, boolean>;
  isSoftwareGl: boolean;
  activeFloor: FloorNumber;
}

export const MallEnvironment = memo(function MallEnvironment({
  lootedShelves,
  activeFloor,
}: MallEnvironmentProps) {
  const { gl, scene } = useThree();
  const phase = useGameStore((s) => s.phase);
  const storeStates = useGameStore((s) => s.storeStates);
  const gfxMode = useGameStore((s) => s.gfxMode);

  const showBakedLighting = gfxMode !== 'potato';
  const isNormalMode = gfxMode === 'normal';
  // Hide non-active floor interior shelves in POTATO & BALANCED for 60+ FPS across 30 stores
  const cullOffFloorInteriors = gfxMode !== 'normal';

  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const dirRef = useRef<THREE.DirectionalLight>(null);
  const nightLightRefs = useRef<Array<THREE.PointLight | null>>([]);
  const nightBlend = useRef(phase === 'NIGHT' ? 1 : 0);

  const propShadowMat = useMemo(() => getStaticPropShadowMat(), []);
  const atriumLightmapMat = useMemo(() => getAtriumLightmapMat(), []);
  const storeLightmapMat = useMemo(() => getStoreLightmapMat(), []);

  const dayBg = useMemo(() => new THREE.Color('#DCE6F2'), []);
  const nightBg = useMemo(() => new THREE.Color('#14070D'), []);
  const dayHemiSky = useMemo(() => new THREE.Color('#F8FAFC'), []);
  const nightHemiSky = useMemo(() => new THREE.Color('#701626'), []);
  const dayHemiGnd = useMemo(() => new THREE.Color('#E3D8C5'), []);
  const nightHemiGnd = useMemo(() => new THREE.Color('#240B14'), []);
  const dayDirColor = useMemo(() => new THREE.Color('#FFFBEB'), []);
  const nightDirColor = useMemo(() => new THREE.Color('#DC2626'), []);
  const dayLightmapTint = useMemo(() => new THREE.Color('#FFFFFF'), []);
  const nightLightmapTint = useMemo(() => new THREE.Color('#FCA5A5'), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  // Fog-free DAY clarity on ALL tiers; subtle moody red emergency fog strictly during NIGHT in NORMAL mode
  useEffect(() => {
    const t = nightBlend.current;
    scene.background = dayBg.clone().lerp(nightBg, t);
    scene.environment = null;

    if (isNormalMode && t > 0.02) {
      scene.fog = new THREE.FogExp2(nightBg.getHex(), THREE.MathUtils.lerp(0.0, 0.013, t));
    } else {
      scene.fog = null;
    }

    for (let i = 0; i < nightLightRefs.current.length; i++) {
      const pl = nightLightRefs.current[i];
      if (pl) {
        pl.intensity = isNormalMode ? THREE.MathUtils.lerp(0, 18, t) : 0;
      }
    }
  }, [scene, dayBg, nightBg, isNormalMode]);

  // Cached procedural floor & escalator tread textures with anisotropy = 4
  const atriumTex = useMemo(() => createTileTexture('#E9EEF5', '#CBD5E1', 28, 8), []);
  const balconyNS = useMemo(() => createTileTexture('#ECF1F8', '#CBD5E1', 28, 2), []);
  const balconyEW = useMemo(() => createTileTexture('#ECF1F8', '#CBD5E1', 3, 4), []);
  const treadTex = useMemo(() => createEscalatorTreadTexture(), []);
  const treadMat = useMemo(() => new THREE.MeshLambertMaterial({ map: treadTex }), [treadTex]);

  useEffect(() => {
    const aniso = Math.min(4, gl.capabilities.getMaxAnisotropy());
    atriumTex.anisotropy = aniso;
    balconyNS.anisotropy = aniso;
    balconyEW.anisotropy = aniso;
    treadTex.anisotropy = aniso;
    atriumTex.needsUpdate = true;
    balconyNS.needsUpdate = true;
    balconyEW.needsUpdate = true;
    treadTex.needsUpdate = true;
  }, [gl, atriumTex, balconyNS, balconyEW, treadTex]);

  useEffect(() => {
    return () => {
      atriumTex.dispose();
      balconyNS.dispose();
      balconyEW.dispose();
      treadTex.dispose();
      treadMat.dispose();
    };
  }, [atriumTex, balconyNS, balconyEW, treadTex, treadMat]);

  // Smooth Day (fog-free!) <-> Night (subtle red emergency fog in NORMAL) transition
  useFrame((_, rawDelta) => {
    const target = phase === 'NIGHT' ? 1 : 0;
    if (Math.abs(nightBlend.current - target) < 0.0005) return;
    const dt = Math.min(rawDelta, 0.05);
    nightBlend.current = THREE.MathUtils.damp(nightBlend.current, target, 2.2, dt);
    const t = nightBlend.current;

    if (scene.background instanceof THREE.Color) {
      scene.background.lerpColors(dayBg, nightBg, t);
    }

    if (isNormalMode && t > 0.02) {
      if (!(scene.fog instanceof THREE.FogExp2)) {
        scene.fog = new THREE.FogExp2(nightBg.getHex(), THREE.MathUtils.lerp(0.0, 0.013, t));
      } else {
        scene.fog.color.copy(nightBg);
        scene.fog.density = THREE.MathUtils.lerp(0.0, 0.013, t);
      }
    } else if (scene.fog !== null) {
      scene.fog = null;
    }

    if (hemiRef.current) {
      hemiRef.current.color.lerpColors(dayHemiSky, nightHemiSky, t);
      hemiRef.current.groundColor.lerpColors(dayHemiGnd, nightHemiGnd, t);
      hemiRef.current.intensity = THREE.MathUtils.lerp(1.3, 0.56, t);
    }
    if (dirRef.current) {
      tmpColor.lerpColors(dayDirColor, nightDirColor, t);
      dirRef.current.color.copy(tmpColor);
      dirRef.current.intensity = THREE.MathUtils.lerp(1.16, 0.44, t);
    }
    atriumLightmapMat.color.lerpColors(dayLightmapTint, nightLightmapTint, t);
    storeLightmapMat.color.lerpColors(dayLightmapTint, nightLightmapTint, t);

    const maxNightLight = isNormalMode ? 18 : 0;
    for (let i = 0; i < nightLightRefs.current.length; i++) {
      const pl = nightLightRefs.current[i];
      if (pl) {
        pl.intensity = THREE.MathUtils.lerp(0, maxNightLight, t);
      }
    }
  });

  const outerZ = ATRIUM_HALF_Z + STORE_DEPTH; // 27
  const totalOuterWallH = FLOOR_Y[3] + STORE_WALL_HEIGHT; // 21.2
  const outerNSGeo = getBoxGeo(MALL_HALF_W * 2 + 1, totalOuterWallH, WALL_THICKNESS);
  const outerEWGeo = getBoxGeo(WALL_THICKNESS, ATRIUM_HEIGHT, outerZ * 2);
  const atriumFloorGeo = getPlaneGeo(MALL_HALF_W * 2, ATRIUM_HALF_Z * 2);

  // Upper floor mezzanine slabs & store ceiling decks
  const balconyDepth = ATRIUM_HALF_Z - BALCONY_INNER_Z; // 5.2
  const balconyCenterZ = BALCONY_INNER_Z + balconyDepth / 2; // 8.4
  const balconyNSGeo = getPlaneGeo(MALL_HALF_W * 2, balconyDepth);
  const landingWidth = MALL_HALF_W - LANDING_INNER_X; // 8.0
  const landingCenterX = LANDING_INNER_X + landingWidth / 2; // 41.0
  const landingEWGeo = getPlaneGeo(landingWidth, BALCONY_INNER_Z * 2);

  const slabThickness = FLOOR_HEIGHT - STORE_WALL_HEIGHT; // 1.3m solid structural floor slab
  const nsFullSlabDepth = outerZ - BALCONY_INNER_Z; // 21.2m (covers store + balcony!)
  const nsFullSlabCenterZ = BALCONY_INNER_Z + nsFullSlabDepth / 2;
  const nsFullSlabGeo = getBoxGeo(MALL_HALF_W * 2, slabThickness, nsFullSlabDepth);
  const ewLandingSlabGeo = getBoxGeo(landingWidth, slabThickness, BALCONY_INNER_Z * 2);

  const wallOuterMat = showBakedLighting ? getBakedWallMat('#CBD5E1') : getLambertMat('#CBD5E1');
  const wallDivMat = showBakedLighting ? getBakedWallMat('#E2E8F0') : getLambertMat('#E2E8F0');
  const balconyNSMat = useMemo(() => new THREE.MeshLambertMaterial({ map: balconyNS }), [balconyNS]);
  const balconyEWMat = useMemo(() => new THREE.MeshLambertMaterial({ map: balconyEW }), [balconyEW]);

  useEffect(() => {
    return () => {
      balconyNSMat.dispose();
      balconyEWMat.dispose();
    };
  }, [balconyNSMat, balconyEWMat]);

  return (
    <group>
      {/* Hemisphere Global Illumination Bounce + Soft Directional Key (ZERO real-time shadow maps) */}
      <hemisphereLight ref={hemiRef} args={['#F8FAFC', '#E3D8C5', 1.3]} />
      <directionalLight ref={dirRef} position={[22, 48, 16]} intensity={1.16} />

      {/* Pooled Nighttime Emergency Ceiling Lights */}
      {[-24, 24].map((lx, idx) => (
        <pointLight
          key={lx}
          ref={(el) => {
            nightLightRefs.current[idx] = el;
          }}
          position={[lx, ATRIUM_HEIGHT - 2.0, 0]}
          color="#EF4444"
          intensity={0}
          distance={50}
          decay={1.4}
        />
      ))}

      {/* Soaring Skylight Roof Ceiling Light Strips & Emergency Fixtures (y = 24.5m) */}
      {CEILING_PANEL_XS.map((cx) => (
        <mesh
          key={cx}
          position={[cx, ATRIUM_HEIGHT - 0.36, 0]}
          geometry={CEILING_PANEL_GEO}
          material={phase === 'NIGHT' ? MAT_CEILING_STRIP_NIGHT : MAT_CEILING_STRIP_DAY}
        />
      ))}
      {[-30, -10, 10, 30].map((lx) => (
        <mesh
          key={lx}
          position={[lx, ATRIUM_HEIGHT - 1.0, 0]}
          geometry={NIGHT_LAMP_GEO}
          material={phase === 'NIGHT' ? MAT_LAMP_NIGHT : MAT_LAMP_DAY}
        />
      ))}
      {[-36, -18, 0, 18, 36].map((bx) => (
        <mesh key={bx} position={[bx, ATRIUM_HEIGHT, 0]} geometry={BEAM_GEO} material={MAT_BEAM} />
      ))}

      {/* Floor 1 Central Atrium Terrazzo Floor & Baked Lightmap/AO */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} geometry={atriumFloorGeo}>
        <meshLambertMaterial map={atriumTex} />
      </mesh>
      <mesh
        visible={showBakedLighting}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.008, 0]}
        geometry={atriumFloorGeo}
        material={atriumLightmapMat}
      />

      {/* Full-Height Outer Mall Perimeter Walls (spanning all 3 floors cleanly) */}
      <mesh position={[0, totalOuterWallH / 2, -outerZ]} geometry={outerNSGeo} material={wallOuterMat} />
      <mesh position={[0, totalOuterWallH / 2, outerZ]} geometry={outerNSGeo} material={wallOuterMat} />
      <mesh position={[-MALL_HALF_W, ATRIUM_HEIGHT / 2, 0]} geometry={outerEWGeo} material={wallOuterMat} />
      <mesh position={[MALL_HALF_W, ATRIUM_HEIGHT / 2, 0]} geometry={outerEWGeo} material={wallOuterMat} />

      {/* Floor 2 (y = 7.5) & Floor 3 (y = 15.0) Wrap-Around Mezzanine Balconies, Slabs & Safety Railings */}
      {([2, 3] as const).map((fl) => {
        const fy = FLOOR_Y[fl];
        const slabY = fy - slabThickness / 2;
        return (
          <group key={`mezz-${fl}`}>
            {/* Solid Floor/Ceiling Structural Slabs (North, South, West Landing, East Landing) */}
            <mesh position={[0, slabY, -nsFullSlabCenterZ]} geometry={nsFullSlabGeo} material={MAT_SLAB_UNDERSIDE} />
            <mesh position={[0, slabY, nsFullSlabCenterZ]} geometry={nsFullSlabGeo} material={MAT_SLAB_UNDERSIDE} />
            <mesh position={[-landingCenterX, slabY, 0]} geometry={ewLandingSlabGeo} material={MAT_SLAB_UNDERSIDE} />
            <mesh position={[landingCenterX, slabY, 0]} geometry={ewLandingSlabGeo} material={MAT_SLAB_UNDERSIDE} />

            {/* Decorative Atrium Balcony Fascia Rim */}
            <mesh
              position={[0, fy - 0.18, -BALCONY_INNER_Z]}
              geometry={getBoxGeo(LANDING_INNER_X * 2, 0.36, 0.28)}
              material={MAT_SLAB_TRIM}
            />
            <mesh
              position={[0, fy - 0.18, BALCONY_INNER_Z]}
              geometry={getBoxGeo(LANDING_INNER_X * 2, 0.36, 0.28)}
              material={MAT_SLAB_TRIM}
            />

            {/* Textured Walkable Mezzanine Balcony Floors */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, fy + 0.005, -balconyCenterZ]} geometry={balconyNSGeo} material={balconyNSMat} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, fy + 0.005, balconyCenterZ]} geometry={balconyNSGeo} material={balconyNSMat} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-landingCenterX, fy + 0.005, 0]} geometry={landingEWGeo} material={balconyEWMat} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[landingCenterX, fy + 0.005, 0]} geometry={landingEWGeo} material={balconyEWMat} />

            {/* Floor 2 vs Floor 3 Void Safety Railings */}
            <RailingSegment x={0} y={fy} z={-BALCONY_INNER_Z + 0.14} lenX={LANDING_INNER_X * 2} lenZ={0.12} />

            {fl === 2 ? (
              <>
                <RailingSegment x={0} y={fy} z={BALCONY_INNER_Z - 0.14} lenX={LANDING_INNER_X * 2} lenZ={0.12} />
                {/* West & East landing center barriers between parallel ramp portals */}
                <RailingSegment x={-LANDING_INNER_X + 0.14} y={fy} z={0} lenX={0.12} lenZ={4.0} />
                <RailingSegment x={LANDING_INNER_X - 0.14} y={fy} z={0} lenX={0.12} lenZ={4.0} />
              </>
            ) : (
              <>
                {/* Floor 3 West & East solid edge railings */}
                <RailingSegment x={-LANDING_INNER_X + 0.14} y={fy} z={0} lenX={0.12} lenZ={BALCONY_INNER_Z * 2} />
                <RailingSegment x={LANDING_INNER_X - 0.14} y={fy} z={0} lenX={0.12} lenZ={BALCONY_INNER_Z * 2} />
                {/* Floor 3 South void railings split cleanly around the West & East F3 Entry Decks */}
                <RailingSegment x={-30.0} y={fy} z={BALCONY_INNER_Z - 0.14} lenX={14.0} lenZ={0.12} />
                <RailingSegment x={0} y={fy} z={BALCONY_INNER_Z - 0.14} lenX={36.4} lenZ={0.12} />
                <RailingSegment x={30.0} y={fy} z={BALCONY_INNER_Z - 0.14} lenX={14.0} lenZ={0.12} />

                {/* Floor 3 Escalator Entry Decks (West & East) + Guardrails */}
                {F3_ENTRY_DECKS.map((deck) => {
                  const dw = deck.maxX - deck.minX;
                  const dd = deck.maxZ - deck.minZ;
                  const dcx = (deck.minX + deck.maxX) / 2;
                  const dcz = (deck.minZ + deck.maxZ) / 2;
                  const isWest = dcx < 0;
                  return (
                    <group key={deck.id}>
                      <mesh
                        position={[dcx, fy - 0.25, dcz]}
                        geometry={getBoxGeo(dw, 0.5, dd)}
                        material={MAT_SLAB_UNDERSIDE}
                      />
                      <mesh
                        rotation={[-Math.PI / 2, 0, 0]}
                        position={[dcx, fy + 0.008, dcz]}
                        geometry={getPlaneGeo(dw, dd)}
                        material={balconyEWMat}
                      />
                      {/* North guardrail of deck */}
                      <RailingSegment x={dcx} y={fy} z={deck.minZ + 0.14} lenX={dw} lenZ={0.12} />
                      {/* Inner-atrium side guardrail of deck */}
                      <RailingSegment
                        x={isWest ? deck.maxX - 0.14 : deck.minX + 0.14}
                        y={fy}
                        z={dcz}
                        lenX={0.12}
                        lenZ={dd}
                      />
                    </group>
                  );
                })}
              </>
            )}
          </group>
        );
      })}

      {/* 4 Side-by-Side Parallel Walkable Escalator Ramps (West & East: F1↔F2 and F2↔F3) */}
      {ESCALATOR_RAMPS.map((ramp) => (
        <EscalatorRampVisual
          key={ramp.id}
          ramp={ramp}
          treadMat={treadMat}
          activeFloor={activeFloor}
        />
      ))}

      {/* Store Divider Walls across all 3 floors */}
      {([1, 2, 3] as FloorNumber[]).map((fl) => {
        const cy = FLOOR_Y[fl] + STORE_WALL_HEIGHT / 2;
        return (
          <group key={`divs-${fl}`}>
            {[-27, -9, 9, 27].map((divX) => (
              <group key={`${fl}-${divX}`}>
                <mesh
                  position={[divX, cy, -(ATRIUM_HALF_Z + STORE_DEPTH / 2)]}
                  geometry={DIVIDER_GEO}
                  material={wallDivMat}
                />
                <mesh
                  position={[divX, cy, ATRIUM_HALF_Z + STORE_DEPTH / 2]}
                  geometry={DIVIDER_GEO}
                  material={wallDivMat}
                />
              </group>
            ))}
          </group>
        );
      })}

      {/* All 30 Color-Coded Stores (Exterior facades & glowing signs stay visible across all 3 floors!) */}
      {STORES.map((store) => {
        const fy = store.floorY;
        const zWall = store.side === 'north' ? -ATRIUM_HALF_Z : ATRIUM_HALF_Z;
        const sideSegW = (store.maxX - store.minX) / 2 - DOOR_HALF_WIDTH;
        const leftCenterX = store.minX + sideSegW / 2;
        const rightCenterX = store.maxX - sideSegW / 2;
        const isCleared = storeStates[store.id]?.cleared ?? false;
        const sideWallGeo = getBoxGeo(sideSegW, STORE_WALL_HEIGHT, WALL_THICKNESS);
        const wallTintMat = showBakedLighting
          ? getBakedWallMat(store.wallTint)
          : getLambertMat(store.wallTint);
        const accentMat = getLambertMat(store.accentColor);
        const showFloorOverlay = showBakedLighting && (!cullOffFloorInteriors || store.floor === activeFloor);

        return (
          <group key={store.id}>
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[store.centerX, fy + 0.008, store.centerZ]}
              geometry={STORE_FLOOR_GEO}
              material={getLambertMat(store.floorColor)}
            />
            {showFloorOverlay && (
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                position={[store.centerX, fy + 0.013, store.centerZ]}
                geometry={STORE_FLOOR_GEO}
                material={storeLightmapMat}
              />
            )}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[store.doorX, fy + 0.018, zWall]}
              geometry={THRESHOLD_GEO}
              material={getLambertMat(
                isCleared ? '#22C55E' : store.accentColor,
                isCleared ? '#16A34A' : store.accentColor,
                0.38
              )}
            />
            <mesh
              position={[leftCenterX, fy + STORE_WALL_HEIGHT / 2, zWall]}
              geometry={sideWallGeo}
              material={wallTintMat}
            />
            <mesh
              position={[rightCenterX, fy + STORE_WALL_HEIGHT / 2, zWall]}
              geometry={sideWallGeo}
              material={wallTintMat}
            />
            <mesh
              position={[store.doorX, fy + STORE_WALL_HEIGHT - 0.95, zWall]}
              geometry={LINTEL_GEO}
              material={accentMat}
            />
            <mesh
              position={[store.centerX, fy + STORE_WALL_HEIGHT + 0.18, zWall]}
              geometry={FASCIA_GEO}
              material={accentMat}
            />
            <StoreSign store={store} />
          </group>
        );
      })}

      {/* Store Interior Shelves & Rest Beds (culled on non-active floors in POTATO & BALANCED for 60+ FPS!) */}
      {([1, 2, 3] as FloorNumber[]).map((fl) => {
        if (cullOffFloorInteriors && fl !== activeFloor) return null;
        return (
          <group key={`shelves-f${fl}`}>
            {SHELVES_BY_FLOOR[fl].map((shelf) => (
              <ShelfVisual
                key={shelf.id}
                shelf={shelf}
                isLooted={!!lootedShelves[shelf.id]}
                isStoreCleared={!!storeStates[shelf.storeId]?.cleared}
                showPropShadows={showBakedLighting}
                propShadowMat={propShadowMat}
              />
            ))}
          </group>
        );
      })}

      {/* Floor 1 Central Atrium Planters & Benches (always visible from all 3 open balconies!) */}
      {ATRIUM_PROPS.map((prop) => {
        if (prop.kind === 'planter') {
          return (
            <group key={prop.id} position={[prop.x, 0, prop.z]}>
              <mesh
                visible={showBakedLighting}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, 0.015, 0]}
                scale={[prop.width + 1.35, prop.depth + 1.35, 1]}
                geometry={UNIT_PLANE_GEO}
                material={propShadowMat}
              />
              <mesh
                position={[0, 0.45, 0]}
                geometry={getBoxGeo(prop.width, 0.9, prop.depth)}
                material={wallOuterMat}
              />
              <mesh
                position={[0, 0.91, 0]}
                geometry={getBoxGeo(prop.width - 0.4, 0.08, prop.depth - 0.4)}
                material={MAT_SOIL}
              />
              <mesh position={[0, 2.0, 0]} geometry={TREE_TRUNK_GEO} material={MAT_TRUNK} />
              <mesh position={[0, 3.45, 0]} geometry={TREE_LEAF_LOW_GEO} material={MAT_LEAF_LOW} />
              <mesh position={[0, 4.35, 0]} geometry={TREE_LEAF_TOP_GEO} material={MAT_LEAF_TOP} />
            </group>
          );
        }

        return (
          <group key={prop.id} position={[prop.x, 0, prop.z]}>
            <mesh
              visible={showBakedLighting}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.015, 0]}
              scale={[prop.width + 1.0, prop.depth + 0.9, 1]}
              geometry={UNIT_PLANE_GEO}
              material={propShadowMat}
            />
            <mesh position={[-1.2, 0.25, 0]} geometry={BENCH_LEG_GEO} material={MAT_BEAM} />
            <mesh position={[1.2, 0.25, 0]} geometry={BENCH_LEG_GEO} material={MAT_BEAM} />
            <mesh
              position={[0, 0.54, 0]}
              geometry={getBoxGeo(prop.width, 0.14, prop.depth)}
              material={MAT_BENCH_SEAT}
            />
          </group>
        );
      })}
    </group>
  );
});
