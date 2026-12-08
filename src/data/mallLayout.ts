import type { WeaponId } from './weapons';

export type FloorNumber = 1 | 2 | 3;

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  floor?: FloorNumber;
  tag?: string;
}

export interface EscalatorRamp {
  id: string;
  end: 'west' | 'east';
  fromFloor: 1 | 2;
  toFloor: 2 | 3;
  lowX: number;
  highX: number;
  minX: number;
  maxX: number;
  zCenter: number;
  minZ: number;
  maxZ: number;
  lowY: number;
  highY: number;
  label: string;
}

export interface ShelfSpot {
  id: string;
  storeId: string;
  floor: FloorNumber;
  y: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  lootType: 'weapon' | 'supply' | 'bed';
  weaponId?: WeaponId;
  color: string;
}

export interface StoreDef {
  id: string;
  index: number; // 1..30
  floor: FloorNumber;
  floorY: number;
  name: string;
  shortLabel: string;
  side: 'north' | 'south';
  centerX: number;
  centerZ: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  doorX: number;
  doorZ: number;
  accentColor: string;
  floorColor: string;
  wallTint: string;
  // Guardian stats (strictly identical walk speed across all 30 stores!)
  guardianDamage: number;
  hitsToKill: number;
  guardianScale: number;
  guardianHp: number;
  guardianTier: 1 | 2 | 3 | 4;
  hasAoeSlam: boolean;
  turnSpeed: number; // lower for Tier 3-4 brutes
  guardianSpawn: [number, number];
  dropSpawn: [number, number];
  signatureWeapons: WeaponId[];
  hasBeds?: boolean;
  isMedical?: 'pharmacy' | 'clinic';
  lootTheme?: 'food' | 'ammo' | 'medical' | 'general';
}

export const FLOOR_HEIGHT = 7.5;
export const FLOOR_Y: Record<FloorNumber, number> = {
  1: 0,
  2: FLOOR_HEIGHT,
  3: FLOOR_HEIGHT * 2,
};

export const MALL_HALF_W = 45;
export const ATRIUM_HALF_Z = 11;
export const BALCONY_INNER_Z = 5.8; // North balcony [-11, -5.8], South balcony [+5.8, +11]
export const LANDING_INNER_X = 37.0; // West landing [-45, -37], East landing [+37, +45]
export const STORE_DEPTH = 16;
export const STORE_WIDTH = 18;
export const DOOR_HALF_WIDTH = 3.2;
export const WALL_THICKNESS = 0.6;
export const STORE_WALL_HEIGHT = 6.2;
export const ATRIUM_HEIGHT = 24.5; // Soaring skylight roof above Floor 3 (y = 15..24.5)

// Every single store guardian walks at this exact same slow speed — NEVER faster at higher tiers.
export const GUARDIAN_WALK_SPEED = 2.65;

const COL_CENTERS = [-36, -18, 0, 18, 36];

/**
 * Side-by-side parallel walkable escalator ramps at West & East ends of the atrium.
 * - North lane (z = -3.6, width 3.2m): Floor 1 <-> Floor 2
 * - South lane (z = +3.6, width 3.2m): Floor 2 <-> Floor 3
 * Because lanes never overlap in (x, z), walking beneath/beside upper ramps stays 100% safe.
 */
export const ESCALATOR_RAMPS: EscalatorRamp[] = [
  {
    id: 'west-1-2',
    end: 'west',
    fromFloor: 1,
    toFloor: 2,
    lowX: -23.0,
    highX: -37.0,
    minX: -37.0,
    maxX: -23.0,
    zCenter: -3.6,
    minZ: -5.2,
    maxZ: -2.0,
    lowY: FLOOR_Y[1],
    highY: FLOOR_Y[2],
    label: 'F1 ↔ F2',
  },
  {
    id: 'west-2-3',
    end: 'west',
    fromFloor: 2,
    toFloor: 3,
    lowX: -37.0,
    highX: -23.0,
    minX: -37.0,
    maxX: -23.0,
    zCenter: 3.6,
    minZ: 2.0,
    maxZ: 5.2,
    lowY: FLOOR_Y[2],
    highY: FLOOR_Y[3],
    label: 'F2 ↔ F3',
  },
  {
    id: 'east-1-2',
    end: 'east',
    fromFloor: 1,
    toFloor: 2,
    lowX: 23.0,
    highX: 37.0,
    minX: 23.0,
    maxX: 37.0,
    zCenter: -3.6,
    minZ: -5.2,
    maxZ: -2.0,
    lowY: FLOOR_Y[1],
    highY: FLOOR_Y[2],
    label: 'F1 ↔ F2',
  },
  {
    id: 'east-2-3',
    end: 'east',
    fromFloor: 2,
    toFloor: 3,
    lowX: 37.0,
    highX: 23.0,
    minX: 23.0,
    maxX: 37.0,
    zCenter: 3.6,
    minZ: 2.0,
    maxZ: 5.2,
    lowY: FLOOR_Y[2],
    highY: FLOOR_Y[3],
    label: 'F2 ↔ F3',
  },
];

// Floor 3 escalator top-exit decks linking west-2-3 & east-2-3 to the South F3 balcony
export const F3_ENTRY_DECKS = [
  { id: 'f3-deck-west', minX: -23.0, maxX: -18.2, minZ: 1.8, maxZ: BALCONY_INNER_Z },
  { id: 'f3-deck-east', minX: 18.2, maxX: 23.0, minZ: 1.8, maxZ: BALCONY_INNER_Z },
] as const;

interface StoreOpts {
  hasBeds?: boolean;
  isMedical?: 'pharmacy' | 'clinic';
  lootTheme?: 'food' | 'ammo' | 'medical' | 'general';
}

function makeStore(
  index: number,
  floor: FloorNumber,
  id: string,
  name: string,
  shortLabel: string,
  side: 'north' | 'south',
  col: number,
  accentColor: string,
  floorColor: string,
  wallTint: string,
  guardianDamage: number,
  hitsToKill: number,
  guardianScale: number,
  guardianHp: number,
  guardianTier: 1 | 2 | 3 | 4,
  signatureWeapons: WeaponId[],
  opts: StoreOpts = {}
): StoreDef {
  const cx = COL_CENTERS[col];
  const minX = cx - STORE_WIDTH / 2;
  const maxX = cx + STORE_WIDTH / 2;
  const isNorth = side === 'north';
  const minZ = isNorth ? -(ATRIUM_HALF_Z + STORE_DEPTH) : ATRIUM_HALF_Z;
  const maxZ = isNorth ? -ATRIUM_HALF_Z : ATRIUM_HALF_Z + STORE_DEPTH;
  const centerZ = (minZ + maxZ) / 2;
  const doorZ = isNorth ? -ATRIUM_HALF_Z : ATRIUM_HALF_Z;
  const backZ = isNorth ? centerZ - 4.2 : centerZ + 4.2;
  const dropZ = isNorth ? centerZ + 1.5 : centerZ - 1.5;

  const hasAoeSlam = guardianTier >= 3;
  const turnSpeed =
    guardianTier === 4 ? 1.55 : guardianTier === 3 ? 2.1 : guardianTier === 2 ? 3.2 : 4.2;

  return {
    id,
    index,
    floor,
    floorY: FLOOR_Y[floor],
    name,
    shortLabel,
    side,
    centerX: cx,
    centerZ,
    minX,
    maxX,
    minZ,
    maxZ,
    doorX: cx,
    doorZ,
    accentColor,
    floorColor,
    wallTint,
    guardianDamage,
    hitsToKill,
    guardianScale,
    guardianHp,
    guardianTier,
    hasAoeSlam,
    turnSpeed,
    guardianSpawn: [cx, backZ],
    dropSpawn: [cx, dropZ],
    signatureWeapons,
    hasBeds: opts.hasBeds,
    isMedical: opts.isMedical,
    lootTheme: opts.lootTheme ?? (opts.isMedical ? 'medical' : 'general'),
  };
}

export const STORES: StoreDef[] = [
  // ===================== FLOOR 1 (y = 0.0m, 10 existing stores) =====================
  makeStore(1, 1, 'clothing', 'Clothing Store', 'CLOTH', 'north', 0, '#EC4899', '#F5E8EF', '#FDF2F8', 10, 10, 0.6, 45, 1, ['crowbar']),
  makeStore(2, 1, 'toy', 'Toy Store', 'TOYS', 'north', 1, '#F59E0B', '#FEF3C7', '#FFFBEB', 10, 10, 0.7, 55, 1, ['toy_blaster']),
  makeStore(3, 1, 'bookstore', 'Bookstore', 'BOOKS', 'north', 2, '#3B82F6', '#E8EEF7', '#EFF6FF', 11, 10, 0.85, 70, 1, ['bat']),
  makeStore(4, 1, 'electronics', 'Electronics Store', 'ELEC', 'north', 3, '#06B6D4', '#E0F2FE', '#ECFEFF', 13, 8, 1.05, 95, 2, ['toy_blaster', 'bat'], { lootTheme: 'ammo' }),
  makeStore(5, 1, 'hardware', 'Hardware Store', 'HDWR', 'north', 4, '#EA580C', '#EFECE6', '#FFF7ED', 15, 7, 1.3, 130, 2, ['fire_axe', 'sledgehammer']),

  makeStore(6, 1, 'mattress', 'Mattress Store', 'BEDS', 'south', 0, '#8B5CF6', '#EDE9FE', '#F5F3FF', 17, 6, 1.5, 160, 3, ['bat'], { hasBeds: true }),
  makeStore(7, 1, 'sporting', 'Sporting Goods', 'SPORT', 'south', 1, '#10B981', '#E6F7F0', '#ECFDF5', 19, 6, 1.75, 190, 3, ['bat', 'sledgehammer']),
  makeStore(8, 1, 'security', 'Security Office', 'SEC', 'south', 2, '#2563EB', '#E2E8F0', '#F1F5F9', 20, 5, 2.0, 225, 3, ['pistol_9mm', 'tactical_45'], { lootTheme: 'ammo' }),
  makeStore(9, 1, 'food_court', 'Food Court', 'FOOD', 'south', 3, '#EF4444', '#FCE8E6', '#FEF2F2', 26, 4, 2.3, 280, 4, ['ak_rifle', 'fire_axe'], { lootTheme: 'food' }),
  makeStore(10, 1, 'pharmacy', 'Pharmacy', 'PHARM', 'south', 4, '#14B8A6', '#E6F7F5', '#F0FDFA', 34, 3, 2.6, 350, 4, ['suppressed_ar', 'ak_rifle'], { isMedical: 'pharmacy' }),

  // ===================== FLOOR 2 (y = 7.5m, 10 new mid-tier stores) =====================
  makeStore(11, 2, 'f2_arcade', 'Arcade', 'ARCD', 'north', 0, '#D946EF', '#F6E8FA', '#FDF4FF', 11, 9, 0.75, 65, 1, ['toy_blaster']),
  makeStore(12, 2, 'f2_bakery', 'Bakery & Cafe', 'CAFE', 'north', 1, '#F97316', '#FDEEE2', '#FFF7ED', 12, 9, 0.85, 80, 1, ['crowbar', 'bat'], { lootTheme: 'food' }),
  makeStore(13, 2, 'f2_optical', 'Optical Shop', 'OPTIC', 'north', 2, '#0EA5E9', '#E4F2FC', '#F0F9FF', 13, 8, 1.0, 95, 2, ['toy_blaster', 'pistol_9mm']),
  makeStore(14, 2, 'f2_home_goods', 'Home Goods', 'HOME', 'north', 3, '#84CC16', '#EFF6E2', '#F7FEE7', 14, 7, 1.15, 115, 2, ['bat', 'fire_axe']),
  makeStore(15, 2, 'f2_furniture', 'Furniture Showroom', 'BEDS', 'north', 4, '#9333EA', '#EFE8FA', '#FAF5FF', 17, 6, 1.5, 160, 3, ['fire_axe'], { hasBeds: true }),

  makeStore(16, 2, 'f2_outdoor', 'Outdoor & Camping', 'CAMP', 'south', 0, '#059669', '#E4F5EE', '#ECFDF5', 19, 6, 1.7, 185, 3, ['fire_axe', 'sledgehammer']),
  makeStore(17, 2, 'f2_tech_lab', 'Tech Lab', 'TECH', 'south', 1, '#0284C7', '#E1EFF8', '#F0F9FF', 20, 5, 1.9, 215, 3, ['pistol_9mm', 'tactical_45'], { lootTheme: 'ammo' }),
  makeStore(18, 2, 'f2_tailor', 'Tailor & Gear', 'GEAR', 'south', 2, '#E11D48', '#FAE8EC', '#FFF1F2', 22, 5, 2.05, 240, 3, ['tactical_45', 'sledgehammer']),
  makeStore(19, 2, 'f2_bistro', 'Bistro Food Deck', 'BISTR', 'south', 3, '#DC2626', '#FBE9E8', '#FEF2F2', 26, 4, 2.25, 275, 4, ['ak_rifle', 'fire_axe'], { lootTheme: 'food' }),
  makeStore(20, 2, 'f2_urgent_care', 'Urgent Care Clinic', 'MED', 'south', 4, '#0D9488', '#E2F5F2', '#F0FDFA', 28, 4, 2.35, 305, 4, ['tactical_45', 'suppressed_ar'], { isMedical: 'clinic' }),

  // ===================== FLOOR 3 (y = 15.0m, 10 new high-tier stores) =====================
  makeStore(21, 3, 'f3_gift_gallery', 'Gift Gallery', 'GIFTS', 'north', 0, '#F43F5E', '#FBEAEF', '#FFF1F2', 12, 9, 0.85, 80, 1, ['bat']),
  makeStore(22, 3, 'f3_vinyl', 'Vinyl & Media', 'VINYL', 'north', 1, '#6366F1', '#EAEBFA', '#EEF2FF', 13, 8, 1.0, 100, 2, ['toy_blaster', 'pistol_9mm']),
  makeStore(23, 3, 'f3_coffee', 'Coffee Roastery', 'COFF', 'north', 2, '#B45309', '#F6EEE4', '#FFFBEB', 15, 7, 1.2, 125, 2, ['bat', 'fire_axe'], { lootTheme: 'food' }),
  makeStore(24, 3, 'f3_hardware_depot', 'Hardware Depot', 'DEPOT', 'north', 3, '#EA580C', '#F2ECE6', '#FFF7ED', 16, 7, 1.35, 145, 2, ['fire_axe', 'sledgehammer']),
  makeStore(25, 3, 'f3_lounge', 'Lounge Furniture', 'BEDS', 'north', 4, '#7C3AED', '#ECE8FB', '#F5F3FF', 17, 6, 1.5, 165, 3, ['sledgehammer'], { hasBeds: true }),

  makeStore(26, 3, 'f3_gym', 'Gym & Supplements', 'GYM', 'south', 0, '#16A34A', '#E7F6EC', '#F0FDF4', 20, 5, 1.85, 210, 3, ['sledgehammer', 'tactical_45']),
  makeStore(27, 3, 'f3_security_cmd', 'Security Command', 'CMD', 'south', 1, '#1D4ED8', '#E2E9F6', '#EFF6FF', 24, 5, 2.15, 260, 3, ['tactical_45', 'ak_rifle'], { lootTheme: 'ammo' }),
  makeStore(28, 3, 'f3_mega_food', 'Mega Food Hall', 'MFOOD', 'south', 2, '#E11D48', '#FCE8EC', '#FFF1F2', 28, 4, 2.35, 300, 4, ['ak_rifle', 'sledgehammer'], { lootTheme: 'food' }),
  makeStore(29, 3, 'f3_tactical', 'Tactical Surplus', 'TACT', 'south', 3, '#334155', '#E2E8F0', '#F1F5F9', 30, 4, 2.45, 330, 4, ['ak_rifle', 'suppressed_ar'], { lootTheme: 'ammo' }),
  makeStore(30, 3, 'f3_pharmacy_vault', 'Main Pharmacy Vault', 'VAULT', 'south', 4, '#14B8A6', '#E1F7F4', '#F0FDFA', 34, 3, 2.6, 380, 4, ['suppressed_ar', 'ak_rifle'], { isMedical: 'pharmacy' }),
];

export const STORES_BY_FLOOR: Record<FloorNumber, StoreDef[]> = {
  1: STORES.filter((s) => s.floor === 1),
  2: STORES.filter((s) => s.floor === 2),
  3: STORES.filter((s) => s.floor === 3),
};

export const STORE_BY_ID: Record<string, StoreDef> = Object.fromEntries(
  STORES.map((s) => [s.id, s])
);

export interface AtriumProp {
  id: string;
  floor: FloorNumber;
  kind: 'planter' | 'bench';
  x: number;
  z: number;
  width: number;
  depth: number;
  rotationY?: number;
}

// Floor 1 atrium planters & benches (barricaded escalators removed — replaced by walkable ramps!)
export const ATRIUM_PROPS: AtriumProp[] = [
  { id: 'planter-1', floor: 1, kind: 'planter', x: -27, z: 0, width: 3.0, depth: 3.0 },
  { id: 'planter-2', floor: 1, kind: 'planter', x: -9, z: 0, width: 3.4, depth: 3.4 },
  { id: 'planter-3', floor: 1, kind: 'planter', x: 9, z: 0, width: 3.4, depth: 3.4 },
  { id: 'planter-4', floor: 1, kind: 'planter', x: 27, z: 0, width: 3.0, depth: 3.0 },

  { id: 'bench-1', floor: 1, kind: 'bench', x: -18, z: -2.6, width: 3.2, depth: 1.0 },
  { id: 'bench-2', floor: 1, kind: 'bench', x: -18, z: 2.6, width: 3.2, depth: 1.0 },
  { id: 'bench-3', floor: 1, kind: 'bench', x: 0, z: -3.2, width: 3.2, depth: 1.0 },
  { id: 'bench-4', floor: 1, kind: 'bench', x: 0, z: 3.2, width: 3.2, depth: 1.0 },
  { id: 'bench-5', floor: 1, kind: 'bench', x: 18, z: -2.6, width: 3.2, depth: 1.0 },
  { id: 'bench-6', floor: 1, kind: 'bench', x: 18, z: 2.6, width: 3.2, depth: 1.0 },
];

// Build shelves & beds for all 30 stores across Floors 1, 2, and 3
export const STORE_SHELVES: ShelfSpot[] = [];

for (const store of STORES) {
  const dir = store.side === 'north' ? -1 : 1;
  if (store.hasBeds) {
    STORE_SHELVES.push({
      id: `${store.id}-bed-1`,
      storeId: store.id,
      floor: store.floor,
      y: store.floorY,
      x: store.centerX - 4.4,
      z: store.centerZ + dir * 0.4,
      width: 2.5,
      depth: 4.0,
      height: 1.0,
      lootType: 'bed',
      color: '#A78BFA',
    });
    STORE_SHELVES.push({
      id: `${store.id}-bed-2`,
      storeId: store.id,
      floor: store.floor,
      y: store.floorY,
      x: store.centerX + 4.4,
      z: store.centerZ + dir * 0.4,
      width: 2.5,
      depth: 4.0,
      height: 1.0,
      lootType: 'bed',
      color: '#8B5CF6',
    });
    STORE_SHELVES.push({
      id: `${store.id}-supply-1`,
      storeId: store.id,
      floor: store.floor,
      y: store.floorY,
      x: store.centerX,
      z: store.centerZ + dir * 5.8,
      width: 4.6,
      depth: 1.4,
      height: 1.4,
      lootType: 'supply',
      color: '#C4B5FD',
    });
  } else {
    STORE_SHELVES.push({
      id: `${store.id}-shelf-L`,
      storeId: store.id,
      floor: store.floor,
      y: store.floorY,
      x: store.centerX - 4.3,
      z: store.centerZ - dir * 0.5,
      width: 2.0,
      depth: 5.0,
      height: 2.0,
      lootType: 'supply',
      color: store.accentColor,
    });
    STORE_SHELVES.push({
      id: `${store.id}-shelf-R`,
      storeId: store.id,
      floor: store.floor,
      y: store.floorY,
      x: store.centerX + 4.3,
      z: store.centerZ - dir * 0.5,
      width: 2.0,
      depth: 5.0,
      height: 2.0,
      lootType: 'weapon',
      weaponId: store.signatureWeapons[0],
      color: store.accentColor,
    });
    const secondWeapon = store.signatureWeapons[1];
    STORE_SHELVES.push({
      id: `${store.id}-shelf-B`,
      storeId: store.id,
      floor: store.floor,
      y: store.floorY,
      x: store.centerX,
      z: store.centerZ + dir * 5.8,
      width: 5.2,
      depth: 1.5,
      height: 1.5,
      lootType: secondWeapon ? 'weapon' : 'supply',
      weaponId: secondWeapon,
      color: store.accentColor,
    });
  }
}

export const SHELVES_BY_FLOOR: Record<FloorNumber, ShelfSpot[]> = {
  1: STORE_SHELVES.filter((s) => s.floor === 1),
  2: STORE_SHELVES.filter((s) => s.floor === 2),
  3: STORE_SHELVES.filter((s) => s.floor === 3),
};

// ===================== FLOOR-PARTITIONED STATIC COLLIDERS =====================
export const COLLIDERS_BY_FLOOR: Record<FloorNumber, AABB[]> = {
  1: [],
  2: [],
  3: [],
};

const HALF_T = WALL_THICKNESS / 2;
const OUTER_Z = ATRIUM_HALF_Z + STORE_DEPTH; // 27
const RAIL_T = 0.34;
const RAIL_H = 1.25;

for (const floor of [1, 2, 3] as FloorNumber[]) {
  const fy = FLOOR_Y[floor];
  const list = COLLIDERS_BY_FLOOR[floor];

  // Outer Mall Perimeter Walls on this floor
  list.push(
    { minX: -MALL_HALF_W - 1, maxX: MALL_HALF_W + 1, minZ: -OUTER_Z - 1, maxZ: -OUTER_Z + HALF_T, minY: fy, maxY: fy + STORE_WALL_HEIGHT, floor, tag: 'wall' },
    { minX: -MALL_HALF_W - 1, maxX: MALL_HALF_W + 1, minZ: OUTER_Z - HALF_T, maxZ: OUTER_Z + 1, minY: fy, maxY: fy + STORE_WALL_HEIGHT, floor, tag: 'wall' },
    { minX: -MALL_HALF_W - 1, maxX: -MALL_HALF_W + HALF_T, minZ: -OUTER_Z - 1, maxZ: OUTER_Z + 1, minY: fy, maxY: fy + FLOOR_HEIGHT, floor, tag: 'wall' },
    { minX: MALL_HALF_W - HALF_T, maxX: MALL_HALF_W + 1, minZ: -OUTER_Z - 1, maxZ: OUTER_Z + 1, minY: fy, maxY: fy + FLOOR_HEIGHT, floor, tag: 'wall' }
  );

  // Divider walls between stores (X = -27, -9, +9, +27)
  for (const divX of [-27, -9, 9, 27]) {
    list.push(
      { minX: divX - HALF_T, maxX: divX + HALF_T, minZ: -OUTER_Z, maxZ: -ATRIUM_HALF_Z, minY: fy, maxY: fy + STORE_WALL_HEIGHT, floor, tag: 'wall' },
      { minX: divX - HALF_T, maxX: divX + HALF_T, minZ: ATRIUM_HALF_Z, maxZ: OUTER_Z, minY: fy, maxY: fy + STORE_WALL_HEIGHT, floor, tag: 'wall' }
    );
  }

  // Storefront walls with 6.4m centered open doorways
  for (const store of STORES_BY_FLOOR[floor]) {
    const zLine = store.side === 'north' ? -ATRIUM_HALF_Z : ATRIUM_HALF_Z;
    list.push(
      { minX: store.minX, maxX: store.doorX - DOOR_HALF_WIDTH, minZ: zLine - HALF_T, maxZ: zLine + HALF_T, minY: fy, maxY: fy + STORE_WALL_HEIGHT, floor, tag: 'wall' },
      { minX: store.doorX + DOOR_HALF_WIDTH, maxX: store.maxX, minZ: zLine - HALF_T, maxZ: zLine + HALF_T, minY: fy, maxY: fy + STORE_WALL_HEIGHT, floor, tag: 'wall' }
    );
  }

  // Interior shelves & beds on this floor
  for (const shelf of SHELVES_BY_FLOOR[floor]) {
    list.push({
      minX: shelf.x - shelf.width / 2,
      maxX: shelf.x + shelf.width / 2,
      minZ: shelf.z - shelf.depth / 2,
      maxZ: shelf.z + shelf.depth / 2,
      minY: fy,
      maxY: fy + shelf.height,
      floor,
      tag: shelf.lootType === 'bed' ? 'bed' : 'shelf',
    });
  }
}

// Floor 1 Atrium planters, benches, and low-end side guide rails on F1->F2 ramps
for (const prop of ATRIUM_PROPS) {
  COLLIDERS_BY_FLOOR[prop.floor].push({
    minX: prop.x - prop.width / 2,
    maxX: prop.x + prop.width / 2,
    minZ: prop.z - prop.depth / 2,
    maxZ: prop.z + prop.depth / 2,
    minY: FLOOR_Y[prop.floor],
    maxY: FLOOR_Y[prop.floor] + (prop.kind === 'bench' ? 1.0 : 1.2),
    floor: prop.floor,
    tag: prop.kind,
  });
}

// Guide sidewalls along the ground-level lower half of F1->F2 ramps (prevents clipping sideways through ramp base)
for (const ramp of ESCALATOR_RAMPS) {
  if (ramp.fromFloor === 1) {
    const lowHalfMinX = ramp.end === 'west' ? -29.2 : 23.0;
    const lowHalfMaxX = ramp.end === 'west' ? -23.0 : 29.2;
    COLLIDERS_BY_FLOOR[1].push(
      { minX: lowHalfMinX, maxX: lowHalfMaxX, minZ: ramp.minZ - 0.28, maxZ: ramp.minZ, minY: 0, maxY: 2.8, floor: 1, tag: 'ramp_rail' },
      { minX: lowHalfMinX, maxX: lowHalfMaxX, minZ: ramp.maxZ, maxZ: ramp.maxZ + 0.28, minY: 0, maxY: 2.8, floor: 1, tag: 'ramp_rail' }
    );
  }
}

// Floor 2 Mezzanine Balcony Safety Railings (open ONLY at the 4 ramp portals on West/East edges)
{
  const fy = FLOOR_Y[2];
  const f2 = COLLIDERS_BY_FLOOR[2];
  // North & South continuous void railings
  f2.push(
    { minX: -LANDING_INNER_X, maxX: LANDING_INNER_X, minZ: -BALCONY_INNER_Z, maxZ: -BALCONY_INNER_Z + RAIL_T, minY: fy, maxY: fy + RAIL_H, floor: 2, tag: 'railing' },
    { minX: -LANDING_INNER_X, maxX: LANDING_INNER_X, minZ: BALCONY_INNER_Z - RAIL_T, maxZ: BALCONY_INNER_Z, minY: fy, maxY: fy + RAIL_H, floor: 2, tag: 'railing' }
  );
  // West & East landing edge railings (leaving z in [-5.2, -2.0] and [+2.0, +5.2] open for ramps!)
  for (const edgeMinX of [-LANDING_INNER_X, LANDING_INNER_X - RAIL_T]) {
    const edgeMaxX = edgeMinX + RAIL_T;
    f2.push(
      { minX: edgeMinX, maxX: edgeMaxX, minZ: -BALCONY_INNER_Z, maxZ: -5.2, minY: fy, maxY: fy + RAIL_H, floor: 2, tag: 'railing' },
      { minX: edgeMinX, maxX: edgeMaxX, minZ: -2.0, maxZ: 2.0, minY: fy, maxY: fy + RAIL_H, floor: 2, tag: 'railing' },
      { minX: edgeMinX, maxX: edgeMaxX, minZ: 5.2, maxZ: BALCONY_INNER_Z, minY: fy, maxY: fy + RAIL_H, floor: 2, tag: 'railing' }
    );
  }
}

// Floor 3 Mezzanine Balcony Safety Railings (open ONLY into the two F3 escalator entry decks)
{
  const fy = FLOOR_Y[3];
  const f3 = COLLIDERS_BY_FLOOR[3];
  // North continuous void railing
  f3.push({ minX: -LANDING_INNER_X, maxX: LANDING_INNER_X, minZ: -BALCONY_INNER_Z, maxZ: -BALCONY_INNER_Z + RAIL_T, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' });
  // West & East completely solid landing edge railings
  f3.push(
    { minX: -LANDING_INNER_X, maxX: -LANDING_INNER_X + RAIL_T, minZ: -BALCONY_INNER_Z, maxZ: BALCONY_INNER_Z, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' },
    { minX: LANDING_INNER_X - RAIL_T, maxX: LANDING_INNER_X, minZ: -BALCONY_INNER_Z, maxZ: BALCONY_INNER_Z, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' }
  );
  // South void railing split cleanly around West (-23..-18.2) & East (+18.2..+23) F3 Entry Decks
  f3.push(
    { minX: -LANDING_INNER_X, maxX: -23.0, minZ: BALCONY_INNER_Z - RAIL_T, maxZ: BALCONY_INNER_Z, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' },
    { minX: -18.2, maxX: 18.2, minZ: BALCONY_INNER_Z - RAIL_T, maxZ: BALCONY_INNER_Z, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' },
    { minX: 23.0, maxX: LANDING_INNER_X, minZ: BALCONY_INNER_Z - RAIL_T, maxZ: BALCONY_INNER_Z, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' }
  );
  // Guardrails enclosing West & East F3 Entry Decks (leaving ramp mouth at x = ±23 and south edge z = +5.8 open)
  f3.push(
    // West F3 Deck: North rail + East rail
    { minX: -23.0, maxX: -18.2, minZ: 1.8, maxZ: 1.8 + RAIL_T, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' },
    { minX: -18.2 - RAIL_T, maxX: -18.2, minZ: 1.8, maxZ: BALCONY_INNER_Z, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' },
    // East F3 Deck: North rail + West rail
    { minX: 18.2, maxX: 23.0, minZ: 1.8, maxZ: 1.8 + RAIL_T, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' },
    { minX: 18.2, maxX: 18.2 + RAIL_T, minZ: 1.8, maxZ: BALCONY_INNER_Z, minY: fy, maxY: fy + RAIL_H, floor: 3, tag: 'railing' }
  );
}

// Flat combined list (for backward-compatible raycasts + floor slabs)
export const STATIC_COLLIDERS: AABB[] = [
  ...COLLIDERS_BY_FLOOR[1],
  ...COLLIDERS_BY_FLOOR[2],
  ...COLLIDERS_BY_FLOOR[3],
  // Solid floor/ceiling slabs blocking ranged raycasts vertically between floors!
  // Floor 2 North & South store + balcony slabs (y = 6.2..7.5)
  { minX: -MALL_HALF_W, maxX: MALL_HALF_W, minZ: -OUTER_Z, maxZ: -BALCONY_INNER_Z, minY: 6.2, maxY: FLOOR_Y[2], tag: 'slab' },
  { minX: -MALL_HALF_W, maxX: MALL_HALF_W, minZ: BALCONY_INNER_Z, maxZ: OUTER_Z, minY: 6.2, maxY: FLOOR_Y[2], tag: 'slab' },
  { minX: -MALL_HALF_W, maxX: -LANDING_INNER_X, minZ: -BALCONY_INNER_Z, maxZ: BALCONY_INNER_Z, minY: 6.2, maxY: FLOOR_Y[2], tag: 'slab' },
  { minX: LANDING_INNER_X, maxX: MALL_HALF_W, minZ: -BALCONY_INNER_Z, maxZ: BALCONY_INNER_Z, minY: 6.2, maxY: FLOOR_Y[2], tag: 'slab' },
  // Floor 3 North & South store + balcony slabs (y = 13.7..15.0)
  { minX: -MALL_HALF_W, maxX: MALL_HALF_W, minZ: -OUTER_Z, maxZ: -BALCONY_INNER_Z, minY: 13.7, maxY: FLOOR_Y[3], tag: 'slab' },
  { minX: -MALL_HALF_W, maxX: MALL_HALF_W, minZ: BALCONY_INNER_Z, maxZ: OUTER_Z, minY: 13.7, maxY: FLOOR_Y[3], tag: 'slab' },
  { minX: -MALL_HALF_W, maxX: -LANDING_INNER_X, minZ: -BALCONY_INNER_Z, maxZ: BALCONY_INNER_Z, minY: 13.7, maxY: FLOOR_Y[3], tag: 'slab' },
  { minX: LANDING_INNER_X, maxX: MALL_HALF_W, minZ: -BALCONY_INNER_Z, maxZ: BALCONY_INNER_Z, minY: 13.7, maxY: FLOOR_Y[3], tag: 'slab' },
];

// ===================== HEIGHT SOLVER & MULTI-FLOOR HELPERS =====================

export function getFloorFromY(y: number): FloorNumber {
  if (y >= 11.25) return 3;
  if (y >= 3.75) return 2;
  return 1;
}

function isOnUpperDeck(x: number, z: number, floor: 2 | 3): boolean {
  if (Math.abs(z) >= BALCONY_INNER_Z - 0.15) return true;
  if (Math.abs(x) >= LANDING_INNER_X - 0.15) return true;
  if (floor === 3) {
    for (let i = 0; i < F3_ENTRY_DECKS.length; i++) {
      const d = F3_ENTRY_DECKS[i];
      if (x >= d.minX - 0.15 && x <= d.maxX + 0.15 && z >= d.minZ - 0.15 && z <= d.maxZ + 0.15) {
        return true;
      }
    }
  }
  return false;
}

export function getRampElevation(ramp: EscalatorRamp, x: number): number {
  const span = ramp.highX - ramp.lowX;
  const t = Math.max(0, Math.min(1, (x - ramp.lowX) / span));
  return ramp.lowY + (ramp.highY - ramp.lowY) * t;
}

/**
 * Returns the escalator ramp currently supporting (x, z, y) within vertical snap tolerance (~1.8m),
 * or null if the entity is on a flat deck / store floor.
 */
export function getRampAt(
  x: number,
  z: number,
  currentY: number,
  snapTolerance = 1.8
): { ramp: EscalatorRamp; y: number } | null {
  let best: { ramp: EscalatorRamp; y: number } | null = null;
  let bestDiff = Infinity;

  for (let i = 0; i < ESCALATOR_RAMPS.length; i++) {
    const ramp = ESCALATOR_RAMPS[i];
    if (x >= ramp.minX - 0.25 && x <= ramp.maxX + 0.25 && z >= ramp.minZ && z <= ramp.maxZ) {
      const ry = getRampElevation(ramp, x);
      // SAFEGUARD #1: Never snap up more than ~1.8m above currentY!
      if (ry <= currentY + snapTolerance && ry >= currentY - 3.2) {
        const diff = Math.abs(ry - currentY);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = { ramp, y: ry };
        }
      }
    }
  }
  return best;
}

/**
 * SAFEGUARD #1: Continuous walkable floor height solver with ~1.8m upward snap tolerance.
 * - Prevents walking beside/beneath upper parallel ramps from snapping the player or bots up a floor.
 * - Ensures jumping on a sloped escalator ramp lands cleanly back onto that ramp surface.
 */
export function getWalkableFloorHeight(
  x: number,
  z: number,
  currentY: number,
  snapUpTolerance = 1.8
): number {
  let bestY = 0; // Floor 1 is always valid ground at y = 0

  // Check Floor 2 deck
  if (isOnUpperDeck(x, z, 2) && FLOOR_Y[2] <= currentY + snapUpTolerance) {
    if (FLOOR_Y[2] > bestY) bestY = FLOOR_Y[2];
  }

  // Check Floor 3 deck
  if (isOnUpperDeck(x, z, 3) && FLOOR_Y[3] <= currentY + snapUpTolerance) {
    if (FLOOR_Y[3] > bestY) bestY = FLOOR_Y[3];
  }

  // Check all 4 parallel escalator ramps within upward snap tolerance
  for (let i = 0; i < ESCALATOR_RAMPS.length; i++) {
    const ramp = ESCALATOR_RAMPS[i];
    if (x >= ramp.minX - 0.2 && x <= ramp.maxX + 0.2 && z >= ramp.minZ && z <= ramp.maxZ) {
      const ry = getRampElevation(ramp, x);
      if (ry <= currentY + snapUpTolerance && ry > bestY) {
        bestY = ry;
      }
    }
  }

  return bestY;
}

export function resolveCircleAABB(
  x: number,
  z: number,
  radius: number,
  colliders: AABB[] = COLLIDERS_BY_FLOOR[1]
): { x: number; z: number; collided: boolean } {
  let rx = x;
  let rz = z;
  let collided = false;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          const penLeft = Math.abs(rx - box.minX);
          const penRight = Math.abs(box.maxX - rx);
          const penTop = Math.abs(rz - box.minZ);
          const penBottom = Math.abs(box.maxZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = box.minX - radius;
          else if (minPen === penRight) rx = box.maxX + radius;
          else if (minPen === penTop) rz = box.minZ - radius;
          else rz = box.maxZ + radius;
        }
      }
    }
  }

  return { x: rx, z: rz, collided };
}

/**
 * Floor-partitioned collision resolver that seamlessly handles both flat floors AND ramp traversal!
 * While traversing an escalator ramp (off flat deck), clamps entity cleanly inside the ramp's
 * side guardrails so neither player nor bots can step sideways off a ramp into the atrium void.
 */
export function resolveCircleAABBOnFloor(
  x: number,
  z: number,
  y: number,
  radius: number
): { x: number; z: number; collided: boolean } {
  const onRamp = getRampAt(x, z, y, 1.8);
  const floor = getFloorFromY(y);
  const floorY = FLOOR_Y[floor];

  // If elevated noticeably along a sloped ramp (between decks), clamp cleanly inside the ramp corridor
  if (onRamp && Math.abs(y - floorY) > 0.35) {
    const clampedZ = Math.max(
      onRamp.ramp.minZ + radius,
      Math.min(onRamp.ramp.maxZ - radius, z)
    );
    const clampedX = Math.max(-MALL_HALF_W + radius, Math.min(MALL_HALF_W - radius, x));
    return { x: clampedX, z: clampedZ, collided: clampedZ !== z || clampedX !== x };
  }

  const res = resolveCircleAABB(x, z, radius, COLLIDERS_BY_FLOOR[floor]);

  // If entering/exiting a ramp mouth near a floor deck, gently keep within ramp sides once inside ramp X-span
  if (onRamp && x > onRamp.ramp.minX + 0.45 && x < onRamp.ramp.maxX - 0.45) {
    const cz = Math.max(onRamp.ramp.minZ + radius, Math.min(onRamp.ramp.maxZ - radius, res.z));
    if (cz !== res.z) {
      return { x: res.x, z: cz, collided: true };
    }
  }

  return res;
}

/**
 * 3D Ray-vs-AABB hit distance (for wall/shelf/floor-slab occlusion on ranged raycasts).
 */
export function raycastStaticColliders(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number
): number | null {
  let closest = maxDist;
  let hit = false;

  for (let i = 0; i < STATIC_COLLIDERS.length; i++) {
    const b = STATIC_COLLIDERS[i];
    const minY = b.minY ?? 0;
    const maxY = b.maxY ?? STORE_WALL_HEIGHT;

    let tmin = 0;
    let tmax = closest;

    if (Math.abs(dx) < 1e-6) {
      if (ox < b.minX || ox > b.maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (b.minX - ox) * inv;
      let t2 = (b.maxX - ox) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dy) < 1e-6) {
      if (oy < minY || oy > maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (minY - oy) * inv;
      let t2 = (maxY - oy) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dz) < 1e-6) {
      if (oz < b.minZ || oz > b.maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (b.minZ - oz) * inv;
      let t2 = (b.maxZ - oz) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0 && tmin < closest) {
      closest = tmin;
      hit = true;
    }
  }

  return hit ? closest : null;
}

export function getZoneNameAt(
  x: number,
  z: number,
  floor: FloorNumber = 1
): { name: string; store: StoreDef | null; fullLabel: string } {
  const floorStores = STORES_BY_FLOOR[floor];
  for (let i = 0; i < floorStores.length; i++) {
    const store = floorStores[i];
    if (x >= store.minX && x <= store.maxX && z >= store.minZ && z <= store.maxZ) {
      return { name: store.name, store, fullLabel: `F${floor} · ${store.name}` };
    }
  }
  const atriumName = floor === 1 ? 'Central Atrium' : `Mezzanine Walkway`;
  return { name: atriumName, store: null, fullLabel: `F${floor} · ${atriumName}` };
}

/**
 * Generates a guaranteed walkable atrium/balcony point on the requested floor.
 */
export function randomWalkablePointOnFloor(floor: FloorNumber): [number, number] {
  if (floor === 1) {
    const x = -MALL_HALF_W + 9 + Math.random() * (MALL_HALF_W * 2 - 18);
    const z = -ATRIUM_HALF_Z + 2.2 + Math.random() * (ATRIUM_HALF_Z * 2 - 4.4);
    return [x, z];
  }
  // Floors 2 & 3: pick North balcony, South balcony, or West/East landing
  const roll = Math.random();
  if (roll < 0.42) {
    // North balcony
    return [-40 + Math.random() * 80, -9.8 + Math.random() * 2.8];
  } else if (roll < 0.84) {
    // South balcony
    return [-40 + Math.random() * 80, 7.0 + Math.random() * 2.8];
  } else if (roll < 0.92) {
    // West landing
    return [-42.5 + Math.random() * 3.8, -4.5 + Math.random() * 9.0];
  } else {
    // East landing
    return [38.7 + Math.random() * 3.8, -4.5 + Math.random() * 9.0];
  }
}

/**
 * Escalator-waypoint steering helper for multi-floor AI bots.
 * Given a bot at (bx, bz, bFloor) wanting to reach targetFloor, returns the next world (wx, wz)
 * waypoint to guide it cleanly onto and up/down the nearest connecting escalator ramp.
 */
export function getEscalatorWaypoint(
  bx: number,
  bz: number,
  bFloor: FloorNumber,
  targetFloor: FloorNumber
): [number, number] {
  const goingUp = targetFloor > bFloor;
  const needFrom = goingUp ? bFloor : (bFloor - 1);
  const needTo = needFrom + 1;

  // Pick nearest of West or East ramp connecting needFrom <-> needTo
  let bestRamp: EscalatorRamp | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < ESCALATOR_RAMPS.length; i++) {
    const r = ESCALATOR_RAMPS[i];
    if (r.fromFloor === needFrom && r.toFloor === needTo) {
      const entryX = goingUp ? r.lowX : r.highX;
      const d = Math.hypot(entryX - bx, r.zCenter - bz);
      if (d < bestDist) {
        bestDist = d;
        bestRamp = r;
      }
    }
  }

  if (!bestRamp) return [bx, bz];

  const entryX = goingUp ? bestRamp.lowX : bestRamp.highX;
  const exitX = goingUp ? bestRamp.highX : bestRamp.lowX;
  const dirSign = Math.sign(exitX - entryX); // -1 if heading west, +1 if heading east

  // If bot is already lined up near or inside the ramp lane, drive straight through toward the exit landing!
  const insideLaneZ = bz >= bestRamp.minZ + 0.15 && bz <= bestRamp.maxZ - 0.15;
  const pastApproach =
    dirSign > 0 ? bx >= entryX - 2.6 && bx <= exitX + 2.2 : bx <= entryX + 2.6 && bx >= exitX - 2.2;

  if (insideLaneZ && pastApproach) {
    return [exitX + dirSign * 2.6, bestRamp.zCenter];
  }

  // Special case: on Floor 3 descending via west-2-3 or east-2-3, route through the F3 Entry Deck opening
  if (bFloor === 3 && !goingUp) {
    const deckCenterX = bestRamp.end === 'west' ? -20.6 : 20.6;
    if (bz > BALCONY_INNER_Z - 0.3 && Math.abs(bx - deckCenterX) > 2.2) {
      return [deckCenterX, 7.6]; // Walk along South F3 Balcony to the Entry Deck opening
    }
    if (bz > 5.0 && Math.abs(bx - deckCenterX) <= 2.8) {
      return [deckCenterX, bestRamp.zCenter]; // Step into the Entry Deck
    }
    return [entryX + dirSign * 1.0, bestRamp.zCenter];
  }

  // On Floor 2 heading to west/east landing ramp portals, route onto the landing cleanly around the void
  if (bFloor === 2 && Math.abs(bx) < LANDING_INNER_X + 0.5) {
    const landingX = bestRamp.end === 'west' ? -40.5 : 40.5;
    if (Math.abs(bz) >= BALCONY_INNER_Z - 0.4) {
      return [landingX, bz < 0 ? -8.2 : 8.2];
    }
    return [landingX, bestRamp.zCenter];
  }

  // Otherwise aim just in front of the ramp entrance
  return [entryX - dirSign * 1.8, bestRamp.zCenter];
}
