import { create } from 'zustand';
import {
  ARCHETYPES,
  selectCoreAiArchetypes,
  type ArchetypeId,
  type RecruitPerkId,
} from '../data/archetypes';
import { DIFFICULTIES, type DifficultyId } from '../data/difficulty';
import { STORES, type FloorNumber } from '../data/mallLayout';
import {
  createWeaponInstance,
  getWeaponDisplayName,
  WEAPONS,
  type WeaponId,
  type WeaponInstance,
} from '../data/weapons';

export type DayPhase = 'DAY' | 'NIGHT';
export type TimeScale = 1 | 5 | 10;
export type GameStatus = 'title' | 'playing' | 'gameover' | 'victory';
export type CameraMode = 'first' | 'third';
export type SurvivorDisposition = 'friendly' | 'thief' | 'hostile';
export type SquadmateStatus = 'alive' | 'downed' | 'dead';
export type AiMode = 'smart' | 'dumb';
export type GfxMode = 'potato' | 'balanced' | 'normal';
export type SquadCommandType = 'follow' | 'attack' | 'loot' | 'hold_rescue';
export type DamageDirection = 'all' | 'top' | 'bottom' | 'left' | 'right';
export type MallEventKind = 'power_outage' | 'supply_flare' | 'lockdown_surge';

export interface ActiveMallEvent {
  id: number;
  kind: MallEventKind;
  title: string;
  detail: string;
  remaining: number;
  duration: number;
  flarePos?: [number, number, number];
  flareFloor?: FloorNumber;
}

export type BotAiState =
  | 'FOLLOW'
  | 'WANDER_LOOT'
  | 'ENGAGE_KITE'
  | 'DRAG_RESCUE'
  | 'HOLD'
  | 'DOWNED';

export const PHASE_DURATION_SECONDS = 600; // 10 minutes DAY + 10 minutes NIGHT = 20 min full day
export const MAX_DAYS = 7;
export const EXTRACTION_HOLD_SECONDS = 15;
export const DEFAULT_MAX_BACKPACK_SLOTS = 12;
export const BLEEDOUT_DURATION_SECONDS = 90;

export type CraftRecipeId =
  | 'field_bandage'
  | 'trauma_medkit'
  | 'noisemaker_lure'
  | 'spike_trap'
  | 'reinforced_melee';

export interface CraftRecipeDef {
  id: CraftRecipeId;
  name: string;
  clothCost: number;
  scrapCost: number;
  outputLabel: string;
  description: string;
}

export const CRAFT_RECIPES: CraftRecipeDef[] = [
  {
    id: 'field_bandage',
    name: 'Field Bandage',
    clothCost: 2,
    scrapCost: 0,
    outputLabel: '+1 Bandage',
    description: 'Clean cloth wrap that restores +35 HP via [Q] or Inventory.',
  },
  {
    id: 'trauma_medkit',
    name: 'Trauma Medkit',
    clothCost: 3,
    scrapCost: 2,
    outputLabel: '+1 Medkit',
    description: 'High-output surgical kit restoring +75 HP. [Q] auto-uses below 45 HP.',
  },
  {
    id: 'noisemaker_lure',
    name: 'Noisemaker Lure',
    clothCost: 1,
    scrapCost: 2,
    outputLabel: '+1 Lure',
    description: 'Press [C] to throw. Blinks & beeps for 6s, pulling guardians & roamers.',
  },
  {
    id: 'spike_trap',
    name: 'Floor Spike Trap',
    clothCost: 1,
    scrapCost: 2,
    outputLabel: '+1 Trap',
    description: 'Press [B] to deploy on floor (max 4). Deals 45 DMG + slows enemies (3 charges).',
  },
  {
    id: 'reinforced_melee',
    name: 'Reinforced Melee',
    clothCost: 0,
    scrapCost: 4,
    outputLabel: '+25% DMG [MK-II]',
    description: 'Permanently reinforces your active equipped melee weapon (once per weapon).',
  },
];

export interface BackpackItem {
  uid: string;
  weapon: WeaponInstance;
}

export interface DamagePopup {
  id: number;
  text: string;
  screenX: number;
  screenY: number;
  color: string;
  crit?: boolean;
}

export interface ToastNotice {
  id: number;
  text: string;
  tone: 'info' | 'loot' | 'warn' | 'heal';
}

export type PromptBadgeTone = 'emerald' | 'amber' | 'red' | 'slate' | 'purple';

export interface InteractionPrompt {
  key: string;
  action: string;
  detail?: string;
  badge?: string;
  badgeTone?: PromptBadgeTone;
  progress?: number; // 0..1 optional channel progress bar
  progressLabel?: string;
}

export interface StoreRuntimeInfo {
  cleared: boolean;
  guardianAlive: boolean;
  guardianHp: number;
  guardianMaxHp: number;
}

export interface RunStats {
  daysSurvived: number;
  storesCleared: number;
  guardiansDefeated: number;
  roamersDefeated: number;
  itemsLooted: number;
  itemsCrafted: number;
  damageDealt: number;
  recruitsJoined: number;
}

export interface DayStats {
  eliminations: number;
  shelvesLooted: number;
  itemsCrafted: number;
  survivorsRecruited: number;
}

export interface DebriefSquadRow {
  id: string;
  name: string;
  roleLabel: string;
  accentColor: string;
  hp: number;
  maxHp: number;
  hunger: number;
  status: SquadmateStatus;
  isPlayer?: boolean;
  ateOvernight?: boolean;
  healedOvernight?: boolean;
}

export interface DebriefSnapshot {
  kind: 'day_survived' | 'victory' | 'gameover';
  dayCompleted: number;
  nextDay: number;
  viaSleep: boolean;
  reason?: string;
  dayStats: DayStats;
  totalStats: RunStats;
  overnightFoodUsed: number;
  overnightMedsUsed: number;
  squadRows: DebriefSquadRow[];
  forecastTitle: string;
  forecastLines: string[];
}

export interface PickupResult {
  stored: boolean;
  destination: 'hotbar' | 'backpack' | 'full';
  message: string;
}

export interface ActiveSurvivorDialog {
  id: string;
  name: string;
  disposition: SurvivorDisposition;
  hp: number;
  maxHp: number;
  goodwill: number;
  giftsReceived: number;
  taskAssisted: boolean;
  hostileWeapon: 'crowbar' | 'pistol_9mm' | null;
  taskHint: string | null;
}

export interface SurvivorCommand {
  seq: number;
  survivorId: string;
  type: 'heal_and_reward' | 'pacify' | 'snatch_flee' | 'trade_complete' | 'recruit';
}

export interface SquadMemberHud {
  id: string;
  name: string;
  isCore: boolean;
  archetypeId: ArchetypeId | null;
  recruitPerk: RecruitPerkId | null;
  diplomatBuffed: boolean;
  accentColor: string;
  hp: number;
  maxHp: number;
  hunger: number;
  status: SquadmateStatus;
  aiState: BotAiState;
  bleedoutTime: number;
  isBeingDragged: boolean;
  isReviving: boolean;
  reviveProgress: number;
  weapon: WeaponInstance;
  usingBackupMelee: boolean;
  floor: FloorNumber;
}

export interface AllyCommand {
  seq: number;
  allyId: string;
  type: 'give_bandages' | 'give_food' | 'give_ammo' | 'equip_weapon';
  amount?: number;
  weapon?: WeaponInstance;
}

function exitPointerLockSafe() {
  if (typeof document !== 'undefined' && document.pointerLockElement) {
    try {
      document.exitPointerLock?.();
    } catch {
      // Ignore if already released
    }
  }
}

const SETTINGS_STORAGE_KEY = 'atrium7_settings_v1';

interface PersistedSettings {
  gfxMode: GfxMode;
  showFps: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  isMuted: boolean;
  mouseSensitivity: number;
  defaultCameraMode: CameraMode;
  aiMode: AiMode;
  difficulty: DifficultyId;
}

const DEFAULT_SETTINGS: PersistedSettings = {
  gfxMode: 'balanced',
  showFps: true,
  masterVolume: 0.8,
  musicVolume: 0.55,
  sfxVolume: 0.85,
  isMuted: false,
  mouseSensitivity: 1.0,
  defaultCameraMode: 'first',
  aiMode: 'smart',
  difficulty: 'survivor',
};

function loadPersistedSettings(): PersistedSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PersistedSettings>;
    const gfxMode: GfxMode =
      parsed.gfxMode === 'potato' || parsed.gfxMode === 'balanced' || parsed.gfxMode === 'normal'
        ? parsed.gfxMode
        : DEFAULT_SETTINGS.gfxMode;
    const aiMode: AiMode =
      parsed.aiMode === 'smart' || parsed.aiMode === 'dumb'
        ? parsed.aiMode
        : DEFAULT_SETTINGS.aiMode;
    const defaultCameraMode: CameraMode =
      parsed.defaultCameraMode === 'first' || parsed.defaultCameraMode === 'third'
        ? parsed.defaultCameraMode
        : DEFAULT_SETTINGS.defaultCameraMode;
    const difficulty: DifficultyId =
      parsed.difficulty === 'scavenger' ||
      parsed.difficulty === 'survivor' ||
      parsed.difficulty === 'nightmare'
        ? parsed.difficulty
        : DEFAULT_SETTINGS.difficulty;
    const masterVolume =
      typeof parsed.masterVolume === 'number' && Number.isFinite(parsed.masterVolume)
        ? Math.max(0, Math.min(1, parsed.masterVolume))
        : DEFAULT_SETTINGS.masterVolume;
    const musicVolume =
      typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
        ? Math.max(0, Math.min(1, parsed.musicVolume))
        : DEFAULT_SETTINGS.musicVolume;
    const sfxVolume =
      typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
        ? Math.max(0, Math.min(1, parsed.sfxVolume))
        : DEFAULT_SETTINGS.sfxVolume;
    const mouseSensitivity =
      typeof parsed.mouseSensitivity === 'number' && Number.isFinite(parsed.mouseSensitivity)
        ? Math.max(0.3, Math.min(2.5, parsed.mouseSensitivity))
        : DEFAULT_SETTINGS.mouseSensitivity;
    return {
      gfxMode,
      showFps: typeof parsed.showFps === 'boolean' ? parsed.showFps : DEFAULT_SETTINGS.showFps,
      masterVolume,
      musicVolume,
      sfxVolume,
      isMuted: typeof parsed.isMuted === 'boolean' ? parsed.isMuted : DEFAULT_SETTINGS.isMuted,
      mouseSensitivity,
      defaultCameraMode,
      aiMode,
      difficulty,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function savePersistedSettings(next: PersistedSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

const INITIAL_SETTINGS = loadPersistedSettings();

function buildInitialStoreStates(): Record<string, StoreRuntimeInfo> {
  const map: Record<string, StoreRuntimeInfo> = {};
  for (const s of STORES) {
    map[s.id] = {
      cleared: false,
      guardianAlive: true,
      guardianHp: s.guardianHp,
      guardianMaxHp: s.guardianHp,
    };
  }
  return map;
}

function buildInitialCoreSquadHud(aiArchetypes: [ArchetypeId, ArchetypeId, ArchetypeId]): SquadMemberHud[] {
  return aiArchetypes.map((archId, idx) => {
    const def = ARCHETYPES[archId];
    return {
      id: `core-${idx + 1}`,
      name: def.botName,
      isCore: true,
      archetypeId: archId,
      recruitPerk: null,
      diplomatBuffed: false,
      accentColor: def.accentColor,
      hp: def.maxHp,
      maxHp: def.maxHp,
      hunger: 100,
      status: 'alive',
      aiState: 'FOLLOW',
      bleedoutTime: BLEEDOUT_DURATION_SECONDS,
      isBeingDragged: false,
      isReviving: false,
      reviveProgress: 0,
      weapon: createWeaponInstance('crowbar'),
      usingBackupMelee: false,
      floor: 1,
    };
  });
}

function createEmptyDayStats(): DayStats {
  return {
    eliminations: 0,
    shelvesLooted: 0,
    itemsCrafted: 0,
    survivorsRecruited: 0,
  };
}

function buildTomorrowForecast(nextDay: number): { title: string; lines: string[] } {
  if (nextDay >= MAX_DAYS) {
    return {
      title: 'DAY 7 EXTRACTION ALERT',
      lines: [
        'Main Entrance Extraction Zone unlocks in Floor 1 Central Atrium.',
        'Hold inside the emerald perimeter for 15 seconds to extract the Quad.',
        'Atrium roamers will converge once the extraction signal begins — pack Lures & Medkits.',
      ],
    };
  }
  if (nextDay === 6) {
    return {
      title: 'DAY 6 — FINAL EXTRACTION PREP',
      lines: [
        'All 30 stores & Pharmacy shelves restocked across Floors 1–3.',
        'Craft Trauma Medkits, Noisemaker Lures, and [MK-II] melee upgrades before Day 7.',
        'Heavy night roamers will patrol Floor 1 and Floor 2 walkways after sundown.',
      ],
    };
  }
  if (nextDay >= 4) {
    return {
      title: `DAY ${nextDay} — ESCALATING MALL THREATS`,
      lines: [
        'Floor 3 Hardware Depot & Tactical Vaults have restocked high-tier rifles & Scrap.',
        'Heavier nocturnal roamer packs expected after nightfall — watch balcony flanks.',
        'Restock Pharmacy Revive Kits on F1/F2 before pushing Tier 3–5 Guardians.',
      ],
    };
  }
  return {
    title: `DAY ${nextDay} — MALL RESTOCKED`,
    lines: [
      'Pharmacy & Food Court shelves restocked; store Guardians have returned.',
      'Push Floor 2 escalators for medium weapons, Cloth bolts, and Electronics Scrap.',
      'Keep Food & Bandages stocked for automatic overnight squad recovery.',
    ],
  };
}

let popupCounter = 1;
let toastCounter = 1;
let backpackUidCounter = 1;
let survivorCmdCounter = 1;
let allyCmdCounter = 1;

interface GameState {
  status: GameStatus;
  selectedArchetype: ArchetypeId;
  coreAiArchetypes: [ArchetypeId, ArchetypeId, ArchetypeId];
  day: number;
  phase: DayPhase;
  phaseTime: number;
  timeScale: TimeScale;
  dayResetCounter: number;

  // Camera, Settings & Modal States
  cameraMode: CameraMode;
  defaultCameraMode: CameraMode;
  mouseSensitivity: number;
  isPointerLocked: boolean;
  isSettingsOpen: boolean;
  isFullMapOpen: boolean;
  isInventoryOpen: boolean;
  activeSurvivorDialog: ActiveSurvivorDialog | null;
  lastSurvivorCommand: SurvivorCommand | null;
  activeAllyDialogId: string | null;
  lastAllyCommand: AllyCommand | null;

  // Quad AI, Commands, & Roster HUD
  aiMode: AiMode;
  gfxMode: GfxMode;
  showFps: boolean;
  showSandboxTools: boolean;
  fps: number;
  drawCalls: number;
  triangles: number;
  activeDpr: number;
  squadCommand: SquadCommandType;
  squadCommandSeq: number;
  squadMembers: SquadMemberHud[];
  squadCallout: string;
  showRecruitsDrawer: boolean;
  testDownAllyCounter: number;
  testDownSelfCounter: number;
  testRespawnAllyCounter: number;
  tauntCooldown: number;

  // Player vitals, Downed state & inventory
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  hunger: number;
  maxHunger: number;
  playerDowned: boolean;
  playerBleedoutTime: number;
  playerBeingDraggedBy: string | null;
  playerReviveProgress: number;
  slots: [WeaponInstance | null, WeaponInstance | null, WeaponInstance | null];
  activeSlot: 0 | 1 | 2;
  maxBackpackSlots: number;
  backpack: BackpackItem[];
  foodCount: number;
  bandageCount: number;
  medkitCount: number;
  reviveKitCount: number;
  noisemakerCount: number;
  spikeTrapCount: number;
  clothCount: number;
  scrapCount: number;
  isReloading: boolean;
  reloadProgress: number;

  // Difficulty, Atmosphere, Telemetry & HUD
  difficulty: DifficultyId;
  flashlightOn: boolean;
  activeMallEvent: ActiveMallEvent | null;
  currentFloor: FloorNumber;
  currentZone: string;
  showMinimap: boolean;
  noiseLevel: number;
  activeAggroCount: number;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  isMuted: boolean;
  showControlsLegend: boolean;
  hitmarkerUntil: number;
  damageFlashUntil: number;
  damageFlashDir: DamageDirection;
  damagePopups: DamagePopup[];
  toast: ToastNotice | null;
  interactionPrompt: InteractionPrompt | null;

  // Stores, Day 7 Extraction, Debrief & Run stats
  extractionActive: boolean;
  extractionProgress: number;
  extractionInside: boolean;
  activeDebrief: DebriefSnapshot | null;
  storeStates: Record<string, StoreRuntimeInfo>;
  stats: RunStats;
  dayStats: DayStats;

  // Actions
  selectArchetype: (id: ArchetypeId) => void;
  setDifficulty: (id: DifficultyId) => void;
  startGame: () => void;
  restartGame: () => void;
  returnToTitle: () => void;
  triggerGameOver: (reason?: string) => void;
  continueToNextDay: () => void;
  jumpToDay7Extraction: () => void;
  setExtractionState: (inside: boolean, progress: number) => void;
  completeExtractionVictory: () => void;
  setTimeScale: (scale: TimeScale) => void;
  setAiMode: (mode: AiMode) => void;
  setGfxMode: (mode: GfxMode) => void;
  setShowFps: (show: boolean) => void;
  setShowSandboxTools: (show: boolean) => void;
  setMasterVolume: (vol: number) => void;
  setMusicVolume: (vol: number) => void;
  setSfxVolume: (vol: number) => void;
  setMouseSensitivity: (sens: number) => void;
  setDefaultCameraMode: (mode: CameraMode) => void;
  toggleFlashlight: () => boolean;
  setFlashlightOn: (on: boolean) => void;
  setActiveMallEvent: (event: ActiveMallEvent | null) => void;
  openSettings: () => void;
  closeSettings: () => void;
  toggleSettings: () => void;
  setFps: (fps: number) => void;
  setRenderMetrics: (fps: number, drawCalls: number, triangles: number, activeDpr?: number) => void;
  issueSquadCommand: (cmd: SquadCommandType) => void;
  toggleRecruitsDrawer: () => void;
  toggleMute: () => void;
  toggleControlsLegend: () => void;
  toggleMinimap: () => void;
  openFullMap: () => void;
  closeFullMap: () => void;
  toggleFullMap: () => boolean;
  setCurrentFloor: (floor: FloorNumber) => void;
  setCameraMode: (mode: CameraMode) => void;
  toggleCameraMode: () => CameraMode;
  setPointerLocked: (locked: boolean) => void;
  setInventoryOpen: (open: boolean) => void;
  toggleInventory: () => boolean;
  setMaxBackpackSlots: (capacity: number) => void;
  tickTime: (dt: number) => { enteredNight: boolean; newDay: boolean; victory: boolean };
  restAtMattressStore: () => void;

  // Team perk helpers
  hasActiveTeamArchetype: (archId: ArchetypeId) => boolean;

  // Survivor Diplomacy & Recruitment ([T])
  openSurvivorDialog: (dialog: ActiveSurvivorDialog) => void;
  closeSurvivorDialog: () => void;
  offerToSurvivor: (item: 'food' | 'bandage') => 'healed' | 'pacified' | 'snatched' | 'none';
  tradeWithSurvivor: (
    offer: 'food_for_ammo' | 'bandages_for_weapon' | 'bandages_for_ammo'
  ) => boolean;
  recruitActiveSurvivor: () => boolean;

  // Ally Gift & Gear Menu ([T])
  openAllyDialog: (allyId: string) => void;
  closeAllyDialog: () => void;
  giveBandagesToAlly: (allyId: string, count: number) => boolean;
  giveFoodToAlly: (allyId: string, count: number) => boolean;
  giveAmmoToAlly: (allyId: string, amount: number) => boolean;
  equipWeaponOnAlly: (
    allyId: string,
    source: { from: 'backpack'; uid: string } | { from: 'hotbar'; slotIdx: 0 | 1 | 2 }
  ) => boolean;

  // Squad Roster Sync, Player Downed, & Testing Hooks
  syncSquadMembersHud: (members: SquadMemberHud[]) => void;
  setSquadCallout: (text: string) => void;
  setPlayerDownedState: (partial: {
    playerDowned?: boolean;
    playerBleedoutTime?: number;
    playerBeingDraggedBy?: string | null;
    playerReviveProgress?: number;
  }) => void;
  revivePlayerFromDowned: (hpRatio: number, reviverName: string) => void;
  triggerTestDownAlly: () => void;
  triggerTestDownSelf: () => void;
  triggerTestRespawnAlly: () => void;
  consumeReviveKit: () => boolean;
  setTauntCooldown: (val: number) => void;

  // Player & Inventory actions
  setActiveSlot: (slot: 0 | 1 | 2) => void;
  damagePlayer: (amount: number, sourceLabel?: string, direction?: DamageDirection) => void;
  healPlayer: (amount: number) => void;
  setStamina: (val: number) => void;
  consumeFood: () => boolean;
  consumeBandage: () => boolean;
  consumeMedkit: () => boolean;
  consumeSmartHeal: () => 'medkit' | 'bandage' | null;
  consumeNoisemaker: () => boolean;
  consumeSpikeTrap: () => boolean;
  addConsumables: (food: number, bandages: number, reviveKits?: number) => void;
  addMaterials: (cloth: number, scrap: number) => void;
  dropStackableItem: (
    kind: 'food' | 'bandage' | 'medkit' | 'noisemaker' | 'spike_trap' | 'cloth' | 'scrap'
  ) => void;
  craftRecipe: (recipeId: CraftRecipeId) => boolean;
  stealPlayerItem: () => { type: 'ammo' | 'food'; amount: number; label: string } | null;
  pickupWeapon: (weaponId: WeaponId) => PickupResult;
  equipFromBackpack: (uid: string, targetSlot: 0 | 1 | 2) => void;
  swapHotbarSlots: (fromIdx: 0 | 1 | 2, toIdx: 0 | 1 | 2) => void;
  dropFromBackpack: (uid: string) => void;
  moveHotbarToBackpack: (slotIdx: 0 | 1 | 2) => boolean;
  dropFromHotbar: (slotIdx: 0 | 1 | 2) => void;
  consumeActiveAmmo: () => boolean;
  finishReload: () => void;
  setReloadState: (reloading: boolean, progress: number) => void;
  refillEquippedGuns: (fraction?: number) => number;
  addLooseAmmo: (amount: number) => boolean;
  getTotalPlayerReserveAmmo: () => number;

  // World & HUD updates
  setCurrentZone: (zone: string) => void;
  addNoise: (amount: number) => void;
  decayNoise: (dt: number) => void;
  setActiveAggroCount: (count: number) => void;
  setInteractionPrompt: (prompt: InteractionPrompt | null) => void;
  triggerHitmarker: () => void;
  pushDamagePopup: (
    text: string,
    screenX: number,
    screenY: number,
    color: string,
    crit?: boolean
  ) => void;
  pruneDamagePopups: () => void;
  showToast: (text: string, tone?: ToastNotice['tone']) => void;

  // Store guardian tracking
  updateStoreGuardian: (storeId: string, hp: number, alive: boolean) => void;
  recordRoamerKill: () => void;
  recordLoot: () => void;
  recordDamageDealt: (amount: number) => void;
  recordRecruitJoined: () => void;
}

const TIER_1_2_TRADE_WEAPONS: WeaponId[] = ['toy_blaster', 'bat', 'fire_axe', 'pistol_9mm'];
const INITIAL_AI_ARCHS: [ArchetypeId, ArchetypeId, ArchetypeId] = ['medic', 'heavy', 'marksman'];

export const useGameStore = create<GameState>((set, get) => ({
  status: 'title',
  selectedArchetype: 'runner',
  coreAiArchetypes: INITIAL_AI_ARCHS,
  day: 1,
  phase: 'DAY',
  phaseTime: PHASE_DURATION_SECONDS,
  timeScale: 1,
  dayResetCounter: 0,

  cameraMode: INITIAL_SETTINGS.defaultCameraMode,
  defaultCameraMode: INITIAL_SETTINGS.defaultCameraMode,
  mouseSensitivity: INITIAL_SETTINGS.mouseSensitivity,
  isPointerLocked: false,
  isSettingsOpen: false,
  isFullMapOpen: false,
  isInventoryOpen: false,
  activeSurvivorDialog: null,
  lastSurvivorCommand: null,
  activeAllyDialogId: null,
  lastAllyCommand: null,

  aiMode: INITIAL_SETTINGS.aiMode,
  gfxMode: INITIAL_SETTINGS.gfxMode,
  showFps: INITIAL_SETTINGS.showFps,
  showSandboxTools: false,
  fps: 60,
  drawCalls: 0,
  triangles: 0,
  activeDpr: 1.0,
  squadCommand: 'follow',
  squadCommandSeq: 0,
  squadMembers: buildInitialCoreSquadHud(INITIAL_AI_ARCHS),
  squadCallout: 'Quad deployed! All 3 teammates have Crowbars — let’s scavenge weapons.',
  showRecruitsDrawer: false,
  testDownAllyCounter: 0,
  testDownSelfCounter: 0,
  testRespawnAllyCounter: 0,
  tauntCooldown: 0,

  hp: 100,
  maxHp: 100,
  stamina: 100,
  maxStamina: 100,
  hunger: 100,
  maxHunger: 100,
  playerDowned: false,
  playerBleedoutTime: BLEEDOUT_DURATION_SECONDS,
  playerBeingDraggedBy: null,
  playerReviveProgress: 0,
  slots: [createWeaponInstance('crowbar'), null, null],
  activeSlot: 0,
  maxBackpackSlots: DEFAULT_MAX_BACKPACK_SLOTS,
  backpack: [],
  foodCount: 0,
  bandageCount: 0,
  medkitCount: 0,
  reviveKitCount: 0,
  noisemakerCount: 0,
  spikeTrapCount: 0,
  clothCount: 0,
  scrapCount: 0,
  isReloading: false,
  reloadProgress: 0,

  difficulty: INITIAL_SETTINGS.difficulty,
  flashlightOn: false,
  activeMallEvent: null,
  currentFloor: 1,
  currentZone: 'F1 · Central Atrium',
  showMinimap: true,
  noiseLevel: 0,
  activeAggroCount: 0,
  masterVolume: INITIAL_SETTINGS.masterVolume,
  musicVolume: INITIAL_SETTINGS.musicVolume,
  sfxVolume: INITIAL_SETTINGS.sfxVolume,
  isMuted: INITIAL_SETTINGS.isMuted,
  showControlsLegend: false,
  hitmarkerUntil: 0,
  damageFlashUntil: 0,
  damageFlashDir: 'all',
  damagePopups: [],
  toast: null,
  interactionPrompt: null,

  extractionActive: false,
  extractionProgress: 0,
  extractionInside: false,
  activeDebrief: null,
  storeStates: buildInitialStoreStates(),
  stats: {
    daysSurvived: 0,
    storesCleared: 0,
    guardiansDefeated: 0,
    roamersDefeated: 0,
    itemsLooted: 0,
    itemsCrafted: 0,
    damageDealt: 0,
    recruitsJoined: 0,
  },
  dayStats: createEmptyDayStats(),

  selectArchetype: (id) => set({ selectedArchetype: id }),
  setDifficulty: (id) => {
    const s = get();
    // Locked during active runs — selectable on the Start Screen only before deploying Day 1
    if (s.status !== 'title') return;
    set({ difficulty: id });
    savePersistedSettings({
      gfxMode: s.gfxMode,
      showFps: s.showFps,
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      isMuted: s.isMuted,
      mouseSensitivity: s.mouseSensitivity,
      defaultCameraMode: s.defaultCameraMode,
      aiMode: s.aiMode,
      difficulty: id,
    });
  },

  hasActiveTeamArchetype: (archId) => {
    const state = get();
    if (state.selectedArchetype === archId && !state.playerDowned && state.hp > 0) return true;
    return state.squadMembers.some(
      (m) => m.isCore && m.archetypeId === archId && m.status === 'alive'
    );
  },

  startGame: () => {
    const selected = get().selectedArchetype;
    const arch = ARCHETYPES[selected];
    const aiArchs = selectCoreAiArchetypes(selected);
    const initialSquad = buildInitialCoreSquadHud(aiArchs);
    const names = initialSquad.map((m) => `${m.name} (${ARCHETYPES[m.archetypeId!].name})`).join(', ');

    set((state) => ({
      status: 'playing',
      coreAiArchetypes: aiArchs,
      day: 1,
      phase: 'DAY',
      phaseTime: PHASE_DURATION_SECONDS,
      dayResetCounter: state.dayResetCounter + 1,
      cameraMode: state.defaultCameraMode,
      isSettingsOpen: false,
      isFullMapOpen: false,
      isInventoryOpen: false,
      activeSurvivorDialog: null,
      activeAllyDialogId: null,
      aiMode: state.aiMode,
      squadCommand: 'follow',
      squadMembers: initialSquad,
      squadCallout: `Quad ready: ${names}. Use [4-7] for orders or [T] to share gear!`,
      showRecruitsDrawer: false,
      hp: arch.maxHp,
      maxHp: arch.maxHp,
      stamina: 100,
      hunger: 100,
      playerDowned: false,
      playerBleedoutTime: BLEEDOUT_DURATION_SECONDS,
      playerBeingDraggedBy: null,
      playerReviveProgress: 0,
      slots: [createWeaponInstance('crowbar'), null, null],
      activeSlot: 0,
      maxBackpackSlots: arch.maxBackpackSlots,
      backpack: [],
      foodCount: 0,
      bandageCount: arch.startingBandages,
      medkitCount: 0,
      reviveKitCount: 0,
      noisemakerCount: 0,
      spikeTrapCount: 0,
      clothCount: 0,
      scrapCount: 0,
      flashlightOn: false,
      activeMallEvent: null,
      isReloading: false,
      reloadProgress: 0,
      tauntCooldown: 0,
      currentFloor: 1,
      currentZone: 'F1 · Central Atrium',
      extractionActive: false,
      extractionProgress: 0,
      extractionInside: false,
      activeDebrief: null,
      storeStates: buildInitialStoreStates(),
      stats: {
        daysSurvived: 0,
        storesCleared: 0,
        guardiansDefeated: 0,
        roamersDefeated: 0,
        itemsLooted: 0,
        itemsCrafted: 0,
        damageDealt: 0,
        recruitsJoined: 0,
      },
      dayStats: createEmptyDayStats(),
      toast: {
        id: ++toastCounter,
        text: `Deployed as ${arch.name} · ${DIFFICULTIES[state.difficulty].label} Mode (${state.aiMode.toUpperCase()} AI)`,
        tone: 'info',
      },
    }));
  },

  restartGame: () => {
    get().startGame();
  },

  returnToTitle: () => {
    exitPointerLockSafe();
    set({
      status: 'title',
      isPointerLocked: false,
      isSettingsOpen: false,
      isFullMapOpen: false,
      isInventoryOpen: false,
      activeSurvivorDialog: null,
      activeAllyDialogId: null,
      activeDebrief: null,
      flashlightOn: false,
      activeMallEvent: null,
      extractionActive: false,
      extractionProgress: 0,
      extractionInside: false,
      toast: null,
    });
  },

  triggerGameOver: (reason) => {
    // SAFEGUARD #2: Always exit Pointer Lock on Run Ended so Restart is immediately clickable
    exitPointerLockSafe();
    const state = get();
    const arch = ARCHETYPES[state.selectedArchetype];
    const nextTotalStats: RunStats = {
      ...state.stats,
      daysSurvived: Math.max(0, state.day - 1),
    };
    const squadRows: DebriefSquadRow[] = [
      {
        id: 'player',
        name: 'You',
        roleLabel: arch.name,
        accentColor: arch.accentColor,
        hp: 0,
        maxHp: state.maxHp,
        hunger: Math.round(state.hunger),
        status: 'dead',
        isPlayer: true,
      },
      ...state.squadMembers
        .filter((m) => m.isCore)
        .map((m) => ({
          id: m.id,
          name: m.name,
          roleLabel: m.archetypeId ? ARCHETYPES[m.archetypeId].name : 'Squadmate',
          accentColor: m.accentColor,
          hp: Math.ceil(m.hp),
          maxHp: m.maxHp,
          hunger: Math.round(m.hunger),
          status: m.status,
        })),
    ];

    set({
      status: 'gameover',
      isPointerLocked: false,
      isSettingsOpen: false,
      isFullMapOpen: false,
      isInventoryOpen: false,
      activeSurvivorDialog: null,
      activeAllyDialogId: null,
      activeMallEvent: null,
      stats: nextTotalStats,
      activeDebrief: {
        kind: 'gameover',
        dayCompleted: state.day,
        nextDay: 1,
        viaSleep: false,
        reason: reason ?? 'Your Quad fell before Day 7 extraction.',
        dayStats: { ...state.dayStats },
        totalStats: nextTotalStats,
        overnightFoodUsed: 0,
        overnightMedsUsed: 0,
        squadRows,
        forecastTitle: 'POST-MORTEM ADVISORY',
        forecastLines: [
          'Stockpile Pharmacy Revive Kits and keep Core teammates close with [4] Follow.',
          'Craft Noisemaker Lures ([C]) to pull Guardians away before reviving downed allies.',
        ],
      },
      toast: reason ? { id: ++toastCounter, text: reason, tone: 'warn' } : state.toast,
    });
  },

  continueToNextDay: () => {
    const state = get();
    const debrief = state.activeDebrief;
    if (!debrief || debrief.kind !== 'day_survived') return;

    const targetDay = Math.min(MAX_DAYS, debrief.nextDay);
    const isDay7 = targetDay >= MAX_DAYS;
    set({
      day: targetDay,
      phase: 'DAY',
      phaseTime: PHASE_DURATION_SECONDS,
      extractionActive: isDay7,
      extractionProgress: 0,
      extractionInside: false,
      activeMallEvent: null,
      activeDebrief: null,
      dayResetCounter: state.dayResetCounter + 1,
      storeStates: buildInitialStoreStates(),
      dayStats: createEmptyDayStats(),
      stats: { ...state.stats, daysSurvived: Math.max(state.stats.daysSurvived, debrief.dayCompleted) },
      toast: {
        id: ++toastCounter,
        text: isDay7
          ? 'DAY 7 EXTRACTION ACTIVE — Reach Floor 1 Central Atrium & hold for 15s!'
          : `Day ${targetDay} Dawn — Store shelves restocked & guardians returned!`,
        tone: isDay7 ? 'heal' : 'info',
      },
    });
  },

  jumpToDay7Extraction: () => {
    const state = get();
    if (state.status !== 'playing') return;
    set({
      day: MAX_DAYS,
      phase: 'DAY',
      phaseTime: PHASE_DURATION_SECONDS,
      extractionActive: true,
      extractionProgress: 0,
      extractionInside: false,
      isSettingsOpen: false,
      isFullMapOpen: false,
      isInventoryOpen: false,
      activeMallEvent: null,
      activeDebrief: null,
      dayResetCounter: state.dayResetCounter + 1,
      storeStates: buildInitialStoreStates(),
      stats: { ...state.stats, daysSurvived: Math.max(state.stats.daysSurvived, MAX_DAYS - 1) },
      toast: {
        id: ++toastCounter,
        text: 'DAY 7 EXTRACTION UNLOCKED — Reach Floor 1 Central Atrium & hold 15s!',
        tone: 'heal',
      },
    });
  },

  setExtractionState: (inside, progress) => {
    const clamped = Math.max(0, Math.min(EXTRACTION_HOLD_SECONDS, Math.round(progress * 20) / 20));
    const prev = get();
    if (prev.extractionInside === inside && Math.abs(prev.extractionProgress - clamped) < 0.04) {
      return;
    }
    set({ extractionInside: inside, extractionProgress: clamped });
  },

  completeExtractionVictory: () => {
    const state = get();
    if (state.status !== 'playing') return;
    exitPointerLockSafe();
    const arch = ARCHETYPES[state.selectedArchetype];
    const nextTotalStats: RunStats = {
      ...state.stats,
      daysSurvived: MAX_DAYS,
    };
    const squadRows: DebriefSquadRow[] = [
      {
        id: 'player',
        name: 'You',
        roleLabel: arch.name,
        accentColor: arch.accentColor,
        hp: Math.ceil(state.hp),
        maxHp: state.maxHp,
        hunger: Math.round(state.hunger),
        status: state.playerDowned ? 'downed' : 'alive',
        isPlayer: true,
      },
      ...state.squadMembers
        .filter((m) => m.isCore)
        .map((m) => ({
          id: m.id,
          name: m.name,
          roleLabel: m.archetypeId ? ARCHETYPES[m.archetypeId].name : 'Squadmate',
          accentColor: m.accentColor,
          hp: Math.ceil(m.hp),
          maxHp: m.maxHp,
          hunger: Math.round(m.hunger),
          status: m.status,
        })),
    ];

    set({
      status: 'victory',
      isPointerLocked: false,
      isSettingsOpen: false,
      isFullMapOpen: false,
      isInventoryOpen: false,
      activeSurvivorDialog: null,
      activeAllyDialogId: null,
      activeMallEvent: null,
      extractionProgress: EXTRACTION_HOLD_SECONDS,
      extractionInside: true,
      stats: nextTotalStats,
      activeDebrief: {
        kind: 'victory',
        dayCompleted: MAX_DAYS,
        nextDay: MAX_DAYS,
        viaSleep: false,
        reason: 'Floor 1 Extraction Zone secured for 15 seconds — full Quad airlift confirmed.',
        dayStats: { ...state.dayStats },
        totalStats: nextTotalStats,
        overnightFoodUsed: 0,
        overnightMedsUsed: 0,
        squadRows,
        forecastTitle: 'MISSION ACCOMPLISHED',
        forecastLines: [
          'All 3 floors & 30 stores survived across the 7-day lockdown.',
          'Redeploy with a new Squad Archetype to master different Quad synergies.',
        ],
      },
    });
  },

  setTimeScale: (scale) => set({ timeScale: scale }),

  setAiMode: (mode) => {
    set({ aiMode: mode });
    const s = get();
    savePersistedSettings({
      gfxMode: s.gfxMode,
      showFps: s.showFps,
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      isMuted: s.isMuted,
      mouseSensitivity: s.mouseSensitivity,
      defaultCameraMode: s.defaultCameraMode,
      aiMode: mode,
      difficulty: s.difficulty,
    });
    if (s.status === 'playing' && !s.isSettingsOpen) {
      s.showToast(
        mode === 'smart'
          ? 'Squad AI: SMART — Archetype kiting, looting & automatic rescues active'
          : 'Squad AI: DUMB — Reckless wandering & charging (use [7] to force rescues)',
        mode === 'smart' ? 'heal' : 'warn'
      );
    }
  },

  setGfxMode: (mode) => {
    set({ gfxMode: mode });
    const s = get();
    savePersistedSettings({
      gfxMode: mode,
      showFps: s.showFps,
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      isMuted: s.isMuted,
      mouseSensitivity: s.mouseSensitivity,
      defaultCameraMode: s.defaultCameraMode,
      aiMode: s.aiMode,
      difficulty: s.difficulty,
    });
    if (s.status === 'playing' && !s.isSettingsOpen) {
      s.showToast(
        mode === 'potato'
          ? 'Graphics: POTATO — DPR 1.0, antialiased edges & off-floor culling for max FPS'
          : mode === 'balanced'
            ? 'Graphics: BALANCED — Crisp DPR 1.5, baked AO lighting & soft contact shadows'
            : 'Graphics: NORMAL — Full native DPR, fog-free daytime, dynamic lights & dark night fog',
        'info'
      );
    }
  },

  setShowFps: (show) => {
    set({ showFps: show });
    const s = get();
    savePersistedSettings({
      gfxMode: s.gfxMode,
      showFps: show,
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      isMuted: s.isMuted,
      mouseSensitivity: s.mouseSensitivity,
      defaultCameraMode: s.defaultCameraMode,
      aiMode: s.aiMode,
      difficulty: s.difficulty,
    });
  },

  setMasterVolume: (vol) => {
    const clamped = Math.max(0, Math.min(1, vol));
    set({ masterVolume: clamped });
    const s = get();
    savePersistedSettings({
      gfxMode: s.gfxMode,
      showFps: s.showFps,
      masterVolume: clamped,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      isMuted: s.isMuted,
      mouseSensitivity: s.mouseSensitivity,
      defaultCameraMode: s.defaultCameraMode,
      aiMode: s.aiMode,
      difficulty: s.difficulty,
    });
  },

  setMusicVolume: (vol) => {
    const clamped = Math.max(0, Math.min(1, vol));
    set({ musicVolume: clamped });
    const s = get();
    savePersistedSettings({
      gfxMode: s.gfxMode,
      showFps: s.showFps,
      masterVolume: s.masterVolume,
      musicVolume: clamped,
      sfxVolume: s.sfxVolume,
      isMuted: s.isMuted,
      mouseSensitivity: s.mouseSensitivity,
      defaultCameraMode: s.defaultCameraMode,
      aiMode: s.aiMode,
      difficulty: s.difficulty,
    });
  },

  setSfxVolume: (vol) => {
    const clamped = Math.max(0, Math.min(1, vol));
    set({ sfxVolume: clamped });
    const s = get();
    savePersistedSettings({
      gfxMode: s.gfxMode,
      showFps: s.showFps,
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: clamped,
      isMuted: s.isMuted,
      mouseSensitivity: s.mouseSensitivity,
      defaultCameraMode: s.defaultCameraMode,
      aiMode: s.aiMode,
      difficulty: s.difficulty,
    });
  },

  toggleFlashlight: () => {
    const next = !get().flashlightOn;
    set({ flashlightOn: next });
    return next;
  },

  setFlashlightOn: (on) => set({ flashlightOn: on }),

  setActiveMallEvent: (event) => set({ activeMallEvent: event }),

  setMouseSensitivity: (sens) => {
    const clamped = Math.max(0.3, Math.min(2.5, Math.round(sens * 20) / 20));
    set({ mouseSensitivity: clamped });
    const s = get();
    savePersistedSettings({
      gfxMode: s.gfxMode,
      showFps: s.showFps,
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      isMuted: s.isMuted,
      mouseSensitivity: clamped,
      defaultCameraMode: s.defaultCameraMode,
      aiMode: s.aiMode,
      difficulty: s.difficulty,
    });
  },

  setDefaultCameraMode: (mode) => {
    set({ defaultCameraMode: mode, cameraMode: mode });
    const s = get();
    savePersistedSettings({
      gfxMode: s.gfxMode,
      showFps: s.showFps,
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      isMuted: s.isMuted,
      mouseSensitivity: s.mouseSensitivity,
      defaultCameraMode: mode,
      aiMode: s.aiMode,
      difficulty: s.difficulty,
    });
  },

  openSettings: () => {
    exitPointerLockSafe();
    set({
      isSettingsOpen: true,
      isFullMapOpen: false,
      isPointerLocked: false,
      isInventoryOpen: false,
      activeSurvivorDialog: null,
      activeAllyDialogId: null,
    });
  },

  closeSettings: () => set({ isSettingsOpen: false }),

  toggleSettings: () => {
    const next = !get().isSettingsOpen;
    if (next) {
      get().openSettings();
    } else {
      set({ isSettingsOpen: false });
    }
  },

  setShowSandboxTools: (show) => set({ showSandboxTools: show }),

  setFps: (fps) => {
    const rounded = Math.max(0, Math.round(fps));
    if (get().fps !== rounded) {
      set({ fps: rounded });
    }
  },

  setRenderMetrics: (fps, drawCalls, triangles, activeDpr) => {
    const roundedFps = Math.max(0, Math.round(fps));
    const roundedDpr = activeDpr !== undefined ? Math.round(activeDpr * 100) / 100 : get().activeDpr;
    const s = get();
    if (
      s.fps !== roundedFps ||
      s.drawCalls !== drawCalls ||
      s.triangles !== triangles ||
      s.activeDpr !== roundedDpr
    ) {
      set({ fps: roundedFps, drawCalls, triangles, activeDpr: roundedDpr });
    }
  },

  issueSquadCommand: (cmd) => {
    const labels: Record<SquadCommandType, string> = {
      follow: 'Squad Order [4]: Follow Me!',
      attack: 'Squad Order [5]: Attack & Focus Target!',
      loot: 'Squad Order [6]: Loot & Scavenge Current Area!',
      hold_rescue: 'Squad Order [7]: Hold Position / Rescue Downed Allies!',
    };
    set((s) => ({
      squadCommand: cmd,
      squadCommandSeq: s.squadCommandSeq + 1,
      squadCallout: labels[cmd],
    }));
    get().showToast(labels[cmd], 'info');
  },

  toggleRecruitsDrawer: () => set((s) => ({ showRecruitsDrawer: !s.showRecruitsDrawer })),
  toggleMute: () => {
    const nextMuted = !get().isMuted;
    set({ isMuted: nextMuted });
    const s = get();
    savePersistedSettings({
      gfxMode: s.gfxMode,
      showFps: s.showFps,
      masterVolume: s.masterVolume,
      musicVolume: s.musicVolume,
      sfxVolume: s.sfxVolume,
      isMuted: nextMuted,
      mouseSensitivity: s.mouseSensitivity,
      defaultCameraMode: s.defaultCameraMode,
      aiMode: s.aiMode,
      difficulty: s.difficulty,
    });
  },
  toggleControlsLegend: () => set((s) => ({ showControlsLegend: !s.showControlsLegend })),
  toggleMinimap: () => set((s) => ({ showMinimap: !s.showMinimap })),
  openFullMap: () => {
    exitPointerLockSafe();
    set({
      isFullMapOpen: true,
      isPointerLocked: false,
      isInventoryOpen: false,
      activeSurvivorDialog: null,
      activeAllyDialogId: null,
    });
  },
  closeFullMap: () => set({ isFullMapOpen: false }),
  toggleFullMap: () => {
    const next = !get().isFullMapOpen;
    if (next) {
      get().openFullMap();
    } else {
      set({ isFullMapOpen: false });
    }
    return next;
  },
  setCurrentFloor: (floor) => {
    if (get().currentFloor !== floor) {
      set({ currentFloor: floor });
    }
  },

  setCameraMode: (mode) => set({ cameraMode: mode }),
  toggleCameraMode: () => {
    const next: CameraMode = get().cameraMode === 'first' ? 'third' : 'first';
    set({ cameraMode: next });
    get().showToast(
      next === 'first' ? 'Camera: First-Person View [V]' : 'Camera: Third-Person View [V]',
      'info'
    );
    return next;
  },

  setPointerLocked: (locked) => set({ isPointerLocked: locked }),

  setInventoryOpen: (open) => {
    if (open) exitPointerLockSafe();
    set({
      isInventoryOpen: open,
      isFullMapOpen: open ? false : get().isFullMapOpen,
      activeSurvivorDialog: open ? null : get().activeSurvivorDialog,
      activeAllyDialogId: open ? null : get().activeAllyDialogId,
    });
  },

  toggleInventory: () => {
    const next = !get().isInventoryOpen;
    if (next) exitPointerLockSafe();
    set({
      isInventoryOpen: next,
      activeSurvivorDialog: next ? null : get().activeSurvivorDialog,
      activeAllyDialogId: next ? null : get().activeAllyDialogId,
    });
    return next;
  },

  setMaxBackpackSlots: (capacity) => set({ maxBackpackSlots: Math.max(1, capacity) }),

  openSurvivorDialog: (dialog) => {
    exitPointerLockSafe();
    set({ activeSurvivorDialog: dialog, activeAllyDialogId: null, isInventoryOpen: false });
  },

  closeSurvivorDialog: () => set({ activeSurvivorDialog: null }),

  offerToSurvivor: (item) => {
    const state = get();
    const dlg = state.activeSurvivorDialog;
    if (!dlg) return 'none';

    if (item === 'food' && state.foodCount <= 0) {
      state.showToast('You have no Food to offer.', 'warn');
      return 'none';
    }
    if (item === 'bandage' && state.bandageCount <= 0) {
      state.showToast('You have no Bandages to offer.', 'warn');
      return 'none';
    }

    set({
      foodCount: item === 'food' ? state.foodCount - 1 : state.foodCount,
      bandageCount: item === 'bandage' ? state.bandageCount - 1 : state.bandageCount,
    });

    const hasDiplomat = state.hasActiveTeamArchetype('diplomat');
    const pacifyChance = hasDiplomat ? 1.0 : 0.8;

    if (dlg.disposition === 'friendly') {
      const addedAmmo = get().addLooseAmmo(12);
      if (!addedAmmo) {
        get().addConsumables(item === 'food' ? 0 : 1, item === 'bandage' ? 0 : 1);
      }
      const nextGoodwill = Math.min(100, dlg.goodwill + 25);
      const nextHp = Math.min(dlg.maxHp, dlg.hp + (item === 'bandage' ? 35 : 18));
      const nextGifts = dlg.giftsReceived + 1;
      set({
        activeSurvivorDialog: {
          ...dlg,
          hp: nextHp,
          goodwill: nextGoodwill,
          giftsReceived: nextGifts,
        },
        lastSurvivorCommand: {
          seq: ++survivorCmdCounter,
          survivorId: dlg.id,
          type: 'heal_and_reward',
        },
      });
      get().showToast(
        addedAmmo
          ? `${dlg.name} thanked you and handed over +12 Ammo!`
          : `${dlg.name} thanked you and shared bonus supplies!`,
        'loot'
      );
      return 'healed';
    }

    // Unfriendly (Thief) or Hostile -> 100% if Diplomat on Quad, else 80%
    const pacified = Math.random() < pacifyChance;
    if (pacified) {
      const addedAmmo = get().addLooseAmmo(10);
      if (!addedAmmo) get().addConsumables(1, 0);
      const nextGifts = dlg.giftsReceived + 1;
      set({
        activeSurvivorDialog: {
          ...dlg,
          disposition: 'friendly',
          hostileWeapon: null,
          goodwill: Math.max(60, dlg.goodwill + 40),
          giftsReceived: nextGifts,
          taskHint: null,
        },
        lastSurvivorCommand: {
          seq: ++survivorCmdCounter,
          survivorId: dlg.id,
          type: 'pacify',
        },
      });
      get().showToast(
        hasDiplomat
          ? `Diplomat bonus! ${dlg.name} stood down (100%) and turned Friendly!`
          : `${dlg.name} stood down, turned Friendly, and shared spare supplies!`,
        'heal'
      );
      return 'pacified';
    } else {
      set({
        activeSurvivorDialog: null,
        lastSurvivorCommand: {
          seq: ++survivorCmdCounter,
          survivorId: dlg.id,
          type: 'snatch_flee',
        },
      });
      get().showToast(`${dlg.name} snatched your ${item} and bolted!`, 'warn');
      return 'snatched';
    }
  },

  tradeWithSurvivor: (offer) => {
    const state = get();
    const dlg = state.activeSurvivorDialog;
    if (!dlg || dlg.disposition !== 'friendly') return false;

    if (offer === 'food_for_ammo') {
      if (state.foodCount < 2) {
        state.showToast('Need 2 Food for this trade.', 'warn');
        return false;
      }
      set({ foodCount: state.foodCount - 2 });
      const added = get().addLooseAmmo(18);
      if (!added) {
        const res = get().pickupWeapon('pistol_9mm');
        get().showToast(
          res.stored ? `Traded 2 Food for a 9mm Pistol (${res.message})` : 'Traded 2 Food for +18 Ammo',
          'loot'
        );
      } else {
        get().showToast('Traded 2 Food → +18 Rifle/Handgun Ammo Pack!', 'loot');
      }
      set({
        lastSurvivorCommand: {
          seq: ++survivorCmdCounter,
          survivorId: dlg.id,
          type: 'trade_complete',
        },
      });
      return true;
    }

    if (offer === 'bandages_for_weapon') {
      if (state.bandageCount < 2) {
        state.showToast('Need 2 Bandages for this trade.', 'warn');
        return false;
      }
      const pick =
        TIER_1_2_TRADE_WEAPONS[Math.floor(Math.random() * TIER_1_2_TRADE_WEAPONS.length)];
      const result = get().pickupWeapon(pick);
      if (!result.stored) {
        get().showToast(result.message, 'warn');
        return false;
      }
      set({
        bandageCount: get().bandageCount - 2,
        lastSurvivorCommand: {
          seq: ++survivorCmdCounter,
          survivorId: dlg.id,
          type: 'trade_complete',
        },
      });
      get().showToast(`Traded 2 Bandages → ${result.message}`, 'loot');
      return true;
    }

    if (offer === 'bandages_for_ammo') {
      if (state.bandageCount < 2) {
        state.showToast('Need 2 Bandages for this trade.', 'warn');
        return false;
      }
      set({ bandageCount: state.bandageCount - 2 });
      const added = get().addLooseAmmo(24);
      get().showToast(
        added ? 'Traded 2 Bandages → +24 Extra Ammo!' : 'Traded 2 Bandages (equip a gun to hold ammo)',
        'loot'
      );
      set({
        lastSurvivorCommand: {
          seq: ++survivorCmdCounter,
          survivorId: dlg.id,
          type: 'trade_complete',
        },
      });
      return true;
    }

    return false;
  },

  recruitActiveSurvivor: () => {
    const state = get();
    const dlg = state.activeSurvivorDialog;
    if (!dlg || dlg.disposition !== 'friendly') return false;
    const neededGifts = state.hasActiveTeamArchetype('diplomat') ? 1 : 2;
    if (dlg.giftsReceived < neededGifts && !dlg.taskAssisted) {
      state.showToast(
        `Offer ${neededGifts - dlg.giftsReceived} more gift(s) or clear a nearby threat to recruit ${dlg.name}.`,
        'info'
      );
      return false;
    }

    set({
      activeSurvivorDialog: null,
      lastSurvivorCommand: {
        seq: ++survivorCmdCounter,
        survivorId: dlg.id,
        type: 'recruit',
      },
    });
    return true;
  },

  openAllyDialog: (allyId) => {
    exitPointerLockSafe();
    set({ activeAllyDialogId: allyId, activeSurvivorDialog: null, isInventoryOpen: false });
  },

  closeAllyDialog: () => set({ activeAllyDialogId: null }),

  giveBandagesToAlly: (allyId, count) => {
    const state = get();
    const amt = Math.max(1, Math.min(count, state.bandageCount));
    if (state.bandageCount <= 0 || amt <= 0) return false;
    set({
      bandageCount: state.bandageCount - amt,
      lastAllyCommand: {
        seq: ++allyCmdCounter,
        allyId,
        type: 'give_bandages',
        amount: amt,
      },
    });
    const ally = state.squadMembers.find((m) => m.id === allyId);
    get().showToast(`Gave ${amt} Bandage${amt > 1 ? 's' : ''} to ${ally?.name ?? 'Ally'}!`, 'heal');
    return true;
  },

  giveFoodToAlly: (allyId, count) => {
    const state = get();
    const amt = Math.max(1, Math.min(count, state.foodCount));
    if (state.foodCount <= 0 || amt <= 0) return false;
    set({
      foodCount: state.foodCount - amt,
      lastAllyCommand: {
        seq: ++allyCmdCounter,
        allyId,
        type: 'give_food',
        amount: amt,
      },
    });
    const ally = state.squadMembers.find((m) => m.id === allyId);
    get().showToast(`Gave ${amt} Food Ration${amt > 1 ? 's' : ''} to ${ally?.name ?? 'Ally'}!`, 'heal');
    return true;
  },

  getTotalPlayerReserveAmmo: () => {
    const state = get();
    let total = 0;
    for (const s of state.slots) {
      if (s && WEAPONS[s.id].kind === 'ranged') total += s.reserve;
    }
    for (const b of state.backpack) {
      if (WEAPONS[b.weapon.id].kind === 'ranged') total += b.weapon.reserve;
    }
    return total;
  },

  giveAmmoToAlly: (allyId, amount) => {
    const state = get();
    const ally = state.squadMembers.find((m) => m.id === allyId);
    if (!ally || WEAPONS[ally.weapon.id].kind !== 'ranged') return false;
    const avail = state.getTotalPlayerReserveAmmo();
    const toTransfer = Math.max(1, Math.min(amount, avail));
    if (avail <= 0 || toTransfer <= 0) return false;

    // Deduct reserve ammo from hotbar guns first, then backpack guns
    let remaining = toTransfer;
    const nextSlots = state.slots.map((w) => {
      if (!w || remaining <= 0 || WEAPONS[w.id].kind !== 'ranged' || w.reserve <= 0) return w;
      const take = Math.min(w.reserve, remaining);
      remaining -= take;
      return { ...w, reserve: w.reserve - take };
    }) as [WeaponInstance | null, WeaponInstance | null, WeaponInstance | null];

    const nextBackpack = state.backpack.map((item) => {
      if (remaining <= 0 || WEAPONS[item.weapon.id].kind !== 'ranged' || item.weapon.reserve <= 0) {
        return item;
      }
      const take = Math.min(item.weapon.reserve, remaining);
      remaining -= take;
      return { ...item, weapon: { ...item.weapon, reserve: item.weapon.reserve - take } };
    });

    set({
      slots: nextSlots,
      backpack: nextBackpack,
      lastAllyCommand: {
        seq: ++allyCmdCounter,
        allyId,
        type: 'give_ammo',
        amount: toTransfer,
      },
    });
    get().showToast(`Transferred +${toTransfer} Ammo to ${ally.name}!`, 'loot');
    return true;
  },

  equipWeaponOnAlly: (allyId, source) => {
    const state = get();
    const ally = state.squadMembers.find((m) => m.id === allyId);
    if (!ally) return false;

    let givenWeapon: WeaponInstance | null = null;
    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];
    let nextBackpack = [...state.backpack];

    if (source.from === 'backpack') {
      const idx = nextBackpack.findIndex((b) => b.uid === source.uid);
      if (idx === -1) return false;
      givenWeapon = nextBackpack[idx].weapon;
      nextBackpack.splice(idx, 1);
    } else {
      const w = nextSlots[source.slotIdx];
      if (!w) return false;
      givenWeapon = w;
      nextSlots[source.slotIdx] = null;
    }

    // Swap ally's previous weapon back into player's Backpack if space allows (else drop)
    const oldWeapon = ally.weapon;
    let swapMsg = `Equipped ${WEAPONS[givenWeapon.id].name} on ${ally.name}`;
    if (oldWeapon) {
      if (nextBackpack.length < state.maxBackpackSlots) {
        nextBackpack = [
          ...nextBackpack,
          { uid: `bp-${backpackUidCounter++}`, weapon: { ...oldWeapon } },
        ];
        swapMsg += ` (returned ${WEAPONS[oldWeapon.id].shortName} to Backpack)`;
      } else {
        swapMsg += ` (Backpack full — dropped ${WEAPONS[oldWeapon.id].shortName})`;
      }
    }

    set({
      slots: nextSlots,
      backpack: nextBackpack,
      lastAllyCommand: {
        seq: ++allyCmdCounter,
        allyId,
        type: 'equip_weapon',
        weapon: givenWeapon,
      },
    });
    get().showToast(swapMsg, 'loot');
    return true;
  },

  syncSquadMembersHud: (members) => set({ squadMembers: members }),

  setSquadCallout: (text) =>
    set((s) => (s.squadCallout === text ? s : { squadCallout: text })),

  setPlayerDownedState: (partial) => set((s) => ({ ...s, ...partial })),

  revivePlayerFromDowned: (hpRatio, reviverName) => {
    const state = get();
    const restoredHp = Math.max(15, Math.round(state.maxHp * hpRatio));
    set({
      playerDowned: false,
      playerBleedoutTime: BLEEDOUT_DURATION_SECONDS,
      playerBeingDraggedBy: null,
      playerReviveProgress: 0,
      hp: restoredHp,
      stamina: Math.max(state.stamina, 40),
    });
    get().showToast(`${reviverName} revived you at ${Math.round(hpRatio * 100)}% HP!`, 'heal');
  },

  triggerTestDownAlly: () =>
    set((s) => ({ testDownAllyCounter: s.testDownAllyCounter + 1 })),

  triggerTestDownSelf: () =>
    set((s) => ({ testDownSelfCounter: s.testDownSelfCounter + 1 })),

  triggerTestRespawnAlly: () =>
    set((s) => ({ testRespawnAllyCounter: s.testRespawnAllyCounter + 1 })),

  consumeReviveKit: () => {
    const state = get();
    if (state.reviveKitCount <= 0) return false;
    set({ reviveKitCount: state.reviveKitCount - 1 });
    return true;
  },

  setTauntCooldown: (val) => {
    const clamped = Math.max(0, Math.round(val * 10) / 10);
    if (get().tauntCooldown !== clamped) {
      set({ tauntCooldown: clamped });
    }
  },

  tickTime: (dt) => {
    const state = get();
    if (state.status !== 'playing' || state.activeDebrief !== null) {
      return { enteredNight: false, newDay: false, victory: false };
    }

    const scaledDt = dt * state.timeScale;
    let nextTime = state.phaseTime - scaledDt;
    let nextPhase = state.phase;
    let enteredNight = false;
    let newDay = false;

    // Quartermaster perk: -25% squad hunger drain!
    const hungerMult = state.hasActiveTeamArchetype('quartermaster') ? 0.75 : 1.0;
    const hungerDrain = scaledDt * 0.085 * hungerMult;
    const nextHunger = Math.max(0, state.hunger - hungerDrain);
    let nextHp = state.hp;
    if (nextHunger <= 0 && !state.playerDowned) {
      nextHp = Math.max(0, nextHp - dt * 1.6);
    }

    if (nextTime <= 0) {
      if (state.phase === 'DAY') {
        nextPhase = 'NIGHT';
        nextTime = PHASE_DURATION_SECONDS;
        enteredNight = true;
      } else {
        if (state.day >= MAX_DAYS) {
          // Day 7 Extraction requires holding the Floor 1 Extraction Zone — stay in active extraction night
          set({
            phase: 'NIGHT',
            phaseTime: 120,
            extractionActive: true,
            hunger: nextHunger,
            hp: nextHp,
            toast: {
              id: ++toastCounter,
              text: 'DAY 7 EXTRACTION ACTIVE — Reach Floor 1 Central Atrium & hold for 15s!',
              tone: 'warn',
            },
          });
          return { enteredNight: false, newDay: false, victory: false };
        } else {
          newDay = true;
        }
      }
    }

    if (nextHp <= 0 && !state.playerDowned) {
      // Transition to Downed state if any core squadmate is alive, else Game Over
      const anyCoreAlive = state.squadMembers.some((m) => m.isCore && m.status === 'alive');
      if (anyCoreAlive) {
        set({
          hp: 0,
          hunger: nextHunger,
          playerDowned: true,
          playerBleedoutTime: BLEEDOUT_DURATION_SECONDS,
          isReloading: false,
          reloadProgress: 0,
          toast: {
            id: ++toastCounter,
            text: 'YOU ARE DOWNED! Crawl to cover — AI Squadmates can rescue you with a Pharmacy Kit!',
            tone: 'warn',
          },
        });
      } else {
        get().triggerGameOver('All 4 Quad members are down — Run Ended.');
      }
      return { enteredNight: false, newDay: false, victory: false };
    }

    if (newDay) {
      // Natural Dawn Debrief: auto-spend available Food for hungry & Bandages for injured members
      exitPointerLockSafe();
      const nextDay = Math.min(MAX_DAYS, state.day + 1);
      const arch = ARCHETYPES[state.selectedArchetype];

      let availFood = state.foodCount;
      let availBandages = state.bandageCount;
      let overnightFoodUsed = 0;
      let overnightMedsUsed = 0;

      let pHp = nextHp;
      let pHunger = nextHunger;
      let pAte = false;
      let pHealed = false;

      if (!state.playerDowned && pHunger < 75 && availFood > 0) {
        availFood -= 1;
        overnightFoodUsed += 1;
        pHunger = Math.min(state.maxHunger, pHunger + 35);
        pHp = Math.min(state.maxHp, pHp + 10);
        pAte = true;
      }
      if (!state.playerDowned && pHp < state.maxHp * 0.92 && availBandages > 0) {
        availBandages -= 1;
        overnightMedsUsed += 1;
        pHp = Math.min(state.maxHp, pHp + 35);
        pHealed = true;
      }

      const squadRows: DebriefSquadRow[] = [
        {
          id: 'player',
          name: 'You',
          roleLabel: arch.name,
          accentColor: arch.accentColor,
          hp: Math.ceil(pHp),
          maxHp: state.maxHp,
          hunger: Math.round(pHunger),
          status: state.playerDowned ? 'downed' : 'alive',
          isPlayer: true,
          ateOvernight: pAte,
          healedOvernight: pHealed,
        },
      ];

      const updatedMembers = state.squadMembers.map((m) => {
        if (!m.isCore) return m;
        let mHp = m.hp;
        let mHunger = m.hunger;
        let ate = false;
        let healed = false;
        if (m.status === 'alive') {
          if (mHunger < 75 && availFood > 0) {
            availFood -= 1;
            overnightFoodUsed += 1;
            mHunger = Math.min(100, mHunger + 35);
            mHp = Math.min(m.maxHp, mHp + 12);
            ate = true;
          }
          if (mHp < m.maxHp * 0.92 && availBandages > 0) {
            availBandages -= 1;
            overnightMedsUsed += 1;
            mHp = Math.min(m.maxHp, mHp + 35);
            healed = true;
          }
        }
        squadRows.push({
          id: m.id,
          name: m.name,
          roleLabel: m.archetypeId ? ARCHETYPES[m.archetypeId].name : 'Squadmate',
          accentColor: m.accentColor,
          hp: Math.ceil(mHp),
          maxHp: m.maxHp,
          hunger: Math.round(mHunger),
          status: m.status,
          ateOvernight: ate,
          healedOvernight: healed,
        });
        return { ...m, hp: mHp, hunger: mHunger };
      });

      const forecast = buildTomorrowForecast(nextDay);
      const nextTotalStats: RunStats = {
        ...state.stats,
        daysSurvived: Math.max(state.stats.daysSurvived, state.day),
      };

      set({
        isPointerLocked: false,
        isInventoryOpen: false,
        isFullMapOpen: false,
        isSettingsOpen: false,
        activeSurvivorDialog: null,
        activeAllyDialogId: null,
        activeMallEvent: null,
        phaseTime: 0,
        hp: pHp,
        hunger: pHunger,
        foodCount: availFood,
        bandageCount: availBandages,
        squadMembers: updatedMembers,
        stats: nextTotalStats,
        activeDebrief: {
          kind: 'day_survived',
          dayCompleted: state.day,
          nextDay,
          viaSleep: false,
          dayStats: { ...state.dayStats },
          totalStats: nextTotalStats,
          overnightFoodUsed,
          overnightMedsUsed,
          squadRows,
          forecastTitle: forecast.title,
          forecastLines: forecast.lines,
        },
      });
      return { enteredNight: false, newDay: true, victory: false };
    } else if (enteredNight) {
      set({
        phase: 'NIGHT',
        phaseTime: nextTime,
        hunger: nextHunger,
        hp: nextHp,
        toast: {
          id: ++toastCounter,
          text: 'Nightfall — Emergency lights active. Roaming threats are hunting!',
          tone: 'warn',
        },
      });
    } else {
      set({
        phaseTime: nextTime,
        hunger: nextHunger,
        hp: nextHp,
      });
    }

    return { enteredNight, newDay, victory: false };
  },

  restAtMattressStore: () => {
    const state = get();
    if (state.status !== 'playing' || state.playerDowned || state.activeDebrief !== null) return;

    if (state.phase !== 'NIGHT') {
      get().showToast('Mattress beds can be used to skip NIGHT once darkness falls.', 'info');
      return;
    }

    exitPointerLockSafe();
    const nextDay = Math.min(MAX_DAYS, state.day >= MAX_DAYS ? MAX_DAYS : state.day + 1);
    const arch = ARCHETYPES[state.selectedArchetype];

    let availFood = state.foodCount;
    let availBandages = state.bandageCount;
    let overnightFoodUsed = 0;
    let overnightMedsUsed = 0;

    // Overnight rest uses available food for hungry & bandages for injured, plus bed restoration
    let pHunger = Math.max(20, state.hunger - 12);
    let pHp = state.hp;
    let pAte = false;
    let pHealed = false;

    if (pHunger < 80 && availFood > 0) {
      availFood -= 1;
      overnightFoodUsed += 1;
      pHunger = Math.min(state.maxHunger, pHunger + 35);
      pAte = true;
    }
    if (pHp < state.maxHp * 0.92 && availBandages > 0) {
      availBandages -= 1;
      overnightMedsUsed += 1;
      pHealed = true;
    }
    // Mattress sleep restores full HP & Stamina
    pHp = state.maxHp;

    const squadRows: DebriefSquadRow[] = [
      {
        id: 'player',
        name: 'You',
        roleLabel: arch.name,
        accentColor: arch.accentColor,
        hp: Math.ceil(pHp),
        maxHp: state.maxHp,
        hunger: Math.round(pHunger),
        status: 'alive',
        isPlayer: true,
        ateOvernight: pAte,
        healedOvernight: pHealed,
      },
    ];

    const updatedMembers = state.squadMembers.map((m) => {
      if (!m.isCore) return m;
      let mHunger = Math.max(25, m.hunger - 10);
      let ate = false;
      let healed = false;
      if (m.status === 'alive') {
        if (mHunger < 80 && availFood > 0) {
          availFood -= 1;
          overnightFoodUsed += 1;
          mHunger = Math.min(100, mHunger + 35);
          ate = true;
        }
        if (m.hp < m.maxHp * 0.92 && availBandages > 0) {
          availBandages -= 1;
          overnightMedsUsed += 1;
          healed = true;
        }
      }
      const nextMHp = m.status === 'alive' ? m.maxHp : m.hp;
      squadRows.push({
        id: m.id,
        name: m.name,
        roleLabel: m.archetypeId ? ARCHETYPES[m.archetypeId].name : 'Squadmate',
        accentColor: m.accentColor,
        hp: Math.ceil(nextMHp),
        maxHp: m.maxHp,
        hunger: Math.round(mHunger),
        status: m.status,
        ateOvernight: ate,
        healedOvernight: healed,
      });
      return { ...m, hp: nextMHp, hunger: mHunger };
    });

    const forecast = buildTomorrowForecast(nextDay);
    const nextTotalStats: RunStats = {
      ...state.stats,
      daysSurvived: Math.max(state.stats.daysSurvived, state.day >= MAX_DAYS ? MAX_DAYS - 1 : state.day),
    };

    set({
      isPointerLocked: false,
      isInventoryOpen: false,
      isFullMapOpen: false,
      isSettingsOpen: false,
      activeMallEvent: null,
      activeSurvivorDialog: null,
      activeAllyDialogId: null,
      hp: pHp,
      stamina: state.maxStamina,
      hunger: pHunger,
      foodCount: availFood,
      bandageCount: availBandages,
      squadMembers: updatedMembers,
      stats: nextTotalStats,
      activeDebrief: {
        kind: 'day_survived',
        dayCompleted: state.day,
        nextDay,
        viaSleep: true,
        dayStats: { ...state.dayStats },
        totalStats: nextTotalStats,
        overnightFoodUsed,
        overnightMedsUsed,
        squadRows,
        forecastTitle: forecast.title,
        forecastLines: forecast.lines,
      },
    });
  },

  setActiveSlot: (slot) => {
    set({ activeSlot: slot, isReloading: false, reloadProgress: 0 });
  },

  damagePlayer: (amount, _sourceLabel, direction = 'all') => {
    const state = get();
    if (state.status !== 'playing') return;
    if (state.playerDowned) {
      // Minor bleedout acceleration if hit while downed
      set({
        playerBleedoutTime: Math.max(0, state.playerBleedoutTime - amount * 0.25),
        damageFlashUntil: performance.now() + 260,
        damageFlashDir: direction,
        isInventoryOpen: false,
      });
      return;
    }

    const nextHp = Math.max(0, Math.round(state.hp - amount));
    if (nextHp <= 0) {
      const anyCoreAlive = state.squadMembers.some((m) => m.isCore && m.status === 'alive');
      if (anyCoreAlive) {
        set({
          hp: 0,
          playerDowned: true,
          playerBleedoutTime: BLEEDOUT_DURATION_SECONDS,
          playerBeingDraggedBy: null,
          playerReviveProgress: 0,
          isReloading: false,
          reloadProgress: 0,
          isInventoryOpen: false,
          damageFlashUntil: performance.now() + 380,
          damageFlashDir: direction,
          toast: {
            id: ++toastCounter,
            text:
              state.aiMode === 'smart'
                ? 'YOU ARE DOWNED! SMART AI Squadmates are moving to drag & revive you!'
                : 'YOU ARE DOWNED! Press [7] to command DUMB AI allies to rescue you!',
            tone: 'warn',
          },
        });
      } else {
        get().triggerGameOver('Full Quad Wipe — all 4 core members are downed.');
      }
    } else {
      // Auto-close Inventory immediately on taking damage + trigger directional crimson edge vignette
      set({
        hp: nextHp,
        isInventoryOpen: false,
        damageFlashUntil: performance.now() + 320,
        damageFlashDir: direction,
      });
    }
  },

  healPlayer: (amount) => {
    set((s) => (s.playerDowned ? s : { hp: Math.min(s.maxHp, Math.round(s.hp + amount)) }));
  },

  setStamina: (val) => {
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    if (get().stamina !== clamped) {
      set({ stamina: clamped });
    }
  },

  consumeFood: () => {
    const state = get();
    if (state.foodCount <= 0 || state.status !== 'playing' || state.playerDowned) return false;
    set({
      foodCount: state.foodCount - 1,
      hunger: Math.min(state.maxHunger, state.hunger + 35),
      hp: Math.min(state.maxHp, state.hp + 10),
      toast: { id: ++toastCounter, text: 'Ate rations (+35 Hunger, +10 HP)', tone: 'heal' },
    });
    return true;
  },

  consumeBandage: () => {
    const state = get();
    if (
      state.bandageCount <= 0 ||
      state.hp >= state.maxHp ||
      state.status !== 'playing' ||
      state.playerDowned
    ) {
      return false;
    }
    set({
      bandageCount: state.bandageCount - 1,
      hp: Math.min(state.maxHp, state.hp + 35),
      toast: { id: ++toastCounter, text: 'Applied bandage (+35 HP)', tone: 'heal' },
    });
    return true;
  },

  consumeMedkit: () => {
    const state = get();
    if (
      state.medkitCount <= 0 ||
      state.hp >= state.maxHp ||
      state.status !== 'playing' ||
      state.playerDowned
    ) {
      return false;
    }
    set({
      medkitCount: state.medkitCount - 1,
      hp: Math.min(state.maxHp, state.hp + 75),
      toast: { id: ++toastCounter, text: 'Used Trauma Medkit (+75 HP)', tone: 'heal' },
    });
    return true;
  },

  consumeSmartHeal: () => {
    const state = get();
    if (state.status !== 'playing' || state.playerDowned || state.hp >= state.maxHp) return null;
    // Confirmed Phase 1 choice: [Q] auto-uses Medkit under 45 HP or when out of Bandages
    if (state.medkitCount > 0 && (state.hp < 45 || state.bandageCount <= 0)) {
      if (get().consumeMedkit()) return 'medkit';
    }
    if (state.bandageCount > 0) {
      if (get().consumeBandage()) return 'bandage';
    }
    return null;
  },

  consumeNoisemaker: () => {
    const state = get();
    if (state.noisemakerCount <= 0 || state.status !== 'playing' || state.playerDowned) {
      return false;
    }
    set({ noisemakerCount: state.noisemakerCount - 1 });
    return true;
  },

  consumeSpikeTrap: () => {
    const state = get();
    if (state.spikeTrapCount <= 0 || state.status !== 'playing' || state.playerDowned) {
      return false;
    }
    set({ spikeTrapCount: state.spikeTrapCount - 1 });
    return true;
  },

  addConsumables: (food, bandages, reviveKits = 0) => {
    set((s) => ({
      foodCount: s.foodCount + food,
      bandageCount: s.bandageCount + bandages,
      reviveKitCount: s.reviveKitCount + reviveKits,
    }));
  },

  addMaterials: (cloth, scrap) => {
    if (cloth <= 0 && scrap <= 0) return;
    set((s) => ({
      clothCount: s.clothCount + Math.max(0, cloth),
      scrapCount: s.scrapCount + Math.max(0, scrap),
    }));
  },

  dropStackableItem: (kind) => {
    const state = get();
    if (kind === 'food' && state.foodCount > 0) {
      set({
        foodCount: state.foodCount - 1,
        toast: { id: ++toastCounter, text: 'Dropped 1 Food Ration', tone: 'info' },
      });
    } else if (kind === 'bandage' && state.bandageCount > 0) {
      set({
        bandageCount: state.bandageCount - 1,
        toast: { id: ++toastCounter, text: 'Dropped 1 Bandage', tone: 'info' },
      });
    } else if (kind === 'medkit' && state.medkitCount > 0) {
      set({
        medkitCount: state.medkitCount - 1,
        toast: { id: ++toastCounter, text: 'Dropped 1 Trauma Medkit', tone: 'info' },
      });
    } else if (kind === 'noisemaker' && state.noisemakerCount > 0) {
      set({
        noisemakerCount: state.noisemakerCount - 1,
        toast: { id: ++toastCounter, text: 'Dropped 1 Noisemaker Lure', tone: 'info' },
      });
    } else if (kind === 'spike_trap' && state.spikeTrapCount > 0) {
      set({
        spikeTrapCount: state.spikeTrapCount - 1,
        toast: { id: ++toastCounter, text: 'Dropped 1 Floor Spike Trap', tone: 'info' },
      });
    } else if (kind === 'cloth' && state.clothCount > 0) {
      set({
        clothCount: state.clothCount - 1,
        toast: { id: ++toastCounter, text: 'Dropped 1 Cloth', tone: 'info' },
      });
    } else if (kind === 'scrap' && state.scrapCount > 0) {
      set({
        scrapCount: state.scrapCount - 1,
        toast: { id: ++toastCounter, text: 'Dropped 1 Scrap', tone: 'info' },
      });
    }
  },

  craftRecipe: (recipeId) => {
    const state = get();
    if (state.status !== 'playing' || state.playerDowned) return false;

    const nextStats = { ...state.stats, itemsCrafted: state.stats.itemsCrafted + 1 };
    const nextDayStats = { ...state.dayStats, itemsCrafted: state.dayStats.itemsCrafted + 1 };

    if (recipeId === 'field_bandage') {
      if (state.clothCount < 2) return false;
      set({
        clothCount: state.clothCount - 2,
        bandageCount: state.bandageCount + 1,
        stats: nextStats,
        dayStats: nextDayStats,
        toast: { id: ++toastCounter, text: 'Crafted Field Bandage (+1 Bandage)', tone: 'heal' },
      });
      return true;
    }

    if (recipeId === 'trauma_medkit') {
      if (state.clothCount < 3 || state.scrapCount < 2) return false;
      set({
        clothCount: state.clothCount - 3,
        scrapCount: state.scrapCount - 2,
        medkitCount: state.medkitCount + 1,
        stats: nextStats,
        dayStats: nextDayStats,
        toast: { id: ++toastCounter, text: 'Crafted Trauma Medkit (+75 HP)', tone: 'heal' },
      });
      return true;
    }

    if (recipeId === 'noisemaker_lure') {
      if (state.scrapCount < 2 || state.clothCount < 1) return false;
      set({
        scrapCount: state.scrapCount - 2,
        clothCount: state.clothCount - 1,
        noisemakerCount: state.noisemakerCount + 1,
        stats: nextStats,
        dayStats: nextDayStats,
        toast: {
          id: ++toastCounter,
          text: 'Crafted Noisemaker Lure — Press [C] in world to throw!',
          tone: 'loot',
        },
      });
      return true;
    }

    if (recipeId === 'spike_trap') {
      if (state.scrapCount < 2 || state.clothCount < 1) return false;
      set({
        scrapCount: state.scrapCount - 2,
        clothCount: state.clothCount - 1,
        spikeTrapCount: state.spikeTrapCount + 1,
        stats: nextStats,
        dayStats: nextDayStats,
        toast: {
          id: ++toastCounter,
          text: 'Crafted Floor Spike Trap — Press [B] in world to deploy!',
          tone: 'loot',
        },
      });
      return true;
    }

    if (recipeId === 'reinforced_melee') {
      if (state.scrapCount < 4) return false;
      const active = state.slots[state.activeSlot];
      if (!active || WEAPONS[active.id].kind !== 'melee' || active.upgradedMk2) {
        return false;
      }
      const nextSlots = [...state.slots] as [
        WeaponInstance | null,
        WeaponInstance | null,
        WeaponInstance | null,
      ];
      const upgraded: WeaponInstance = { ...active, upgradedMk2: true };
      nextSlots[state.activeSlot] = upgraded;
      set({
        scrapCount: state.scrapCount - 4,
        slots: nextSlots,
        stats: nextStats,
        dayStats: nextDayStats,
        toast: {
          id: ++toastCounter,
          text: `Reinforced ${getWeaponDisplayName(upgraded)} (+25% Melee DMG)!`,
          tone: 'loot',
        },
      });
      return true;
    }

    return false;
  },

  stealPlayerItem: () => {
    const state = get();
    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];
    for (let i = 0; i < 3; i++) {
      const w = nextSlots[i];
      if (w && WEAPONS[w.id].kind === 'ranged' && w.reserve > 0) {
        const stolen = Math.min(w.reserve, Math.max(6, Math.ceil(WEAPONS[w.id].magSize * 0.5)));
        nextSlots[i] = { ...w, reserve: w.reserve - stolen };
        set({ slots: nextSlots });
        return {
          type: 'ammo',
          amount: stolen,
          label: `${stolen} ${WEAPONS[w.id].shortName} ammo`,
        };
      }
    }
    if (state.foodCount > 0) {
      set({ foodCount: state.foodCount - 1 });
      return { type: 'food', amount: 1, label: '1 Food Ration' };
    }
    return null;
  },

  pickupWeapon: (weaponId) => {
    const state = get();
    const def = WEAPONS[weaponId];
    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];

    const emptyIdx = nextSlots.findIndex((s) => s === null);
    if (emptyIdx !== -1) {
      nextSlots[emptyIdx] = createWeaponInstance(weaponId);
      set({ slots: nextSlots, activeSlot: emptyIdx as 0 | 1 | 2 });
      return {
        stored: true,
        destination: 'hotbar',
        message: `Equipped ${def.name} in Slot ${emptyIdx + 1}`,
      };
    }

    if (state.backpack.length < state.maxBackpackSlots) {
      const newItem: BackpackItem = {
        uid: `bp-${backpackUidCounter++}`,
        weapon: createWeaponInstance(weaponId),
      };
      set({ backpack: [...state.backpack, newItem] });
      return {
        stored: true,
        destination: 'backpack',
        message: `Added ${def.name} to Backpack`,
      };
    }

    return {
      stored: false,
      destination: 'full',
      message: `Backpack Full (${state.backpack.length}/${state.maxBackpackSlots}) — Press Tab/I to drop an item`,
    };
  },

  equipFromBackpack: (uid, targetSlot) => {
    const state = get();
    const bpIndex = state.backpack.findIndex((item) => item.uid === uid);
    if (bpIndex === -1) return;

    const chosen = state.backpack[bpIndex];
    const currentInSlot = state.slots[targetSlot];

    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];
    nextSlots[targetSlot] = chosen.weapon;

    const nextBackpack = [...state.backpack];
    if (currentInSlot) {
      nextBackpack[bpIndex] = {
        uid: `bp-${backpackUidCounter++}`,
        weapon: currentInSlot,
      };
    } else {
      nextBackpack.splice(bpIndex, 1);
    }

    set({
      slots: nextSlots,
      backpack: nextBackpack,
      activeSlot: targetSlot,
      isReloading: false,
      reloadProgress: 0,
      toast: {
        id: ++toastCounter,
        text: `Equipped ${getWeaponDisplayName(chosen.weapon)} to Slot ${targetSlot + 1}`,
        tone: 'info',
      },
    });
  },

  swapHotbarSlots: (fromIdx, toIdx) => {
    if (fromIdx === toIdx) return;
    const state = get();
    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];
    const tmp = nextSlots[fromIdx];
    nextSlots[fromIdx] = nextSlots[toIdx];
    nextSlots[toIdx] = tmp;
    set({
      slots: nextSlots,
      activeSlot: toIdx,
      isReloading: false,
      reloadProgress: 0,
    });
  },

  dropFromBackpack: (uid) => {
    const state = get();
    const target = state.backpack.find((item) => item.uid === uid);
    if (!target) return;
    set({
      backpack: state.backpack.filter((item) => item.uid !== uid),
      toast: {
        id: ++toastCounter,
        text: `Dropped ${getWeaponDisplayName(target.weapon)} from Backpack`,
        tone: 'info',
      },
    });
  },

  moveHotbarToBackpack: (slotIdx) => {
    const state = get();
    const w = state.slots[slotIdx];
    if (!w) return false;
    if (state.backpack.length >= state.maxBackpackSlots) {
      get().showToast(
        `Backpack Full (${state.backpack.length}/${state.maxBackpackSlots}) — Drop an item first.`,
        'warn'
      );
      return false;
    }
    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];
    nextSlots[slotIdx] = null;
    set({
      slots: nextSlots,
      backpack: [...state.backpack, { uid: `bp-${backpackUidCounter++}`, weapon: w }],
      isReloading: false,
      reloadProgress: 0,
      toast: {
        id: ++toastCounter,
        text: `Moved ${WEAPONS[w.id].name} to Backpack`,
        tone: 'info',
      },
    });
    return true;
  },

  dropFromHotbar: (slotIdx) => {
    const state = get();
    const w = state.slots[slotIdx];
    if (!w) return;
    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];
    nextSlots[slotIdx] = null;
    set({
      slots: nextSlots,
      isReloading: false,
      reloadProgress: 0,
      toast: {
        id: ++toastCounter,
        text: `Dropped ${WEAPONS[w.id].name}`,
        tone: 'info',
      },
    });
  },

  consumeActiveAmmo: () => {
    const state = get();
    const w = state.slots[state.activeSlot];
    if (!w) return false;
    const def = WEAPONS[w.id];
    if (def.kind === 'melee') return true;
    if (w.ammo <= 0) return false;

    // Quartermaster perk: 25% chance to not consume ammo on firearm shots!
    const arch = ARCHETYPES[state.selectedArchetype];
    if (arch.ammoSaveChance > 0 && Math.random() < arch.ammoSaveChance) {
      return true;
    }

    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];
    nextSlots[state.activeSlot] = { ...w, ammo: w.ammo - 1 };
    set({ slots: nextSlots });
    return true;
  },

  finishReload: () => {
    const state = get();
    const w = state.slots[state.activeSlot];
    if (!w) {
      set({ isReloading: false, reloadProgress: 0 });
      return;
    }
    const def = WEAPONS[w.id];
    if (def.kind !== 'ranged' || w.reserve <= 0) {
      set({ isReloading: false, reloadProgress: 0 });
      return;
    }
    const needed = def.magSize - w.ammo;
    const take = Math.min(needed, w.reserve);
    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];
    nextSlots[state.activeSlot] = {
      ...w,
      ammo: w.ammo + take,
      reserve: w.reserve - take,
    };
    set({ slots: nextSlots, isReloading: false, reloadProgress: 0 });
  },

  setReloadState: (reloading, progress) =>
    set({ isReloading: reloading, reloadProgress: progress }),

  refillEquippedGuns: (fraction = 1.0) => {
    const state = get();
    // Quartermaster perk: +30% bonus ammo from Guardian supply drops
    const qmMult = state.hasActiveTeamArchetype('quartermaster') ? 1.3 : 1.0;
    const effFrac = fraction * qmMult;
    let totalAdded = 0;

    const nextSlots = state.slots.map((w) => {
      if (!w) return null;
      const def = WEAPONS[w.id];
      if (def.kind !== 'ranged') return w;
      const maxCap = Math.ceil(def.maxReserve * qmMult);
      const targetReserve = Math.min(maxCap, w.reserve + Math.ceil(def.maxReserve * effFrac));
      const targetAmmo = def.magSize;
      totalAdded += targetReserve - w.reserve + (targetAmmo - w.ammo);
      return { ...w, ammo: targetAmmo, reserve: targetReserve };
    }) as [WeaponInstance | null, WeaponInstance | null, WeaponInstance | null];

    const nextBackpack = state.backpack.map((item) => {
      const def = WEAPONS[item.weapon.id];
      if (def.kind !== 'ranged') return item;
      const maxCap = Math.ceil(def.maxReserve * qmMult);
      const targetReserve = Math.min(
        maxCap,
        item.weapon.reserve + Math.ceil(def.maxReserve * effFrac * 0.5)
      );
      totalAdded += targetReserve - item.weapon.reserve;
      return { ...item, weapon: { ...item.weapon, reserve: targetReserve } };
    });

    set({ slots: nextSlots, backpack: nextBackpack });
    return totalAdded;
  },

  addLooseAmmo: (amount) => {
    const state = get();
    const nextSlots = [...state.slots] as [
      WeaponInstance | null,
      WeaponInstance | null,
      WeaponInstance | null,
    ];
    let addedAny = false;
    const order = [state.activeSlot, 0, 1, 2];
    for (const idx of order) {
      const w = nextSlots[idx];
      if (w && WEAPONS[w.id].kind === 'ranged') {
        const def = WEAPONS[w.id];
        if (w.reserve < def.maxReserve) {
          nextSlots[idx] = { ...w, reserve: Math.min(def.maxReserve, w.reserve + amount) };
          addedAny = true;
          break;
        }
      }
    }
    if (addedAny) {
      set({ slots: nextSlots });
      return true;
    }

    const nextBackpack = [...state.backpack];
    for (let i = 0; i < nextBackpack.length; i++) {
      const item = nextBackpack[i];
      const def = WEAPONS[item.weapon.id];
      if (def.kind === 'ranged' && item.weapon.reserve < def.maxReserve) {
        nextBackpack[i] = {
          ...item,
          weapon: {
            ...item.weapon,
            reserve: Math.min(def.maxReserve, item.weapon.reserve + amount),
          },
        };
        set({ backpack: nextBackpack });
        return true;
      }
    }

    return false;
  },

  setCurrentZone: (zone) => {
    if (get().currentZone !== zone) {
      set({ currentZone: zone });
    }
  },

  addNoise: (amount) => {
    set((s) => ({ noiseLevel: Math.min(100, s.noiseLevel + amount) }));
  },

  decayNoise: (dt) => {
    const current = get().noiseLevel;
    if (current > 0.2) {
      set({ noiseLevel: Math.max(0, current - dt * 28) });
    } else if (current !== 0) {
      set({ noiseLevel: 0 });
    }
  },

  setActiveAggroCount: (count) => {
    if (get().activeAggroCount !== count) {
      set({ activeAggroCount: count });
    }
  },

  setInteractionPrompt: (prompt) => {
    const prev = get().interactionPrompt;
    if (
      prev?.action === prompt?.action &&
      prev?.detail === prompt?.detail &&
      prev?.key === prompt?.key &&
      prev?.badge === prompt?.badge &&
      prev?.badgeTone === prompt?.badgeTone &&
      prev?.progress === prompt?.progress &&
      prev?.progressLabel === prompt?.progressLabel
    ) {
      return;
    }
    set({ interactionPrompt: prompt });
  },

  triggerHitmarker: () => set({ hitmarkerUntil: performance.now() + 140 }),

  pushDamagePopup: (text, screenX, screenY, color, crit = false) => {
    const id = ++popupCounter;
    set((s) => ({
      damagePopups: [...s.damagePopups.slice(-14), { id, text, screenX, screenY, color, crit }],
    }));
    window.setTimeout(() => {
      set((s) => ({
        damagePopups: s.damagePopups.filter((p) => p.id !== id),
      }));
    }, 860);
  },

  pruneDamagePopups: () => set({ damagePopups: [] }),

  showToast: (text, tone = 'info') => {
    const id = ++toastCounter;
    set({ toast: { id, text, tone } });
    window.setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 3400);
  },

  updateStoreGuardian: (storeId, hp, alive) => {
    set((s) => {
      const prev = s.storeStates[storeId];
      if (!prev) return s;
      const justKilled = prev.guardianAlive && !alive;
      return {
        storeStates: {
          ...s.storeStates,
          [storeId]: {
            ...prev,
            guardianHp: Math.max(0, hp),
            guardianAlive: alive,
            cleared: prev.cleared || !alive,
          },
        },
        stats: justKilled
          ? {
              ...s.stats,
              guardiansDefeated: s.stats.guardiansDefeated + 1,
              storesCleared: s.stats.storesCleared + (prev.cleared ? 0 : 1),
            }
          : s.stats,
        dayStats: justKilled
          ? { ...s.dayStats, eliminations: s.dayStats.eliminations + 1 }
          : s.dayStats,
      };
    });
  },

  recordRoamerKill: () =>
    set((s) => ({
      stats: { ...s.stats, roamersDefeated: s.stats.roamersDefeated + 1 },
      dayStats: { ...s.dayStats, eliminations: s.dayStats.eliminations + 1 },
    })),

  recordLoot: () =>
    set((s) => ({
      stats: { ...s.stats, itemsLooted: s.stats.itemsLooted + 1 },
      dayStats: { ...s.dayStats, shelvesLooted: s.dayStats.shelvesLooted + 1 },
    })),

  recordDamageDealt: (amount) =>
    set((s) => ({
      stats: { ...s.stats, damageDealt: Math.round(s.stats.damageDealt + amount) },
    })),

  recordRecruitJoined: () =>
    set((s) => ({
      stats: { ...s.stats, recruitsJoined: s.stats.recruitsJoined + 1 },
      dayStats: { ...s.dayStats, survivorsRecruited: s.dayStats.survivorsRecruited + 1 },
    })),
}));
