export type DifficultyId = 'scavenger' | 'survivor' | 'nightmare';

export interface DifficultySpawnCaps {
  rat: number;
  zombie: number;
  feral_runner: number;
  mall_raider: number;
  infected_brute: number;
}

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  tagline: string;
  accentColor: string;
  summary: string;
  dayCaps: DifficultySpawnCaps;
  nightCaps: DifficultySpawnCaps;
  extractionBonusZombies: number;
  daySpawnInterval: number;
  nightSpawnInterval: number;
  extractionSpawnInterval: number;
  maxSpawnsPerTickDay: number;
  maxSpawnsPerTickNight: number;
  enemyHpMult: number;
  enemyDamageMult: number;
  enemySpeedMult: number;
  lootBonusMult: number;
  bgFloorCap: number;
}

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  scavenger: {
    id: 'scavenger',
    label: 'Scavenger',
    tagline: 'Light Spawns · Exploration Focus',
    accentColor: '#10B981',
    summary: '-30% Enemy Damage · Calm Pacing · +25% Loot',
    dayCaps: {
      rat: 3,
      zombie: 2,
      feral_runner: 1,
      mall_raider: 0,
      infected_brute: 0,
    },
    nightCaps: {
      rat: 4,
      zombie: 3,
      feral_runner: 1,
      mall_raider: 1,
      infected_brute: 1,
    },
    extractionBonusZombies: 2,
    daySpawnInterval: 6.2,
    nightSpawnInterval: 4.6,
    extractionSpawnInterval: 3.4,
    maxSpawnsPerTickDay: 1,
    maxSpawnsPerTickNight: 2,
    enemyHpMult: 0.85,
    enemyDamageMult: 0.7,
    enemySpeedMult: 0.9,
    lootBonusMult: 1.25,
    bgFloorCap: 5,
  },
  survivor: {
    id: 'survivor',
    label: 'Survivor',
    tagline: 'Balanced Spawns · Tactical Horror',
    accentColor: '#F59E0B',
    summary: 'Controllable Waves · Standard Threat · Fair Loot',
    dayCaps: {
      rat: 3,
      zombie: 3,
      feral_runner: 1,
      mall_raider: 1,
      infected_brute: 1,
    },
    nightCaps: {
      rat: 4,
      zombie: 5,
      feral_runner: 2,
      mall_raider: 2,
      infected_brute: 1,
    },
    extractionBonusZombies: 3,
    daySpawnInterval: 4.8,
    nightSpawnInterval: 3.4,
    extractionSpawnInterval: 2.5,
    maxSpawnsPerTickDay: 1,
    maxSpawnsPerTickNight: 2,
    enemyHpMult: 1.0,
    enemyDamageMult: 1.0,
    enemySpeedMult: 1.0,
    lootBonusMult: 1.0,
    bgFloorCap: 7,
  },
  nightmare: {
    id: 'nightmare',
    label: 'Nightmare',
    tagline: 'Relentless Hordes · High Lethality',
    accentColor: '#EF4444',
    summary: 'Dense Waves · +35% Enemy Damage · Intense Nights',
    dayCaps: {
      rat: 5,
      zombie: 5,
      feral_runner: 2,
      mall_raider: 2,
      infected_brute: 1,
    },
    nightCaps: {
      rat: 6,
      zombie: 7,
      feral_runner: 4,
      mall_raider: 3,
      infected_brute: 2,
    },
    extractionBonusZombies: 5,
    daySpawnInterval: 2.8,
    nightSpawnInterval: 1.9,
    extractionSpawnInterval: 1.5,
    maxSpawnsPerTickDay: 2,
    maxSpawnsPerTickNight: 3,
    enemyHpMult: 1.2,
    enemyDamageMult: 1.35,
    enemySpeedMult: 1.12,
    lootBonusMult: 0.9,
    bgFloorCap: 10,
  },
};

export const DIFFICULTY_LIST: DifficultyConfig[] = [
  DIFFICULTIES.scavenger,
  DIFFICULTIES.survivor,
  DIFFICULTIES.nightmare,
];
