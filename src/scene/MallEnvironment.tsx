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
import { WORLD_TELEMETRY } from './worldTelemetry';
import {
  getBasicMat,
  getBoxGeo,
  getLambertMat,
  getOctGeo,
  getPlaneGeo,
  UNIT_BOX_GEO,
  UNIT_PLANE_GEO,
} from '../meshes/sharedAssets';
import {
  getAdditiveGlowTexture,
  getAtriumLightmapMat,
  getGrimeStoreFloorMat,
  getGrimeWallMat,
  getMallFloorGrimeTextures,
  getSkylightShaftTexture,
  getStaticPropShadowMat,
  getStoreLightmapMat,
} from '../meshes/bakedLighting';

// Shared static geometries across all 30 stores & 3 floors
const SIGN_BOX_GEO = getBoxGeo(10.6, 2.05, 0.22);
const SIGN_FACE_GEO = getPlaneGeo(10.2, 1.85);
const RAMP_SIGN_BOX_GEO = getBoxGeo(3.6, 1.05, 0.16);
const RAMP_SIGN_FACE_GEO = getPlaneGeo(3.4, 0.9);
const EXIT_SIGN_BOX_GEO = getBoxGeo(1.72, 0.62, 0.18);
const EXIT_SIGN_FACE_GEO = getPlaneGeo(1.56, 0.48);
const ACCENT_TUBE_GEO = getBoxGeo(4.8, 0.14, 0.16);
const SKYLIGHT_SHAFT_GEO = getPlaneGeo(7.6, ATRIUM_HEIGHT - 0.6);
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

// Desaturated abandoned-mall structural palette (Division 2 / Alan Wake 2 mood, balanced for daytime clarity)
const MAT_SIGN_HOUSING = getLambertMat('#0D121A');
const MAT_BEAM = getLambertMat('#242D3C');
const MAT_SLAB_UNDERSIDE = getLambertMat('#4E5A6B');
const MAT_SLAB_TRIM = getLambertMat('#2E3A4B');
const MAT_RAIL_TOP = getLambertMat('#5F6E82');
const MAT_RAIL_POST = getLambertMat('#242F3F');
const MAT_RAIL_GLASS = getBasicMat('#729BB8', 0.17, true, false);
const MAT_SHELF_BASE = getLambertMat('#727E8E');
const MAT_INSTANCE_TINT = new THREE.MeshLambertMaterial({ color: '#FFFFFF' });
const MAT_WEAPON_CRATE_TINT = new THREE.MeshLambertMaterial({
  color: '#FFFFFF',
  emissive: '#334155',
  emissiveIntensity: 0.45,
});
const MAT_THRESHOLD_TINT = new THREE.MeshLambertMaterial({
  color: '#FFFFFF',
  emissive: '#1E293B',
  emissiveIntensity: 0.5,
});
const MAT_BED_FRAME = getLambertMat('#54331E');
const MAT_MATTRESS = getLambertMat('#A6B0BC');
const MAT_PILLOW = getLambertMat('#8D98A6');
const MAT_HEADBOARD = getLambertMat('#46245C');
const MAT_BED_CLEARED = getLambertMat('#8B5CF6', '#7C3AED', 0.42);
const MAT_BED_LOCKED = getLambertMat('#4A5463');
const MAT_LOOT_GEM = getLambertMat('#FACC15', '#F59E0B', 1.65);
const MAT_LOOT_GREEN = getLambertMat('#22C55E', '#16A34A', 0.55);
const MAT_LOOT_BLUE = getLambertMat('#38BDF8', '#0284C7', 0.55);
const MAT_SOIL = getLambertMat('#3A2B1F');
const MAT_TRUNK = getLambertMat('#523822');
const MAT_LEAF_LOW = getLambertMat('#265433');
const MAT_LEAF_TOP = getLambertMat('#326A40');
const MAT_BENCH_SEAT = getLambertMat('#704D30');
const MAT_RAMP_BODY = getLambertMat('#283241');
const MAT_RAMP_TRIM = getLambertMat('#307B9A', '#0E7490', 0.35);
const MAT_LAMP_DAY = getLambertMat('#A3BBD4', '#BBD6F2', 0.78);
const MAT_LAMP_NIGHT = getLambertMat('#EF4444', '#DC2626', 2.4);
const MAT_CEILING_STRIP_DAY = getLambertMat('#C6DCF2', '#DCEEFF', 1.18);
const MAT_CEILING_STRIP_NIGHT = getLambertMat('#451219', '#991B1B', 0.95);
const MAT_CEILING_STRIP_OUTAGE = getLambertMat('#11141B', '#2A080C', 0.15);

const ESCALATOR_BEACON_SHAFT_GEO = new THREE.CylinderGeometry(0.45, 0.78, 4.4, 12, 1, true);
const ESCALATOR_BEACON_RING_GEO = new THREE.RingGeometry(0.68, 0.96, 20);
const MAT_ESCALATOR_BEACON_SHAFT = new THREE.MeshBasicMaterial({
  color: '#10B981',
  transparent: true,
  opacity: 0.13,
  side: THREE.DoubleSide,
  depthWrite: false,
});
const MAT_ESCALATOR_BEACON_RING = new THREE.MeshBasicMaterial({
  color: '#34D399',
  transparent: true,
  opacity: 0.44,
  side: THREE.DoubleSide,
  depthWrite: false,
});

const CEILING_PANEL_XS = [-36, -24, -12, 0, 12, 24, 36];
const EMERGENCY_LAMP_XS = [-30, -10, 10, 30];
const BEAM_XS = [-36, -18, 0, 18, 36];
const SKYLIGHT_XS_NORMAL = [-36, -18, 0, 18, 36];
const SKYLIGHT_XS_BALANCED = [-24, 0, 24];

interface ExitBeaconDef {
  id: string;
  pos: [number, number, number];
  rotY: number;
  seed: number;
  flicker: boolean;
}

const EXIT_BEACONS: ExitBeaconDef[] = [
  { id: 'exit-f1-w', pos: [-MALL_HALF_W + 0.55, FLOOR_Y[1] + 4.3, 0], rotY: Math.PI / 2, seed: 1.7, flicker: true },
  { id: 'exit-f1-e', pos: [MALL_HALF_W - 0.55, FLOOR_Y[1] + 4.3, 0], rotY: -Math.PI / 2, seed: 3.1, flicker: false },
  { id: 'exit-f2-w', pos: [-MALL_HALF_W + 0.55, FLOOR_Y[2] + 4.3, 0], rotY: Math.PI / 2, seed: 4.9, flicker: false },
  { id: 'exit-f2-e', pos: [MALL_HALF_W - 0.55, FLOOR_Y[2] + 4.3, 0], rotY: -Math.PI / 2, seed: 6.4, flicker: true },
  { id: 'exit-f3-w', pos: [-MALL_HALF_W + 0.55, FLOOR_Y[3] + 4.3, 0], rotY: Math.PI / 2, seed: 8.2, flicker: true },
  { id: 'exit-f1-n', pos: [0, FLOOR_Y[1] + 5.75, -ATRIUM_HALF_Z + 0.46], rotY: 0, seed: 10.5, flicker: false },
  { id: 'exit-f2-s', pos: [-18, FLOOR_Y[2] + 5.75, ATRIUM_HALF_Z - 0.46], rotY: Math.PI, seed: 12.1, flicker: true },
  { id: 'exit-f3-n', pos: [18, FLOOR_Y[3] + 5.75, -ATRIUM_HALF_Z + 0.46], rotY: 0, seed: 14.8, flicker: true },
];

interface StoreAccentDef {
  id: string;
  pos: [number, number, number];
  color: string;
  seed: number;
}

// Flickering warm amber & deep crimson storefront neon accent strips across 3 floors
const STOREFRONT_ACCENTS: StoreAccentDef[] = [
  { id: 'acc-f1-n1', pos: [-36, FLOOR_Y[1] + 4.2, -ATRIUM_HALF_Z + 0.5], color: '#F59E0B', seed: 2.3 },
  { id: 'acc-f1-s1', pos: [18, FLOOR_Y[1] + 4.2, ATRIUM_HALF_Z - 0.5], color: '#FB923C', seed: 5.7 },
  { id: 'acc-f1-n2', pos: [36, FLOOR_Y[1] + 4.2, -ATRIUM_HALF_Z + 0.5], color: '#EF4444', seed: 9.1 },
  { id: 'acc-f2-n1', pos: [-18, FLOOR_Y[2] + 4.2, -ATRIUM_HALF_Z + 0.5], color: '#F59E0B', seed: 11.4 },
  { id: 'acc-f2-s1', pos: [36, FLOOR_Y[2] + 4.2, ATRIUM_HALF_Z - 0.5], color: '#EA580C', seed: 15.6 },
  { id: 'acc-f3-s1', pos: [-36, FLOOR_Y[3] + 4.2, ATRIUM_HALF_Z - 0.5], color: '#EF4444', seed: 19.2 },
];

// Unified candidate pool for dynamic proximity-pooled non-shadow PointLights (max 4 active fixtures)
interface FixtureLightCandidate {
  id: string;
  kind: 'emergency' | 'accent' | 'exit';
  pos: [number, number, number];
  color: THREE.Color;
  distance: number;
  decay: number;
  seed: number;
}

const FIXTURE_LIGHT_CANDIDATES: FixtureLightCandidate[] = [
  // Overhead emergency beacons (active at Night & Outage)
  { id: 'em-w', kind: 'emergency', pos: [-24, ATRIUM_HEIGHT - 2.2, 0], color: new THREE.Color('#EF4444'), distance: 52, decay: 1.45, seed: 1.1 },
  { id: 'em-c', kind: 'emergency', pos: [0, ATRIUM_HEIGHT - 2.2, 0], color: new THREE.Color('#EF4444'), distance: 52, decay: 1.45, seed: 3.7 },
  { id: 'em-e', kind: 'emergency', pos: [24, ATRIUM_HEIGHT - 2.2, 0], color: new THREE.Color('#EF4444'), distance: 52, decay: 1.45, seed: 6.3 },
  // Storefront neon accent pools (offset 1.6m into corridor for clean wash)
  ...STOREFRONT_ACCENTS.map((acc) => ({
    id: `pl-${acc.id}`,
    kind: 'accent' as const,
    pos: [acc.pos[0], acc.pos[1] + 0.2, acc.pos[2] < 0 ? acc.pos[2] + 1.6 : acc.pos[2] - 1.6] as [number, number, number],
    color: new THREE.Color(acc.color),
    distance: 19,
    decay: 1.85,
    seed: acc.seed,
  })),
  // Key EXIT corridor washes
  { id: 'pl-exit-f1-n', kind: 'exit', pos: [0, FLOOR_Y[1] + 5.2, -ATRIUM_HALF_Z + 1.8], color: new THREE.Color('#FF3B47'), distance: 14, decay: 1.9, seed: 10.5 },
  { id: 'pl-exit-f2-s', kind: 'exit', pos: [-18, FLOOR_Y[2] + 5.2, ATRIUM_HALF_Z - 1.8], color: new THREE.Color('#FF3B47'), distance: 14, decay: 1.9, seed: 12.1 },
  { id: 'pl-exit-f3-n', kind: 'exit', pos: [18, FLOOR_Y[3] + 5.2, -ATRIUM_HALF_Z + 1.8], color: new THREE.Color('#FF3B47'), distance: 14, decay: 1.9, seed: 14.8 },
];

const POOLED_FIXTURE_SLOTS = [0, 1] as const;
const POOLED_ALLY_LIGHT_SLOTS = [0] as const;

// Module-level sign texture & material caches (never recreated on re-render!)
const signTexCache = new Map<string, THREE.CanvasTexture>();
const signMatCache = new Map<string, THREE.MeshBasicMaterial>();
let _exitSignTex: THREE.CanvasTexture | null = null;
const _desatStoreMatCache = new Map<string, THREE.MeshLambertMaterial>();

function desaturateColor(hex: string, satScale = 0.58, lightScale = 0.76): THREE.Color {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s * satScale, Math.min(0.62, hsl.l * lightScale));
  return c;
}

function getDesaturatedLambertMat(hex: string, satScale = 0.58, lightScale = 0.76): THREE.MeshLambertMaterial {
  const key = `${hex}|${satScale}|${lightScale}`;
  let mat = _desatStoreMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({ color: desaturateColor(hex, satScale, lightScale) });
    _desatStoreMatCache.set(key, mat);
  }
  return mat;
}

function getExitSignTexture(): THREE.CanvasTexture {
  if (_exitSignTex) return _exitSignTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#180508';
  ctx.fillRect(0, 0, 256, 80);

  const grad = ctx.createRadialGradient(128, 40, 8, 128, 40, 120);
  grad.addColorStop(0, '#7F1D1D');
  grad.addColorStop(0.75, '#450A0A');
  grad.addColorStop(1, '#260609');
  ctx.fillStyle = grad;
  ctx.fillRect(6, 6, 244, 68);

  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 244, 68);

  ctx.fillStyle = '#FF4D5A';
  ctx.font = '900 48px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#FF1E2D';
  ctx.shadowBlur = 12;
  ctx.fillText('EXIT', 128, 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _exitSignTex = tex;
  return tex;
}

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

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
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

function createTiledTextureVariant(
  source: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  isLinear: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(source.image as HTMLCanvasElement);
  tex.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createEscalatorTreadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2A3443';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#3D4A5E';
    ctx.fillRect(16, y, 224, 9);
    ctx.fillStyle = '#18202B';
    ctx.fillRect(16, y + 9, 224, 3);
  }
  ctx.fillStyle = '#C69529';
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

  ctx.fillStyle = '#090D14';
  ctx.fillRect(0, 0, 512, 144);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 134, 512, 10);
  ctx.fillRect(0, 0, 10, 144);
  ctx.fillRect(502, 0, 10, 144);

  const grime = ctx.createLinearGradient(0, 0, 0, 144);
  grime.addColorStop(0, 'rgba(0, 0, 0, 0.32)');
  grime.addColorStop(0.5, 'rgba(0, 0, 0, 0.04)');
  grime.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
  ctx.fillStyle = grime;
  ctx.fillRect(10, 10, 492, 124);

  ctx.fillStyle = '#E2E8F0';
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

function getCachedSignMaterial(title: string, subtitle: string, accentHex: string): THREE.MeshBasicMaterial {
  const key = `${title}|${subtitle}|${accentHex}`;
  let mat = signMatCache.get(key);
  if (!mat) {
    const tex = getSignTexture(title, subtitle, accentHex);
    mat = new THREE.MeshBasicMaterial({ map: tex, color: '#D4DEE9' });
    signMatCache.set(key, mat);
  }
  return mat;
}

// Reusable transform descriptor for batched static InstancedMesh rendering
interface StaticInstanceDef {
  pos: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
  color?: THREE.Color;
}

const _instDummy = new THREE.Object3D();

const StaticInstancedBatch = memo(function StaticInstancedBatch({
  geometry,
  material,
  instances,
  visible = true,
  receiveShadow = false,
  castShadow = false,
  frustumCulled = false,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  instances: StaticInstanceDef[];
  visible?: boolean;
  receiveShadow?: boolean;
  castShadow?: boolean;
  frustumCulled?: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    let hasColors = false;
    for (let i = 0; i < instances.length; i++) {
      const def = instances[i];
      _instDummy.position.set(def.pos[0], def.pos[1], def.pos[2]);
      if (def.rot) {
        _instDummy.rotation.set(def.rot[0], def.rot[1], def.rot[2]);
      } else {
        _instDummy.rotation.set(0, 0, 0);
      }
      if (def.scale) {
        _instDummy.scale.set(def.scale[0], def.scale[1], def.scale[2]);
      } else {
        _instDummy.scale.set(1, 1, 1);
      }
      _instDummy.updateMatrix();
      mesh.setMatrixAt(i, _instDummy.matrix);
      if (def.color) {
        mesh.setColorAt(i, def.color);
        hasColors = true;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (hasColors && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
  }, [instances]);

  if (instances.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, instances.length]}
      visible={visible}
      receiveShadow={receiveShadow}
      castShadow={castShadow}
      frustumCulled={frustumCulled}
    />
  );
});

// Precomputed static railing transforms across Floor 2 & Floor 3 (42 meshes -> 3 InstancedMeshes!)
interface RailingSpec {
  x: number;
  y: number;
  z: number;
  lenX: number;
  lenZ: number;
}

const ALL_RAILING_SPECS: RailingSpec[] = (() => {
  const list: RailingSpec[] = [];
  for (const fl of [2, 3] as const) {
    const fy = FLOOR_Y[fl];
    list.push({ x: 0, y: fy, z: -BALCONY_INNER_Z + 0.14, lenX: LANDING_INNER_X * 2, lenZ: 0.12 });
    if (fl === 2) {
      list.push({ x: 0, y: fy, z: BALCONY_INNER_Z - 0.14, lenX: LANDING_INNER_X * 2, lenZ: 0.12 });
      list.push({ x: -LANDING_INNER_X + 0.14, y: fy, z: 0, lenX: 0.12, lenZ: 4.0 });
      list.push({ x: LANDING_INNER_X - 0.14, y: fy, z: 0, lenX: 0.12, lenZ: 4.0 });
    } else {
      list.push({ x: -LANDING_INNER_X + 0.14, y: fy, z: 0, lenX: 0.12, lenZ: BALCONY_INNER_Z * 2 });
      list.push({ x: LANDING_INNER_X - 0.14, y: fy, z: 0, lenX: 0.12, lenZ: BALCONY_INNER_Z * 2 });
      list.push({ x: -30.0, y: fy, z: BALCONY_INNER_Z - 0.14, lenX: 14.0, lenZ: 0.12 });
      list.push({ x: 0, y: fy, z: BALCONY_INNER_Z - 0.14, lenX: 36.4, lenZ: 0.12 });
      list.push({ x: 30.0, y: fy, z: BALCONY_INNER_Z - 0.14, lenX: 14.0, lenZ: 0.12 });
      for (const deck of F3_ENTRY_DECKS) {
        const dw = deck.maxX - deck.minX;
        const dd = deck.maxZ - deck.minZ;
        const dcx = (deck.minX + deck.maxX) / 2;
        const dcz = (deck.minZ + deck.maxZ) / 2;
        const isWest = dcx < 0;
        list.push({ x: dcx, y: fy, z: deck.minZ + 0.14, lenX: dw, lenZ: 0.12 });
        list.push({ x: isWest ? deck.maxX - 0.14 : deck.minX + 0.14, y: fy, z: dcz, lenX: 0.12, lenZ: dd });
      }
    }
  }
  return list;
})();

const RAILING_BASE_INSTANCES: StaticInstanceDef[] = ALL_RAILING_SPECS.map((r) => {
  const isX = r.lenX >= r.lenZ;
  return {
    pos: [r.x, r.y + 0.08, r.z],
    scale: [isX ? r.lenX + 0.08 : 0.22, 0.16, isX ? 0.22 : r.lenZ + 0.08],
  };
});

const RAILING_GLASS_INSTANCES: StaticInstanceDef[] = ALL_RAILING_SPECS.map((r) => {
  const isX = r.lenX >= r.lenZ;
  return {
    pos: [r.x, r.y + 0.62, r.z],
    scale: [isX ? r.lenX : 0.08, 0.96, isX ? 0.08 : r.lenZ],
  };
});

const RAILING_TOP_INSTANCES: StaticInstanceDef[] = ALL_RAILING_SPECS.map((r) => {
  const isX = r.lenX >= r.lenZ;
  return {
    pos: [r.x, r.y + 1.14, r.z],
    scale: [isX ? r.lenX + 0.08 : 0.18, 0.12, isX ? 0.18 : r.lenZ + 0.08],
  };
});

// Precomputed static ceiling, divider, storefront accent, sign housing & atrium prop batches
const CEILING_PANEL_INSTANCES: StaticInstanceDef[] = CEILING_PANEL_XS.map((cx) => ({
  pos: [cx, ATRIUM_HEIGHT - 0.36, 0],
}));

const EMERGENCY_LAMP_INSTANCES: StaticInstanceDef[] = EMERGENCY_LAMP_XS.map((lx) => ({
  pos: [lx, ATRIUM_HEIGHT - 1.0, 0],
}));

const BEAM_INSTANCES: StaticInstanceDef[] = BEAM_XS.map((bx) => ({
  pos: [bx, ATRIUM_HEIGHT, 0],
}));

const DIVIDER_WALL_INSTANCES: StaticInstanceDef[] = (() => {
  const list: StaticInstanceDef[] = [];
  for (const fl of [1, 2, 3] as FloorNumber[]) {
    const cy = FLOOR_Y[fl] + STORE_WALL_HEIGHT / 2;
    for (const divX of [-27, -9, 9, 27]) {
      list.push({ pos: [divX, cy, -(ATRIUM_HALF_Z + STORE_DEPTH / 2)] });
      list.push({ pos: [divX, cy, ATRIUM_HALF_Z + STORE_DEPTH / 2] });
    }
  }
  return list;
})();

const STORE_LINTEL_INSTANCES: StaticInstanceDef[] = STORES.map((store) => ({
  pos: [
    store.doorX,
    store.floorY + STORE_WALL_HEIGHT - 0.95,
    store.side === 'north' ? -ATRIUM_HALF_Z : ATRIUM_HALF_Z,
  ],
  color: desaturateColor(store.accentColor, 0.65, 0.72),
}));

const STORE_FASCIA_INSTANCES: StaticInstanceDef[] = STORES.map((store) => ({
  pos: [
    store.centerX,
    store.floorY + STORE_WALL_HEIGHT + 0.18,
    store.side === 'north' ? -ATRIUM_HALF_Z : ATRIUM_HALF_Z,
  ],
  color: desaturateColor(store.accentColor, 0.65, 0.72),
}));

const STORE_SIGN_HOUSING_INSTANCES: StaticInstanceDef[] = STORES.map((store) => ({
  pos: [
    store.centerX,
    store.floorY + STORE_WALL_HEIGHT - 0.85,
    store.side === 'north' ? -ATRIUM_HALF_Z + 0.42 : ATRIUM_HALF_Z - 0.42,
  ],
  rot: [0, store.side === 'north' ? 0 : Math.PI, 0],
}));

const STORE_LIGHTMAP_BY_FLOOR: Record<FloorNumber, StaticInstanceDef[]> = {
  1: [],
  2: [],
  3: [],
};
for (const store of STORES) {
  STORE_LIGHTMAP_BY_FLOOR[store.floor].push({
    pos: [store.centerX, store.floorY + 0.013, store.centerZ],
    rot: [-Math.PI / 2, 0, 0],
  });
}

// Precomputed Atrium Floor 1 Planters & Benches batches
const ATRIUM_PROP_SHADOW_INSTANCES: StaticInstanceDef[] = ATRIUM_PROPS.map((prop) => ({
  pos: [prop.x, 0.015, prop.z],
  rot: [-Math.PI / 2, 0, 0],
  scale:
    prop.kind === 'planter'
      ? [prop.width + 1.35, prop.depth + 1.35, 1]
      : [prop.width + 1.0, prop.depth + 0.9, 1],
}));

const PLANTER_PROPS = ATRIUM_PROPS.filter((p) => p.kind === 'planter');
const BENCH_PROPS = ATRIUM_PROPS.filter((p) => p.kind === 'bench');

const PLANTER_BOX_INSTANCES: StaticInstanceDef[] = PLANTER_PROPS.map((p) => ({
  pos: [p.x, 0.45, p.z],
  scale: [p.width, 0.9, p.depth],
}));
const PLANTER_SOIL_INSTANCES: StaticInstanceDef[] = PLANTER_PROPS.map((p) => ({
  pos: [p.x, 0.91, p.z],
  scale: [p.width - 0.4, 0.08, p.depth - 0.4],
}));
const PLANTER_TRUNK_INSTANCES: StaticInstanceDef[] = PLANTER_PROPS.map((p) => ({
  pos: [p.x, 2.0, p.z],
}));
const PLANTER_LEAF_LOW_INSTANCES: StaticInstanceDef[] = PLANTER_PROPS.map((p) => ({
  pos: [p.x, 3.45, p.z],
}));
const PLANTER_LEAF_TOP_INSTANCES: StaticInstanceDef[] = PLANTER_PROPS.map((p) => ({
  pos: [p.x, 4.35, p.z],
}));
const BENCH_LEG_INSTANCES: StaticInstanceDef[] = BENCH_PROPS.flatMap((p) => [
  { pos: [p.x - 1.2, 0.25, p.z] },
  { pos: [p.x + 1.2, 0.25, p.z] },
]);
const BENCH_SEAT_INSTANCES: StaticInstanceDef[] = BENCH_PROPS.map((p) => ({
  pos: [p.x, 0.54, p.z],
  scale: [p.width, 0.14, p.depth],
}));

const StoreSignFace = memo(function StoreSignFace({ store }: { store: StoreDef }) {
  const mat = useMemo(() => {
    const sub = store.hasBeds
      ? `F${store.floor} · T${store.guardianTier} · ${store.guardianDamage} DMG · BEDS`
      : store.isMedical
        ? `F${store.floor} · T${store.guardianTier} · ${store.guardianDamage} DMG · MED`
        : `F${store.floor} · TIER ${store.guardianTier} · ${store.guardianDamage} DMG`;
    return getCachedSignMaterial(store.name, sub, store.accentColor);
  }, [store]);

  const zPos = store.side === 'north' ? -ATRIUM_HALF_Z + 0.55 : ATRIUM_HALF_Z - 0.55;
  const rotY = store.side === 'north' ? 0 : Math.PI;

  return (
    <mesh
      position={[store.centerX, store.floorY + STORE_WALL_HEIGHT - 0.85, zPos]}
      rotation={[0, rotY, 0]}
      geometry={SIGN_FACE_GEO}
      material={mat}
    />
  );
});

const EscalatorRampVisual = memo(function EscalatorRampVisual({
  ramp,
  treadMat,
  activeFloor,
  enableShadows,
}: {
  ramp: EscalatorRamp;
  treadMat: THREE.MeshLambertMaterial;
  activeFloor: FloorNumber;
  enableShadows: boolean;
}) {
  const dx = ramp.highX - ramp.lowX;
  const dy = ramp.highY - ramp.lowY;
  const horizLen = Math.abs(dx);
  const slopeLen = Math.hypot(horizLen, dy);
  const midX = (ramp.lowX + ramp.highX) * 0.5;
  const midY = (ramp.lowY + ramp.highY) * 0.5;
  const width = ramp.maxZ - ramp.minZ;
  const slopeAngle = Math.atan2(dy, horizLen);
  const dirSign = Math.sign(dx);

  const deckGeo = getBoxGeo(slopeLen + 0.3, 0.42, width);
  const treadGeo = getPlaneGeo(width - 0.12, slopeLen + 0.25);
  const railGeo = getBoxGeo(slopeLen + 0.3, 1.05, 0.18);
  const trimGeo = getBoxGeo(slopeLen + 0.3, 0.12, 0.22);

  const lowBannerMat = useMemo(
    () =>
      getCachedSignMaterial(
        `UP TO F${ramp.toFloor}`,
        `FLOOR ${ramp.fromFloor} → FLOOR ${ramp.toFloor}`,
        ramp.toFloor === 3 ? '#38BDF8' : '#34D399'
      ),
    [ramp.fromFloor, ramp.toFloor]
  );
  const highBannerMat = useMemo(
    () =>
      getCachedSignMaterial(
        `DOWN TO F${ramp.fromFloor}`,
        `FLOOR ${ramp.toFloor} → FLOOR ${ramp.fromFloor}`,
        '#FACC15'
      ),
    [ramp.fromFloor, ramp.toFloor]
  );

  const lowSignRotY = dirSign > 0 ? -Math.PI / 2 : Math.PI / 2;
  const highSignRotY = dirSign > 0 ? Math.PI / 2 : -Math.PI / 2;

  return (
    <group>
      <group
        position={[midX, midY - 0.22, ramp.zCenter]}
        rotation={[0, 0, dirSign > 0 ? slopeAngle : -slopeAngle]}
      >
        <mesh geometry={deckGeo} material={MAT_RAMP_BODY} receiveShadow={enableShadows} />
        <mesh
          position={[0, 0.22, 0]}
          rotation={[-Math.PI / 2, 0, Math.PI / 2]}
          geometry={treadGeo}
          material={treadMat}
          receiveShadow={enableShadows}
        />
        <mesh position={[0, 0.72, -width / 2 + 0.08]} geometry={railGeo} material={MAT_RAIL_GLASS} />
        <mesh position={[0, 0.72, width / 2 - 0.08]} geometry={railGeo} material={MAT_RAIL_GLASS} />
        <mesh position={[0, 1.26, -width / 2 + 0.08]} geometry={trimGeo} material={MAT_RAMP_TRIM} />
        <mesh position={[0, 1.26, width / 2 - 0.08]} geometry={trimGeo} material={MAT_RAMP_TRIM} />
      </group>

      <group position={[ramp.lowX, ramp.lowY + 3.4, ramp.zCenter]} rotation={[0, lowSignRotY, 0]}>
        <mesh geometry={RAMP_SIGN_BOX_GEO} material={MAT_SIGN_HOUSING} />
        <mesh position={[0, 0, 0.1]} geometry={RAMP_SIGN_FACE_GEO} material={lowBannerMat} />
      </group>

      <group position={[ramp.highX, ramp.highY + 3.4, ramp.zCenter]} rotation={[0, highSignRotY, 0]}>
        <mesh geometry={RAMP_SIGN_BOX_GEO} material={MAT_SIGN_HOUSING} />
        <mesh position={[0, 0, 0.1]} geometry={RAMP_SIGN_FACE_GEO} material={highBannerMat} />
      </group>

      {ramp.fromFloor === activeFloor && (
        <group position={[ramp.lowX, ramp.lowY, ramp.zCenter]}>
          <mesh position={[0, 2.25, 0]} geometry={ESCALATOR_BEACON_SHAFT_GEO} material={MAT_ESCALATOR_BEACON_SHAFT} />
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={ESCALATOR_BEACON_RING_GEO} material={MAT_ESCALATOR_BEACON_RING} />
        </group>
      )}
      {ramp.toFloor === activeFloor && (
        <group position={[ramp.highX, ramp.highY, ramp.zCenter]}>
          <mesh position={[0, 2.25, 0]} geometry={ESCALATOR_BEACON_SHAFT_GEO} material={MAT_ESCALATOR_BEACON_SHAFT} />
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={ESCALATOR_BEACON_RING_GEO} material={MAT_ESCALATOR_BEACON_RING} />
        </group>
      )}
    </group>
  );
});

const RestBedVisual = memo(function RestBedVisual({
  shelf,
  isStoreCleared,
  showPropShadows,
  propShadowMat,
  enableShadows,
}: {
  shelf: ShelfSpot;
  isStoreCleared: boolean;
  showPropShadows: boolean;
  propShadowMat: THREE.MeshBasicMaterial;
  enableShadows: boolean;
}) {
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
      <mesh position={[0, 0.28, 0]} geometry={getBoxGeo(shelf.width, 0.45, shelf.depth)} material={MAT_BED_FRAME} receiveShadow={enableShadows} />
      <mesh position={[0, 0.62, 0]} geometry={getBoxGeo(shelf.width - 0.16, 0.32, shelf.depth - 0.16)} material={MAT_MATTRESS} receiveShadow={enableShadows} />
      <mesh position={[0, 0.68, 0.45]} geometry={getBoxGeo(shelf.width - 0.1, 0.26, shelf.depth * 0.62)} material={isStoreCleared ? MAT_BED_CLEARED : MAT_BED_LOCKED} />
      <mesh position={[-0.52, 0.86, -shelf.depth / 2 + 0.55]} geometry={PILLOW_GEO} material={MAT_PILLOW} />
      <mesh position={[0.52, 0.86, -shelf.depth / 2 + 0.55]} geometry={PILLOW_GEO} material={MAT_PILLOW} />
      <mesh position={[0, 0.85, -shelf.depth / 2 + 0.1]} geometry={getBoxGeo(shelf.width, 1.1, 0.18)} material={MAT_HEADBOARD} />
    </group>
  );
});

/**
 * Per-floor InstancedMesh batch for all non-bed store shelves and loot props.
 * Collapses ~180 individual shelf & crate meshes per floor into just 7 draw calls!
 */
const FloorShelvesInstanced = memo(function FloorShelvesInstanced({
  floor,
  lootedShelves,
  storeStates,
  showPropShadows,
  propShadowMat,
  enableShadows,
}: {
  floor: FloorNumber;
  lootedShelves: Record<string, boolean>;
  storeStates: Record<string, { cleared: boolean }>;
  showPropShadows: boolean;
  propShadowMat: THREE.MeshBasicMaterial;
  enableShadows: boolean;
}) {
  const { regularShelves, bedShelves, weaponShelves, supplyShelves, shadowInst, baseInst, trimInst } =
    useMemo(() => {
      const all = SHELVES_BY_FLOOR[floor];
      const reg: ShelfSpot[] = [];
      const beds: ShelfSpot[] = [];
      const weap: ShelfSpot[] = [];
      const supp: ShelfSpot[] = [];

      for (const s of all) {
        if (s.lootType === 'bed') {
          beds.push(s);
        } else {
          reg.push(s);
          if (s.lootType === 'weapon') weap.push(s);
          else supp.push(s);
        }
      }

      const shadows: StaticInstanceDef[] = reg.map((s) => ({
        pos: [s.x, s.y + 0.015, s.z],
        rot: [-Math.PI / 2, 0, 0],
        scale: [s.width + 1.15, s.depth + 1.15, 1],
      }));
      const bases: StaticInstanceDef[] = reg.map((s) => ({
        pos: [s.x, s.y + s.height / 2, s.z],
        scale: [s.width, s.height, s.depth],
      }));
      const trims: StaticInstanceDef[] = reg.map((s) => ({
        pos: [s.x, s.y + s.height + 0.06, s.z],
        scale: [s.width + 0.08, 0.12, s.depth + 0.08],
        color: desaturateColor(s.color, 0.65, 0.8),
      }));

      return {
        regularShelves: reg,
        bedShelves: beds,
        weaponShelves: weap,
        supplyShelves: supp,
        shadowInst: shadows,
        baseInst: bases,
        trimInst: trims,
      };
    }, [floor]);

  const weapCrateRef = useRef<THREE.InstancedMesh>(null);
  const weapGemRef = useRef<THREE.InstancedMesh>(null);
  const greenBoxRef = useRef<THREE.InstancedMesh>(null);
  const blueBoxRef = useRef<THREE.InstancedMesh>(null);

  // Update looted/unlooted crate matrices cleanly (zero-scale hides looted items in-place)
  useEffect(() => {
    const crateMesh = weapCrateRef.current;
    const gemMesh = weapGemRef.current;
    if (crateMesh && gemMesh) {
      for (let i = 0; i < weaponShelves.length; i++) {
        const s = weaponShelves[i];
        const looted = !!lootedShelves[s.id];
        if (looted) {
          _instDummy.position.set(s.x, s.y - 10, s.z);
          _instDummy.rotation.set(0, 0, 0);
          _instDummy.scale.set(0, 0, 0);
          _instDummy.updateMatrix();
          crateMesh.setMatrixAt(i, _instDummy.matrix);
          gemMesh.setMatrixAt(i, _instDummy.matrix);
        } else {
          _instDummy.position.set(s.x, s.y + s.height + 0.34, s.z);
          _instDummy.rotation.set(0, 0, 0);
          _instDummy.scale.set(
            Math.min(1.1, s.width * 0.7),
            0.36,
            Math.min(1.6, s.depth * 0.48)
          );
          _instDummy.updateMatrix();
          crateMesh.setMatrixAt(i, _instDummy.matrix);

          const accent = s.weaponId ? WEAPONS[s.weaponId].accentColor : s.color;
          crateMesh.setColorAt(i, new THREE.Color(accent));

          _instDummy.position.set(s.x, s.y + s.height + 0.68, s.z);
          _instDummy.rotation.set(0, Math.PI / 4, 0);
          _instDummy.scale.set(1, 1, 1);
          _instDummy.updateMatrix();
          gemMesh.setMatrixAt(i, _instDummy.matrix);
        }
      }
      crateMesh.instanceMatrix.needsUpdate = true;
      if (crateMesh.instanceColor) crateMesh.instanceColor.needsUpdate = true;
      gemMesh.instanceMatrix.needsUpdate = true;
      crateMesh.updateMatrix();
      crateMesh.matrixAutoUpdate = false;
      gemMesh.updateMatrix();
      gemMesh.matrixAutoUpdate = false;
    }

    const greenMesh = greenBoxRef.current;
    const blueMesh = blueBoxRef.current;
    if (greenMesh && blueMesh) {
      for (let i = 0; i < supplyShelves.length; i++) {
        const s = supplyShelves[i];
        const looted = !!lootedShelves[s.id];
        if (looted) {
          _instDummy.position.set(s.x, s.y - 10, s.z);
          _instDummy.rotation.set(0, 0, 0);
          _instDummy.scale.set(0, 0, 0);
          _instDummy.updateMatrix();
          greenMesh.setMatrixAt(i, _instDummy.matrix);
          blueMesh.setMatrixAt(i, _instDummy.matrix);
        } else {
          _instDummy.position.set(s.x - 0.25, s.y + s.height + 0.34, s.z - 0.55);
          _instDummy.rotation.set(0, 0, 0);
          _instDummy.scale.set(1, 1, 1);
          _instDummy.updateMatrix();
          greenMesh.setMatrixAt(i, _instDummy.matrix);

          _instDummy.position.set(s.x + 0.28, s.y + s.height + 0.3, s.z + 0.45);
          _instDummy.rotation.set(0, 0, 0);
          _instDummy.scale.set(1, 1, 1);
          _instDummy.updateMatrix();
          blueMesh.setMatrixAt(i, _instDummy.matrix);
        }
      }
      greenMesh.instanceMatrix.needsUpdate = true;
      blueMesh.instanceMatrix.needsUpdate = true;
      greenMesh.updateMatrix();
      greenMesh.matrixAutoUpdate = false;
      blueMesh.updateMatrix();
      blueMesh.matrixAutoUpdate = false;
    }
  }, [weaponShelves, supplyShelves, lootedShelves]);

  return (
    <group>
      {regularShelves.length > 0 && (
        <>
          <StaticInstancedBatch
            geometry={UNIT_PLANE_GEO}
            material={propShadowMat}
            instances={shadowInst}
            visible={showPropShadows}
          />
          <StaticInstancedBatch
            geometry={UNIT_BOX_GEO}
            material={MAT_SHELF_BASE}
            instances={baseInst}
            receiveShadow={enableShadows}
          />
          <StaticInstancedBatch
            geometry={UNIT_BOX_GEO}
            material={MAT_INSTANCE_TINT}
            instances={trimInst}
          />
        </>
      )}

      {weaponShelves.length > 0 && (
        <>
          <instancedMesh
            ref={weapCrateRef}
            args={[UNIT_BOX_GEO, MAT_WEAPON_CRATE_TINT, weaponShelves.length]}
            frustumCulled={false}
          />
          <instancedMesh
            ref={weapGemRef}
            args={[WEAPON_GEM_GEO, MAT_LOOT_GEM, weaponShelves.length]}
            frustumCulled={false}
          />
        </>
      )}

      {supplyShelves.length > 0 && (
        <>
          <instancedMesh
            ref={greenBoxRef}
            args={[LOOT_BOX_GREEN_GEO, MAT_LOOT_GREEN, supplyShelves.length]}
            frustumCulled={false}
          />
          <instancedMesh
            ref={blueBoxRef}
            args={[LOOT_BOX_BLUE_GEO, MAT_LOOT_BLUE, supplyShelves.length]}
            frustumCulled={false}
          />
        </>
      )}

      {bedShelves.map((bed) => (
        <RestBedVisual
          key={bed.id}
          shelf={bed}
          isStoreCleared={!!storeStates[bed.storeId]?.cleared}
          showPropShadows={showPropShadows}
          propShadowMat={propShadowMat}
          enableShadows={enableShadows}
        />
      ))}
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
  isSoftwareGl,
  activeFloor,
}: MallEnvironmentProps) {
  const { gl, scene } = useThree();
  const phase = useGameStore((s) => s.phase);
  const storeStates = useGameStore((s) => s.storeStates);
  const gfxMode = useGameStore((s) => s.gfxMode);
  const activeMallEvent = useGameStore((s) => s.activeMallEvent);
  const isPowerOutage = activeMallEvent?.kind === 'power_outage';

  const showPbrGrime = gfxMode !== 'potato';
  const showVolumetricShafts = gfxMode !== 'potato';
  const isNormalMode = gfxMode === 'normal';
  const cullOffFloorInteriors = true;
  const enableShadows = gfxMode !== 'potato' && !isSoftwareGl;
  const shadowMapSize = 1024;
  const shadowFrameTickRef = useRef(0);

  const staticArchRef = useRef<THREE.Group>(null);
  const thresholdMeshRef = useRef<THREE.InstancedMesh>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const dirRef = useRef<THREE.DirectionalLight>(null);
  const dirTargetRef = useRef<THREE.Object3D>(null);
  const pooledFixtureRefs = useRef<Array<THREE.PointLight | null>>([]);
  const pooledAllyRefs = useRef<Array<THREE.PointLight | null>>([]);
  const exitFaceMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const exitHaloMatRefs = useRef<Array<THREE.SpriteMaterial | null>>([]);
  const accentTubeMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const accentHaloMatRefs = useRef<Array<THREE.SpriteMaterial | null>>([]);
  const ceilingHaloMatRefs = useRef<Array<THREE.SpriteMaterial | null>>([]);

  const nightBlend = useRef(phase === 'NIGHT' ? 1 : 0);
  const outageBlend = useRef(isPowerOutage ? 1 : 0);

  // Zero-allocation scratch arrays for dynamic PointLight proximity pooling
  const fixtureScoresRef = useRef<Array<{ idx: number; distSq: number; intensity: number }>>(
    FIXTURE_LIGHT_CANDIDATES.map((_, idx) => ({ idx, distSq: 999999, intensity: 0 }))
  );

  const propShadowMat = useMemo(() => getStaticPropShadowMat(), []);
  const atriumLightmapMat = useMemo(() => getAtriumLightmapMat(), []);
  const storeLightmapMat = useMemo(() => getStoreLightmapMat(), []);
  const exitSignTex = useMemo(() => getExitSignTexture(), []);
  const glowTex = useMemo(() => getAdditiveGlowTexture(), []);
  const skylightShaftTex = useMemo(() => getSkylightShaftTexture(), []);

  const skylightShaftMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: skylightShaftTex,
        color: '#B4D6F6',
        transparent: true,
        opacity: 0.15,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [skylightShaftTex]
  );

  // Balanced Overcast Day (clear foreground readability) ↔ Deep Horror Night ↔ Blackout Outage palette
  const dayBg = useMemo(() => new THREE.Color('#334357'), []);
  const nightBg = useMemo(() => new THREE.Color('#060910'), []);
  const outageBg = useMemo(() => new THREE.Color('#020306'), []);
  const dayHemiSky = useMemo(() => new THREE.Color('#9CB8D8'), []);
  const nightHemiSky = useMemo(() => new THREE.Color('#243048'), []);
  const dayHemiGnd = useMemo(() => new THREE.Color('#2E3B4C'), []);
  const nightHemiGnd = useMemo(() => new THREE.Color('#090D16'), []);
  const dayDirColor = useMemo(() => new THREE.Color('#DCEBFF'), []);
  const nightDirColor = useMemo(() => new THREE.Color('#7D2A3C'), []);
  const dayLightmapTint = useMemo(() => new THREE.Color('#E8F0FA'), []);
  const nightLightmapTint = useMemo(() => new THREE.Color('#764F5B'), []);
  const outageLightmapTint = useMemo(() => new THREE.Color('#301C23'), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const tmpNightBg = useMemo(() => new THREE.Color(), []);
  const tmpTargetBg = useMemo(() => new THREE.Color(), []);

  // Scaled THREE.FogExp2 densities per tier
  const dayFogDensity = gfxMode === 'normal' ? 0.0068 : gfxMode === 'balanced' ? 0.0056 : 0.004;
  const nightFogDensity = gfxMode === 'normal' ? 0.022 : gfxMode === 'balanced' ? 0.017 : 0.012;
  const outageFogDensity = 0.034;

  // Lightweight Lambert tile fallback for POTATO preset
  const potatoAtriumTex = useMemo(() => createTileTexture('#6D7888', '#485261', 28, 8), []);
  const potatoBalconyNS = useMemo(() => createTileTexture('#737E8F', '#485261', 28, 2), []);
  const potatoBalconyEW = useMemo(() => createTileTexture('#737E8F', '#485261', 3, 4), []);
  const treadTex = useMemo(() => createEscalatorTreadTexture(), []);
  const treadMat = useMemo(() => new THREE.MeshLambertMaterial({ map: treadTex }), [treadTex]);

  // Procedural 512x512 grime albedo + linear roughness PBR floor materials for BALANCED / NORMAL
  const pbrFloors = useMemo(() => {
    const { albedo, roughness } = getMallFloorGrimeTextures();
    const atriumMap = createTiledTextureVariant(albedo, 14, 4, false);
    const atriumRough = createTiledTextureVariant(roughness, 14, 4, true);
    const balNSMap = createTiledTextureVariant(albedo, 14, 1, false);
    const balNSRough = createTiledTextureVariant(roughness, 14, 1, true);
    const balEWMap = createTiledTextureVariant(albedo, 2, 2, false);
    const balEWRough = createTiledTextureVariant(roughness, 2, 2, true);

    const atriumStd = new THREE.MeshStandardMaterial({
      color: '#AEB9C7',
      map: atriumMap,
      roughnessMap: atriumRough,
      roughness: 0.94,
      metalness: 0.05,
    });
    const balNSStd = new THREE.MeshStandardMaterial({
      color: '#B4BFCD',
      map: balNSMap,
      roughnessMap: balNSRough,
      roughness: 0.94,
      metalness: 0.05,
    });
    const balEWStd = new THREE.MeshStandardMaterial({
      color: '#B4BFCD',
      map: balEWMap,
      roughnessMap: balEWRough,
      roughness: 0.94,
      metalness: 0.05,
    });

    return {
      textures: [atriumMap, atriumRough, balNSMap, balNSRough, balEWMap, balEWRough],
      atriumStd,
      balNSStd,
      balEWStd,
    };
  }, []);

  const potatoAtriumMat = useMemo(
    () => new THREE.MeshLambertMaterial({ map: potatoAtriumTex }),
    [potatoAtriumTex]
  );
  const potatoBalconyNSMat = useMemo(
    () => new THREE.MeshLambertMaterial({ map: potatoBalconyNS }),
    [potatoBalconyNS]
  );
  const potatoBalconyEWMat = useMemo(
    () => new THREE.MeshLambertMaterial({ map: potatoBalconyEW }),
    [potatoBalconyEW]
  );

  // Sync WebGL shadowMap enablement & directional shadow map size live (1024px @ 30Hz, ZERO WebGL reset)
  useEffect(() => {
    gl.shadowMap.enabled = enableShadows;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;

    const dir = dirRef.current;
    if (dir) {
      if (dirTargetRef.current) {
        dir.target = dirTargetRef.current;
      }
      dir.castShadow = enableShadows;
      dir.shadow.bias = -0.0005;
      dir.shadow.normalBias = 0.04;
      dir.shadow.camera.left = -22;
      dir.shadow.camera.right = 22;
      dir.shadow.camera.top = 22;
      dir.shadow.camera.bottom = -22;
      dir.shadow.camera.near = 2;
      dir.shadow.camera.far = 82;
      dir.shadow.camera.updateProjectionMatrix();

      if (dir.shadow.mapSize.x !== shadowMapSize || dir.shadow.mapSize.y !== shadowMapSize) {
        dir.shadow.mapSize.set(shadowMapSize, shadowMapSize);
        if (dir.shadow.map) {
          dir.shadow.map.dispose();
          dir.shadow.map = null;
        }
      }
      dir.shadow.needsUpdate = true;
    }
  }, [gl, enableShadows, shadowMapSize]);

  // Freeze transform matrices on all static mall architecture meshes once after mount/floor/preset updates
  useEffect(() => {
    const root = staticArchRef.current;
    if (!root) return;
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (obj !== root && (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh)) {
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      }
    });
  }, [gfxMode, activeFloor, enableShadows]);

  // Update batched store doorway thresholds whenever store cleared state changes
  useEffect(() => {
    const mesh = thresholdMeshRef.current;
    if (!mesh) return;
    for (let i = 0; i < STORES.length; i++) {
      const store = STORES[i];
      const zWall = store.side === 'north' ? -ATRIUM_HALF_Z : ATRIUM_HALF_Z;
      _instDummy.position.set(store.doorX, store.floorY + 0.018, zWall);
      _instDummy.rotation.set(-Math.PI / 2, 0, 0);
      _instDummy.scale.set(1, 1, 1);
      _instDummy.updateMatrix();
      mesh.setMatrixAt(i, _instDummy.matrix);

      const cleared = !!storeStates[store.id]?.cleared;
      mesh.setColorAt(i, new THREE.Color(cleared ? '#22C55E' : store.accentColor));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
  }, [storeStates]);

  useEffect(() => {
    const aniso = Math.min(4, gl.capabilities.getMaxAnisotropy());
    const allTex = [
      potatoAtriumTex,
      potatoBalconyNS,
      potatoBalconyEW,
      treadTex,
      ...pbrFloors.textures,
    ];
    for (const tx of allTex) {
      tx.anisotropy = aniso;
      tx.needsUpdate = true;
    }
  }, [gl, potatoAtriumTex, potatoBalconyNS, potatoBalconyEW, treadTex, pbrFloors]);

  useEffect(() => {
    return () => {
      potatoAtriumTex.dispose();
      potatoBalconyNS.dispose();
      potatoBalconyEW.dispose();
      potatoAtriumMat.dispose();
      potatoBalconyNSMat.dispose();
      potatoBalconyEWMat.dispose();
      treadTex.dispose();
      treadMat.dispose();
      skylightShaftMat.dispose();
      for (const tx of pbrFloors.textures) tx.dispose();
      pbrFloors.atriumStd.dispose();
      pbrFloors.balNSStd.dispose();
      pbrFloors.balEWStd.dispose();
    };
  }, [
    potatoAtriumTex,
    potatoBalconyNS,
    potatoBalconyEW,
    potatoAtriumMat,
    potatoBalconyNSMat,
    potatoBalconyEWMat,
    treadTex,
    treadMat,
    skylightShaftMat,
    pbrFloors,
  ]);

  // Synchronize initial fog, background, exposure & lighting whenever graphics preset changes
  useEffect(() => {
    const t = nightBlend.current;
    const o = outageBlend.current;
    tmpNightBg.lerpColors(nightBg, outageBg, o);
    tmpTargetBg.lerpColors(dayBg, tmpNightBg, Math.max(t, o));
    scene.background = tmpTargetBg.clone();
    scene.environment = null;

    const baseDensity = THREE.MathUtils.lerp(dayFogDensity, nightFogDensity, t);
    const finalDensity = THREE.MathUtils.lerp(baseDensity, outageFogDensity, o);
    scene.fog = new THREE.FogExp2(tmpTargetBg.getHex(), finalDensity);

    const baseExp = THREE.MathUtils.lerp(1.15, 0.85, t);
    gl.toneMappingExposure = THREE.MathUtils.lerp(baseExp, 0.72, o);

    if (hemiRef.current) {
      hemiRef.current.color.lerpColors(dayHemiSky, nightHemiSky, t);
      hemiRef.current.groundColor.lerpColors(dayHemiGnd, nightHemiGnd, t);
      const baseHemi = THREE.MathUtils.lerp(1.18, 0.26, t);
      hemiRef.current.intensity = THREE.MathUtils.lerp(baseHemi, 0.06, o);
    }
    if (dirRef.current) {
      tmpColor.lerpColors(dayDirColor, nightDirColor, t);
      dirRef.current.color.copy(tmpColor);
      const baseDir = THREE.MathUtils.lerp(1.12, 0.22, t);
      dirRef.current.intensity = THREE.MathUtils.lerp(baseDir, 0.035, o);
    }
  }, [
    gl,
    scene,
    dayBg,
    nightBg,
    outageBg,
    dayHemiSky,
    nightHemiSky,
    dayHemiGnd,
    nightHemiGnd,
    dayDirColor,
    nightDirColor,
    tmpColor,
    tmpNightBg,
    tmpTargetBg,
    dayFogDensity,
    nightFogDensity,
    outageFogDensity,
  ]);

  // Smooth Day ↔ Night ↔ Outage atmosphere, exposure, texel-snapped skylight shadows & pooled PointLights
  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const targetNight = phase === 'NIGHT' ? 1 : 0;
    const targetOutage = isPowerOutage ? 1 : 0;

    const transitioning =
      Math.abs(nightBlend.current - targetNight) >= 0.0005 ||
      Math.abs(outageBlend.current - targetOutage) >= 0.0005;

    if (transitioning) {
      nightBlend.current = THREE.MathUtils.damp(nightBlend.current, targetNight, 2.2, dt);
      outageBlend.current = THREE.MathUtils.damp(outageBlend.current, targetOutage, 4.5, dt);
    }

    const t = nightBlend.current;
    const o = outageBlend.current;

    // Smooth ACES toneMappingExposure: 1.15 (DAY) -> 0.85 (NIGHT) -> 0.72 (OUTAGE)
    const baseExp = THREE.MathUtils.lerp(1.15, 0.85, t);
    gl.toneMappingExposure = THREE.MathUtils.lerp(baseExp, 0.72, o);

    if (transitioning || o > 0.01) {
      tmpNightBg.lerpColors(nightBg, outageBg, o);
      tmpTargetBg.lerpColors(dayBg, tmpNightBg, Math.max(t, o));
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(tmpTargetBg);
      }

      const baseDensity = THREE.MathUtils.lerp(dayFogDensity, nightFogDensity, t);
      const finalDensity = THREE.MathUtils.lerp(baseDensity, outageFogDensity, o);
      if (!(scene.fog instanceof THREE.FogExp2)) {
        scene.fog = new THREE.FogExp2(tmpTargetBg.getHex(), finalDensity);
      } else {
        scene.fog.color.copy(tmpTargetBg);
        scene.fog.density = finalDensity;
      }

      if (hemiRef.current) {
        hemiRef.current.color.lerpColors(dayHemiSky, nightHemiSky, t);
        hemiRef.current.groundColor.lerpColors(dayHemiGnd, nightHemiGnd, t);
        const baseHemi = THREE.MathUtils.lerp(1.18, 0.26, t);
        hemiRef.current.intensity = THREE.MathUtils.lerp(baseHemi, 0.06, o);
      }
      if (dirRef.current) {
        tmpColor.lerpColors(dayDirColor, nightDirColor, t);
        dirRef.current.color.copy(tmpColor);
        const baseDir = THREE.MathUtils.lerp(1.12, 0.22, t);
        dirRef.current.intensity = THREE.MathUtils.lerp(baseDir, 0.035, o);
      }

      tmpColor.lerpColors(nightLightmapTint, outageLightmapTint, o);
      atriumLightmapMat.color.lerpColors(dayLightmapTint, tmpColor, Math.max(t, o));
      storeLightmapMat.color.lerpColors(dayLightmapTint, tmpColor, Math.max(t, o));
    }

    // Center tight 1024px skylight shadow frustum around player & throttle shadow map updates to 30 Hz
    const px = WORLD_TELEMETRY.playerX;
    const py = WORLD_TELEMETRY.playerY;
    const pz = WORLD_TELEMETRY.playerZ;
    if (enableShadows && dirRef.current && dirTargetRef.current) {
      shadowFrameTickRef.current = (shadowFrameTickRef.current + 1) & 1;
      if (shadowFrameTickRef.current === 0) {
        const texel = 44 / shadowMapSize;
        const snapX = Math.round(px / texel) * texel;
        const snapY = Math.round(py / texel) * texel;
        const snapZ = Math.round(pz / texel) * texel;
        dirTargetRef.current.position.set(snapX, snapY, snapZ);
        dirTargetRef.current.updateMatrixWorld();
        dirRef.current.position.set(snapX + 20, snapY + 40, snapZ + 12);
        gl.shadowMap.needsUpdate = true;
      }
    }

    // Volumetric skylight shaft opacity fades smoothly from overcast day -> dim moonlight -> blackout
    if (showVolumetricShafts) {
      const dayShaftOp = isNormalMode ? 0.15 : 0.11;
      const baseOp = THREE.MathUtils.lerp(dayShaftOp, 0.028, t);
      skylightShaftMat.opacity = THREE.MathUtils.lerp(baseOp, 0.0, o);
    }

    // Proximity-pooled non-shadow Fixture PointLights (max 2 on NORMAL, 1 on BALANCED, 0 on POTATO)
    const scores = fixtureScoresRef.current;
    const allowFixturePool = gfxMode !== 'potato';
    const maxFixtureLights = isNormalMode ? 2 : 1;
    if (allowFixturePool) {
      for (let i = 0; i < FIXTURE_LIGHT_CANDIDATES.length; i++) {
        const c = FIXTURE_LIGHT_CANDIDATES[i];
        let intensity = 0;
        if (c.kind === 'emergency') {
          if (o > 0.05) {
            const pulse =
              Math.sin(elapsed * (17 + i * 5.3)) * Math.sin(elapsed * (6.1 + i * 2.7));
            const flicker = pulse > 0.25 ? 1.0 : pulse > -0.2 ? 0.22 : 0.04;
            intensity = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0, 15, t), 16 * flicker, o);
          } else {
            intensity = THREE.MathUtils.lerp(0, 15, t);
          }
        } else if (c.kind === 'accent') {
          const w = Math.sin(elapsed * (7.1 + c.seed * 0.4)) * Math.sin(elapsed * (19.3 + c.seed));
          const flick = w > 0.56 ? 0.25 : 1.0;
          const baseAccent = THREE.MathUtils.lerp(4.6, 8.6, t) * THREE.MathUtils.lerp(1.0, 0.12, o);
          intensity = baseAccent * flick;
        } else {
          // EXIT beacon wash
          const w1 = Math.sin(elapsed * (9.5 + c.seed * 0.7) + c.seed);
          const w2 = Math.sin(elapsed * (23.0 + c.seed * 1.1) + c.seed * 2.3);
          const dip = w1 * w2 > 0.52 ? 0.22 : 1.0;
          intensity = THREE.MathUtils.lerp(2.2, 5.4, Math.max(t, o)) * dip;
        }

        const dx = c.pos[0] - px;
        const dy = (c.pos[1] - (py + 1.5)) * 1.8; // slight floor preference
        const dz = c.pos[2] - pz;
        const distSq = dx * dx + dy * dy + dz * dz;
        // Weight out inactive lights so active nearby ones always win pool slots
        scores[i].idx = i;
        scores[i].intensity = intensity;
        scores[i].distSq = intensity > 0.15 ? distSq : 9999999;
      }

      scores.sort((a, b) => a.distSq - b.distSq);

      for (let slot = 0; slot < POOLED_FIXTURE_SLOTS.length; slot++) {
        const pl = pooledFixtureRefs.current[slot];
        if (!pl) continue;
        if (slot < maxFixtureLights && scores[slot].intensity > 0.15) {
          const cand = FIXTURE_LIGHT_CANDIDATES[scores[slot].idx];
          pl.position.set(cand.pos[0], cand.pos[1], cand.pos[2]);
          pl.color.copy(cand.color);
          pl.distance = cand.distance;
          pl.decay = cand.decay;
          pl.intensity = scores[slot].intensity;
        } else {
          pl.intensity = 0;
        }
      }
    } else {
      for (let slot = 0; slot < POOLED_FIXTURE_SLOTS.length; slot++) {
        const pl = pooledFixtureRefs.current[slot];
        if (pl) pl.intensity = 0;
      }
    }

    // Pooled AI Teammate non-shadow shoulder light (auto-on during NIGHT or Power Outage, closest alive Core ally)
    const allyLightFactor = Math.max(t, o);
    const allyPl = pooledAllyRefs.current[0];
    if (allyPl) {
      if (allowFixturePool && allyLightFactor > 0.05) {
        const bots = WORLD_TELEMETRY.bots;
        let bestIdx = -1;
        let bestDist = Infinity;

        for (let i = 0; i < bots.length; i++) {
          const b = bots[i];
          if (!b.isCore || b.downed) continue;
          const dx = b.x - px;
          const dy = (b.y - py) * 1.6;
          const dz = b.z - pz;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq < bestDist) {
            bestDist = dSq;
            bestIdx = i;
          }
        }

        if (bestIdx >= 0 && bestIdx < bots.length) {
          const b = bots[bestIdx];
          allyPl.position.set(b.x, b.y + 1.52, b.z);
          allyPl.intensity = THREE.MathUtils.lerp(4.8, 6.2, o) * allyLightFactor;
        } else {
          allyPl.intensity = 0;
        }
      } else {
        allyPl.intensity = 0;
      }
    }

    // Flickering EXIT signs + crimson additive glow halos
    for (let i = 0; i < EXIT_BEACONS.length; i++) {
      const def = EXIT_BEACONS[i];
      let mult = 1.0;
      if (def.flicker || o > 0.05) {
        const w1 = Math.sin(elapsed * (9.5 + def.seed * 0.7) + def.seed);
        const w2 = Math.sin(elapsed * (23.0 + def.seed * 1.1) + def.seed * 2.3);
        const dip = w1 * w2 > 0.52 ? 0.22 : w1 * w2 > 0.35 ? 0.65 : 1.0;
        mult = o > 0.05 ? dip * 0.88 : def.flicker ? dip : 1.0;
      }
      const faceMat = exitFaceMatRefs.current[i];
      if (faceMat) {
        const lum = 0.22 + 0.78 * mult;
        faceMat.color.setRGB(lum, lum * 0.9, lum * 0.9);
      }
      const haloMat = exitHaloMatRefs.current[i];
      if (haloMat) {
        const nightBoost = THREE.MathUtils.lerp(0.32, 0.56, t);
        haloMat.opacity = nightBoost * mult;
      }
    }

    // Flickering warm amber / crimson storefront neon accents + NORMAL glow halos
    for (let i = 0; i < STOREFRONT_ACCENTS.length; i++) {
      const def = STOREFRONT_ACCENTS[i];
      const w1 = Math.sin(elapsed * (6.2 + def.seed * 0.5) + def.seed);
      const w2 = Math.sin(elapsed * (18.4 + def.seed * 0.9) + def.seed * 1.7);
      const glitch = w1 * w2 > 0.58 ? 0.14 : w1 * w2 > 0.42 ? 0.55 : 1.0;
      const outageScale = THREE.MathUtils.lerp(1.0, 0.18, o);
      const mult = glitch * outageScale;

      const tubeMat = accentTubeMatRefs.current[i];
      if (tubeMat) {
        tubeMat.opacity = 0.25 + 0.75 * mult;
      }
      const haloMat = accentHaloMatRefs.current[i];
      if (haloMat) {
        const baseHalo = THREE.MathUtils.lerp(0.24, 0.46, t);
        haloMat.opacity = baseHalo * mult;
      }
    }

    // Emergency ceiling lamp glow halos (NORMAL only)
    if (isNormalMode) {
      for (let i = 0; i < ceilingHaloMatRefs.current.length; i++) {
        const mat = ceilingHaloMatRefs.current[i];
        if (!mat) continue;
        if (t > 0.3 || o > 0.05) {
          mat.color.set('#EF4444');
          const pulse = o > 0.05 ? (Math.sin(elapsed * (15 + i * 4)) > 0.1 ? 0.55 : 0.08) : 0.48;
          mat.opacity = pulse * Math.max(t, o);
        } else {
          mat.color.set('#C5E0FA');
          mat.opacity = 0.24 * (1 - t);
        }
      }
    }
  });

  const outerZ = ATRIUM_HALF_Z + STORE_DEPTH;
  const totalOuterWallH = FLOOR_Y[3] + STORE_WALL_HEIGHT;
  const outerNSGeo = getBoxGeo(MALL_HALF_W * 2 + 1, totalOuterWallH, WALL_THICKNESS);
  const outerEWGeo = getBoxGeo(WALL_THICKNESS, ATRIUM_HEIGHT, outerZ * 2);
  const atriumFloorGeo = getPlaneGeo(MALL_HALF_W * 2, ATRIUM_HALF_Z * 2);

  const balconyDepth = ATRIUM_HALF_Z - BALCONY_INNER_Z;
  const balconyCenterZ = BALCONY_INNER_Z + balconyDepth / 2;
  const balconyNSGeo = getPlaneGeo(MALL_HALF_W * 2, balconyDepth);
  const landingWidth = MALL_HALF_W - LANDING_INNER_X;
  const landingCenterX = LANDING_INNER_X + landingWidth / 2;
  const landingEWGeo = getPlaneGeo(landingWidth, BALCONY_INNER_Z * 2);

  const slabThickness = FLOOR_HEIGHT - STORE_WALL_HEIGHT;
  const nsFullSlabDepth = outerZ - BALCONY_INNER_Z;
  const nsFullSlabCenterZ = BALCONY_INNER_Z + nsFullSlabDepth / 2;
  const nsFullSlabGeo = getBoxGeo(MALL_HALF_W * 2, slabThickness, nsFullSlabDepth);
  const ewLandingSlabGeo = getBoxGeo(landingWidth, slabThickness, BALCONY_INNER_Z * 2);

  const wallOuterMat = showPbrGrime ? getGrimeWallMat('#8793A2') : getLambertMat('#667180');
  const wallDivMat = showPbrGrime ? getGrimeWallMat('#96A1B0') : getLambertMat('#737E8E');
  const activeAtriumFloorMat = showPbrGrime ? pbrFloors.atriumStd : potatoAtriumMat;
  const activeBalconyNSMat = showPbrGrime ? pbrFloors.balNSStd : potatoBalconyNSMat;
  const activeBalconyEWMat = showPbrGrime ? pbrFloors.balEWStd : potatoBalconyEWMat;
  const skylightXs = isNormalMode
    ? SKYLIGHT_XS_NORMAL
    : showVolumetricShafts
      ? SKYLIGHT_XS_BALANCED
      : [];

  return (
    <group>
      {/* Dynamic Lighting Rig (NOT matrix-frozen): Muted Slate Hemisphere + Player-Tracked Skylight DirectionalLight */}
      <hemisphereLight ref={hemiRef} args={['#9CB8D8', '#2E3B4C', 1.18]} />
      <object3D ref={dirTargetRef} position={[0, 0, 0]} />
      <directionalLight
        ref={dirRef}
        position={[20, 40, 12]}
        color="#DCEBFF"
        intensity={1.12}
        castShadow={enableShadows}
      />

      {/* Strictly Pooled Non-Shadow PointLights: 4 Closest Storefront/Emergency Fixtures + 2 Closest Core AI Shoulder Lights */}
      {POOLED_FIXTURE_SLOTS.map((slot) => (
        <pointLight
          key={`pool-fix-${slot}`}
          ref={(el) => {
            pooledFixtureRefs.current[slot] = el;
          }}
          castShadow={false}
          intensity={0}
          distance={20}
          decay={1.8}
        />
      ))}
      {POOLED_ALLY_LIGHT_SLOTS.map((slot) => (
        <pointLight
          key={`pool-ally-${slot}`}
          ref={(el) => {
            pooledAllyRefs.current[slot] = el;
          }}
          castShadow={false}
          color="#FFE8C8"
          intensity={0}
          distance={10.5}
          decay={1.9}
        />
      ))}

      {/* STATIC FROZEN MALL ARCHITECTURE & INSTANCED PROP BATCHES */}
      <group ref={staticArchRef}>
        {/* Batched Soaring Skylight Roof Panels, Emergency Fixtures & Cross-Beams (16 -> 3 draws) */}
        <StaticInstancedBatch
          geometry={CEILING_PANEL_GEO}
          material={
            isPowerOutage
              ? MAT_CEILING_STRIP_OUTAGE
              : phase === 'NIGHT'
                ? MAT_CEILING_STRIP_NIGHT
                : MAT_CEILING_STRIP_DAY
          }
          instances={CEILING_PANEL_INSTANCES}
        />
        <StaticInstancedBatch
          geometry={NIGHT_LAMP_GEO}
          material={phase === 'NIGHT' ? MAT_LAMP_NIGHT : MAT_LAMP_DAY}
          instances={EMERGENCY_LAMP_INSTANCES}
        />
        <StaticInstancedBatch
          geometry={BEAM_GEO}
          material={MAT_BEAM}
          instances={BEAM_INSTANCES}
        />

        {isNormalMode &&
          EMERGENCY_LAMP_XS.map((lx, idx) => (
            <sprite key={`chalo-${lx}`} position={[lx, ATRIUM_HEIGHT - 1.35, 0]} scale={[5.8, 5.8, 1]}>
              <spriteMaterial
                ref={(el) => {
                  ceilingHaloMatRefs.current[idx] = el;
                }}
                map={glowTex}
                color="#C5E0FA"
                transparent
                opacity={0.24}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          ))}

        {/* Angled Cool Overcast Skylight Volumetric Shafts */}
        {skylightXs.map((sx) => (
          <group
            key={`shaft-${sx}`}
            position={[sx - 2.6, ATRIUM_HEIGHT * 0.5, 0]}
            rotation={[0, 0, -0.21]}
          >
            <mesh geometry={SKYLIGHT_SHAFT_GEO} material={skylightShaftMat} />
            <mesh rotation={[0, Math.PI / 2, 0]} geometry={SKYLIGHT_SHAFT_GEO} material={skylightShaftMat} />
          </group>
        ))}

        {/* Flickering Crimson EXIT Signs + Lightweight Additive Glow Halos (NORMAL) */}
        {EXIT_BEACONS.map((beacon, idx) => (
          <group key={beacon.id} position={beacon.pos} rotation={[0, beacon.rotY, 0]}>
            <mesh geometry={EXIT_SIGN_BOX_GEO} material={MAT_SIGN_HOUSING} />
            <mesh position={[0, 0, 0.105]} geometry={EXIT_SIGN_FACE_GEO}>
              <meshBasicMaterial
                ref={(el) => {
                  exitFaceMatRefs.current[idx] = el;
                }}
                map={exitSignTex}
                color="#FFFFFF"
              />
            </mesh>
            {isNormalMode && (
              <sprite position={[0, 0, 0.25]} scale={[4.4, 2.3, 1]}>
                <spriteMaterial
                  ref={(el) => {
                    exitHaloMatRefs.current[idx] = el;
                  }}
                  map={glowTex}
                  color="#FF2A3A"
                  transparent
                  opacity={0.34}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>
            )}
          </group>
        ))}

        {/* Flickering Warm Amber & Crimson Storefront Neon Accents + Glow Halos (NORMAL) */}
        {STOREFRONT_ACCENTS.map((acc, idx) => (
          <group key={acc.id} position={acc.pos}>
            <mesh geometry={ACCENT_TUBE_GEO}>
              <meshBasicMaterial
                ref={(el) => {
                  accentTubeMatRefs.current[idx] = el;
                }}
                color={acc.color}
                transparent
                opacity={0.9}
              />
            </mesh>
            {isNormalMode && (
              <sprite position={[0, 0, acc.pos[2] < 0 ? 0.24 : -0.24]} scale={[6.8, 2.2, 1]}>
                <spriteMaterial
                  ref={(el) => {
                    accentHaloMatRefs.current[idx] = el;
                  }}
                  map={glowTex}
                  color={acc.color}
                  transparent
                  opacity={0.28}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>
            )}
          </group>
        ))}

        {/* Floor 1 Central Atrium Weathered Terrazzo Floor & Baked Lightmap/AO */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0, 0]}
          geometry={atriumFloorGeo}
          material={activeAtriumFloorMat}
          receiveShadow={enableShadows}
        />
        <mesh
          visible={showPbrGrime}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.008, 0]}
          geometry={atriumFloorGeo}
          material={atriumLightmapMat}
        />

        {/* Full-Height Outer Mall Perimeter Walls */}
        <mesh position={[0, totalOuterWallH / 2, -outerZ]} geometry={outerNSGeo} material={wallOuterMat} receiveShadow={enableShadows} />
        <mesh position={[0, totalOuterWallH / 2, outerZ]} geometry={outerNSGeo} material={wallOuterMat} receiveShadow={enableShadows} />
        <mesh position={[-MALL_HALF_W, ATRIUM_HEIGHT / 2, 0]} geometry={outerEWGeo} material={wallOuterMat} receiveShadow={enableShadows} />
        <mesh position={[MALL_HALF_W, ATRIUM_HEIGHT / 2, 0]} geometry={outerEWGeo} material={wallOuterMat} receiveShadow={enableShadows} />

        {/* Floor 2 & Floor 3 Wrap-Around Mezzanine Balconies & Slabs */}
        {([2, 3] as const).map((fl) => {
          const fy = FLOOR_Y[fl];
          const slabY = fy - slabThickness / 2;
          return (
            <group key={`mezz-${fl}`}>
              <mesh position={[0, slabY, -nsFullSlabCenterZ]} geometry={nsFullSlabGeo} material={MAT_SLAB_UNDERSIDE} />
              <mesh position={[0, slabY, nsFullSlabCenterZ]} geometry={nsFullSlabGeo} material={MAT_SLAB_UNDERSIDE} />
              <mesh position={[-landingCenterX, slabY, 0]} geometry={ewLandingSlabGeo} material={MAT_SLAB_UNDERSIDE} />
              <mesh position={[landingCenterX, slabY, 0]} geometry={ewLandingSlabGeo} material={MAT_SLAB_UNDERSIDE} />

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

              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, fy + 0.005, -balconyCenterZ]} geometry={balconyNSGeo} material={activeBalconyNSMat} receiveShadow={enableShadows} />
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, fy + 0.005, balconyCenterZ]} geometry={balconyNSGeo} material={activeBalconyNSMat} receiveShadow={enableShadows} />
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-landingCenterX, fy + 0.005, 0]} geometry={landingEWGeo} material={activeBalconyEWMat} receiveShadow={enableShadows} />
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[landingCenterX, fy + 0.005, 0]} geometry={landingEWGeo} material={activeBalconyEWMat} receiveShadow={enableShadows} />

              {fl === 3 &&
                F3_ENTRY_DECKS.map((deck) => {
                  const dw = deck.maxX - deck.minX;
                  const dd = deck.maxZ - deck.minZ;
                  const dcx = (deck.minX + deck.maxX) / 2;
                  const dcz = (deck.minZ + deck.maxZ) / 2;
                  return (
                    <group key={deck.id}>
                      <mesh position={[dcx, fy - 0.25, dcz]} geometry={getBoxGeo(dw, 0.5, dd)} material={MAT_SLAB_UNDERSIDE} />
                      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[dcx, fy + 0.008, dcz]} geometry={getPlaneGeo(dw, dd)} material={activeBalconyEWMat} receiveShadow={enableShadows} />
                    </group>
                  );
                })}
            </group>
          );
        })}

        {/* Batched Floor 2 & Floor 3 Safety Railings (42 meshes -> 3 InstancedMeshes!) */}
        <StaticInstancedBatch geometry={UNIT_BOX_GEO} material={MAT_RAIL_POST} instances={RAILING_BASE_INSTANCES} />
        <StaticInstancedBatch geometry={UNIT_BOX_GEO} material={MAT_RAIL_GLASS} instances={RAILING_GLASS_INSTANCES} />
        <StaticInstancedBatch geometry={UNIT_BOX_GEO} material={MAT_RAIL_TOP} instances={RAILING_TOP_INSTANCES} />

        {/* 4 Side-by-Side Parallel Walkable Escalator Ramps */}
        {ESCALATOR_RAMPS.map((ramp) => (
          <EscalatorRampVisual
            key={ramp.id}
            ramp={ramp}
            treadMat={treadMat}
            activeFloor={activeFloor}
            enableShadows={enableShadows}
          />
        ))}

        {/* Batched Store Divider Walls across all 3 floors (24 -> 1 draw!) */}
        <StaticInstancedBatch
          geometry={DIVIDER_GEO}
          material={wallDivMat}
          instances={DIVIDER_WALL_INSTANCES}
          receiveShadow={enableShadows}
        />

        {/* Batched Store Lintels, Fascias, Sign Housings & Door Thresholds (120 -> 4 draws!) */}
        <StaticInstancedBatch geometry={LINTEL_GEO} material={MAT_INSTANCE_TINT} instances={STORE_LINTEL_INSTANCES} />
        <StaticInstancedBatch geometry={FASCIA_GEO} material={MAT_INSTANCE_TINT} instances={STORE_FASCIA_INSTANCES} />
        <StaticInstancedBatch geometry={SIGN_BOX_GEO} material={MAT_SIGN_HOUSING} instances={STORE_SIGN_HOUSING_INSTANCES} />
        <instancedMesh
          ref={thresholdMeshRef}
          args={[THRESHOLD_GEO, MAT_THRESHOLD_TINT, STORES.length]}
          frustumCulled={false}
        />

        {/* Per-Floor Batched Store Floor Lightmap Overlays (30 -> 1 to 3 draws!) */}
        {showPbrGrime &&
          ([1, 2, 3] as FloorNumber[]).map((fl) => {
            if (cullOffFloorInteriors && fl !== activeFloor) return null;
            return (
              <StaticInstancedBatch
                key={`slm-f${fl}`}
                geometry={STORE_FLOOR_GEO}
                material={storeLightmapMat}
                instances={STORE_LIGHTMAP_BY_FLOOR[fl]}
              />
            );
          })}

        {/* Store Floors, Storefront Walls & Cached Sign Faces */}
        {STORES.map((store) => {
          const fy = store.floorY;
          const zWall = store.side === 'north' ? -ATRIUM_HALF_Z : ATRIUM_HALF_Z;
          const sideSegW = (store.maxX - store.minX) / 2 - DOOR_HALF_WIDTH;
          const leftCenterX = store.minX + sideSegW / 2;
          const rightCenterX = store.maxX - sideSegW / 2;
          const sideWallGeo = getBoxGeo(sideSegW, STORE_WALL_HEIGHT, WALL_THICKNESS);
          const wallTintMat = showPbrGrime
            ? getGrimeWallMat(store.wallTint)
            : getDesaturatedLambertMat(store.wallTint, 0.55, 0.78);
          const storeFloorMat = showPbrGrime
            ? getGrimeStoreFloorMat(store.floorColor)
            : getDesaturatedLambertMat(store.floorColor, 0.5, 0.76);

          return (
            <group key={store.id}>
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                position={[store.centerX, fy + 0.008, store.centerZ]}
                geometry={STORE_FLOOR_GEO}
                material={storeFloorMat}
                receiveShadow={enableShadows}
              />
              <mesh
                position={[leftCenterX, fy + STORE_WALL_HEIGHT / 2, zWall]}
                geometry={sideWallGeo}
                material={wallTintMat}
                receiveShadow={enableShadows}
              />
              <mesh
                position={[rightCenterX, fy + STORE_WALL_HEIGHT / 2, zWall]}
                geometry={sideWallGeo}
                material={wallTintMat}
                receiveShadow={enableShadows}
              />
              <StoreSignFace store={store} />
            </group>
          );
        })}

        {/* Batched Per-Floor Store Shelves & Loot Props */}
        {([1, 2, 3] as FloorNumber[]).map((fl) => {
          if (cullOffFloorInteriors && fl !== activeFloor) return null;
          return (
            <FloorShelvesInstanced
              key={`shelves-f${fl}`}
              floor={fl}
              lootedShelves={lootedShelves}
              storeStates={storeStates}
              showPropShadows={showPbrGrime}
              propShadowMat={propShadowMat}
              enableShadows={enableShadows}
            />
          );
        })}

        {/* Batched Floor 1 Central Atrium Planters & Benches (~45 -> 9 draws!) */}
        <StaticInstancedBatch
          geometry={UNIT_PLANE_GEO}
          material={propShadowMat}
          instances={ATRIUM_PROP_SHADOW_INSTANCES}
          visible={showPbrGrime}
        />
        <StaticInstancedBatch
          geometry={UNIT_BOX_GEO}
          material={wallOuterMat}
          instances={PLANTER_BOX_INSTANCES}
          receiveShadow={enableShadows}
        />
        <StaticInstancedBatch geometry={UNIT_BOX_GEO} material={MAT_SOIL} instances={PLANTER_SOIL_INSTANCES} />
        <StaticInstancedBatch geometry={TREE_TRUNK_GEO} material={MAT_TRUNK} instances={PLANTER_TRUNK_INSTANCES} />
        <StaticInstancedBatch geometry={TREE_LEAF_LOW_GEO} material={MAT_LEAF_LOW} instances={PLANTER_LEAF_LOW_INSTANCES} />
        <StaticInstancedBatch geometry={TREE_LEAF_TOP_GEO} material={MAT_LEAF_TOP} instances={PLANTER_LEAF_TOP_INSTANCES} />
        <StaticInstancedBatch geometry={BENCH_LEG_GEO} material={MAT_BEAM} instances={BENCH_LEG_INSTANCES} />
        <StaticInstancedBatch geometry={UNIT_BOX_GEO} material={MAT_BENCH_SEAT} instances={BENCH_SEAT_INSTANCES} />
      </group>
    </group>
  );
});
