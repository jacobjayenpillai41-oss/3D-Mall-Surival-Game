export type WeaponId =
  | 'crowbar'
  | 'bat'
  | 'fire_axe'
  | 'sledgehammer'
  | 'toy_blaster'
  | 'pistol_9mm'
  | 'tactical_45'
  | 'ak_rifle'
  | 'suppressed_ar';

export type WeaponKind = 'melee' | 'ranged';
export type WeightClass = 'Light' | 'Medium' | 'Heavy';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  kind: WeaponKind;
  weightClass: WeightClass;
  damage: number;
  cooldown: number; // seconds between swings/shots
  moveSpeedMult: number; // 1.0 = 100%, 0.9 = 90%, 0.8 = 80%
  range: number; // melee reach or firearm raycast range
  noiseRadius: number; // meters — drives sound aggro
  aggroMult: number; // threat multiplier per point of damage
  magSize: number; // 0 for unlimited melee
  maxReserve: number; // 0 for unlimited melee
  reloadTime: number; // seconds
  hasSpotLight?: boolean;
  suppressed?: boolean;
  tracerColor?: string;
  accentColor: string;
  description: string;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  crowbar: {
    id: 'crowbar',
    name: 'Light Crowbar',
    shortName: 'Crowbar',
    kind: 'melee',
    weightClass: 'Light',
    damage: 16,
    cooldown: 0.35,
    moveSpeedMult: 1.0,
    range: 2.75,
    noiseRadius: 4.5,
    aggroMult: 0.8,
    magSize: 0,
    maxReserve: 0,
    reloadTime: 0,
    accentColor: '#EF4444',
    description: 'Fast 0.35s swing · 100% move speed · Low aggro',
  },
  bat: {
    id: 'bat',
    name: 'Baseball Bat',
    shortName: 'Bat',
    kind: 'melee',
    weightClass: 'Medium',
    damage: 32,
    cooldown: 0.65,
    moveSpeedMult: 0.9,
    range: 3.05,
    noiseRadius: 7.0,
    aggroMult: 1.15,
    magSize: 0,
    maxReserve: 0,
    reloadTime: 0,
    accentColor: '#D97706',
    description: 'Medium 0.65s swing · 90% move speed · Solid knockback',
  },
  fire_axe: {
    id: 'fire_axe',
    name: 'Fire Axe',
    shortName: 'Fire Axe',
    kind: 'melee',
    weightClass: 'Heavy',
    damage: 58,
    cooldown: 1.05,
    moveSpeedMult: 0.8,
    range: 3.35,
    noiseRadius: 9.5,
    aggroMult: 1.55,
    magSize: 0,
    maxReserve: 0,
    reloadTime: 0,
    accentColor: '#DC2626',
    description: 'Heavy 1.05s swing · 80% move speed · High damage',
  },
  sledgehammer: {
    id: 'sledgehammer',
    name: 'Sledgehammer',
    shortName: 'Sledge',
    kind: 'melee',
    weightClass: 'Heavy',
    damage: 66,
    cooldown: 1.05,
    moveSpeedMult: 0.8,
    range: 3.25,
    noiseRadius: 11.5,
    aggroMult: 1.75,
    magSize: 0,
    maxReserve: 0,
    reloadTime: 0,
    accentColor: '#64748B',
    description: 'Heavy 1.05s slam · 80% move speed · Devastating blow',
  },
  toy_blaster: {
    id: 'toy_blaster',
    name: 'Wooden Toy Blaster',
    shortName: 'Toy Blaster',
    kind: 'ranged',
    weightClass: 'Light',
    damage: 15,
    cooldown: 0.36,
    moveSpeedMult: 1.0,
    range: 28,
    noiseRadius: 9.0,
    aggroMult: 0.75,
    magSize: 12,
    maxReserve: 48,
    reloadTime: 1.1,
    tracerColor: '#FBBF24',
    accentColor: '#F59E0B',
    description: 'Toy Store dart blaster · Quiet & lightweight',
  },
  pistol_9mm: {
    id: 'pistol_9mm',
    name: '9mm Pistol',
    shortName: '9mm Pistol',
    kind: 'ranged',
    weightClass: 'Light',
    damage: 25,
    cooldown: 0.3,
    moveSpeedMult: 1.0,
    range: 38,
    noiseRadius: 22,
    aggroMult: 1.3,
    magSize: 15,
    maxReserve: 60,
    reloadTime: 1.25,
    tracerColor: '#FDE047',
    accentColor: '#94A3B8',
    description: 'Security sidearm · Crisp semi-auto accuracy',
  },
  tactical_45: {
    id: 'tactical_45',
    name: 'Tactical .45',
    shortName: 'Tactical .45',
    kind: 'ranged',
    weightClass: 'Light',
    damage: 34,
    cooldown: 0.36,
    moveSpeedMult: 0.98,
    range: 40,
    noiseRadius: 24,
    aggroMult: 1.4,
    magSize: 12,
    maxReserve: 48,
    reloadTime: 1.35,
    hasSpotLight: true,
    tracerColor: '#FEF08A',
    accentColor: '#38BDF8',
    description: 'Heavy .45 sidearm with built-in tactical SpotLight',
  },
  ak_rifle: {
    id: 'ak_rifle',
    name: 'AK Rifle',
    shortName: 'AK Rifle',
    kind: 'ranged',
    weightClass: 'Medium',
    damage: 28,
    cooldown: 0.16,
    moveSpeedMult: 0.92,
    range: 50,
    noiseRadius: 34,
    aggroMult: 1.85,
    magSize: 30,
    maxReserve: 90,
    reloadTime: 1.75,
    tracerColor: '#FB923C',
    accentColor: '#EA580C',
    description: 'Rapid automatic rifle · High DPS & loud report',
  },
  suppressed_ar: {
    id: 'suppressed_ar',
    name: 'Suppressed Scoped AR',
    shortName: 'Suppressed AR',
    kind: 'ranged',
    weightClass: 'Medium',
    damage: 38,
    cooldown: 0.22,
    moveSpeedMult: 0.95,
    range: 58,
    noiseRadius: 6.5,
    aggroMult: 0.5,
    magSize: 24,
    maxReserve: 72,
    reloadTime: 1.6,
    suppressed: true,
    tracerColor: '#67E8F9',
    accentColor: '#14B8A6',
    description: 'Precision silenced rifle · Minimal noise & low aggro',
  },
};

export interface WeaponInstance {
  id: WeaponId;
  ammo: number;
  reserve: number;
  upgradedMk2?: boolean;
}

export function getWeaponDamage(inst: WeaponInstance): number {
  const base = WEAPONS[inst.id].damage;
  return inst.upgradedMk2 ? Math.round(base * 1.25) : base;
}

export function getWeaponDisplayName(inst: WeaponInstance): string {
  const base = WEAPONS[inst.id].name;
  return inst.upgradedMk2 ? `${base} [MK-II]` : base;
}

export function getWeaponShortName(inst: WeaponInstance): string {
  const base = WEAPONS[inst.id].shortName;
  return inst.upgradedMk2 ? `${base} [MK-II]` : base;
}

export function createWeaponInstance(id: WeaponId): WeaponInstance {
  const def = WEAPONS[id];
  return {
    id,
    ammo: def.magSize,
    reserve: def.maxReserve > 0 ? Math.ceil(def.maxReserve * 0.5) : 0,
  };
}
