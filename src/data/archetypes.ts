export type ArchetypeId =
  | 'runner'
  | 'heavy'
  | 'medic'
  | 'scavenger'
  | 'marksman'
  | 'quartermaster'
  | 'diplomat';

export type RecruitPerkId = 'forager' | 'brawler' | 'spotter' | 'field_nurse';

export interface RecruitPerkDef {
  id: RecruitPerkId;
  name: string;
  accentColor: string;
  description: string;
}

export const RECRUIT_PERKS: Record<RecruitPerkId, RecruitPerkDef> = {
  forager: {
    id: 'forager',
    name: 'Forager',
    accentColor: '#EAB308',
    description: 'Periodically scavenges +1 Food or +8 loose ammo for the squad.',
  },
  brawler: {
    id: 'brawler',
    name: 'Brawler',
    accentColor: '#F97316',
    description: '+35 Max HP and heavy melee knockback against mall threats.',
  },
  spotter: {
    id: 'spotter',
    name: 'Spotter',
    accentColor: '#8B5CF6',
    description: '+10% ranged damage aura for nearby squadmates and the player.',
  },
  field_nurse: {
    id: 'field_nurse',
    name: 'Field Nurse',
    accentColor: '#10B981',
    description: 'Periodically tosses bandages to patch up injured teammates.',
  },
};

export const RECRUIT_PERK_LIST: RecruitPerkId[] = ['forager', 'brawler', 'spotter', 'field_nurse'];

export interface ArchetypeDef {
  id: ArchetypeId;
  name: string;
  botName: string;
  roleTag: string;
  accentColor: string;
  sleeveColor: string;
  capColor: string;
  vestColor: string;
  summary: string;
  perks: string[];
  // Concrete gameplay multipliers
  maxHp: number;
  sprintSpeedMult: number;
  staminaRegenMult: number;
  meleeDamageMult: number;
  rangedDamageMult: number;
  akDamageMult: number;
  suppressedArDamageMult: number;
  reloadSpeedMult: number; // 1.3 for Marksman (+30% faster reload)
  noiseMult: number; // 0.8 for Marksman (-20% weapon noise radius)
  revealsGuardianTags: boolean; // Marksman floating HP/threat intel
  ammoSaveChance: number; // 0.25 for Quartermaster
  hungerDrainMult: number; // 0.75 for Quartermaster (-25% squad hunger drain)
  guardianDropAmmoMult: number; // 1.3 for Quartermaster (+30% guardian supply ammo)
  pacifyChance: number; // 1.0 for Diplomat, 0.8 default
  recruitGiftThreshold: number; // 1 for Diplomat, 2 default
  recruitBonusHp: number; // +40 for Diplomat
  recruitDamageMult: number; // 1.3 for Diplomat
  heavyPenaltyFactor: number; // 1.0 = full penalty, 0.5 = halved penalty
  dragSpeedMult: number; // 0.6 = -40% slowdown, 1.0 = 0% slowdown
  aggroMult: number; // 2.0 for Runner
  startingBandages: number;
  reviveDuration: number; // seconds (4s normal, 2s Medic)
  reviveHpRatio: number; // 0.5 normal, 1.0 Medic
  allyPassiveRegenPerSec: number; // 2.8 for Medic
  maxBackpackSlots: number; // 12 normal, 36 Scavenger
  shelfLootMult: number; // 1.0 normal, 1.5 Scavenger
  hasTaunt: boolean;
}

export const ARCHETYPES: Record<ArchetypeId, ArchetypeDef> = {
  runner: {
    id: 'runner',
    name: 'Runner / Bait',
    botName: 'Dash',
    roleTag: 'Mobility & Aggro',
    accentColor: '#06B6D4',
    sleeveColor: '#0891B2',
    capColor: '#22D3EE',
    vestColor: '#164E63',
    summary: 'Outpace towering store juggernauts and draw heat away from cover.',
    perks: [
      '+25% sprint speed & stamina regen',
      'Loud gunfire generates 2x enemy aggro',
      'Press [X] to Taunt shout & pull nearby brutes',
    ],
    maxHp: 100,
    sprintSpeedMult: 1.25,
    staminaRegenMult: 1.25,
    meleeDamageMult: 1.0,
    rangedDamageMult: 1.0,
    akDamageMult: 1.0,
    suppressedArDamageMult: 1.0,
    reloadSpeedMult: 1.0,
    noiseMult: 1.0,
    revealsGuardianTags: false,
    ammoSaveChance: 0,
    hungerDrainMult: 1.0,
    guardianDropAmmoMult: 1.0,
    pacifyChance: 0.8,
    recruitGiftThreshold: 2,
    recruitBonusHp: 0,
    recruitDamageMult: 1.0,
    heavyPenaltyFactor: 1.0,
    dragSpeedMult: 0.6,
    aggroMult: 2.0,
    startingBandages: 0,
    reviveDuration: 4.0,
    reviveHpRatio: 0.5,
    allyPassiveRegenPerSec: 0,
    maxBackpackSlots: 12,
    shelfLootMult: 1.0,
    hasTaunt: true,
  },
  heavy: {
    id: 'heavy',
    name: 'Heavy',
    botName: 'Tank',
    roleTag: 'Bruiser & Hauler',
    accentColor: '#F97316',
    sleeveColor: '#EA580C',
    capColor: '#FB923C',
    vestColor: '#431407',
    summary: 'Absorb heavy slams, crush guardians, and haul downed teammates at full speed.',
    perks: [
      '+50% max HP (150 HP) & +35% melee / AK Rifle damage',
      'Halves heavy-melee movement speed penalties',
      '0% movement slowdown while dragging downed allies',
    ],
    maxHp: 150,
    sprintSpeedMult: 1.0,
    staminaRegenMult: 1.0,
    meleeDamageMult: 1.35,
    rangedDamageMult: 1.0,
    akDamageMult: 1.35,
    suppressedArDamageMult: 1.0,
    reloadSpeedMult: 1.0,
    noiseMult: 1.0,
    revealsGuardianTags: false,
    ammoSaveChance: 0,
    hungerDrainMult: 1.0,
    guardianDropAmmoMult: 1.0,
    pacifyChance: 0.8,
    recruitGiftThreshold: 2,
    recruitBonusHp: 0,
    recruitDamageMult: 1.0,
    heavyPenaltyFactor: 0.5,
    dragSpeedMult: 1.0,
    aggroMult: 1.0,
    startingBandages: 0,
    reviveDuration: 4.0,
    reviveHpRatio: 0.5,
    allyPassiveRegenPerSec: 0,
    maxBackpackSlots: 12,
    shelfLootMult: 1.0,
    hasTaunt: false,
  },
  medic: {
    id: 'medic',
    name: 'Medic',
    botName: 'Sam',
    roleTag: 'Field Support',
    accentColor: '#10B981',
    sleeveColor: '#059669',
    capColor: '#34D399',
    vestColor: '#064E3B',
    summary: 'Keep the Quad standing with rapid full-HP Pharmacy revives and passive healing.',
    perks: [
      'Starts Day 1 with +3 extra Bandages',
      'Pharmacy Revive Kits take 2s (half time) & restore 100% HP',
      'Passive slow HP regen for nearby healthy allies',
    ],
    maxHp: 100,
    sprintSpeedMult: 1.0,
    staminaRegenMult: 1.0,
    meleeDamageMult: 1.0,
    rangedDamageMult: 1.0,
    akDamageMult: 1.0,
    suppressedArDamageMult: 1.0,
    reloadSpeedMult: 1.0,
    noiseMult: 1.0,
    revealsGuardianTags: false,
    ammoSaveChance: 0,
    hungerDrainMult: 1.0,
    guardianDropAmmoMult: 1.0,
    pacifyChance: 0.8,
    recruitGiftThreshold: 2,
    recruitBonusHp: 0,
    recruitDamageMult: 1.0,
    heavyPenaltyFactor: 1.0,
    dragSpeedMult: 0.6,
    aggroMult: 1.0,
    startingBandages: 3,
    reviveDuration: 2.0,
    reviveHpRatio: 1.0,
    allyPassiveRegenPerSec: 2.8,
    maxBackpackSlots: 12,
    shelfLootMult: 1.0,
    hasTaunt: false,
  },
  scavenger: {
    id: 'scavenger',
    name: 'Scavenger',
    botName: 'Kip',
    roleTag: 'Loot & Stealth',
    accentColor: '#EAB308',
    sleeveColor: '#CA8A04',
    capColor: '#FACC15',
    vestColor: '#422006',
    summary: 'Hoard an entire mall arsenal with 3x pack space and lethal suppressed precision.',
    perks: [
      '36-slot Backpack (3x default 12-slot capacity)',
      '+50% ammo and food gained per looted shelf',
      '+25% Suppressed Scoped AR damage',
    ],
    maxHp: 100,
    sprintSpeedMult: 1.0,
    staminaRegenMult: 1.0,
    meleeDamageMult: 1.0,
    rangedDamageMult: 1.0,
    akDamageMult: 1.0,
    suppressedArDamageMult: 1.25,
    reloadSpeedMult: 1.0,
    noiseMult: 1.0,
    revealsGuardianTags: false,
    ammoSaveChance: 0,
    hungerDrainMult: 1.0,
    guardianDropAmmoMult: 1.0,
    pacifyChance: 0.8,
    recruitGiftThreshold: 2,
    recruitBonusHp: 0,
    recruitDamageMult: 1.0,
    heavyPenaltyFactor: 1.0,
    dragSpeedMult: 0.6,
    aggroMult: 1.0,
    startingBandages: 0,
    reviveDuration: 4.0,
    reviveHpRatio: 0.5,
    allyPassiveRegenPerSec: 0,
    maxBackpackSlots: 36,
    shelfLootMult: 1.5,
    hasTaunt: false,
  },
  marksman: {
    id: 'marksman',
    name: 'Marksman',
    botName: 'Vex',
    roleTag: 'Precision & Recon',
    accentColor: '#8B5CF6',
    sleeveColor: '#7C3AED',
    capColor: '#A78BFA',
    vestColor: '#2E1065',
    summary: 'Drop threats from range with silent reloads and live guardian threat telemetry.',
    perks: [
      '+35% ranged damage & +30% faster reload speed',
      '-20% weapon noise radius on all attacks',
      'Reveals floating HP & threat tags on nearby guardians',
    ],
    maxHp: 100,
    sprintSpeedMult: 1.04,
    staminaRegenMult: 1.05,
    meleeDamageMult: 1.0,
    rangedDamageMult: 1.35,
    akDamageMult: 1.0,
    suppressedArDamageMult: 1.0,
    reloadSpeedMult: 1.3,
    noiseMult: 0.8,
    revealsGuardianTags: true,
    ammoSaveChance: 0,
    hungerDrainMult: 1.0,
    guardianDropAmmoMult: 1.0,
    pacifyChance: 0.8,
    recruitGiftThreshold: 2,
    recruitBonusHp: 0,
    recruitDamageMult: 1.0,
    heavyPenaltyFactor: 1.0,
    dragSpeedMult: 0.6,
    aggroMult: 0.85,
    startingBandages: 0,
    reviveDuration: 4.0,
    reviveHpRatio: 0.5,
    allyPassiveRegenPerSec: 0,
    maxBackpackSlots: 12,
    shelfLootMult: 1.0,
    hasTaunt: false,
  },
  quartermaster: {
    id: 'quartermaster',
    name: 'Quartermaster',
    botName: 'Jude',
    roleTag: 'Logistics & Ammo',
    accentColor: '#14B8A6',
    sleeveColor: '#0D9488',
    capColor: '#2DD4BF',
    vestColor: '#134E4A',
    summary: 'Stretch every magazine and ration across long 7-day sieges.',
    perks: [
      '25% chance to not consume ammo on firearm shots',
      '-25% squad hunger drain across Day & Night',
      '+30% bonus ammo from Guardian supply drops',
    ],
    maxHp: 110,
    sprintSpeedMult: 1.0,
    staminaRegenMult: 1.05,
    meleeDamageMult: 1.0,
    rangedDamageMult: 1.0,
    akDamageMult: 1.0,
    suppressedArDamageMult: 1.0,
    reloadSpeedMult: 1.08,
    noiseMult: 1.0,
    revealsGuardianTags: false,
    ammoSaveChance: 0.25,
    hungerDrainMult: 0.75,
    guardianDropAmmoMult: 1.3,
    pacifyChance: 0.8,
    recruitGiftThreshold: 2,
    recruitBonusHp: 0,
    recruitDamageMult: 1.0,
    heavyPenaltyFactor: 1.0,
    dragSpeedMult: 0.6,
    aggroMult: 1.0,
    startingBandages: 0,
    reviveDuration: 4.0,
    reviveHpRatio: 0.5,
    allyPassiveRegenPerSec: 0,
    maxBackpackSlots: 16,
    shelfLootMult: 1.15,
    hasTaunt: false,
  },
  diplomat: {
    id: 'diplomat',
    name: 'Diplomat',
    botName: 'Sora',
    roleTag: 'Recruiter & Leader',
    accentColor: '#F43F5E',
    sleeveColor: '#E11D48',
    capColor: '#FB7185',
    vestColor: '#4C0519',
    summary: 'Turn hostile mall roamers into a loyal, battle-hardened survivor army.',
    perks: [
      '100% pacification chance on Unfriendly/Hostile survivors',
      'Only 1 gift needed (instead of 2) to recruit Friendly survivors',
      'All recruited survivors gain +40 Max HP & +30% damage',
    ],
    maxHp: 100,
    sprintSpeedMult: 1.05,
    staminaRegenMult: 1.05,
    meleeDamageMult: 1.0,
    rangedDamageMult: 1.0,
    akDamageMult: 1.0,
    suppressedArDamageMult: 1.0,
    reloadSpeedMult: 1.0,
    noiseMult: 1.0,
    revealsGuardianTags: false,
    ammoSaveChance: 0,
    hungerDrainMult: 1.0,
    guardianDropAmmoMult: 1.0,
    pacifyChance: 1.0,
    recruitGiftThreshold: 1,
    recruitBonusHp: 40,
    recruitDamageMult: 1.3,
    heavyPenaltyFactor: 1.0,
    dragSpeedMult: 0.6,
    aggroMult: 1.0,
    startingBandages: 1,
    reviveDuration: 4.0,
    reviveHpRatio: 0.5,
    allyPassiveRegenPerSec: 0,
    maxBackpackSlots: 12,
    shelfLootMult: 1.0,
    hasTaunt: false,
  },
};

export const ARCHETYPE_LIST: ArchetypeDef[] = [
  ARCHETYPES.runner,
  ARCHETYPES.heavy,
  ARCHETYPES.medic,
  ARCHETYPES.scavenger,
  ARCHETYPES.marksman,
  ARCHETYPES.quartermaster,
  ARCHETYPES.diplomat,
];

/**
 * Picks 3 distinct unpicked archetypes for the 3 core AI Quad squadmates,
 * always guaranteeing a Medic is included if the player did not pick Medic.
 */
export function selectCoreAiArchetypes(
  playerArchetype: ArchetypeId
): [ArchetypeId, ArchetypeId, ArchetypeId] {
  const remaining = ARCHETYPE_LIST.map((a) => a.id).filter((id) => id !== playerArchetype);
  // Fisher-Yates shuffle
  for (let i = remaining.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = remaining[i];
    remaining[i] = remaining[j];
    remaining[j] = tmp;
  }

  const picked: ArchetypeId[] = [];
  if (playerArchetype !== 'medic') {
    picked.push('medic');
    for (const id of remaining) {
      if (id !== 'medic' && picked.length < 3) picked.push(id);
    }
  } else {
    picked.push(remaining[0], remaining[1], remaining[2]);
  }

  return [picked[0], picked[1], picked[2]];
}

/**
 * Computes effective weapon movement speed multiplier after applying Heavy's
 * halved heavy-melee penalty perk.
 */
export function getEffectiveWeaponMoveSpeed(
  baseMoveSpeedMult: number,
  archetype: ArchetypeDef
): number {
  if (baseMoveSpeedMult >= 1) return baseMoveSpeedMult;
  const penalty = 1 - baseMoveSpeedMult;
  return 1 - penalty * archetype.heavyPenaltyFactor;
}
