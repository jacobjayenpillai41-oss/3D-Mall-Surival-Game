import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  getBasicMat,
  getBoxGeo,
  getLambertMat,
  getRingGeo,
  UNIT_CYL_GEO,
} from '../meshes/sharedAssets';
import { getFlashlightConeTexture } from '../meshes/bakedLighting';
import {
  ATRIUM_HALF_Z,
  COLLIDERS_BY_FLOOR,
  ESCALATOR_RAMPS,
  FLOOR_Y,
  getEscalatorWaypoint,
  getFloorFromY,
  getWalkableFloorHeight,
  getZoneNameAt,
  GUARDIAN_WALK_SPEED,
  MALL_HALF_W,
  randomWalkablePointOnFloor,
  raycastStaticColliders,
  resolveCircleAABB,
  resolveCircleAABBOnFloor,
  SHELVES_BY_FLOOR,
  STORE_BY_ID,
  STORE_SHELVES,
  STORES,
  STORES_BY_FLOOR,
  type AABB,
  type FloorNumber,
  type StoreDef,
} from '../data/mallLayout';
import { getArchetypeInitial, WORLD_TELEMETRY } from './worldTelemetry';
import {
  findFleePathOnFloor,
  findNearestNavNode,
  findPathOnFloor,
  getStoreContainingPoint,
  hasClearLine2D,
  pickPatrolWalkwayPoint,
  type Waypoint2D,
} from '../data/mallNavGraph';
import {
  ARCHETYPES,
  getEffectiveWeaponMoveSpeed,
  RECRUIT_PERK_LIST,
  RECRUIT_PERKS,
  type ArchetypeId,
  type RecruitPerkId,
} from '../data/archetypes';
import {
  createWeaponInstance,
  getWeaponDamage,
  WEAPONS,
  type WeaponId,
  type WeaponInstance,
} from '../data/weapons';
import {
  BLEEDOUT_DURATION_SECONDS,
  EXTRACTION_HOLD_SECONDS,
  useGameStore,
  type ActiveMallEvent,
  type BotAiState,
  type DamageDirection,
  type InteractionPrompt,
  type SquadMemberHud,
  type SquadmateStatus,
  type SurvivorDisposition,
} from '../store/useGameStore';
import { DIFFICULTIES, type DifficultyId } from '../data/difficulty';
import { PlayerMesh, type PlayerAnimState } from '../meshes/PlayerMesh';
import { FirstPersonViewmodel } from '../meshes/FirstPersonViewmodel';
import { EnemyMesh } from '../meshes/EnemyMesh';
import { RoamerMesh, type RoamerKind } from '../meshes/RoamerMesh';
import { SquadmateMesh } from '../meshes/SquadmateMesh';
import { MallEnvironment } from './MallEnvironment';
import {
  playAoeSlamImpact,
  playAoeSlamWarning,
  playCreatureVocal,
  playEmptyClick,
  playExtractionPulse,
  playExtractionVictory,
  playFlareIgnite,
  playFlashlightClick,
  playFootstep,
  playGunshot,
  playHeartbeat,
  playHitConfirm,
  playLockdownAlarm,
  playLootChime,
  playMallPaChime,
  playMeleeSwing,
  playNightfallSiren,
  playNoisemakerBeep,
  playPacifySuccess,
  playPlayerHurt,
  playPowerOutage,
  playReload,
  playRestChime,
  playReviveComplete,
  playTauntShout,
  playTrapDeploy,
  playTrapSnap,
} from '../audio/sfx';

const STAGE1_SPRITE_POOL_SIZE = 28;
const EXFIL_RADIUS = 5.5;
const EXFIL_PILLAR_GEO = new THREE.CylinderGeometry(1.55, 2.2, 24, 20, 1, true);
const EXFIL_CORE_GEO = new THREE.CylinderGeometry(0.45, 0.72, 24, 14, 1, true);
const EXFIL_RING_GEO = new THREE.RingGeometry(EXFIL_RADIUS - 0.28, EXFIL_RADIUS, 44);
const EXFIL_PULSE_RING_GEO = new THREE.RingGeometry(0.65, 0.92, 36);
const EXFIL_DISC_GEO = new THREE.CircleGeometry(EXFIL_RADIUS, 36);

// Soft translucent volumetric cone geometry for [L] tactical flashlight (apex at origin, extends along +Z for lookAt)
const FLASHLIGHT_CONE_LEN = 12.5;
const FLASHLIGHT_CONE_GEO = (() => {
  const g = new THREE.CylinderGeometry(0.14, 2.95, FLASHLIGHT_CONE_LEN, 20, 1, true);
  g.translate(0, -FLASHLIGHT_CONE_LEN / 2, 0);
  g.rotateX(-Math.PI / 2);
  return g;
})();

let cachedAmberDiamondMat: THREE.SpriteMaterial | null = null;
function getAmberDiamondSpriteMaterial(): THREE.SpriteMaterial {
  if (cachedAmberDiamondMat) return cachedAmberDiamondMat;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Soft outer amber aura
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
  grad.addColorStop(0, 'rgba(245, 158, 11, 0.55)');
  grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  // Crisp amber diamond with dark border
  ctx.beginPath();
  ctx.moveTo(32, 10);
  ctx.lineTo(52, 32);
  ctx.lineTo(32, 54);
  ctx.lineTo(12, 32);
  ctx.closePath();
  ctx.fillStyle = '#F59E0B';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#0B0E13';
  ctx.stroke();

  // Bright inner core glint
  ctx.beginPath();
  ctx.moveTo(32, 20);
  ctx.lineTo(42, 32);
  ctx.lineTo(32, 44);
  ctx.lineTo(22, 32);
  ctx.closePath();
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedAmberDiamondMat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
  return cachedAmberDiamondMat;
}

const _projScratch = new THREE.Vector3();
const _projCamFwd = new THREE.Vector3();
const _projCamRight = new THREE.Vector3();
const _projCamUp = new THREE.Vector3();
const _projToTarget = new THREE.Vector3();

interface GuardianEntity {
  store: StoreDef;
  x: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  threat: number;
  attackCooldown: number;
  attackAnim: number;
  aoeTimer: number;
  aoeRadius: number;
  aoeCooldown: number;
  hitFlashTimer: number;
  isMoving: boolean;
  sleeping: boolean;
}

interface RoamerEntity {
  id: string;
  name: string;
  kind: RoamerKind;
  disposition: SurvivorDisposition;
  goodwill: number;
  giftsReceived: number;
  taskAssisted: boolean;
  hostileWeapon: 'crowbar' | 'pistol_9mm' | null;
  x: number;
  y: number;
  z: number;
  floor: FloorNumber;
  rotY: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  threat: number;
  wanderTargetX: number;
  wanderTargetZ: number;
  wanderTimer: number;
  attackCooldown: number;
  attackAnim: number;
  muzzleFlashTimer: number;
  hitFlashTimer: number;
  isMoving: boolean;
  isSprinting: boolean;
  isWaving: boolean;
  giftCooldown: number;
  stolenItem: { type: 'ammo' | 'food'; amount: number; label: string } | null;
  fleeTimer: number;
  corneredTimer: number;
  lastEscapeDist: number;
  threatExposureTimer: number;
  hesitationTimer: number;
  // Waypoint routing & stuck recovery
  navPath: Waypoint2D[];
  navIndex: number;
  navGoalX: number;
  navGoalZ: number;
  navRecomputeTimer: number;
  stuckAnchorX: number;
  stuckAnchorZ: number;
  stuckTimer: number;
  sidestepTimer: number;
  sidestepX: number;
  sidestepZ: number;
  slowTimer: number;
}

interface SquadBotEntity {
  id: string;
  name: string;
  isCore: boolean;
  archetypeId: ArchetypeId | null;
  recruitPerk: RecruitPerkId | null;
  diplomatBuffed: boolean;
  accentColor: string;
  x: number;
  y: number;
  z: number;
  floor: FloorNumber;
  rotY: number;
  hp: number;
  maxHp: number;
  hunger: number;
  status: SquadmateStatus;
  aiState: BotAiState;
  bleedoutTime: number;
  isBeingDragged: boolean; // true when player or another bot is dragging this bot
  draggedByBotId: string | null;
  isMoving: boolean;
  weapon: WeaponInstance;
  usingBackupMelee: boolean; // SAFEGUARD #1: automatic Crowbar fallback when out of ammo
  reloadTimer: number;
  attackCooldown: number;
  attackAnim: number;
  muzzleFlashTimer: number;
  hitFlashTimer: number;
  isReviving: boolean; // player channeling [E] on this bot
  reviveChannelTimer: number;
  medicAuraActive: boolean;
  // Autonomous navigation & rescue fields
  holdX: number;
  holdZ: number;
  holdFloor: FloorNumber;
  wanderX: number;
  wanderZ: number;
  wanderTimer: number;
  perkTimer: number;
  tauntTimer: number;
  rescueTargetId: string | null; // 'player' or core bot id
  rescueStage: 'approach' | 'drag' | 'revive';
  rescueDragTimer: number;
  rescueReviveTimer: number;
  // Staggered 4-frame AI decision caches (zero per-frame rescans)
  cachedTargetGuardianId: string | null;
  cachedTargetRoamerId: string | null;
  cachedDropId: string | null;
  cachedShelfId: string | null;
  cachedSpotterNear: boolean;
  // Waypoint routing & stuck recovery
  navPath: Waypoint2D[];
  navIndex: number;
  navGoalX: number;
  navGoalZ: number;
  navRecomputeTimer: number;
  stuckAnchorX: number;
  stuckAnchorZ: number;
  stuckTimer: number;
  sidestepTimer: number;
  sidestepX: number;
  sidestepZ: number;
}

interface SupplyDrop {
  id: string;
  x: number;
  y: number;
  z: number;
  floor: FloorNumber;
  kind:
    | 'guardian_ammo'
    | 'minor_scrap'
    | 'zombie_loot'
    | 'brute_stash'
    | 'raider_cache'
    | 'thief_recovery';
  label: string;
  ammoAmount: number;
  foodAmount: number;
  bandageAmount: number;
  reviveKitAmount?: number;
  clothAmount?: number;
  scrapAmount?: number;
  isFullRefill?: boolean;
}

interface ActiveLure {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  floor: FloorNumber;
  life: number;
  beepTimer: number;
  landed: boolean;
}

interface ActiveSpikeTrap {
  id: number;
  x: number;
  y: number;
  z: number;
  floor: FloorNumber;
  charges: number;
  cooldown: number;
}

interface ActiveSupplyFlare {
  x: number;
  y: number;
  z: number;
  floor: FloorNumber;
  remaining: number;
}

interface BulletTracer {
  id: number;
  start: [number, number, number];
  end: [number, number, number];
  color: string;
  expiresAt: number;
}

const AOE_TELEGRAPH_DURATION = 1.5;
const LURE_DURATION = 6.0;
const LURE_DISTRACT_RADIUS = 24;
const MAX_ACTIVE_TRAPS = 4;
const SPIKE_TRAP_DAMAGE = 45;
const SPIKE_TRAP_SLOW_DURATION = 2.5;
const SPIKE_TRAP_RADIUS = 1.28;

const TRAP_BASE_GEO = getBoxGeo(1.05, 0.06, 1.05);
const TRAP_TRIM_GEO = getBoxGeo(1.12, 0.03, 0.12);
const TRAP_SPIKE_GEO = new THREE.ConeGeometry(0.065, 0.28, 5);
const TRAP_LED_GEO = getBoxGeo(0.14, 0.06, 0.14);
const TRAP_BASE_MAT = getLambertMat('#1E293B');
const TRAP_TRIM_MAT = getLambertMat('#F59E0B', '#D97706', 0.4);
const TRAP_SPIKE_MAT = getLambertMat('#CBD5E1');
const TRAP_LED_MAT = getLambertMat('#FBBF24', '#F59E0B', 1.5);
const FLARE_PILLAR_GEO = new THREE.CylinderGeometry(0.28, 0.55, 7.2, 12, 1, true);
const FLARE_RING_GEO = getRingGeo(0.95, 1.28, 24);
const FLARE_PILLAR_MAT = getBasicMat('#10B981', 0.26, true, false);
const FLARE_RING_MAT = getBasicMat('#34D399', 0.72, true, false);
let trapIdSeq = 1;

const CLOTH_STORE_IDS = new Set([
  'clothing',
  'bookstore',
  'mattress',
  'f2_furniture',
  'f2_tailor',
  'f3_gift_gallery',
  'f3_lounge',
]);

const SCRAP_STORE_IDS = new Set([
  'hardware',
  'electronics',
  'security',
  'sporting',
  'f2_arcade',
  'f2_outdoor',
  'f2_tech_lab',
  'f3_hardware_depot',
  'f3_security_cmd',
  'f3_tactical',
  'f3_gym',
]);

function getStoreMaterialDrop(
  store: StoreDef | undefined,
  scaleAmt: (base: number) => number,
  isWeaponShelf = false
): { cloth: number; scrap: number } {
  if (!store) return { cloth: 0, scrap: 0 };
  if (CLOTH_STORE_IDS.has(store.id)) {
    return { cloth: scaleAmt(isWeaponShelf ? 1 : 2), scrap: 0 };
  }
  if (SCRAP_STORE_IDS.has(store.id)) {
    return { cloth: 0, scrap: scaleAmt(isWeaponShelf ? 1 : 2) };
  }
  if (store.isMedical) {
    return { cloth: scaleAmt(1), scrap: 0 };
  }
  if (store.lootTheme === 'food') {
    return { cloth: isWeaponShelf ? 0 : scaleAmt(1), scrap: 0 };
  }
  return {
    cloth: isWeaponShelf ? 0 : scaleAmt(1),
    scrap: scaleAmt(1),
  };
}
const SURVIVOR_NAMES = [
  'Maya',
  'Devon',
  'Elena',
  'Kieran',
  'Tessa',
  'Marcus',
  'Nadia',
  'Cole',
  'Liam',
  'Zoe',
  'Omar',
  'Iris',
];

const WEAPON_POWER_RANK: Record<WeaponId, number> = {
  crowbar: 1,
  toy_blaster: 2,
  bat: 3,
  pistol_9mm: 4,
  fire_axe: 5,
  tactical_45: 6,
  sledgehammer: 6,
  ak_rifle: 8,
  suppressed_ar: 9,
};

const _tmpVec = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpUp = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _fpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _yUp = new THREE.Vector3(0, 1, 0);
const _tracerStart = new THREE.Vector3();
const _tracerEnd = new THREE.Vector3();
const _tracerDir = new THREE.Vector3();

// Zero-allocation scratch arrays for per-frame squad rescue assignment
const _downedIds: string[] = [];
const _downedX: number[] = [];
const _downedY: number[] = [];
const _downedZ: number[] = [];
const _rescueTgtIds: string[] = [];
const _rescueBotIds: string[] = [];

const DROP_RING_GEO = getRingGeo(0.55, 0.82, 16);
const DROP_BOX_GEO = getBoxGeo(0.62, 0.46, 0.62);
const DROP_BAND_GEO = getBoxGeo(0.66, 0.08, 0.18);
const DROP_BAND_MAT = getLambertMat('#F8FAFC');
const TAUNT_RING_GEO = getRingGeo(0.85, 1.0, 28);
const LURE_BODY_GEO = getBoxGeo(0.28, 0.2, 0.28);
const LURE_CAP_GEO = getBoxGeo(0.14, 0.12, 0.14);
const LURE_RING_GEO = getRingGeo(0.42, 0.62, 20);
const LURE_BODY_MAT = getLambertMat('#1E293B');
const LURE_LED_ON_MAT = getBasicMat('#F59E0B', 1);
const LURE_LED_OFF_MAT = getLambertMat('#78350F');
const LURE_RING_MAT = getBasicMat('#F59E0B', 0.72);
let lureIdSeq = 1;

function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function createInitialGuardians(): GuardianEntity[] {
  return STORES.map((store) => ({
    store,
    x: store.guardianSpawn[0],
    z: store.guardianSpawn[1],
    rotY: store.side === 'north' ? Math.PI : 0,
    hp: store.guardianHp,
    maxHp: store.guardianHp,
    alive: true,
    threat: 0,
    attackCooldown: 0,
    attackAnim: 0,
    aoeTimer: 0,
    aoeRadius: 2.8 + store.guardianScale * 1.15,
    aoeCooldown: 2.0,
    hitFlashTimer: 0,
    isMoving: false,
    sleeping: false,
  }));
}

function createInitialCoreSquad(
  aiArchs: [ArchetypeId, ArchetypeId, ArchetypeId]
): SquadBotEntity[] {
  const offsets: [number, number][] = [
    [-2.4, 2.2],
    [0.0, 2.9],
    [2.4, 2.2],
  ];
  return aiArchs.map((archId, idx) => {
    const def = ARCHETYPES[archId];
    const [sx, sz] = offsets[idx];
    return {
      id: `core-${idx + 1}`,
      name: def.botName,
      isCore: true,
      archetypeId: archId,
      recruitPerk: null,
      diplomatBuffed: false,
      accentColor: def.accentColor,
      x: sx,
      y: 0,
      z: sz,
      floor: 1,
      rotY: 0,
      hp: def.maxHp,
      maxHp: def.maxHp,
      hunger: 100,
      status: 'alive',
      aiState: 'FOLLOW',
      bleedoutTime: BLEEDOUT_DURATION_SECONDS,
      isBeingDragged: false,
      draggedByBotId: null,
      isMoving: false,
      // Confirmed Phase 1 choice: Crowbars only on Day 1 like the player!
      weapon: createWeaponInstance('crowbar'),
      usingBackupMelee: false,
      reloadTimer: 0,
      attackCooldown: 0,
      attackAnim: 0,
      muzzleFlashTimer: 0,
      hitFlashTimer: 0,
      isReviving: false,
      reviveChannelTimer: 0,
      medicAuraActive: false,
      holdX: sx,
      holdZ: sz,
      holdFloor: 1,
      wanderX: sx,
      wanderZ: sz,
      wanderTimer: 2 + idx,
      perkTimer: 6 + idx * 3,
      tauntTimer: 4,
      rescueTargetId: null,
      rescueStage: 'approach',
      rescueDragTimer: 0,
      rescueReviveTimer: 0,
      cachedTargetGuardianId: null,
      cachedTargetRoamerId: null,
      cachedDropId: null,
      cachedShelfId: null,
      cachedSpotterNear: false,
      navPath: [],
      navIndex: 0,
      navGoalX: sx,
      navGoalZ: sz,
      navRecomputeTimer: 0,
      stuckAnchorX: sx,
      stuckAnchorZ: sz,
      stuckTimer: 0,
      sidestepTimer: 0,
      sidestepX: 0,
      sidestepZ: 0,
    };
  });
}

let roamerIdSeq = 1;
let recruitIdSeq = 1;
let survivorNameIdx = 0;
let dropIdSeq = 1;
let tracerIdSeq = 1;

const MAX_ACTIVE_DROPS = 28;

function pickSafeSpawnPointOnFloor(
  floor: FloorNumber,
  avoidX?: number,
  avoidZ?: number,
  minDist = 14
): [number, number] {
  let best = randomWalkablePointOnFloor(floor);
  if (avoidX === undefined || avoidZ === undefined) return best;
  let bestScore = -1;
  for (let i = 0; i < 12; i++) {
    const cand = randomWalkablePointOnFloor(floor);
    const d = Math.hypot(cand[0] - avoidX, cand[1] - avoidZ);
    // Prefer a sweet spot 15m–36m from the player so enemies stream in naturally without popping in face
    if (d >= minDist && d <= 36) {
      return cand;
    }
    const score = d >= minDist ? 100 - Math.abs(d - 24) : d;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

function spawnRoamer(
  kind: RoamerKind,
  floor: FloorNumber = 1,
  avoidPos?: [number, number],
  difficultyId?: DifficultyId
): RoamerEntity {
  const diff = DIFFICULTIES[difficultyId ?? useGameStore.getState().difficulty];
  const [x, z] = avoidPos
    ? pickSafeSpawnPointOnFloor(floor, avoidPos[0], avoidPos[1], 14)
    : randomWalkablePointOnFloor(floor);
  const baseHp =
    kind === 'rat'
      ? 22
      : kind === 'zombie'
        ? 58
        : kind === 'feral_runner'
          ? 46
          : kind === 'infected_brute'
            ? 115
            : kind === 'mall_raider'
              ? 72
              : kind === 'survivor_thief'
                ? 68
                : 75;
  const isSurvivor = kind === 'survivor_helpful' || kind === 'survivor_thief';
  const maxHp = isSurvivor ? baseHp : Math.max(14, Math.round(baseHp * diff.enemyHpMult));
  const isRaider = kind === 'mall_raider';
  const name = isSurvivor
    ? SURVIVOR_NAMES[survivorNameIdx++ % SURVIVOR_NAMES.length]
    : kind === 'rat'
      ? 'Mall Rat'
      : kind === 'feral_runner'
        ? 'Feral Sprinter'
        : kind === 'infected_brute'
          ? 'Atrium Brute'
          : isRaider
            ? 'Mall Raider'
            : 'Roaming Zombie';

  return {
    id: `roamer-${roamerIdSeq++}`,
    name,
    kind,
    disposition: kind === 'survivor_helpful' ? 'friendly' : isRaider ? 'hostile' : 'thief',
    goodwill: kind === 'survivor_helpful' ? 55 : isRaider ? 0 : 15,
    giftsReceived: 0,
    taskAssisted: false,
    hostileWeapon: isRaider ? (Math.random() < 0.55 ? 'pistol_9mm' : 'crowbar') : null,
    x,
    y: FLOOR_Y[floor],
    z,
    floor,
    rotY: Math.random() * Math.PI * 2,
    hp: maxHp,
    maxHp,
    alive: true,
    threat: 0,
    wanderTargetX: x,
    wanderTargetZ: z,
    wanderTimer: Math.random() * 2,
    attackCooldown: 0,
    attackAnim: 0,
    muzzleFlashTimer: 0,
    hitFlashTimer: 0,
    isMoving: false,
    isSprinting: false,
    isWaving: false,
    giftCooldown: 0,
    stolenItem: null,
    fleeTimer: 0,
    corneredTimer: 0,
    lastEscapeDist: 0,
    threatExposureTimer: 0,
    hesitationTimer: 0,
    navPath: [],
    navIndex: 0,
    navGoalX: x,
    navGoalZ: z,
    navRecomputeTimer: 0,
    stuckAnchorX: x,
    stuckAnchorZ: z,
    stuckTimer: 0,
    sidestepTimer: 0,
    sidestepX: 0,
    sidestepZ: 0,
    slowTimer: 0,
  };
}

function createInitialRoamers(difficultyId?: DifficultyId): RoamerEntity[] {
  const diffId = difficultyId ?? useGameStore.getState().difficulty;
  const diff = DIFFICULTIES[diffId];
  const caps = diff.dayCaps;
  const list: RoamerEntity[] = [];

  const pushHostiles = (fl: FloorNumber, scale: number, avoid?: [number, number]) => {
    const nRats = Math.max(1, Math.round(caps.rat * scale));
    const nZom = Math.max(1, Math.round(caps.zombie * scale));
    const nFer = Math.max(0, Math.round(caps.feral_runner * scale));
    const nRaid = Math.max(0, Math.round(caps.mall_raider * scale));
    const nBrute = Math.max(0, Math.round(caps.infected_brute * (fl === 3 ? Math.max(1, scale) : scale)));
    for (let i = 0; i < nRats; i++) list.push(spawnRoamer('rat', fl, avoid, diffId));
    for (let i = 0; i < nZom; i++) list.push(spawnRoamer('zombie', fl, avoid, diffId));
    for (let i = 0; i < nFer; i++) list.push(spawnRoamer('feral_runner', fl, avoid, diffId));
    for (let i = 0; i < nRaid; i++) list.push(spawnRoamer('mall_raider', fl, avoid, diffId));
    for (let i = 0; i < nBrute; i++) list.push(spawnRoamer('infected_brute', fl, avoid, diffId));
  };

  // Floor 1 Central Atrium (keep initial spawns at least 14m from center spawn [0, 0])
  pushHostiles(1, 1.0, [0, 0]);
  list.push(spawnRoamer('survivor_helpful', 1, undefined, diffId));
  list.push(spawnRoamer('survivor_helpful', 1, undefined, diffId));
  list.push(spawnRoamer('survivor_thief', 1, undefined, diffId));
  list.push(spawnRoamer('survivor_thief', 1, undefined, diffId));

  // Floor 2 & Floor 3 Mezzanines (calmer background fill scaled to difficulty)
  pushHostiles(2, 0.78);
  list.push(spawnRoamer('survivor_helpful', 2, undefined, diffId));
  list.push(spawnRoamer('survivor_helpful', 2, undefined, diffId));
  list.push(spawnRoamer('survivor_thief', 2, undefined, diffId));

  pushHostiles(3, 0.85);
  list.push(spawnRoamer('survivor_helpful', 3, undefined, diffId));
  list.push(spawnRoamer('survivor_thief', 3, undefined, diffId));
  list.push(spawnRoamer('survivor_thief', 3, undefined, diffId));

  return list;
}

function isSurvivorEntity(r: RoamerEntity): boolean {
  return r.kind === 'survivor_helpful' || r.kind === 'survivor_thief';
}

function isInfectedRoamer(r: RoamerEntity): boolean {
  return (
    r.kind === 'rat' ||
    r.kind === 'zombie' ||
    r.kind === 'feral_runner' ||
    r.kind === 'infected_brute'
  );
}

function isHostileRoamer(r: RoamerEntity): boolean {
  return (
    isInfectedRoamer(r) ||
    r.kind === 'mall_raider' ||
    (isSurvivorEntity(r) && r.disposition === 'hostile')
  );
}

const SupplyDropVisual = memo(function SupplyDropVisual({ drop }: { drop: SupplyDrop }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.y = state.clock.elapsedTime * 1.9;
    ref.current.position.y = 0.42 + Math.sin(state.clock.elapsedTime * 3.2) * 0.1;
  });

  const color =
    drop.reviveKitAmount && drop.reviveKitAmount > 0
      ? '#10B981'
      : drop.kind === 'guardian_ammo'
        ? '#38BDF8'
        : drop.kind === 'brute_stash'
          ? '#A855F7'
          : drop.kind === 'raider_cache'
            ? '#F97316'
            : drop.kind === 'thief_recovery'
              ? '#F59E0B'
              : drop.kind === 'zombie_loot'
                ? '#22C55E'
                : '#EAB308';

  const ringMat = getBasicMat(color, 0.8);
  const boxMat = getLambertMat(color, color, 0.75);

  return (
    <group position={[drop.x, drop.y, drop.z]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.04, 0]}
        geometry={DROP_RING_GEO}
        material={ringMat}
      />
      <group ref={ref} position={[0, 0.42, 0]}>
        <mesh geometry={DROP_BOX_GEO} material={boxMat} />
        <mesh position={[0, 0.25, 0]} geometry={DROP_BAND_GEO} material={DROP_BAND_MAT} />
      </group>
    </group>
  );
});

const TracerBeam = memo(function TracerBeam({ tracer }: { tracer: BulletTracer }) {
  const { mid, dist, quat } = useMemo(() => {
    _tracerStart.set(tracer.start[0], tracer.start[1], tracer.start[2]);
    _tracerEnd.set(tracer.end[0], tracer.end[1], tracer.end[2]);
    const mx = (_tracerStart.x + _tracerEnd.x) * 0.5;
    const my = (_tracerStart.y + _tracerEnd.y) * 0.5;
    const mz = (_tracerStart.z + _tracerEnd.z) * 0.5;
    const d = Math.max(0.05, _tracerStart.distanceTo(_tracerEnd));
    _tracerDir.subVectors(_tracerEnd, _tracerStart).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(_yUp, _tracerDir);
    return { mid: [mx, my, mz] as [number, number, number], dist: d, quat: q };
  }, [tracer.start, tracer.end]);

  return (
    <mesh
      position={mid}
      quaternion={quat}
      scale={[0.05, dist, 0.05]}
      geometry={UNIT_CYL_GEO}
      material={getBasicMat(tracer.color, 0.92)}
    />
  );
});

const NoisemakerLureVisual = memo(function NoisemakerLureVisual({
  lure,
  groupRef,
}: {
  lure: ActiveLure;
  groupRef: (el: THREE.Group | null) => void;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      const pulse = (t * 2.2) % 1;
      const scale = 0.7 + pulse * 3.6;
      ringRef.current.scale.set(scale, scale, 1);
    }
    if (beaconRef.current) {
      const blinkOn = Math.floor(t * 7.5) % 2 === 0;
      beaconRef.current.material = blinkOn ? LURE_LED_ON_MAT : LURE_LED_OFF_MAT;
    }
  });

  return (
    <group ref={groupRef} position={[lure.x, lure.y, lure.z]}>
      <mesh position={[0, 0.1, 0]} geometry={LURE_BODY_GEO} material={LURE_BODY_MAT} />
      <mesh
        ref={beaconRef}
        position={[0, 0.25, 0]}
        geometry={LURE_CAP_GEO}
        material={LURE_LED_ON_MAT}
      />
      <mesh
        ref={ringRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.05, 0]}
        geometry={LURE_RING_GEO}
        material={LURE_RING_MAT}
      />
    </group>
  );
});

const SpikeTrapVisual = memo(function SpikeTrapVisual({ trap }: { trap: ActiveSpikeTrap }) {
  const spikeOffsets: [number, number][] = [
    [0, 0],
    [-0.3, -0.3],
    [0.3, -0.3],
    [-0.3, 0.3],
    [0.3, 0.3],
  ];
  return (
    <group position={[trap.x, trap.y, trap.z]}>
      <mesh position={[0, 0.03, 0]} geometry={TRAP_BASE_GEO} material={TRAP_BASE_MAT} />
      <mesh position={[0, 0.055, -0.48]} geometry={TRAP_TRIM_GEO} material={TRAP_TRIM_MAT} />
      <mesh position={[0, 0.055, 0.48]} geometry={TRAP_TRIM_GEO} material={TRAP_TRIM_MAT} />
      {spikeOffsets.map(([ox, oz], idx) => (
        <mesh
          key={idx}
          position={[ox, 0.17, oz]}
          geometry={TRAP_SPIKE_GEO}
          material={TRAP_SPIKE_MAT}
        />
      ))}
      <mesh position={[0.42, 0.075, 0]} geometry={TRAP_LED_GEO} material={TRAP_LED_MAT} />
    </group>
  );
});

const SupplyFlareVisual = memo(function SupplyFlareVisual({
  flare,
}: {
  flare: ActiveSupplyFlare;
}) {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ringRef.current) return;
    const pulse = (state.clock.elapsedTime * 1.4) % 1;
    const s = 0.8 + pulse * 1.9;
    ringRef.current.scale.set(s, s, 1);
  });
  return (
    <group position={[flare.x, flare.y, flare.z]}>
      <mesh position={[0, 3.6, 0]} geometry={FLARE_PILLAR_GEO} material={FLARE_PILLAR_MAT} />
      <mesh
        ref={ringRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.06, 0]}
        geometry={FLARE_RING_GEO}
        material={FLARE_RING_MAT}
      />
    </group>
  );
});

export interface MallWorldProps {
  isSoftwareGl: boolean;
}

export function MallWorld({ isSoftwareGl }: MallWorldProps) {
  const { camera, gl, setDpr } = useThree();
  const status = useGameStore((s) => s.status);
  const gfxMode = useGameStore((s) => s.gfxMode);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const activeSlot = useGameStore((s) => s.activeSlot);
  const slots = useGameStore((s) => s.slots);
  const dayResetCounter = useGameStore((s) => s.dayResetCounter);
  const coreAiArchetypes = useGameStore((s) => s.coreAiArchetypes);
  const lastSurvivorCommand = useGameStore((s) => s.lastSurvivorCommand);
  const lastAllyCommand = useGameStore((s) => s.lastAllyCommand);
  const squadCommandSeq = useGameStore((s) => s.squadCommandSeq);
  const testDownAllyCounter = useGameStore((s) => s.testDownAllyCounter);
  const testDownSelfCounter = useGameStore((s) => s.testDownSelfCounter);
  const testRespawnAllyCounter = useGameStore((s) => s.testRespawnAllyCounter);
  const playerDowned = useGameStore((s) => s.playerDowned);
  const currentFloor = useGameStore((s) => s.currentFloor);
  const phase = useGameStore((s) => s.phase);
  const activeMallEvent = useGameStore((s) => s.activeMallEvent);

  const useSoftShadow = gfxMode !== 'potato';
  const enableDynamicLights = gfxMode === 'normal';
  const enableRealShadows = gfxMode !== 'potato' && !isSoftwareGl;
  const shadowMapSize = 1024;
  const isDarkPhase = phase === 'NIGHT' || activeMallEvent?.kind === 'power_outage';
  const marksmanTagDistSq =
    gfxMode === 'potato' ? 24 * 24 : gfxMode === 'balanced' ? 34 * 34 : 48 * 48;
  const activeWeaponInstance = slots[activeSlot];
  const activeWeaponId = activeWeaponInstance?.id ?? null;

  // Player spatial & physics refs
  const playerGroupRef = useRef<THREE.Group>(null);
  const playerPos = useRef(new THREE.Vector3(0, 0, 0));
  const playerVelY = useRef(0);
  const playerYaw = useRef(0);
  const isGrounded = useRef(true);
  const staminaRef = useRef(100);
  const footstepTimer = useRef(0);
  const playerDraggingAllyIdRef = useRef<string | null>(null);

  // Camera state
  const camYaw = useRef(0);
  const camPitch = useRef(0);
  const camDist = useRef(8.6);
  const isRightDragging = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });
  const pointerLockedAtRef = useRef(0);
  const lastLockToastAtRef = useRef(0);

  // Input keys ref
  const keys = useRef<Record<string, boolean>>({});
  const mouseDownLeft = useRef(false);

  // Combat & perk timers
  const attackCooldown = useRef(0);
  const meleeSwingDuration = useRef(0.35);
  const meleeSwingTimer = useRef(0);
  const reloadTimer = useRef(0);
  const reloadDuration = useRef(0);
  const tauntCooldownRef = useRef(0);
  const tauntRingMeshRef = useRef<THREE.Mesh>(null);
  const tauntRingTimerRef = useRef(0);
  const tauntRingOriginRef = useRef<[number, number, number]>([0, 0, 0]);
  const focusTargetPointRef = useRef<[number, number, FloorNumber] | null>(null);
  const muzzleLightRef = useRef<THREE.PointLight>(null);

  const playerAnimRef = useRef<PlayerAnimState>({
    speedRatio: 0,
    isSprinting: false,
    isGrounded: true,
    swingProgress: 0,
    aimingRanged: false,
    muzzleFlashTimer: 0,
    hurtFlashTimer: 0,
  });

  // World mutable arrays + 60 FPS transform refs
  const guardiansRef = useRef<GuardianEntity[]>(createInitialGuardians());
  const roamersRef = useRef<RoamerEntity[]>(createInitialRoamers());
  const squadRef = useRef<SquadBotEntity[]>(createInitialCoreSquad(coreAiArchetypes));
  const guardianGroupRefs = useRef<Record<string, THREE.Group | null>>({});
  const roamerGroupRefs = useRef<Record<string, THREE.Group | null>>({});
  const squadGroupRefs = useRef<Record<string, THREE.Group | null>>({});
  const dropsRef = useRef<SupplyDrop[]>([]);
  const [drops, setDrops] = useState<SupplyDrop[]>([]);
  const luresRef = useRef<ActiveLure[]>([]);
  const [activeLures, setActiveLures] = useState<ActiveLure[]>([]);
  const lureGroupRefs = useRef<Record<number, THREE.Group | null>>({});
  const trapsRef = useRef<ActiveSpikeTrap[]>([]);
  const [activeTraps, setActiveTraps] = useState<ActiveSpikeTrap[]>([]);
  const activeFlareRef = useRef<ActiveSupplyFlare | null>(null);
  const [activeFlare, setActiveFlare] = useState<ActiveSupplyFlare | null>(null);
  const flashlightRef = useRef<THREE.SpotLight>(null);
  const flashlightConeRef = useRef<THREE.Mesh>(null);
  const flashlightConeMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: getFlashlightConeTexture(),
        color: '#FFF4DC',
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    []
  );
  useEffect(() => () => flashlightConeMat.dispose(), [flashlightConeMat]);
  const flashlightTarget = useMemo(() => new THREE.Object3D(), []);
  const cameraShakeRef = useRef(0);
  const vocalTimerRef = useRef(3.2);
  const paChimeTimerRef = useRef(26.0);
  const heartbeatTimerRef = useRef(0.6);
  const nightEventTriggeredDayRef = useRef(0);
  const nightEventDelayRef = useRef(0);
  const activeEventTimerRef = useRef(0);
  const activeEventMetaRef = useRef<ActiveMallEvent | null>(null);
  const [lootedShelves, setLootedShelves] = useState<Record<string, boolean>>({});
  const lootedShelvesRef = useRef<Record<string, boolean>>({});
  const [tracers, setTracers] = useState<BulletTracer[]>([]);
  const [, forceVisualTick] = useState(0);
  const lastEntityStructSigRef = useRef('');
  const hudSyncAccum = useRef(0);
  const frameCountRef = useRef(0);
  const fpsFramesRef = useRef(0);
  const fpsAccumRef = useRef(0);
  const dprWindowFramesRef = useRef(0);
  const dprWindowAccumRef = useRef(0);
  const dprHealthyStreakRef = useRef(0);
  const dynamicDprRef = useRef(1.0);
  const playerBleedoutRef = useRef(BLEEDOUT_DURATION_SECONDS);
  const wasPlayerDownedRef = useRef(false);
  const playerDraggedByRef = useRef<string | null>(null);
  const playerReviveProgRef = useRef(0);
  const roamerSpawnAccum = useRef(0);
  const prevCamModeRef = useRef(cameraMode);
  const lastProcessedSurvCmdSeq = useRef(0);
  const lastProcessedAllyCmdSeq = useRef(0);
  const lastProcessedSquadCmdSeq = useRef(0);
  const lastProcessedDownAlly = useRef(0);
  const lastProcessedDownSelf = useRef(0);
  const lastProcessedRespawnAlly = useRef(0);
  const lastZoneCalloutRef = useRef('');
  const extractionActive = useGameStore((s) => s.extractionActive);
  const flashlightOn = useGameStore((s) => s.flashlightOn);

  // Sync preset base DPR on preset switch (zero WebGL context reset)
  useEffect(() => {
    const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 2 : 2;
    const target = isSoftwareGl
      ? 1.0
      : gfxMode === 'potato'
        ? 1.0
        : gfxMode === 'balanced'
          ? Math.min(nativeDpr, 1.15)
          : Math.min(nativeDpr, 1.35);
    dynamicDprRef.current = target;
    dprWindowFramesRef.current = 0;
    dprWindowAccumRef.current = 0;
    dprHealthyStreakRef.current = 0;
    setDpr(target);
    WORLD_TELEMETRY.activeDpr = target;
  }, [gfxMode, isSoftwareGl, setDpr]);

  // Configure player flashlight real-time shadow budget (1024px on BALANCED & NORMAL, instant toggle refresh)
  useEffect(() => {
    const fl = flashlightRef.current;
    if (!fl) return;
    const shouldCast = enableRealShadows && flashlightOn;
    fl.castShadow = shouldCast;
    fl.shadow.bias = -0.0004;
    fl.shadow.normalBias = 0.03;
    fl.shadow.camera.near = 0.45;
    fl.shadow.camera.far = 36;
    fl.shadow.camera.updateProjectionMatrix();
    if (fl.shadow.mapSize.x !== shadowMapSize || fl.shadow.mapSize.y !== shadowMapSize) {
      fl.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      if (fl.shadow.map) {
        fl.shadow.map.dispose();
        fl.shadow.map = null;
      }
    }
    fl.shadow.needsUpdate = true;
    gl.shadowMap.needsUpdate = true;
  }, [gl, enableRealShadows, flashlightOn, shadowMapSize]);
  const stage1SpriteRefs = useRef<(THREE.Sprite | null)[]>([]);
  const stage1DiamondMat = useMemo(() => getAmberDiamondSpriteMaterial(), []);
  const exfilPillarMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const exfilCoreMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const exfilPulseRingRef = useRef<THREE.Mesh>(null);
  const exfilPulseMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const exfilDiscMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const extractionProgressRef = useRef(0);
  const extractionPulseTimerRef = useRef(0);
  const extractionAlertTimerRef = useRef(0);

  const triggerCameraShake = (amount: number) => {
    cameraShakeRef.current = Math.min(1.0, Math.max(cameraShakeRef.current, amount));
  };

  // SAFEGUARD #2: Automatically release Pointer Lock whenever Game Over / Victory / Title appears
  useEffect(() => {
    if (status !== 'playing') {
      keys.current = {};
      mouseDownLeft.current = false;
      isRightDragging.current = false;
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
    }
  }, [status]);

  // Normalize camera pitch on [V] toggle
  useEffect(() => {
    if (prevCamModeRef.current === cameraMode) return;
    prevCamModeRef.current = cameraMode;
    if (cameraMode === 'first') {
      camPitch.current = THREE.MathUtils.clamp(0.18 - camPitch.current, -0.5, 0.5);
    } else {
      camPitch.current = THREE.MathUtils.clamp(0.32 - camPitch.current * 0.4, 0.14, 0.92);
    }
  }, [cameraMode]);

  // Helper to serialize squad bots for HUD snapshot
  const buildSquadHudSnapshot = (): SquadMemberHud[] =>
    squadRef.current
      .filter((b) => b.isCore || b.status === 'alive')
      .map((b) => {
        const arch = b.archetypeId ? ARCHETYPES[b.archetypeId] : null;
        return {
          id: b.id,
          name: b.name,
          isCore: b.isCore,
          archetypeId: b.archetypeId,
          recruitPerk: b.recruitPerk,
          diplomatBuffed: b.diplomatBuffed,
          accentColor: b.accentColor,
          hp: Math.ceil(b.hp),
          maxHp: b.maxHp,
          hunger: Math.round(b.hunger),
          status: b.status,
          aiState: b.aiState,
          bleedoutTime: b.bleedoutTime,
          isBeingDragged: b.isBeingDragged || b.draggedByBotId !== null,
          isReviving: b.isReviving,
          reviveProgress: b.isReviving
            ? Math.min(1, b.reviveChannelTimer / Math.max(0.1, arch ? arch.reviveDuration : 4.0))
            : 0,
          weapon: { ...b.weapon },
          usingBackupMelee: b.usingBackupMelee,
          floor: b.floor,
        };
      });

  // React to Squad Commands [4-7]
  useEffect(() => {
    if (squadCommandSeq === lastProcessedSquadCmdSeq.current) return;
    lastProcessedSquadCmdSeq.current = squadCommandSeq;
    const store = useGameStore.getState();
    const cmd = store.squadCommand;

    if (cmd === 'attack') {
      camera.getWorldDirection(_tmpDir);
      const wallT = raycastStaticColliders(
        camera.position.x,
        camera.position.y,
        camera.position.z,
        _tmpDir.x,
        _tmpDir.y,
        _tmpDir.z,
        28
      );
      const t = wallT ?? 14;
      focusTargetPointRef.current = [
        THREE.MathUtils.clamp(camera.position.x + _tmpDir.x * t, -MALL_HALF_W + 2, MALL_HALF_W - 2),
        THREE.MathUtils.clamp(camera.position.z + _tmpDir.z * t, -26, 26),
        getFloorFromY(playerPos.current.y),
      ];
    } else if (cmd === 'hold_rescue') {
      for (const b of squadRef.current) {
        if (b.status === 'alive') {
          b.holdX = b.x;
          b.holdZ = b.z;
          b.holdFloor = b.floor;
        }
      }
    }
  }, [squadCommandSeq, camera]);

  // Process Survivor Diplomacy & Recruitment commands from [T] Survivor modal
  useEffect(() => {
    if (!lastSurvivorCommand || lastSurvivorCommand.seq === lastProcessedSurvCmdSeq.current) return;
    lastProcessedSurvCmdSeq.current = lastSurvivorCommand.seq;
    const target = roamersRef.current.find(
      (r) => r.id === lastSurvivorCommand.survivorId && r.alive
    );
    if (!target) return;

    if (lastSurvivorCommand.type === 'heal_and_reward') {
      target.hp = Math.min(target.maxHp, target.hp + 30);
      target.goodwill = Math.min(100, target.goodwill + 25);
      target.giftsReceived += 1;
      target.hesitationTimer = 2.0;
      playLootChime();
    } else if (lastSurvivorCommand.type === 'pacify') {
      target.disposition = 'friendly';
      target.hostileWeapon = null;
      target.stolenItem = null;
      target.fleeTimer = 0;
      target.corneredTimer = 0;
      target.threatExposureTimer = 0;
      target.goodwill = Math.max(60, target.goodwill + 40);
      target.giftsReceived += 1;
      target.hesitationTimer = 2.0;
      playPacifySuccess();
    } else if (lastSurvivorCommand.type === 'snatch_flee') {
      target.fleeTimer = 10;
      target.corneredTimer = 0;
      target.hesitationTimer = 0.5;
      playEmptyClick();
    } else if (lastSurvivorCommand.type === 'trade_complete') {
      target.hesitationTimer = 2.0;
      playLootChime();
    } else if (lastSurvivorCommand.type === 'recruit') {
      // Convert roaming survivor into unlimited persistent Recruited Survivor with random perk!
      const store = useGameStore.getState();
      const hasDiplomat = store.hasActiveTeamArchetype('diplomat');
      const perkId = RECRUIT_PERK_LIST[Math.floor(Math.random() * RECRUIT_PERK_LIST.length)];
      const perkDef = RECRUIT_PERKS[perkId];
      const baseMaxHp = 85 + (perkId === 'brawler' ? 35 : 0) + (hasDiplomat ? 40 : 0);

      target.alive = false; // Remove from ambient roamer pool
      const newRecruit: SquadBotEntity = {
        id: `recruit-${recruitIdSeq++}`,
        name: target.name,
        isCore: false,
        archetypeId: null,
        recruitPerk: perkId,
        diplomatBuffed: hasDiplomat,
        accentColor: perkDef.accentColor,
        x: target.x,
        y: target.y,
        z: target.z,
        floor: target.floor,
        rotY: target.rotY,
        hp: baseMaxHp,
        maxHp: baseMaxHp,
        hunger: 100,
        status: 'alive',
        aiState: 'FOLLOW',
        bleedoutTime: 0, // Recruits have strict permadeath (no downed state)
        isBeingDragged: false,
        draggedByBotId: null,
        isMoving: false,
        weapon: createWeaponInstance('crowbar'),
        usingBackupMelee: false,
        reloadTimer: 0,
        attackCooldown: 0,
        attackAnim: 0,
        muzzleFlashTimer: 0,
        hitFlashTimer: 0,
        isReviving: false,
        reviveChannelTimer: 0,
        medicAuraActive: false,
        holdX: target.x,
        holdZ: target.z,
        holdFloor: target.floor,
        wanderX: target.x,
        wanderZ: target.z,
        wanderTimer: 3,
        perkTimer: 10,
        tauntTimer: 0,
        rescueTargetId: null,
        rescueStage: 'approach',
        rescueDragTimer: 0,
        rescueReviveTimer: 0,
        cachedTargetGuardianId: null,
        cachedTargetRoamerId: null,
        cachedDropId: null,
        cachedShelfId: null,
        cachedSpotterNear: false,
        navPath: [],
        navIndex: 0,
        navGoalX: target.x,
        navGoalZ: target.z,
        navRecomputeTimer: 0,
        stuckAnchorX: target.x,
        stuckAnchorZ: target.z,
        stuckTimer: 0,
        sidestepTimer: 0,
        sidestepX: 0,
        sidestepZ: 0,
      };
      squadRef.current = [...squadRef.current, newRecruit];
      playPacifySuccess();
      store.recordRecruitJoined();
      store.syncSquadMembersHud(buildSquadHudSnapshot());
      store.showToast(
        `${newRecruit.name} joined your squad! Perk: ${perkDef.name}${hasDiplomat ? ' (+Diplomat Buff)' : ''} (Permadeath)`,
        'heal'
      );
    }
    forceVisualTick((v) => (v + 1) % 100000);
  }, [lastSurvivorCommand]);

  // Process Ally Gift & Gear Menu commands ([T] Sliders & Weapon Swap)
  useEffect(() => {
    if (!lastAllyCommand || lastAllyCommand.seq === lastProcessedAllyCmdSeq.current) return;
    lastProcessedAllyCmdSeq.current = lastAllyCommand.seq;
    const bot = squadRef.current.find((b) => b.id === lastAllyCommand.allyId);
    if (!bot || bot.status === 'dead') return;

    if (lastAllyCommand.type === 'give_bandages') {
      const amt = lastAllyCommand.amount ?? 1;
      bot.hp = Math.min(bot.maxHp, bot.hp + amt * 35);
      playLootChime();
    } else if (lastAllyCommand.type === 'give_food') {
      const amt = lastAllyCommand.amount ?? 1;
      bot.hunger = Math.min(100, bot.hunger + amt * 35);
      bot.hp = Math.min(bot.maxHp, bot.hp + amt * 10);
      playLootChime();
    } else if (lastAllyCommand.type === 'give_ammo') {
      const amt = lastAllyCommand.amount ?? 1;
      const def = WEAPONS[bot.weapon.id];
      if (def.kind === 'ranged') {
        bot.weapon = {
          ...bot.weapon,
          reserve: Math.min(def.maxReserve * 2, bot.weapon.reserve + amt),
        };
        bot.usingBackupMelee = false;
        playLootChime();
      }
    } else if (lastAllyCommand.type === 'equip_weapon' && lastAllyCommand.weapon) {
      bot.weapon = { ...lastAllyCommand.weapon };
      bot.reloadTimer = 0;
      bot.usingBackupMelee =
        WEAPONS[bot.weapon.id].kind === 'ranged' &&
        bot.weapon.ammo <= 0 &&
        bot.weapon.reserve <= 0;
      playLootChime();
    }

    useGameStore.getState().syncSquadMembersHud(buildSquadHudSnapshot());
    forceVisualTick((v) => (v + 1) % 100000);
  }, [lastAllyCommand]);

  // Testing Hook: Down a random alive Core Squadmate (or respawn if all core bots bled out)
  useEffect(() => {
    if (testDownAllyCounter === lastProcessedDownAlly.current) return;
    lastProcessedDownAlly.current = testDownAllyCounter;
    const store = useGameStore.getState();

    const aliveCore = squadRef.current.filter((b) => b.isCore && b.status === 'alive');
    if (aliveCore.length === 0) {
      // Respawn dead/downed core bots if none alive
      const deadCore = squadRef.current.filter((b) => b.isCore && b.status === 'dead');
      if (deadCore.length > 0) {
        const pFloor = getFloorFromY(playerPos.current.y);
        deadCore.forEach((b, i) => {
          const sp = resolveCircleAABBOnFloor(
            playerPos.current.x + (i - 1) * 1.8,
            playerPos.current.z + 2.0,
            playerPos.current.y,
            0.5
          );
          b.x = sp.x;
          b.z = sp.z;
          b.y = getWalkableFloorHeight(sp.x, sp.z, playerPos.current.y, 1.8);
          b.floor = pFloor;
          b.status = 'alive';
          b.hp = b.maxHp;
          b.bleedoutTime = BLEEDOUT_DURATION_SECONDS;
          b.aiState = 'FOLLOW';
        });
        playReviveComplete();
        store.syncSquadMembersHud(buildSquadHudSnapshot());
        store.showToast('Respawned fallen Core Quad members beside you!', 'heal');
        forceVisualTick((v) => (v + 1) % 100000);
      }
      return;
    }

    const victim = aliveCore[Math.floor(Math.random() * aliveCore.length)];
    victim.status = 'downed';
    victim.aiState = 'DOWNED';
    victim.hp = 0;
    victim.bleedoutTime = BLEEDOUT_DURATION_SECONDS;
    victim.isBeingDragged = false;
    victim.draggedByBotId = null;
    victim.isReviving = false;
    victim.reviveChannelTimer = 0;
    victim.rescueTargetId = null;
    playPlayerHurt();
    store.setSquadCallout(
      `${victim.name} is DOWNED on F${victim.floor}! Drag [G] or revive [E] with a Pharmacy Kit!`
    );
    store.showToast(`${victim.name} is DOWNED (F${victim.floor})! Press [G] to drag or [E] to revive.`, 'warn');
    store.syncSquadMembersHud(buildSquadHudSnapshot());
    forceVisualTick((v) => (v + 1) % 100000);
  }, [testDownAllyCounter]);

  // Testing Hook: Down Self (drops player into Downed state to test AI dragging & revive!)
  useEffect(() => {
    if (testDownSelfCounter === lastProcessedDownSelf.current) return;
    lastProcessedDownSelf.current = testDownSelfCounter;
    const store = useGameStore.getState();
    if (store.status !== 'playing' || store.playerDowned) return;
    playPlayerHurt();
    store.damagePlayer(9999, 'Test Self-Down');
  }, [testDownSelfCounter]);

  // Testing Hook: Respawn fallen core allies
  useEffect(() => {
    if (testRespawnAllyCounter === lastProcessedRespawnAlly.current) return;
    lastProcessedRespawnAlly.current = testRespawnAllyCounter;
    const store = useGameStore.getState();
    const pFloor = getFloorFromY(playerPos.current.y);
    squadRef.current.forEach((b, i) => {
      if (b.isCore && b.status !== 'alive') {
        const sp = resolveCircleAABBOnFloor(
          playerPos.current.x + (i - 1) * 1.9,
          playerPos.current.z + 2.1,
          playerPos.current.y,
          0.5
        );
        b.x = sp.x;
        b.z = sp.z;
        b.y = getWalkableFloorHeight(sp.x, sp.z, playerPos.current.y, 1.8);
        b.floor = pFloor;
        b.status = 'alive';
        b.hp = b.maxHp;
        b.bleedoutTime = BLEEDOUT_DURATION_SECONDS;
        b.aiState = 'FOLLOW';
        b.isBeingDragged = false;
        b.draggedByBotId = null;
        b.isReviving = false;
        b.reviveChannelTimer = 0;
      }
    });
    playReviveComplete();
    store.syncSquadMembersHud(buildSquadHudSnapshot());
    store.showToast('Respawned Core Quad teammates beside you!', 'heal');
    forceVisualTick((v) => (v + 1) % 100000);
  }, [testRespawnAllyCounter]);

  // Reset shelves, drops, guardians, and Day 1 squad on dawn / restart
  useEffect(() => {
    guardiansRef.current = createInitialGuardians();
    lootedShelvesRef.current = {};
    setLootedShelves({});
    dropsRef.current = [];
    setDrops([]);
    luresRef.current = [];
    setActiveLures([]);
    trapsRef.current = [];
    setActiveTraps([]);
    activeFlareRef.current = null;
    setActiveFlare(null);
    WORLD_TELEMETRY.activeFlare = null;
    activeEventTimerRef.current = 0;
    activeEventMetaRef.current = null;
    nightEventDelayRef.current = 0;
    extractionProgressRef.current = 0;

    const store = useGameStore.getState();
    const diff = DIFFICULTIES[store.difficulty];
    if (dayResetCounter > 0 && store.day === 1 && store.phase === 'DAY') {
      playerPos.current.set(0, 0, 0);
      playerVelY.current = 0;
      playerYaw.current = 0;
      camYaw.current = 0;
      camPitch.current = store.cameraMode === 'first' ? 0 : 0.32;
      staminaRef.current = 100;
      tauntCooldownRef.current = 0;
      playerDraggingAllyIdRef.current = null;
      focusTargetPointRef.current = null;
      nightEventTriggeredDayRef.current = 0;
      roamersRef.current = createInitialRoamers(store.difficulty);
      squadRef.current = createInitialCoreSquad(store.coreAiArchetypes);
      lastZoneCalloutRef.current = '';
      store.syncSquadMembersHud(buildSquadHudSnapshot());
    } else {
      // Dawn reset (Days 2–7): Recruited survivors & Core Quad persist across days!
      const alive = roamersRef.current.filter((r) => r.alive);
      const pAvoid: [number, number] = [playerPos.current.x, playerPos.current.z];
      const pFloorNow = getFloorFromY(playerPos.current.y);
      const caps = diff.dayCaps;
      for (const fl of [1, 2, 3] as FloorNumber[]) {
        const avoid = fl === pFloorNow ? pAvoid : undefined;
        const scale = fl === 1 ? 1.0 : 0.8;
        const targetR = Math.max(1, Math.round(caps.rat * scale));
        const targetZ = Math.max(1, Math.round(caps.zombie * scale));
        const targetF = Math.max(0, Math.round(caps.feral_runner * scale));
        const targetRaider = Math.max(0, Math.round(caps.mall_raider * scale));
        const targetBrute = Math.max(
          0,
          Math.round(caps.infected_brute * (fl === 3 || store.day >= 4 ? 1.0 : scale))
        );
        const targetS = fl === 1 ? 4 : 3;
        while (alive.filter((r) => r.floor === fl && r.kind === 'rat').length < targetR) {
          alive.push(spawnRoamer('rat', fl, avoid, store.difficulty));
        }
        while (alive.filter((r) => r.floor === fl && r.kind === 'zombie').length < targetZ) {
          alive.push(spawnRoamer('zombie', fl, avoid, store.difficulty));
        }
        while (alive.filter((r) => r.floor === fl && r.kind === 'feral_runner').length < targetF) {
          alive.push(spawnRoamer('feral_runner', fl, avoid, store.difficulty));
        }
        while (alive.filter((r) => r.floor === fl && r.kind === 'mall_raider').length < targetRaider) {
          alive.push(spawnRoamer('mall_raider', fl, avoid, store.difficulty));
        }
        while (alive.filter((r) => r.floor === fl && r.kind === 'infected_brute').length < targetBrute) {
          alive.push(spawnRoamer('infected_brute', fl, avoid, store.difficulty));
        }
        while (alive.filter((r) => r.floor === fl && isSurvivorEntity(r)).length < targetS) {
          alive.push(
            spawnRoamer(
              Math.random() < 0.5 ? 'survivor_helpful' : 'survivor_thief',
              fl,
              undefined,
              store.difficulty
            )
          );
        }
      }
      roamersRef.current = alive;
      for (const b of squadRef.current) {
        if (b.status === 'alive') {
          const synced = store.squadMembers.find((m) => m.id === b.id);
          if (synced) {
            b.hp = Math.max(b.hp, synced.hp);
            b.hunger = synced.hunger;
          } else {
            b.hp = Math.min(b.maxHp, b.hp + 25);
          }
        }
      }
      store.syncSquadMembersHud(buildSquadHudSnapshot());
    }
    forceVisualTick((v) => v + 1);
  }, [dayResetCounter]);

  const projectToScreen = (wx: number, wy: number, wz: number): { sx: number; sy: number } => {
    _tmpVec.set(wx, wy, wz).project(camera);
    const sx = (_tmpVec.x * 0.5 + 0.5) * 100;
    const sy = (-_tmpVec.y * 0.5 + 0.5) * 100;
    return {
      sx: THREE.MathUtils.clamp(sx, 8, 92),
      sy: THREE.MathUtils.clamp(sy, 10, 88),
    };
  };

  const spawnDrop = (drop: Omit<SupplyDrop, 'id'>) => {
    const next: SupplyDrop = { ...drop, id: `drop-${dropIdSeq++}` };
    const updated = [...dropsRef.current, next];
    if (updated.length > MAX_ACTIVE_DROPS) {
      // Keep guardian full refills & revive kits first; trim oldest minor roamer drops
      const pruneIdx = updated.findIndex(
        (d) => !d.isFullRefill && !(d.reviveKitAmount && d.reviveKitAmount > 0)
      );
      updated.splice(pruneIdx >= 0 ? pruneIdx : 0, 1);
    }
    dropsRef.current = updated;
    setDrops(dropsRef.current);
  };

  const pushTracer = (
    start: [number, number, number],
    end: [number, number, number],
    color: string
  ) => {
    const tracer: BulletTracer = {
      id: tracerIdSeq++,
      start,
      end,
      color,
      expiresAt: performance.now() + 95,
    };
    setTracers((prev) => [...prev.slice(-14), tracer]);
  };

  const damageSquadBot = (bot: SquadBotEntity, amount: number, sourceLabel: string) => {
    if (bot.status !== 'alive') return;
    bot.hp = Math.max(0, bot.hp - Math.round(amount));
    bot.hitFlashTimer = 0.16;

    if (bot.hp <= 0) {
      const store = useGameStore.getState();
      if (!bot.isCore) {
        // STRICT PERMADEATH FOR RECRUITS: no Downed state, permanent death alert!
        bot.status = 'dead';
        bot.isMoving = false;
        if (store.activeAllyDialogId === bot.id) store.closeAllyDialog();
        playPlayerHurt();
        store.showToast(
          `PERMADEATH: ${bot.name} (Recruit) was killed by ${sourceLabel}!`,
          'warn'
        );
        store.setSquadCallout(`${bot.name} didn't make it — we lost a recruit!`);
      } else {
        bot.status = 'downed';
        bot.aiState = 'DOWNED';
        bot.bleedoutTime = BLEEDOUT_DURATION_SECONDS;
        bot.isBeingDragged = false;
        bot.draggedByBotId = null;
        bot.rescueTargetId = null;
        playPlayerHurt();
        store.showToast(
          `${bot.name} was DOWNED by ${sourceLabel}! Drag [G] or revive [E]!`,
          'warn'
        );
        store.setSquadCallout(`${bot.name} is down! Need a Pharmacy Revive Kit!`);
      }
    }
  };

  // Roll 75% chance fight-back response for provoked / cornered survivors
  const maybeTriggerFightBack = (r: RoamerEntity, reason: 'attacked' | 'cornered' | 'crowded') => {
    if (!isSurvivorEntity(r) || r.disposition === 'hostile') return;
    if (Math.random() < 0.75) {
      r.disposition = 'hostile';
      r.hostileWeapon = Math.random() < 0.5 ? 'crowbar' : 'pistol_9mm';
      r.fleeTimer = 0;
      r.corneredTimer = 0;
      r.threatExposureTimer = 0;
      r.hesitationTimer = 0.45;
      const wLabel = r.hostileWeapon === 'pistol_9mm' ? '9mm Pistol' : 'Crowbar';
      const why =
        reason === 'cornered'
          ? 'got cornered,'
          : reason === 'crowded'
            ? 'felt threatened,'
            : 'fought back,';
      useGameStore
        .getState()
        .showToast(`${r.name} ${why} drew a ${wLabel} and turned Hostile!`, 'warn');
    } else {
      r.fleeTimer = Math.max(r.fleeTimer, 7.5);
      r.corneredTimer = 0;
      r.threatExposureTimer = 0;
    }
  };

  // Dual-factor Aggro Broadcast with SAFEGUARD #2: strict vertical gating (|dy| < 3.5m)
  const broadcastAggro = (
    originX: number,
    originY: number,
    originZ: number,
    noiseRadius: number,
    damage: number,
    aggroMult: number,
    directTargetId?: string,
    actorArchId?: ArchetypeId
  ) => {
    const store = useGameStore.getState();
    const arch = ARCHETYPES[actorArchId ?? store.selectedArchetype];
    const effectiveAggro = aggroMult * arch.aggroMult;
    const effectiveNoiseRadius =
      noiseRadius * arch.noiseMult * (arch.aggroMult > 1 ? 1.35 : 1.0);
    store.addNoise(Math.min(100, effectiveNoiseRadius * 2.4));

    for (const g of guardiansRef.current) {
      if (!g.alive) continue;
      if (g.store.id !== directTargetId && Math.abs(g.store.floorY - originY) >= 3.5) continue;
      const dist = Math.hypot(g.x - originX, g.z - originZ);
      if (g.store.id === directTargetId) {
        g.threat = Math.min(200, g.threat + damage * effectiveAggro * 2.2 + 25);
        g.sleeping = false;
      } else if (dist <= effectiveNoiseRadius) {
        const falloff = 1 - dist / Math.max(1, effectiveNoiseRadius);
        g.threat = Math.min(200, g.threat + falloff * effectiveNoiseRadius * 1.45 * arch.aggroMult);
        g.sleeping = false;
      }
    }

    for (const r of roamersRef.current) {
      if (!r.alive || (isSurvivorEntity(r) && r.disposition === 'friendly')) continue;
      if (r.id !== directTargetId && Math.abs(r.y - originY) >= 3.5) continue;
      const dist = Math.hypot(r.x - originX, r.z - originZ);
      if (r.id === directTargetId) {
        r.threat = Math.min(200, r.threat + damage * effectiveAggro * 2.4 + 30);
      } else if (dist <= effectiveNoiseRadius) {
        const falloff = 1 - dist / Math.max(1, effectiveNoiseRadius);
        r.threat = Math.min(200, r.threat + falloff * effectiveNoiseRadius * 1.35 * arch.aggroMult);
      }
    }
  };

  const triggerRunnerTaunt = () => {
    const store = useGameStore.getState();
    const arch = ARCHETYPES[store.selectedArchetype];
    if (!arch.hasTaunt || store.status !== 'playing' || store.playerDowned) return;
    if (store.isInventoryOpen || store.activeSurvivorDialog || store.activeAllyDialogId) return;
    if (tauntCooldownRef.current > 0) {
      store.showToast(`Taunt recharging (${tauntCooldownRef.current.toFixed(1)}s)`, 'info');
      return;
    }

    tauntCooldownRef.current = 6.0;
    store.setTauntCooldown(6.0);
    tauntRingTimerRef.current = 0.75;
    tauntRingOriginRef.current = [playerPos.current.x, playerPos.current.y, playerPos.current.z];
    playTauntShout();
    broadcastAggro(
      playerPos.current.x,
      playerPos.current.y,
      playerPos.current.z,
      34,
      45,
      2.0,
      undefined,
      'runner'
    );
    store.showToast('TAUNT SHOUT [X]! Pulled nearby Guardians & Threats on this floor!', 'warn');
  };

  const damageGuardian = (
    g: GuardianEntity,
    dmg: number,
    noiseRadius: number,
    aggroMult: number,
    fromPlayer = true,
    knockbackFrom?: [number, number]
  ) => {
    const store = useGameStore.getState();
    g.hp = Math.max(0, g.hp - dmg);
    g.hitFlashTimer = 0.14;
    g.sleeping = false;
    if (fromPlayer) {
      store.recordDamageDealt(dmg);
      store.triggerHitmarker();
    }

    if (knockbackFrom) {
      const kx = g.x - knockbackFrom[0];
      const kz = g.z - knockbackFrom[1];
      const kd = Math.max(0.01, Math.hypot(kx, kz));
      const res = resolveCircleAABB(
        g.x + (kx / kd) * 0.9,
        g.z + (kz / kd) * 0.9,
        0.7,
        COLLIDERS_BY_FLOOR[g.store.floor]
      );
      g.x = res.x;
      g.z = res.z;
    }

    const { sx, sy } = projectToScreen(g.x, g.store.floorY + 1.8 * g.store.guardianScale, g.z);
    store.pushDamagePopup(
      `-${dmg}`,
      sx,
      sy,
      !fromPlayer ? '#2DD4BF' : dmg >= 45 ? '#FACC15' : '#FFFFFF',
      dmg >= 45
    );
    if (fromPlayer) {
      broadcastAggro(
        playerPos.current.x,
        playerPos.current.y,
        playerPos.current.z,
        noiseRadius,
        dmg,
        aggroMult,
        g.store.id
      );
    } else {
      g.threat = Math.min(200, g.threat + dmg * 1.1);
    }

    if (g.hp <= 0) {
      g.alive = false;
      g.aoeTimer = 0;
      playHitConfirm(true);
      store.updateStoreGuardian(g.store.id, 0, false);
      const isMedicalVault = g.store.isMedical === 'pharmacy' || g.store.isMedical === 'clinic';
      const reviveKits = g.store.id === 'f3_pharmacy_vault' ? 2 : isMedicalVault ? 1 : 0;
      store.showToast(
        reviveKits > 0
          ? `${g.store.name} Guardian defeated! +${reviveKits} Revive Kit & Ammo Drop spawned inside.`
          : `${g.store.name} Guardian defeated! Supply/Ammo Drop spawned inside.`,
        'loot'
      );
      spawnDrop({
        x: g.store.dropSpawn[0],
        y: g.store.floorY,
        z: g.store.dropSpawn[1],
        floor: g.store.floor,
        kind: 'guardian_ammo',
        label:
          reviveKits > 0
            ? `${g.store.name} Drop (+${reviveKits} Revive Kit & Ammo)`
            : `${g.store.name} Supply & Ammo Drop`,
        ammoAmount: 0,
        foodAmount: g.store.lootTheme === 'food' ? 3 : 1,
        bandageAmount: isMedicalVault ? 2 : 1,
        reviveKitAmount: reviveKits,
        clothAmount: 2,
        scrapAmount: 3,
        isFullRefill: true,
      });
    } else if (fromPlayer) {
      playHitConfirm(false);
      store.updateStoreGuardian(g.store.id, g.hp, true);
    } else {
      store.updateStoreGuardian(g.store.id, g.hp, true);
    }
  };

  const damageRoamer = (
    r: RoamerEntity,
    dmg: number,
    noiseRadius: number,
    aggroMult: number,
    fromPlayer = true,
    knockbackFrom?: [number, number]
  ) => {
    const store = useGameStore.getState();
    r.hp = Math.max(0, r.hp - dmg);
    r.hitFlashTimer = 0.14;
    if (fromPlayer) {
      store.recordDamageDealt(dmg);
      store.triggerHitmarker();
    }

    if (knockbackFrom) {
      const kx = r.x - knockbackFrom[0];
      const kz = r.z - knockbackFrom[1];
      const kd = Math.max(0.01, Math.hypot(kx, kz));
      const res = resolveCircleAABB(
        r.x + (kx / kd) * 1.15,
        r.z + (kz / kd) * 1.15,
        0.5,
        COLLIDERS_BY_FLOOR[r.floor]
      );
      r.x = res.x;
      r.z = res.z;
    }

    if (r.stolenItem) {
      const recovered = r.stolenItem;
      r.stolenItem = null;
      if (recovered.type === 'food') {
        store.addConsumables(recovered.amount + 1, 0);
      } else {
        store.addLooseAmmo(recovered.amount + 10);
      }
      store.showToast(`Recovered ${recovered.label} + bonus supplies from ${r.name}!`, 'loot');
      playLootChime();
    }

    const { sx, sy } = projectToScreen(
      r.x,
      r.y + (r.kind === 'rat' ? 0.65 : r.kind === 'infected_brute' ? 2.35 : 1.9),
      r.z
    );
    store.pushDamagePopup(
      `-${dmg}`,
      sx,
      sy,
      !fromPlayer ? '#2DD4BF' : isSurvivorEntity(r) && r.disposition === 'friendly' ? '#38BDF8' : '#FFFFFF',
      dmg >= 45
    );

    if (fromPlayer) {
      broadcastAggro(
        playerPos.current.x,
        playerPos.current.y,
        playerPos.current.z,
        noiseRadius,
        dmg,
        aggroMult,
        r.id
      );
    }

    if (r.hp <= 0) {
      r.alive = false;
      playHitConfirm(true);
      store.recordRoamerKill();

      if (store.activeSurvivorDialog?.id === r.id) {
        store.closeSurvivorDialog();
      }

      // Task Assistance: clearing any hostile roamer near an Atrium Survivor on the SAME floor!
      if ((isInfectedRoamer(r) || r.kind === 'mall_raider') && fromPlayer) {
        for (const other of roamersRef.current) {
          if (!other.alive || !isSurvivorEntity(other) || other.floor !== r.floor) continue;
          const distToThreat = Math.hypot(other.x - r.x, other.z - r.z);
          if (distToThreat <= 11.5) {
            other.taskAssisted = true;
            if (other.disposition !== 'friendly') {
              other.disposition = 'friendly';
              other.hostileWeapon = null;
              other.stolenItem = null;
              other.fleeTimer = 0;
              other.corneredTimer = 0;
              other.goodwill = Math.max(70, other.goodwill + 40);
              playPacifySuccess();
              store.showToast(
                `Task Assisted! Saving ${other.name} won their trust — press [T] to Recruit!`,
                'heal'
              );
            }
          }
        }
      }

      const lootMult = DIFFICULTIES[store.difficulty].lootBonusMult;
      const scaleLoot = (n: number) => Math.max(1, Math.round(n * lootMult));

      if (r.kind === 'rat') {
        spawnDrop({
          x: r.x,
          y: r.y,
          z: r.z,
          floor: r.floor,
          kind: 'minor_scrap',
          label: 'Rat Scrap (Scrap, Cloth & Ammo)',
          ammoAmount: scaleLoot(6),
          foodAmount: 0,
          bandageAmount: 0,
          clothAmount: scaleLoot(1),
          scrapAmount: scaleLoot(1),
        });
      } else if (r.kind === 'zombie') {
        spawnDrop({
          x: r.x,
          y: r.y,
          z: r.z,
          floor: r.floor,
          kind: 'zombie_loot',
          label: 'Zombie Loot (Scrap, Cloth, Ammo & Bandage)',
          ammoAmount: scaleLoot(10),
          foodAmount: 0,
          bandageAmount: 1,
          clothAmount: scaleLoot(1),
          scrapAmount: scaleLoot(2),
        });
      } else if (r.kind === 'feral_runner') {
        spawnDrop({
          x: r.x,
          y: r.y,
          z: r.z,
          floor: r.floor,
          kind: 'zombie_loot',
          label: 'Sprinter Pack (Cloth, Scrap, Food & Ammo)',
          ammoAmount: scaleLoot(9),
          foodAmount: 1,
          bandageAmount: 0,
          clothAmount: scaleLoot(2),
          scrapAmount: scaleLoot(1),
        });
      } else if (r.kind === 'infected_brute') {
        const dropReviveKit = r.floor >= 2 || store.phase === 'NIGHT' || Math.random() < 0.35 ? 1 : 0;
        spawnDrop({
          x: r.x,
          y: r.y,
          z: r.z,
          floor: r.floor,
          kind: 'brute_stash',
          label:
            dropReviveKit > 0
              ? 'Brute Stash (Scrap, Cloth, Ammo, Food & Revive Kit)'
              : 'Brute Stash (Scrap, Cloth, Ammo, Food & Bandage)',
          ammoAmount: scaleLoot(18),
          foodAmount: 1,
          bandageAmount: 1,
          reviveKitAmount: dropReviveKit,
          clothAmount: scaleLoot(2),
          scrapAmount: scaleLoot(3),
        });
      } else if (r.kind === 'mall_raider') {
        spawnDrop({
          x: r.x,
          y: r.y,
          z: r.z,
          floor: r.floor,
          kind: 'raider_cache',
          label: 'Raider Cache (Scrap, Cloth, Ammo, Food & Bandage)',
          ammoAmount: scaleLoot(16),
          foodAmount: 1,
          bandageAmount: 1,
          clothAmount: scaleLoot(1),
          scrapAmount: scaleLoot(2),
        });
      } else if (isSurvivorEntity(r)) {
        spawnDrop({
          x: r.x,
          y: r.y,
          z: r.z,
          floor: r.floor,
          kind: 'thief_recovery',
          label: `${r.name}'s Stash (Ammo, Food & Materials)`,
          ammoAmount: scaleLoot(14),
          foodAmount: 1,
          bandageAmount: 1,
          clothAmount: scaleLoot(1),
          scrapAmount: scaleLoot(1),
        });
      }
    } else if (fromPlayer) {
      playHitConfirm(false);
      if (isSurvivorEntity(r)) {
        maybeTriggerFightBack(r, 'attacked');
      }
    }
  };

  const triggerReload = () => {
    const store = useGameStore.getState();
    if (store.playerDowned) return;
    const w = store.slots[store.activeSlot];
    if (!w) return;
    const def = WEAPONS[w.id];
    if (def.kind !== 'ranged' || w.ammo >= def.magSize || w.reserve <= 0 || reloadTimer.current > 0) {
      return;
    }
    const arch = ARCHETYPES[store.selectedArchetype];
    const effReloadTime = def.reloadTime / arch.reloadSpeedMult;
    reloadDuration.current = effReloadTime;
    reloadTimer.current = effReloadTime;
    store.setReloadState(true, 0);
    playReload();
  };

  const performAttack = () => {
    const store = useGameStore.getState();
    if (
      store.status !== 'playing' ||
      store.playerDowned ||
      store.isInventoryOpen ||
      store.activeSurvivorDialog ||
      store.activeAllyDialogId
    ) {
      return;
    }
    if (attackCooldown.current > 0 || reloadTimer.current > 0) return;

    const wInst = store.slots[store.activeSlot];
    if (!wInst) return;
    const def = WEAPONS[wInst.id];
    const arch = ARCHETYPES[store.selectedArchetype];
    const isFP = store.cameraMode === 'first';

    // Check Spotter recruit +10% ranged damage aura within 14m on same floor
    const hasSpotterAura = squadRef.current.some(
      (b) =>
        b.status === 'alive' &&
        b.recruitPerk === 'spotter' &&
        Math.abs(b.y - playerPos.current.y) < 3.5 &&
        Math.hypot(b.x - playerPos.current.x, b.z - playerPos.current.z) <= 14
    );

    let effectiveDamage = getWeaponDamage(wInst);
    if (def.kind === 'melee') {
      effectiveDamage = Math.round(getWeaponDamage(wInst) * arch.meleeDamageMult);
    } else {
      let mult = arch.rangedDamageMult * (hasSpotterAura ? 1.1 : 1.0);
      if (def.id === 'ak_rifle') mult *= arch.akDamageMult;
      if (def.id === 'suppressed_ar') mult *= arch.suppressedArDamageMult;
      effectiveDamage = Math.round(def.damage * mult);
    }

    playerYaw.current = camYaw.current;

    if (def.kind === 'melee') {
      attackCooldown.current = def.cooldown;
      meleeSwingDuration.current = def.cooldown;
      meleeSwingTimer.current = def.cooldown;
      playMeleeSwing(def.weightClass);

      camera.getWorldDirection(_tmpDir);
      const horizLen = Math.hypot(_tmpDir.x, _tmpDir.z);
      const fwdX = horizLen > 0.01 ? _tmpDir.x / horizLen : -Math.sin(camYaw.current);
      const fwdZ = horizLen > 0.01 ? _tmpDir.z / horizLen : -Math.cos(camYaw.current);
      const originX = playerPos.current.x;
      const originY = playerPos.current.y;
      const originZ = playerPos.current.z;
      let hitAnything = false;

      // SAFEGUARD #2: Vertical distance gating (|dy| < 3.5m) prevents melee hits through floor slabs
      for (const g of guardiansRef.current) {
        if (!g.alive || Math.abs(g.store.floorY - originY) >= 3.5) continue;
        const dx = g.x - originX;
        const dz = g.z - originZ;
        const dist = Math.hypot(dx, dz);
        const hitRadius = def.range + 0.55 * g.store.guardianScale + (isFP ? 0.35 : 0);
        if (dist <= hitRadius) {
          const dot = dist > 0.001 ? (dx * fwdX + dz * fwdZ) / dist : 1;
          if (dot > (isFP ? 0.32 : 0.15) || dist < 1.4) {
            damageGuardian(g, effectiveDamage, def.noiseRadius, def.aggroMult);
            hitAnything = true;
          }
        }
      }

      for (const r of roamersRef.current) {
        if (!r.alive || Math.abs(r.y - originY) >= 3.5) continue;
        const dx = r.x - originX;
        const dz = r.z - originZ;
        const dist = Math.hypot(dx, dz);
        const hitRadius =
          def.range +
          (r.kind === 'rat' ? 0.65 : r.kind === 'infected_brute' ? 0.95 : 0.75) +
          (isFP ? 0.3 : 0);
        if (dist <= hitRadius) {
          const dot = dist > 0.001 ? (dx * fwdX + dz * fwdZ) / dist : 1;
          if (dot > (isFP ? 0.3 : 0.15) || dist < 1.45) {
            damageRoamer(r, effectiveDamage, def.noiseRadius, def.aggroMult);
            hitAnything = true;
          }
        }
      }

      if (!hitAnything) {
        broadcastAggro(
          playerPos.current.x,
          playerPos.current.y,
          playerPos.current.z,
          def.noiseRadius * 0.6,
          0,
          def.aggroMult
        );
      }
      return;
    }

    // RANGED FIREARM
    if (wInst.ammo <= 0) {
      if (wInst.reserve > 0) {
        triggerReload();
      } else {
        attackCooldown.current = 0.25;
        playEmptyClick();
        store.showToast('Out of ammo! Defeat a Store Guardian for an Ammo Drop.', 'warn');
      }
      return;
    }

    if (!store.consumeActiveAmmo()) return;
    attackCooldown.current = def.cooldown;
    playerAnimRef.current.muzzleFlashTimer = 0.07;
    playGunshot(def.id);

    camera.getWorldDirection(_tmpDir);

    let rayOrigX: number;
    let rayOrigY: number;
    let rayOrigZ: number;
    let rayDirX: number;
    let rayDirY: number;
    let rayDirZ: number;
    let tracerStartX: number;
    let tracerStartY: number;
    let tracerStartZ: number;

    if (isFP) {
      rayOrigX = camera.position.x;
      rayOrigY = camera.position.y;
      rayOrigZ = camera.position.z;
      rayDirX = _tmpDir.x;
      rayDirY = _tmpDir.y;
      rayDirZ = _tmpDir.z;

      _tmpRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      _tmpUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
      tracerStartX = camera.position.x + _tmpRight.x * 0.22 - _tmpUp.x * 0.16 + _tmpDir.x * 0.55;
      tracerStartY = camera.position.y + _tmpRight.y * 0.22 - _tmpUp.y * 0.16 + _tmpDir.y * 0.55;
      tracerStartZ = camera.position.z + _tmpRight.z * 0.22 - _tmpUp.z * 0.16 + _tmpDir.z * 0.55;
    } else {
      const camHitWall = raycastStaticColliders(
        camera.position.x,
        camera.position.y,
        camera.position.z,
        _tmpDir.x,
        _tmpDir.y,
        _tmpDir.z,
        def.range + 14
      );
      const aimDist = camHitWall ?? def.range + 10;
      const aimPointX = camera.position.x + _tmpDir.x * aimDist;
      const aimPointY = Math.max(0.25, camera.position.y + _tmpDir.y * aimDist);
      const aimPointZ = camera.position.z + _tmpDir.z * aimDist;

      rayOrigX = playerPos.current.x + Math.cos(camYaw.current) * 0.35 - Math.sin(camYaw.current) * 0.65;
      rayOrigY = playerPos.current.y + 1.32;
      rayOrigZ = playerPos.current.z - Math.sin(camYaw.current) * 0.35 - Math.cos(camYaw.current) * 0.65;
      tracerStartX = rayOrigX;
      tracerStartY = rayOrigY;
      tracerStartZ = rayOrigZ;

      const aimVec = _tmpVec
        .set(aimPointX - rayOrigX, aimPointY - rayOrigY, aimPointZ - rayOrigZ)
        .normalize();
      rayDirX = aimVec.x;
      rayDirY = aimVec.y;
      rayDirZ = aimVec.z;
    }

    let maxDist = def.range;
    const wallHit = raycastStaticColliders(
      rayOrigX,
      rayOrigY,
      rayOrigZ,
      rayDirX,
      rayDirY,
      rayDirZ,
      maxDist
    );
    if (wallHit !== null) maxDist = wallHit;

    let closestT = maxDist;
    let hitGuardian: GuardianEntity | null = null;
    let hitRoamer: RoamerEntity | null = null;

    for (const g of guardiansRef.current) {
      if (!g.alive) continue;
      const centerY = g.store.floorY + 1.05 * g.store.guardianScale;
      const radius = Math.max(0.65, 0.72 * g.store.guardianScale);
      const halfH = Math.max(1.0, 1.15 * g.store.guardianScale);
      const ocX = g.x - rayOrigX;
      const ocY = centerY - rayOrigY;
      const ocZ = g.z - rayOrigZ;
      const t = ocX * rayDirX + ocY * rayDirY + ocZ * rayDirZ;
      if (t > 0 && t < closestT) {
        const px = rayOrigX + rayDirX * t;
        const py = rayOrigY + rayDirY * t;
        const pz = rayOrigZ + rayDirZ * t;
        if (Math.hypot(px - g.x, pz - g.z) <= radius && Math.abs(py - centerY) <= halfH) {
          closestT = t;
          hitGuardian = g;
          hitRoamer = null;
        }
      }
    }

    for (const r of roamersRef.current) {
      if (!r.alive) continue;
      const centerY = r.y + (r.kind === 'rat' ? 0.3 : r.kind === 'infected_brute' ? 1.25 : 1.0);
      const radius = r.kind === 'rat' ? 0.55 : r.kind === 'infected_brute' ? 0.78 : 0.62;
      const halfH = r.kind === 'rat' ? 0.5 : r.kind === 'infected_brute' ? 1.35 : 1.1;
      const ocX = r.x - rayOrigX;
      const ocY = centerY - rayOrigY;
      const ocZ = r.z - rayOrigZ;
      const t = ocX * rayDirX + ocY * rayDirY + ocZ * rayDirZ;
      if (t > 0 && t < closestT) {
        const px = rayOrigX + rayDirX * t;
        const py = rayOrigY + rayDirY * t;
        const pz = rayOrigZ + rayDirZ * t;
        if (Math.hypot(px - r.x, pz - r.z) <= radius && Math.abs(py - centerY) <= halfH) {
          closestT = t;
          hitRoamer = r;
          hitGuardian = null;
        }
      }
    }

    pushTracer(
      [tracerStartX, tracerStartY, tracerStartZ],
      [rayOrigX + rayDirX * closestT, rayOrigY + rayDirY * closestT, rayOrigZ + rayDirZ * closestT],
      def.tracerColor ?? '#FDE047'
    );

    if (hitGuardian) {
      damageGuardian(hitGuardian, effectiveDamage, def.noiseRadius, def.aggroMult);
    } else if (hitRoamer) {
      damageRoamer(hitRoamer, effectiveDamage, def.noiseRadius, def.aggroMult);
    } else {
      broadcastAggro(
        playerPos.current.x,
        playerPos.current.y,
        playerPos.current.z,
        def.noiseRadius,
        0,
        def.aggroMult
      );
    }

    const afterShot = useGameStore.getState().slots[useGameStore.getState().activeSlot];
    if (afterShot && afterShot.ammo === 0 && afterShot.reserve > 0) {
      triggerReload();
    }
  };

  // Handle [T]: Prioritize Ally Gear & Gift Menu (within 3.5m), else Roaming Survivor Diplomacy/Recruit Menu
  const openNearestInteractionMenu = () => {
    const store = useGameStore.getState();
    if (store.status !== 'playing' || store.isInventoryOpen || store.playerDowned) return;
    if (store.activeAllyDialogId) {
      store.closeAllyDialog();
      return;
    }
    if (store.activeSurvivorDialog) {
      store.closeSurvivorDialog();
      return;
    }

    const px = playerPos.current.x;
    const py = playerPos.current.y;
    const pz = playerPos.current.z;
    camera.getWorldDirection(_tmpDir);
    const fwdX = _tmpDir.x;
    const fwdZ = _tmpDir.z;

    // 1. Check nearby Core Squadmates & Recruited Survivors within 3.6m on same floor
    let bestAlly: SquadBotEntity | null = null;
    let bestAllyScore = Infinity;
    for (const b of squadRef.current) {
      if (b.status === 'dead' || Math.abs(b.y - py) >= 3.2) continue;
      const dx = b.x - px;
      const dz = b.z - pz;
      const d = Math.hypot(dx, dz);
      if (d <= 3.6) {
        const dot = d > 0.01 ? (dx * fwdX + dz * fwdZ) / d : 1;
        const score = d - dot * 1.1;
        if (score < bestAllyScore) {
          bestAllyScore = score;
          bestAlly = b;
        }
      }
    }

    if (bestAlly) {
      keys.current = {};
      mouseDownLeft.current = false;
      isRightDragging.current = false;
      store.syncSquadMembersHud(buildSquadHudSnapshot());
      store.openAllyDialog(bestAlly.id);
      return;
    }

    // 2. Otherwise check closest roaming Atrium Survivor within 4.6m on same floor
    let closestSurv: RoamerEntity | null = null;
    let bestSurvDist = 4.6;
    for (const r of roamersRef.current) {
      if (!r.alive || !isSurvivorEntity(r) || Math.abs(r.y - py) >= 3.2) continue;
      const d = Math.hypot(r.x - px, r.z - pz);
      if (d < bestSurvDist) {
        bestSurvDist = d;
        closestSurv = r;
      }
    }

    if (!closestSurv) {
      store.showToast('Face a Squadmate (3.5m) or roaming Survivor (4.5m) and press [T].', 'info');
      return;
    }

    let nearbyThreat = false;
    for (const other of roamersRef.current) {
      if (
        !other.alive ||
        other.floor !== closestSurv.floor ||
        (!isInfectedRoamer(other) && other.kind !== 'mall_raider')
      ) {
        continue;
      }
      if (Math.hypot(other.x - closestSurv.x, other.z - closestSurv.z) <= 11.5) {
        nearbyThreat = true;
        break;
      }
    }

    // Safeguard: Pause survivor attacks + 2.0s hesitation window
    closestSurv.hesitationTimer = 2.0;
    keys.current = {};
    mouseDownLeft.current = false;
    isRightDragging.current = false;

    const neededGifts = store.hasActiveTeamArchetype('diplomat') ? 1 : 2;
    store.openSurvivorDialog({
      id: closestSurv.id,
      name: closestSurv.name,
      disposition: closestSurv.disposition,
      hp: Math.ceil(closestSurv.hp),
      maxHp: closestSurv.maxHp,
      goodwill: closestSurv.goodwill,
      giftsReceived: closestSurv.giftsReceived,
      taskAssisted: closestSurv.taskAssisted,
      hostileWeapon: closestSurv.hostileWeapon,
      taskHint:
        closestSurv.disposition !== 'friendly' && nearbyThreat
          ? 'Eliminate nearby Zombies/Rats to earn their trust & unlock Recruitment'
          : closestSurv.disposition !== 'friendly'
            ? `Offer Food or a Bandage (${store.hasActiveTeamArchetype('diplomat') ? '100% Diplomat' : '80%'} chance to pacify)`
            : closestSurv.giftsReceived < neededGifts && !closestSurv.taskAssisted
              ? `Offer ${neededGifts - closestSurv.giftsReceived} more gift(s) to Recruit to Squad`
              : null,
    });
  };

  // Handle [G] Drag Downed Core Ally toggle
  const toggleDragDownedAlly = () => {
    const store = useGameStore.getState();
    if (
      store.status !== 'playing' ||
      store.playerDowned ||
      store.isInventoryOpen ||
      store.activeSurvivorDialog ||
      store.activeAllyDialogId
    ) {
      return;
    }

    if (playerDraggingAllyIdRef.current) {
      const prev = squadRef.current.find((b) => b.id === playerDraggingAllyIdRef.current);
      if (prev) prev.isBeingDragged = false;
      playerDraggingAllyIdRef.current = null;
      store.showToast(`Released ${prev?.name ?? 'Squadmate'}.`, 'info');
      return;
    }

    const px = playerPos.current.x;
    const py = playerPos.current.y;
    const pz = playerPos.current.z;
    let closestDowned: SquadBotEntity | null = null;
    let bestDist = 3.5;
    for (const b of squadRef.current) {
      if (!b.isCore || b.status !== 'downed' || Math.abs(b.y - py) >= 3.2) continue;
      const d = Math.hypot(b.x - px, b.z - pz);
      if (d < bestDist) {
        bestDist = d;
        closestDowned = b;
      }
    }

    if (!closestDowned) {
      store.showToast('No downed Core Squadmate nearby to drag [G].', 'info');
      return;
    }

    closestDowned.isBeingDragged = true;
    closestDowned.draggedByBotId = null;
    closestDowned.isReviving = false;
    closestDowned.reviveChannelTimer = 0;
    playerDraggingAllyIdRef.current = closestDowned.id;
    const arch = ARCHETYPES[store.selectedArchetype];
    store.showToast(
      arch.dragSpeedMult >= 1
        ? `Dragging ${closestDowned.name} — Heavy Perk: 0% speed penalty!`
        : `Dragging ${closestDowned.name} (-40% speed). Press [G] to release.`,
      'info'
    );
  };

  const collectSupplyDropByIndex = (dropIdx: number) => {
    const store = useGameStore.getState();
    const drop = dropsRef.current[dropIdx];
    if (!drop) return;
    dropsRef.current = dropsRef.current.filter((_, idx) => idx !== dropIdx);
    setDrops(dropsRef.current);
    playLootChime();
    store.recordLoot();

    const revKits = drop.reviveKitAmount ?? 0;
    const clothAmt = drop.clothAmount ?? 0;
    const scrapAmt = drop.scrapAmount ?? 0;
    if (clothAmt > 0 || scrapAmt > 0) {
      store.addMaterials(clothAmt, scrapAmt);
    }
    if (drop.isFullRefill) {
      const refilled = store.refillEquippedGuns(1.0);
      for (const b of squadRef.current) {
        if (b.status === 'alive' && WEAPONS[b.weapon.id].kind === 'ranged') {
          const wDef = WEAPONS[b.weapon.id];
          b.weapon = {
            ...b.weapon,
            ammo: wDef.magSize,
            reserve: Math.min(wDef.maxReserve, b.weapon.reserve + Math.ceil(wDef.maxReserve * 0.5)),
          };
          b.usingBackupMelee = false;
        }
      }
      store.addConsumables(drop.foodAmount, drop.bandageAmount, revKits);
      const kitStr = revKits > 0 ? `, +${revKits} Pharmacy Revive Kit` : '';
      const matStr =
        clothAmt > 0 || scrapAmt > 0
          ? `${clothAmt > 0 ? `, +${clothAmt} Cloth` : ''}${scrapAmt > 0 ? `, +${scrapAmt} Scrap` : ''}`
          : '';
      const qmTag = store.hasActiveTeamArchetype('quartermaster') ? ' (+30% QM)' : '';
      store.showToast(
        refilled > 0
          ? `Refilled +${refilled} ammo${qmTag}, +${drop.foodAmount} Food, +${drop.bandageAmount} Bandage${kitStr}${matStr}!`
          : `Collected +${drop.foodAmount} Food, +${drop.bandageAmount} Bandage${kitStr}${matStr}!`,
        'loot'
      );
    } else {
      const addedAmmo = drop.ammoAmount > 0 ? store.addLooseAmmo(drop.ammoAmount) : false;
      store.addConsumables(drop.foodAmount, drop.bandageAmount, revKits);
      const parts: string[] = [];
      if (addedAmmo) parts.push(`+${drop.ammoAmount} Ammo`);
      if (drop.foodAmount > 0) parts.push(`+${drop.foodAmount} Food`);
      if (drop.bandageAmount > 0) parts.push(`+${drop.bandageAmount} Bandage`);
      if (revKits > 0) parts.push(`+${revKits} Revive Kit`);
      if (clothAmt > 0) parts.push(`+${clothAmt} Cloth`);
      if (scrapAmt > 0) parts.push(`+${scrapAmt} Scrap`);
      if (parts.length === 0) {
        store.addConsumables(1, 0);
        parts.push('+1 Snack');
      }
      store.showToast(`Picked up ${parts.join(', ')}`, 'loot');
    }
  };

  // Handle [E] interact — Downed Core Ally Revive ALWAYS takes top priority!
  const performInteract = () => {
    const store = useGameStore.getState();
    if (
      store.status !== 'playing' ||
      store.playerDowned ||
      store.isInventoryOpen ||
      store.activeSurvivorDialog ||
      store.activeAllyDialogId
    ) {
      return;
    }
    const px = playerPos.current.x;
    const py = playerPos.current.y;
    const pz = playerPos.current.z;
    const pFloor = getFloorFromY(py);
    const arch = ARCHETYPES[store.selectedArchetype];

    // 0. TOP PRIORITY: Downed Core Squadmate Revive on same floor!
    let downedAlly: SquadBotEntity | null = null;
    let bestDownDist = 3.3;
    for (const b of squadRef.current) {
      if (!b.isCore || b.status !== 'downed' || Math.abs(b.y - py) >= 3.2) continue;
      const d = Math.hypot(b.x - px, b.z - pz);
      if (d < bestDownDist) {
        bestDownDist = d;
        downedAlly = b;
      }
    }

    if (downedAlly) {
      if (downedAlly.isReviving) return;
      if (store.reviveKitCount <= 0) {
        playEmptyClick();
        store.showToast(
          'Needs Pharmacy Revive Kit! Loot Pharmacy/Clinic shelves or defeat their Guardian.',
          'warn'
        );
        return;
      }
      downedAlly.isReviving = true;
      downedAlly.reviveChannelTimer = 0;
      downedAlly.isBeingDragged = false;
      if (playerDraggingAllyIdRef.current === downedAlly.id) {
        playerDraggingAllyIdRef.current = null;
      }
      store.showToast(
        `Reviving ${downedAlly.name} (${arch.reviveDuration}s)... stay nearby until complete!`,
        'heal'
      );
      return;
    }

    // 1. Check nearby Supply Drops on same floor
    let closestDropIdx = -1;
    let closestDropDist = 2.9;
    dropsRef.current.forEach((d, idx) => {
      if (Math.abs(d.y - py) >= 3.2) return;
      const dist = Math.hypot(d.x - px, d.z - pz);
      if (dist < closestDropDist) {
        closestDropDist = dist;
        closestDropIdx = idx;
      }
    });

    if (closestDropIdx !== -1) {
      collectSupplyDropByIndex(closestDropIdx);
      return;
    }

    // 2. Check nearby Store Shelves & Rest Beds on player's active floor
    const floorShelves = SHELVES_BY_FLOOR[pFloor];
    let bestShelf = null as (typeof floorShelves)[number] | null;
    let bestDist = 3.2;

    for (let i = 0; i < floorShelves.length; i++) {
      const shelf = floorShelves[i];
      if (Math.abs(shelf.y - py) >= 3.0) continue;
      const clampedX = Math.max(shelf.x - shelf.width / 2, Math.min(px, shelf.x + shelf.width / 2));
      const clampedZ = Math.max(shelf.z - shelf.depth / 2, Math.min(pz, shelf.z + shelf.depth / 2));
      const dist = Math.hypot(px - clampedX, pz - clampedZ);
      if (dist < bestDist) {
        if (shelf.lootType === 'bed' || !lootedShelvesRef.current[shelf.id]) {
          bestDist = dist;
          bestShelf = shelf;
        }
      }
    }

    if (!bestShelf) return;

    const shelfStore = STORE_BY_ID[bestShelf.storeId];

    // Confirmed Phase 1 choice: Clearing ANY bed store (F1 Mattress, F2 Furniture, F3 Lounge) unlocks Night sleep!
    if (bestShelf.lootType === 'bed') {
      const bedStoreCleared = store.storeStates[bestShelf.storeId]?.cleared;
      if (!bedStoreCleared) {
        store.showToast(
          `Defeat the ${shelfStore?.name ?? 'Store'} Guardian first before resting!`,
          'warn'
        );
        return;
      }
      if (store.phase !== 'NIGHT') {
        store.showToast('Rest beds skip NIGHT — return after sunset to rest.', 'info');
        return;
      }
      playRestChime();
      store.restAtMattressStore();
      return;
    }

    const lootMult = arch.shelfLootMult;
    const scaleAmt = (base: number) => Math.ceil(base * lootMult);

    if (bestShelf.lootType === 'weapon' && bestShelf.weaponId) {
      const result = store.pickupWeapon(bestShelf.weaponId);
      if (!result.stored) {
        playEmptyClick();
        store.showToast(result.message, 'warn');
        return;
      }
      lootedShelvesRef.current = { ...lootedShelvesRef.current, [bestShelf.id]: true };
      setLootedShelves(lootedShelvesRef.current);
      playLootChime();
      store.recordLoot();
      const bonusMat = getStoreMaterialDrop(shelfStore, scaleAmt, true);
      if (bonusMat.cloth > 0 || bonusMat.scrap > 0) {
        store.addMaterials(bonusMat.cloth, bonusMat.scrap);
      }
      const matNote = [
        bonusMat.cloth > 0 ? `+${bonusMat.cloth} Cloth` : '',
        bonusMat.scrap > 0 ? `+${bonusMat.scrap} Scrap` : '',
      ]
        .filter(Boolean)
        .join(', ');
      store.showToast(matNote ? `${result.message} (${matNote})` : result.message, 'loot');
      return;
    }

    lootedShelvesRef.current = { ...lootedShelvesRef.current, [bestShelf.id]: true };
    setLootedShelves(lootedShelvesRef.current);
    playLootChime();
    store.recordLoot();

    const matDrop = getStoreMaterialDrop(shelfStore, scaleAmt, false);
    if (matDrop.cloth > 0 || matDrop.scrap > 0) {
      store.addMaterials(matDrop.cloth, matDrop.scrap);
    }
    const matSuffix = [
      matDrop.cloth > 0 ? `+${matDrop.cloth} Cloth` : '',
      matDrop.scrap > 0 ? `+${matDrop.scrap} Scrap` : '',
    ]
      .filter(Boolean)
      .join(', ');
    const matTail = matSuffix ? `, ${matSuffix}` : '';

    if (shelfStore?.isMedical === 'pharmacy') {
      const ammoAmt = scaleAmt(14);
      store.addConsumables(0, 2, 1);
      store.addLooseAmmo(ammoAmt);
      store.showToast(
        `Looted ${shelfStore.name}: +2 Bandages, +1 Revive Kit, +${ammoAmt} Ammo${matTail}`,
        'loot'
      );
    } else if (shelfStore?.isMedical === 'clinic') {
      const gotKit = Math.random() < 0.45 ? 1 : 0;
      const ammoAmt = scaleAmt(12);
      store.addConsumables(0, 2, gotKit);
      store.addLooseAmmo(ammoAmt);
      store.showToast(
        gotKit > 0
          ? `Rare Find! Urgent Care Clinic: +2 Bandages, +1 Revive Kit, +${ammoAmt} Ammo${matTail}`
          : `Urgent Care Clinic: +2 Bandages, +${ammoAmt} Ammo${matTail}`,
        'loot'
      );
    } else if (shelfStore?.lootTheme === 'food') {
      const f = scaleAmt(shelfStore.floor === 3 ? 3 : 2);
      store.addConsumables(f, 0);
      store.showToast(`Looted +${f} Rations${matTail} from ${shelfStore.name}`, 'loot');
    } else if (shelfStore?.lootTheme === 'ammo') {
      const ammoAmt = scaleAmt(shelfStore.floor === 3 ? 22 : 16);
      const added = store.addLooseAmmo(ammoAmt);
      store.addConsumables(0, 1);
      store.showToast(
        added
          ? `Looted +${ammoAmt} Ammo, +1 Bandage${matTail}`
          : `Looted +1 Bandage${matTail || ' & Tactical Supplies'}`,
        'loot'
      );
    } else {
      const ammoAmt = scaleAmt(8);
      const f = scaleAmt(1);
      const added = store.addLooseAmmo(ammoAmt);
      store.addConsumables(f, 1);
      store.showToast(
        added
          ? `Looted +${f} Food, +1 Bandage, +${ammoAmt} Ammo${matTail}`
          : `Looted +${f} Food, +1 Bandage${matTail}`,
        'loot'
      );
    }
  };

  // [C] Throw crafted Noisemaker Lure along player's aim vector (6s audio distraction)
  const throwNoisemakerLure = () => {
    const store = useGameStore.getState();
    if (
      store.status !== 'playing' ||
      store.playerDowned ||
      store.isInventoryOpen ||
      store.isSettingsOpen ||
      store.isFullMapOpen ||
      store.activeDebrief !== null ||
      store.activeSurvivorDialog ||
      store.activeAllyDialogId
    ) {
      return;
    }
    if (!store.consumeNoisemaker()) {
      playEmptyClick();
      store.showToast('No Noisemaker Lures — craft one in [Tab] Field Crafting!', 'warn');
      return;
    }
    camera.getWorldDirection(_tmpDir);
    const horizLen = Math.hypot(_tmpDir.x, _tmpDir.z);
    const dirX = horizLen > 0.01 ? _tmpDir.x / horizLen : -Math.sin(camYaw.current);
    const dirZ = horizLen > 0.01 ? _tmpDir.z / horizLen : -Math.cos(camYaw.current);
    const px = playerPos.current.x;
    const py = playerPos.current.y;
    const pz = playerPos.current.z;
    const pFloor = getFloorFromY(py);
    const throwSpeed = 11.2;
    const newLure: ActiveLure = {
      id: lureIdSeq++,
      x: px + dirX * 0.65,
      y: py + 1.35,
      z: pz + dirZ * 0.65,
      vx: dirX * throwSpeed,
      vy: THREE.MathUtils.clamp(_tmpDir.y * 8.5 + 3.1, 1.8, 6.2),
      vz: dirZ * throwSpeed,
      floor: pFloor,
      life: LURE_DURATION,
      beepTimer: 0.2,
      landed: false,
    };
    luresRef.current = [...luresRef.current, newLure];
    setActiveLures(luresRef.current);
    playMeleeSwing('Light');
    store.showToast('Threw Noisemaker Lure — distracting nearby threats (6s)!', 'info');
  };

  // [B] Deploy crafted Floor Spike Trap 1.45m ahead on walkable mall floor (max 4 active)
  const deploySpikeTrap = () => {
    const store = useGameStore.getState();
    if (
      store.status !== 'playing' ||
      store.playerDowned ||
      store.isInventoryOpen ||
      store.isSettingsOpen ||
      store.isFullMapOpen ||
      store.activeDebrief !== null ||
      store.activeSurvivorDialog ||
      store.activeAllyDialogId
    ) {
      return;
    }
    if (trapsRef.current.length >= MAX_ACTIVE_TRAPS) {
      playEmptyClick();
      store.showToast(`Max ${MAX_ACTIVE_TRAPS} active Floor Spike Traps already placed!`, 'warn');
      return;
    }
    if (!store.consumeSpikeTrap()) {
      playEmptyClick();
      store.showToast('No Spike Traps — craft one in [Tab] Field Crafting (2 Scrap + 1 Cloth)!', 'warn');
      return;
    }
    const fwdX = -Math.sin(camYaw.current);
    const fwdZ = -Math.cos(camYaw.current);
    const pFloor = getFloorFromY(playerPos.current.y);
    const rawX = THREE.MathUtils.clamp(playerPos.current.x + fwdX * 1.45, -MALL_HALF_W + 1.5, MALL_HALF_W - 1.5);
    const rawZ = THREE.MathUtils.clamp(playerPos.current.z + fwdZ * 1.45, -26, 26);
    const safe = resolveCircleAABBOnFloor(rawX, rawZ, 0.55, pFloor);
    const trapY = getWalkableFloorHeight(safe.x, safe.z, playerPos.current.y + 0.5, 1.8);
    const nextTrap: ActiveSpikeTrap = {
      id: trapIdSeq++,
      x: safe.x,
      y: trapY,
      z: safe.z,
      floor: getFloorFromY(trapY),
      charges: 3,
      cooldown: 0.25,
    };
    trapsRef.current = [...trapsRef.current, nextTrap];
    setActiveTraps(trapsRef.current);
    playTrapDeploy();
    store.showToast(
      `Floor Spike Trap armed (3 charges · ${trapsRef.current.length}/${MAX_ACTIVE_TRAPS} placed)`,
      'heal'
    );
  };

  // Global keyboard, Bulletproof Pointer Lock, & mouse listeners (1st & 3rd person)
  useEffect(() => {
    const dom = gl.domElement;

    const showLockRetryToast = () => {
      const now = performance.now();
      if (now - lastLockToastAtRef.current < 1200) return;
      lastLockToastAtRef.current = now;
      useGameStore.getState().showToast('Click once more to lock aim', 'info');
    };

    const syncPointerLockState = () => {
      const locked = document.pointerLockElement === dom;
      useGameStore.getState().setPointerLocked(locked);
      if (locked) {
        pointerLockedAtRef.current = performance.now();
        isRightDragging.current = false;
      } else {
        mouseDownLeft.current = false;
      }
    };

    const requestLockSafely = () => {
      if (typeof dom.requestPointerLock !== 'function') return;
      try {
        const result = dom.requestPointerLock() as unknown as Promise<void> | undefined;
        if (result && typeof result.catch === 'function') {
          result.catch(() => {
            syncPointerLockState();
            showLockRetryToast();
          });
        }
      } catch {
        syncPointerLockState();
        showLockRetryToast();
      }
    };

    const onPointerLockChange = () => {
      syncPointerLockState();
    };

    const onPointerLockError = () => {
      syncPointerLockState();
      const store = useGameStore.getState();
      if (
        store.status === 'playing' &&
        !store.isSettingsOpen &&
        !store.isFullMapOpen &&
        !store.isInventoryOpen &&
        store.activeDebrief === null &&
        !store.activeSurvivorDialog &&
        !store.activeAllyDialogId
      ) {
        showLockRetryToast();
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' ||
        e.code === 'Tab' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      const store = useGameStore.getState();

      // Close Settings modal on Start Screen with Escape
      if (store.status === 'title') {
        if (e.code === 'Escape' && store.isSettingsOpen) {
          store.closeSettings();
        }
        return;
      }

      if (store.status !== 'playing') return;

      // Freeze all gameplay keys while End-of-Day / Victory / Overrun Debrief modal is active
      if (store.activeDebrief !== null) {
        return;
      }

      // Pause / Settings / Dev Menu via [P] or [~] (Backquote)
      if (e.code === 'KeyP' || e.code === 'Backquote') {
        e.preventDefault();
        const willOpen = !store.isSettingsOpen;
        store.toggleSettings();
        if (willOpen) {
          keys.current = {};
          mouseDownLeft.current = false;
          isRightDragging.current = false;
        }
        return;
      }

      if (store.isSettingsOpen) {
        if (e.code === 'Escape') {
          store.closeSettings();
        }
        return;
      }

      // Close Ally Gear Menu or Survivor Dialog on Esc or T
      if (store.activeAllyDialogId) {
        if (e.code === 'Escape' || e.code === 'KeyT') {
          store.closeAllyDialog();
        }
        return;
      }
      if (store.activeSurvivorDialog) {
        if (e.code === 'Escape' || e.code === 'KeyT') {
          store.closeSurvivorDialog();
        }
        return;
      }

      // Full-Screen Tactical Map open/close via [M] or Escape
      if (store.isFullMapOpen) {
        if (e.code === 'Escape' || e.code === 'KeyM') {
          e.preventDefault();
          store.closeFullMap();
        }
        return;
      }

      // Inventory open/close with Tab, I, or Escape
      if (e.code === 'Tab' || e.code === 'KeyI') {
        const opened = store.toggleInventory();
        if (opened) {
          keys.current = {};
          mouseDownLeft.current = false;
          isRightDragging.current = false;
        }
        return;
      }
      if (e.code === 'Escape' && store.isInventoryOpen) {
        store.setInventoryOpen(false);
        return;
      }

      if (store.isInventoryOpen) return;

      keys.current[e.code] = true;

      // Squad Commands [4-7] work even while Player is Downed so you can call [7] Rescue in DUMB mode!
      if (e.code === 'Digit4') {
        store.issueSquadCommand('follow');
        return;
      } else if (e.code === 'Digit5') {
        store.issueSquadCommand('attack');
        return;
      } else if (e.code === 'Digit6') {
        store.issueSquadCommand('loot');
        return;
      } else if (e.code === 'Digit7') {
        store.issueSquadCommand('hold_rescue');
        return;
      }

      if (e.code === 'Digit1') store.setActiveSlot(0);
      else if (e.code === 'Digit2') store.setActiveSlot(1);
      else if (e.code === 'Digit3') store.setActiveSlot(2);
      else if (e.code === 'KeyV') {
        const nextMode = store.toggleCameraMode();
        if (nextMode === 'first') {
          camPitch.current = THREE.MathUtils.clamp(0.18 - camPitch.current, -0.5, 0.5);
        } else {
          camPitch.current = THREE.MathUtils.clamp(0.32 - camPitch.current * 0.4, 0.12, 0.95);
        }
      } else if (e.code === 'KeyE') performInteract();
      else if (e.code === 'KeyT') openNearestInteractionMenu();
      else if (e.code === 'KeyG') toggleDragDownedAlly();
      else if (e.code === 'KeyX') triggerRunnerTaunt();
      else if (e.code === 'KeyR') triggerReload();
      else if (e.code === 'KeyZ') {
        if (store.consumeFood()) playLootChime();
      } else if (e.code === 'KeyQ') {
        if (store.consumeSmartHeal()) playLootChime();
      } else if (e.code === 'KeyC') {
        throwNoisemakerLure();
      } else if (e.code === 'KeyB') {
        deploySpikeTrap();
      } else if (e.code === 'KeyF' || e.code === 'KeyL') {
        const nextOn = store.toggleFlashlight();
        playFlashlightClick(nextOn);
      } else if (e.code === 'KeyH') {
        store.toggleControlsLegend();
      } else if (e.code === 'KeyM') {
        const opened = store.toggleFullMap();
        if (opened) {
          keys.current = {};
          mouseDownLeft.current = false;
          isRightDragging.current = false;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      const store = useGameStore.getState();
      if (
        store.status !== 'playing' ||
        store.isSettingsOpen ||
        store.isFullMapOpen ||
        store.isInventoryOpen ||
        store.activeDebrief !== null ||
        store.activeSurvivorDialog ||
        store.activeAllyDialogId
      ) {
        return;
      }

      // Derive lock state strictly from the live DOM element (never a stale manual boolean)
      const isLocked = document.pointerLockElement === dom;

      if (e.button === 0) {
        if (store.cameraMode === 'first' && !isLocked && typeof dom.requestPointerLock === 'function') {
          // Consume the click that re-engages Pointer Lock so it NEVER triggers an accidental shot/swing
          mouseDownLeft.current = false;
          requestLockSafely();
          return;
        }

        mouseDownLeft.current = true;
        performAttack();
      } else if (e.button === 2 && !isLocked) {
        // Always-working Right-Click + Drag look fallback in BOTH 1st-Person and 3rd-Person
        e.preventDefault();
        isRightDragging.current = true;
        lastMouse.current = { x: e.clientX, y: e.clientY };
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const store = useGameStore.getState();
      if (
        store.status !== 'playing' ||
        store.isSettingsOpen ||
        store.isFullMapOpen ||
        store.isInventoryOpen ||
        store.activeDebrief !== null ||
        store.activeSurvivorDialog ||
        store.activeAllyDialogId
      ) {
        return;
      }

      const isLocked = document.pointerLockElement === dom;
      const sens = store.mouseSensitivity;

      if (isLocked) {
        const mx = e.movementX;
        const my = e.movementY;
        // Ignore abnormally large spikes that browsers fire on the first frame after re-locking
        if (Math.abs(mx) > 120 || Math.abs(my) > 120) return;
        if (
          performance.now() - pointerLockedAtRef.current < 45 &&
          (Math.abs(mx) > 55 || Math.abs(my) > 55)
        ) {
          return;
        }
        camYaw.current -= mx * 0.0026 * sens;
        if (store.cameraMode === 'first') {
          camPitch.current = THREE.MathUtils.clamp(camPitch.current - my * 0.0024 * sens, -1.28, 1.28);
        } else {
          camPitch.current = THREE.MathUtils.clamp(camPitch.current + my * 0.0024 * sens, 0.08, 1.12);
        }
        return;
      }

      // Always-working Right-Click + Drag fallback when Pointer Lock is inactive (1st & 3rd person)
      if (!isRightDragging.current) return;
      if ((e.buttons & 2) === 0) {
        isRightDragging.current = false;
        return;
      }
      const dx = e.clientX - lastMouse.current.x;
      const dy = e.clientY - lastMouse.current.y;
      lastMouse.current = { x: e.clientX, y: e.clientY };
      if (Math.abs(dx) > 120 || Math.abs(dy) > 120) return;
      camYaw.current -= dx * 0.0052 * sens;
      if (store.cameraMode === 'first') {
        camPitch.current = THREE.MathUtils.clamp(camPitch.current - dy * 0.0042 * sens, -1.28, 1.28);
      } else {
        camPitch.current = THREE.MathUtils.clamp(camPitch.current + dy * 0.0045 * sens, 0.08, 1.12);
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) isRightDragging.current = false;
      if (e.button === 0) mouseDownLeft.current = false;
    };

    const onWheel = (e: WheelEvent) => {
      const store = useGameStore.getState();
      if (
        store.isSettingsOpen ||
        store.isFullMapOpen ||
        store.isInventoryOpen ||
        store.activeDebrief !== null ||
        store.activeSurvivorDialog ||
        store.activeAllyDialogId
      ) {
        return;
      }
      e.preventDefault();
      if (store.cameraMode === 'third') {
        camDist.current = THREE.MathUtils.clamp(camDist.current + e.deltaY * 0.005, 4.8, 16.0);
      }
    };

    const onBlur = () => {
      keys.current = {};
      isRightDragging.current = false;
      mouseDownLeft.current = false;
      syncPointerLockState();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        keys.current = {};
        isRightDragging.current = false;
        mouseDownLeft.current = false;
      }
      syncPointerLockState();
    };

    syncPointerLockState();
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    dom.addEventListener('mousedown', onMouseDown);
    dom.addEventListener('contextmenu', onContextMenu);
    dom.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
      dom.removeEventListener('mousedown', onMouseDown);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  // Core 60 FPS Simulation Loop
  useFrame((state, rawDelta) => {
    frameCountRef.current += 1;
    const dt = Math.min(rawDelta, 0.05);
    const store = useGameStore.getState();

    // Rolling FPS, GPU draw-call/triangle meter, and Auto-Scaling Dynamic DPR Governor (NORMAL preset)
    if (rawDelta > 0 && rawDelta < 0.5) {
      fpsFramesRef.current += 1;
      fpsAccumRef.current += rawDelta;
      if (fpsAccumRef.current >= 0.5) {
        const calls = gl.info.render.calls;
        const tris = gl.info.render.triangles;
        const curDpr = gl.getPixelRatio();
        WORLD_TELEMETRY.drawCalls = calls;
        WORLD_TELEMETRY.triangles = tris;
        WORLD_TELEMETRY.activeDpr = curDpr;
        store.setRenderMetrics(fpsFramesRef.current / fpsAccumRef.current, calls, tris, curDpr);
        fpsFramesRef.current = 0;
        fpsAccumRef.current = 0;
      }

      if (store.gfxMode === 'normal' && !isSoftwareGl && store.status === 'playing' && !store.isSettingsOpen) {
        dprWindowFramesRef.current += 1;
        dprWindowAccumRef.current += rawDelta;
        if (dprWindowAccumRef.current >= 0.75) {
          const avgFps = dprWindowFramesRef.current / dprWindowAccumRef.current;
          const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 2 : 2;
          const maxDpr = Math.min(nativeDpr, 1.35);
          const minDpr = 1.0;
          let nextDpr = dynamicDprRef.current;

          if (avgFps < 55 && nextDpr > minDpr + 0.005) {
            nextDpr = Math.max(minDpr, Math.round((nextDpr - 0.1) * 100) / 100);
            dprHealthyStreakRef.current = 0;
          } else if (avgFps >= 59 && nextDpr < maxDpr - 0.005) {
            dprHealthyStreakRef.current += 1;
            if (dprHealthyStreakRef.current >= 2) {
              nextDpr = Math.min(maxDpr, Math.round((nextDpr + 0.05) * 100) / 100);
              dprHealthyStreakRef.current = 0;
            }
          } else {
            dprHealthyStreakRef.current = 0;
          }

          if (Math.abs(nextDpr - dynamicDprRef.current) > 0.005) {
            dynamicDprRef.current = nextDpr;
            setDpr(nextDpr);
            WORLD_TELEMETRY.activeDpr = nextDpr;
          }

          dprWindowFramesRef.current = 0;
          dprWindowAccumRef.current = 0;
        }
      }
    }

    // Pooled dynamic muzzle-flash illumination (NORMAL mode only; 0 intensity otherwise -> zero shader recompile)
    if (muzzleLightRef.current) {
      if (store.gfxMode === 'normal' && playerAnimRef.current.muzzleFlashTimer > 0 && store.status === 'playing') {
        const fwdX = -Math.sin(camYaw.current);
        const fwdZ = -Math.cos(camYaw.current);
        muzzleLightRef.current.position.set(
          playerPos.current.x + fwdX * 0.9,
          playerPos.current.y + 1.48,
          playerPos.current.z + fwdZ * 0.9
        );
        muzzleLightRef.current.intensity = 16;
      } else if (muzzleLightRef.current.intensity !== 0) {
        muzzleLightRef.current.intensity = 0;
      }
    }

    const arch = ARCHETYPES[store.selectedArchetype];

    // Clean expired bullet tracers
    if (tracers.length > 0) {
      const now = performance.now();
      let hasExpired = false;
      for (let i = 0; i < tracers.length; i++) {
        if (tracers[i].expiresAt <= now) {
          hasExpired = true;
          break;
        }
      }
      if (hasExpired) {
        setTracers((prev) => prev.filter((tr) => tr.expiresAt > now));
      }
    }

    // Animate Runner Taunt expanding floor ring
    if (tauntRingMeshRef.current) {
      if (tauntRingTimerRef.current > 0) {
        tauntRingTimerRef.current = Math.max(0, tauntRingTimerRef.current - dt);
        const p = 1 - tauntRingTimerRef.current / 0.75;
        tauntRingMeshRef.current.visible = true;
        tauntRingMeshRef.current.position.set(
          tauntRingOriginRef.current[0],
          tauntRingOriginRef.current[1] + 0.08,
          tauntRingOriginRef.current[2]
        );
        const s = 1 + p * 16;
        tauntRingMeshRef.current.scale.set(s, s, 1);
        const mat = tauntRingMeshRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - p) * 0.78;
      } else {
        tauntRingMeshRef.current.visible = false;
      }
    }

    if (store.status !== 'playing') {
      const t = state.clock.elapsedTime * 0.18;
      camera.position.set(Math.sin(t) * 16, 13.5, Math.cos(t) * 13);
      camera.lookAt(0, 6.0, -2);
      return;
    }

    // Freeze simulation cleanly while Pause / Settings Menu or End-of-Day Debrief is open
    if (store.isSettingsOpen || store.activeDebrief !== null) {
      keys.current = {};
      mouseDownLeft.current = false;
      isRightDragging.current = false;
      return;
    }

    // 1. Player Downed bleed-out & Full Quad Wipe check (zero-alloc loop; HUD synced at 8 Hz)
    let aliveCoreCount = 0;
    let firstAliveCore: SquadBotEntity | null = null;
    for (let i = 0; i < squadRef.current.length; i++) {
      const sb = squadRef.current[i];
      if (sb.isCore && sb.status === 'alive') {
        aliveCoreCount++;
        if (!firstAliveCore) firstAliveCore = sb;
      }
    }

    if (store.playerDowned) {
      if (!wasPlayerDownedRef.current) {
        playerBleedoutRef.current = store.playerBleedoutTime;
        wasPlayerDownedRef.current = true;
      }
      if (aliveCoreCount === 0) {
        store.triggerGameOver('Full Quad Wipe — all 4 core members are downed or dead.');
        return;
      }
      playerBleedoutRef.current = Math.max(0, playerBleedoutRef.current - dt);
      if (playerBleedoutRef.current <= 0) {
        store.triggerGameOver('You bled out before your Quad could revive you.');
        return;
      }
    } else if (wasPlayerDownedRef.current) {
      wasPlayerDownedRef.current = false;
      playerBleedoutRef.current = BLEEDOUT_DURATION_SECONDS;
    }

    // 2. Cooldowns & Reload (60 FPS completion, 8 Hz bar sync)
    if (attackCooldown.current > 0) attackCooldown.current = Math.max(0, attackCooldown.current - dt);
    if (tauntCooldownRef.current > 0) {
      tauntCooldownRef.current = Math.max(0, tauntCooldownRef.current - dt);
    }
    if (meleeSwingTimer.current > 0) {
      meleeSwingTimer.current = Math.max(0, meleeSwingTimer.current - dt);
      playerAnimRef.current.swingProgress =
        1 - meleeSwingTimer.current / Math.max(0.01, meleeSwingDuration.current);
    } else {
      playerAnimRef.current.swingProgress = 0;
    }
    if (playerAnimRef.current.muzzleFlashTimer > 0) {
      playerAnimRef.current.muzzleFlashTimer = Math.max(0, playerAnimRef.current.muzzleFlashTimer - dt);
    }

    if (reloadTimer.current > 0) {
      reloadTimer.current = Math.max(0, reloadTimer.current - dt);
      if (reloadTimer.current <= 0) {
        store.finishReload();
      }
    }

    const uiBlocked =
      store.isInventoryOpen ||
      store.activeSurvivorDialog !== null ||
      store.activeAllyDialogId !== null;

    // Hold-to-fire for automatic weapons
    const curWeapon = store.slots[store.activeSlot];
    const curDef = curWeapon ? WEAPONS[curWeapon.id] : null;
    if (
      !uiBlocked &&
      !store.playerDowned &&
      mouseDownLeft.current &&
      curDef &&
      (curDef.id === 'ak_rifle' || curDef.id === 'suppressed_ar')
    ) {
      performAttack();
    }

    // 3. Player Movement (Normal OR Crawling while Downed) + Multi-Floor Escalator Ramps
    let moveForward = 0;
    let moveRight = 0;
    if (!uiBlocked) {
      if (keys.current['KeyW'] || keys.current['ArrowUp']) moveForward += 1;
      if (keys.current['KeyS'] || keys.current['ArrowDown']) moveForward -= 1;
      if (keys.current['KeyD'] || keys.current['ArrowRight']) moveRight += 1;
      if (keys.current['KeyA'] || keys.current['ArrowLeft']) moveRight -= 1;
    }

    const hasMove = moveForward !== 0 || moveRight !== 0;
    const draggedAlly = playerDraggingAllyIdRef.current
      ? squadRef.current.find(
          (b) => b.id === playerDraggingAllyIdRef.current && b.status === 'downed'
        ) ?? null
      : null;
    if (!draggedAlly && playerDraggingAllyIdRef.current) {
      playerDraggingAllyIdRef.current = null;
    }

    const isDraggingAlly = draggedAlly !== null && !store.playerDowned;
    const wantsSprint =
      !uiBlocked &&
      !store.playerDowned &&
      !isDraggingAlly &&
      (keys.current['ShiftLeft'] || keys.current['ShiftRight']) &&
      hasMove &&
      staminaRef.current > 3;

    const weightMult = getEffectiveWeaponMoveSpeed(curDef?.moveSpeedMult ?? 1.0, arch);
    const dragMult = isDraggingAlly ? arch.dragSpeedMult : 1.0;

    if (wantsSprint) {
      staminaRef.current = Math.max(0, staminaRef.current - dt * 24);
    } else {
      staminaRef.current = Math.min(
        100,
        staminaRef.current + dt * (hasMove ? 11 : 20) * arch.staminaRegenMult
      );
    }

    const baseSpeed = store.playerDowned
      ? 1.55
      : wantsSprint
        ? 9.2 * arch.sprintSpeedMult
        : 5.75;
    const finalSpeed = store.playerDowned ? baseSpeed : baseSpeed * weightMult * dragMult;

    if (hasMove && !store.playerBeingDraggedBy) {
      const len = Math.hypot(moveForward, moveRight);
      const nf = moveForward / len;
      const nr = moveRight / len;

      const sinY = Math.sin(camYaw.current);
      const cosY = Math.cos(camYaw.current);
      const worldDX = -sinY * nf + cosY * nr;
      const worldDZ = -cosY * nf - sinY * nr;

      const nextX = playerPos.current.x + worldDX * finalSpeed * dt;
      const nextZ = playerPos.current.z + worldDZ * finalSpeed * dt;
      const resolved = resolveCircleAABBOnFloor(nextX, nextZ, playerPos.current.y, 0.52);
      playerPos.current.x = resolved.x;
      playerPos.current.z = resolved.z;

      const desiredYaw =
        store.cameraMode === 'first' || curDef?.kind === 'ranged'
          ? camYaw.current
          : Math.atan2(-worldDX, -worldDZ);
      playerYaw.current += shortestAngleDelta(playerYaw.current, desiredYaw) * (1 - Math.exp(-14 * dt));

      if (isGrounded.current && !store.playerDowned) {
        footstepTimer.current -= dt;
        if (footstepTimer.current <= 0) {
          playFootstep(wantsSprint);
          footstepTimer.current = wantsSprint ? 0.26 : 0.42;
        }
      }
    } else if (store.cameraMode === 'first' || curDef?.kind === 'ranged') {
      playerYaw.current += shortestAngleDelta(playerYaw.current, camYaw.current) * (1 - Math.exp(-14 * dt));
    }

    // Jump, Gravity & Escalator Ramp Vertical Snap (MULTI-FLOOR SAFEGUARD #1: 1.8m snap tolerance)
    if (isGrounded.current) {
      const supportY = getWalkableFloorHeight(
        playerPos.current.x,
        playerPos.current.z,
        playerPos.current.y,
        1.8
      );
      if (!uiBlocked && !store.playerDowned && !isDraggingAlly && keys.current['Space']) {
        playerPos.current.y = supportY;
        playerVelY.current = 8.4;
        isGrounded.current = false;
      } else if (playerPos.current.y - supportY > 1.8) {
        // Stepped off a high drop — enter freefall cleanly
        isGrounded.current = false;
        playerVelY.current = Math.min(playerVelY.current, 0);
      } else {
        // Smoothly follow flat floors and sloped escalator ramps
        playerPos.current.y = supportY;
        playerVelY.current = 0;
      }
    }

    if (!isGrounded.current) {
      playerVelY.current -= 22.0 * dt;
      playerPos.current.y += playerVelY.current * dt;
      // Landing tolerance 0.45m so jumping on sloped escalator ramps lands cleanly back on the ramp
      const landY = getWalkableFloorHeight(
        playerPos.current.x,
        playerPos.current.z,
        playerPos.current.y,
        0.45
      );
      if (playerVelY.current <= 0 && playerPos.current.y <= landY + 0.05) {
        playerPos.current.y = landY;
        playerVelY.current = 0;
        isGrounded.current = true;
      } else if (playerPos.current.y < 0) {
        playerPos.current.y = 0;
        playerVelY.current = 0;
        isGrounded.current = true;
      }
    }

    // Apply player transform & animation state (prone rotation when downed in 3rd person!)
    if (playerGroupRef.current) {
      playerGroupRef.current.position.set(
        playerPos.current.x,
        store.playerDowned ? playerPos.current.y + 0.22 : playerPos.current.y,
        playerPos.current.z
      );
      playerGroupRef.current.rotation.y = playerYaw.current;
      playerGroupRef.current.rotation.x = THREE.MathUtils.damp(
        playerGroupRef.current.rotation.x,
        store.playerDowned ? -Math.PI / 2 : 0,
        10,
        dt
      );
    }
    playerAnimRef.current.speedRatio =
      hasMove && !store.playerDowned ? (wantsSprint ? 1.0 : 0.62) * weightMult * dragMult : 0;
    playerAnimRef.current.isSprinting = wantsSprint;
    playerAnimRef.current.isGrounded = isGrounded.current;
    playerAnimRef.current.aimingRanged = !store.playerDowned && curDef?.kind === 'ranged';

    // 4. Camera (drops low to floor height y + 0.46 when Player is Downed!)
    const targetEyeY = store.playerDowned ? playerPos.current.y + 0.46 : playerPos.current.y + 1.62;
    if (store.cameraMode === 'first') {
      camera.position.x = playerPos.current.x;
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetEyeY, 12, dt);
      camera.position.z = playerPos.current.z;
      _fpEuler.set(camPitch.current, camYaw.current, 0, 'YXZ');
      camera.quaternion.setFromEuler(_fpEuler);
    } else {
      const horizDist = Math.cos(camPitch.current) * camDist.current;
      const vertDist = Math.sin(camPitch.current) * camDist.current;
      const idealCamX = playerPos.current.x + Math.sin(camYaw.current) * horizDist;
      const idealCamY =
        playerPos.current.y + (store.playerDowned ? 0.85 : 1.85) + vertDist;
      const idealCamZ = playerPos.current.z + Math.cos(camYaw.current) * horizDist;

      const camRayDir = _tmpDir.set(
        idealCamX - playerPos.current.x,
        idealCamY - (playerPos.current.y + 1.45),
        idealCamZ - playerPos.current.z
      );
      const desiredLen = camRayDir.length();
      if (desiredLen > 0.01) {
        camRayDir.divideScalar(desiredLen);
        const hitWallDist = raycastStaticColliders(
          playerPos.current.x,
          playerPos.current.y + 1.45,
          playerPos.current.z,
          camRayDir.x,
          camRayDir.y,
          camRayDir.z,
          desiredLen
        );
        const safeDist = hitWallDist !== null ? Math.max(1.8, hitWallDist - 0.55) : desiredLen;
        _camGoal.set(
          playerPos.current.x + camRayDir.x * safeDist,
          playerPos.current.y + 1.45 + camRayDir.y * safeDist,
          playerPos.current.z + camRayDir.z * safeDist
        );
      } else {
        _camGoal.set(idealCamX, idealCamY, idealCamZ);
      }

      camera.position.lerp(_camGoal, 1 - Math.exp(-16 * dt));
      _camLook.set(
        playerPos.current.x,
        playerPos.current.y + (store.playerDowned ? 0.55 : 1.55),
        playerPos.current.z
      );
      camera.lookAt(_camLook);
    }

    // 4b. Damped Camera Hit-Shake (impact, Brute slams, damage taken)
    if (cameraShakeRef.current > 0.002) {
      cameraShakeRef.current = THREE.MathUtils.damp(cameraShakeRef.current, 0, 11.5, dt);
      const s = cameraShakeRef.current;
      const tNow = state.clock.elapsedTime;
      camera.position.x += Math.sin(tNow * 67) * s * 0.08;
      camera.position.y += Math.cos(tNow * 53) * s * 0.065;
    } else {
      cameraShakeRef.current = 0;
    }

    // 4c. [F]/[L] Tactical Flashlight (toggleable Day or Night, real-time shadows on BALANCED/NORMAL)
    if (flashlightRef.current) {
      const flOn = store.flashlightOn && store.status === 'playing';
      if (flOn) {
        camera.getWorldDirection(_tmpDir);
        flashlightRef.current.position.set(
          camera.position.x,
          camera.position.y - 0.06,
          camera.position.z
        );
        flashlightTarget.position.set(
          camera.position.x + _tmpDir.x * 16,
          camera.position.y - 0.06 + _tmpDir.y * 16,
          camera.position.z + _tmpDir.z * 16
        );
        flashlightTarget.updateMatrixWorld();

        let flickerMult = 1.0;
        const hpRatioNow = store.maxHp > 0 ? store.hp / store.maxHp : 1;
        let bruteClose = false;
        for (let ri = 0; ri < roamersRef.current.length; ri++) {
          const rm = roamersRef.current[ri];
          if (
            rm.alive &&
            rm.kind === 'infected_brute' &&
            Math.abs(rm.y - playerPos.current.y) < 3.2 &&
            Math.hypot(rm.x - playerPos.current.x, rm.z - playerPos.current.z) < 7.5
          ) {
            bruteClose = true;
            break;
          }
        }
        if (hpRatioNow < 0.3 || bruteClose || store.activeMallEvent?.kind === 'power_outage') {
          const ft = state.clock.elapsedTime;
          const wave = Math.sin(ft * 29.0) * Math.sin(ft * 11.3);
          if (wave > 0.72) {
            flickerMult = bruteClose ? 0.32 : 0.62;
          }
        }
        const baseIntensity =
          store.activeMallEvent?.kind === 'power_outage'
            ? 34
            : store.phase === 'NIGHT'
              ? 30
              : 18;
        flashlightRef.current.intensity = baseIntensity * flickerMult;

        // Soft translucent volumetric flashlight cone (gated off in POTATO or software WebGL)
        if (flashlightConeRef.current) {
          const showCone = store.gfxMode !== 'potato' && !isSoftwareGl && !store.playerDowned;
          flashlightConeRef.current.visible = showCone;
          if (showCone) {
            if (store.cameraMode === 'third') {
              flashlightConeRef.current.position.set(
                playerPos.current.x + _tmpDir.x * 0.5,
                playerPos.current.y + 1.44 + _tmpDir.y * 0.5,
                playerPos.current.z + _tmpDir.z * 0.5
              );
            } else {
              flashlightConeRef.current.position.set(
                camera.position.x + _tmpDir.x * 0.72,
                camera.position.y - 0.18 + _tmpDir.y * 0.72,
                camera.position.z + _tmpDir.z * 0.72
              );
            }
            flashlightConeRef.current.lookAt(flashlightTarget.position);
            const isNorm = store.gfxMode === 'normal';
            const baseConeOp =
              store.activeMallEvent?.kind === 'power_outage'
                ? isNorm
                  ? 0.22
                  : 0.16
                : store.phase === 'NIGHT'
                  ? isNorm
                    ? 0.155
                    : 0.115
                  : isNorm
                    ? 0.068
                    : 0.048;
            const fpScale = store.cameraMode === 'first' ? 0.76 : 1.0;
            flashlightConeMat.opacity = baseConeOp * fpScale * flickerMult;
          }
        }
      } else {
        flashlightRef.current.intensity = 0;
        if (flashlightConeRef.current) {
          flashlightConeRef.current.visible = false;
        }
      }
    }

    // 5. Player 3D coordinates & active-floor bitmask for 60 FPS floor culling
    const px = playerPos.current.x;
    const py = playerPos.current.y;
    const pz = playerPos.current.z;
    const playerFloor = getFloorFromY(py);
    let activeFloorMask = 1 << playerFloor;
    for (let bi = 0; bi < squadRef.current.length; bi++) {
      const sb = squadRef.current[bi];
      if (sb.status === 'alive') {
        activeFloorMask |= 1 << sb.floor;
      }
    }

    const computeDamageDirection = (ax: number, az: number): DamageDirection => {
      const toX = ax - px;
      const toZ = az - pz;
      const len = Math.hypot(toX, toZ);
      if (len < 0.05) return 'all';
      const fwdX = -Math.sin(camYaw.current);
      const fwdZ = -Math.cos(camYaw.current);
      const rightX = Math.cos(camYaw.current);
      const rightZ = -Math.sin(camYaw.current);
      const fwdDot = (toX * fwdX + toZ * fwdZ) / len;
      const rightDot = (toX * rightX + toZ * rightZ) / len;
      if (Math.abs(rightDot) > Math.abs(fwdDot)) {
        return rightDot >= 0 ? 'right' : 'left';
      }
      return fwdDot >= 0 ? 'top' : 'bottom';
    };

    // 5.5 Active Noisemaker Lures (ballistic landing + 6s periodic distraction beep)
    if (luresRef.current.length > 0) {
      let luresExpired = false;
      for (let li = 0; li < luresRef.current.length; li++) {
        const l = luresRef.current[li];
        l.life -= dt;
        if (l.life <= 0) {
          luresExpired = true;
          continue;
        }
        if (!l.landed) {
          l.vy -= 18 * dt;
          const nextX = THREE.MathUtils.clamp(l.x + l.vx * dt, -MALL_HALF_W + 1.5, MALL_HALF_W - 1.5);
          const nextZ = THREE.MathUtils.clamp(l.z + l.vz * dt, -26, 26);
          const res = resolveCircleAABBOnFloor(nextX, nextZ, 0.24, l.floor);
          if (Math.abs(res.x - nextX) > 0.01) l.vx *= -0.32;
          if (Math.abs(res.z - nextZ) > 0.01) l.vz *= -0.32;
          l.x = res.x;
          l.z = res.z;
          l.y += l.vy * dt;
          const floorY = getWalkableFloorHeight(l.x, l.z, l.y, 2.6);
          if (l.y <= floorY) {
            l.y = floorY;
            l.vx *= 0.25;
            l.vz *= 0.25;
            l.vy = 0;
            l.landed = true;
            l.floor = getFloorFromY(l.y);
          }
        }
        activeFloorMask |= 1 << l.floor;
        const grp = lureGroupRefs.current[l.id];
        if (grp) {
          grp.position.set(l.x, l.y, l.z);
        }
        l.beepTimer -= dt;
        if (l.beepTimer <= 0) {
          l.beepTimer = 0.85;
          const dPlayer = Math.hypot(l.x - px, l.z - pz) + Math.abs(l.y - py) * 1.5;
          const atten = THREE.MathUtils.clamp(1 - dPlayer / 38, 0.14, 1);
          playNoisemakerBeep(atten);
          store.addNoise(18);
        }
      }
      if (luresExpired) {
        luresRef.current = luresRef.current.filter((l) => l.life > 0);
        setActiveLures([...luresRef.current]);
      }
    }

    // 5.6 Active [B] Craftable Floor Spike Traps (45 DMG + 2.5s slow, 3 charges each)
    if (trapsRef.current.length > 0) {
      let trapsChanged = false;
      for (let ti = 0; ti < trapsRef.current.length; ti++) {
        const trap = trapsRef.current[ti];
        if (trap.charges <= 0) continue;
        if (trap.cooldown > 0) {
          trap.cooldown = Math.max(0, trap.cooldown - dt);
          continue;
        }
        let snapped = false;
        for (let ri = 0; ri < roamersRef.current.length; ri++) {
          const r = roamersRef.current[ri];
          if (!r.alive || !isHostileRoamer(r) || r.floor !== trap.floor) continue;
          if (Math.hypot(r.x - trap.x, r.z - trap.z) <= SPIKE_TRAP_RADIUS) {
            r.slowTimer = SPIKE_TRAP_SLOW_DURATION;
            damageRoamer(r, SPIKE_TRAP_DAMAGE, 8, 0.4, true);
            snapped = true;
            break;
          }
        }
        if (!snapped) {
          for (let gi = 0; gi < guardiansRef.current.length; gi++) {
            const g = guardiansRef.current[gi];
            if (!g.alive || g.store.floor !== trap.floor) continue;
            if (Math.hypot(g.x - trap.x, g.z - trap.z) <= SPIKE_TRAP_RADIUS + 0.3) {
              damageGuardian(g, SPIKE_TRAP_DAMAGE, 8, 0.4, true);
              snapped = true;
              break;
            }
          }
        }
        if (snapped) {
          trap.charges -= 1;
          trap.cooldown = 1.05;
          const dP = Math.hypot(trap.x - px, trap.z - pz) + Math.abs(trap.y - py) * 1.5;
          playTrapSnap(THREE.MathUtils.clamp(1 - dP / 34, 0.15, 1));
          if (trap.charges <= 0) {
            trapsChanged = true;
          }
        }
      }
      if (trapsChanged) {
        trapsRef.current = trapsRef.current.filter((t) => t.charges > 0);
        setActiveTraps([...trapsRef.current]);
      }
    }

    // 6. Store Guardians AI (Floor-culled + 26m sleep optimization + |dy| < 3.5 Safeguard #2 + Noisemaker Lure Distraction)
    let aggroCount = 0;
    const SLEEP_DIST_SQ = 26 * 26;

    for (let gi = 0; gi < guardiansRef.current.length; gi++) {
      const g = guardiansRef.current[gi];
      if (!g.alive) continue;

      const gFloorY = g.store.floorY;
      const gFloorBit = 1 << g.store.floor;
      const hx = g.x - g.store.centerX;
      const hz = g.z - g.store.centerZ;
      const distToHomeSq = hx * hx + hz * hz;

      // Check if an active Noisemaker Lure is pulling this guardian on the same floor
      let activeLureTarget: ActiveLure | null = null;
      let activeLureDist = LURE_DISTRACT_RADIUS;
      for (let li = 0; li < luresRef.current.length; li++) {
        const l = luresRef.current[li];
        if (l.life <= 0 || l.floor !== g.store.floor) continue;
        const ld = Math.hypot(l.x - g.x, l.z - g.z);
        if (ld < activeLureDist) {
          activeLureDist = ld;
          activeLureTarget = l;
        }
      }

      // Immediate off-floor sleep culling when no player/bot/lure is on this floor and guardian is idle
      if (
        !activeLureTarget &&
        (activeFloorMask & gFloorBit) === 0 &&
        g.threat <= 0 &&
        g.aoeTimer <= 0 &&
        g.hitFlashTimer <= 0 &&
        g.attackAnim <= 0 &&
        distToHomeSq <= 1.44
      ) {
        g.sleeping = true;
        g.isMoving = false;
        continue;
      }

      // Fast same-floor sleep check when idle near home & no human/lure on this floor within 26m
      if (
        !activeLureTarget &&
        g.threat <= 0 &&
        g.aoeTimer <= 0 &&
        g.hitFlashTimer <= 0 &&
        g.attackAnim <= 0 &&
        distToHomeSq <= 1.44
      ) {
        const pdx = px - g.x;
        const pdz = pz - g.z;
        let anyHumanNear =
          Math.abs(py - gFloorY) < 3.5 && pdx * pdx + pdz * pdz <= SLEEP_DIST_SQ;
        if (!anyHumanNear) {
          for (let bi = 0; bi < squadRef.current.length; bi++) {
            const sb = squadRef.current[bi];
            if (sb.status !== 'alive' || Math.abs(sb.y - gFloorY) >= 3.5) continue;
            const bdx = sb.x - g.x;
            const bdz = sb.z - g.z;
            if (bdx * bdx + bdz * bdz <= SLEEP_DIST_SQ) {
              anyHumanNear = true;
              break;
            }
          }
        }
        if (!anyHumanNear) {
          g.sleeping = true;
          g.isMoving = false;
          continue;
        }
      }
      g.sleeping = false;

      if (g.hitFlashTimer > 0) g.hitFlashTimer = Math.max(0, g.hitFlashTimer - dt);
      if (g.attackCooldown > 0) g.attackCooldown = Math.max(0, g.attackCooldown - dt);
      if (g.aoeCooldown > 0) g.aoeCooldown = Math.max(0, g.aoeCooldown - dt);
      if (g.attackAnim > 0) g.attackAnim = Math.max(0, g.attackAnim - dt * 2.5);

      // SAFEGUARD #2: Strict |dy| < 3.5 vertical gating so guardians never aggro/hit through floor slabs
      const playerOnSameFloor = Math.abs(py - gFloorY) < 3.5;
      const playerInStore =
        playerOnSameFloor &&
        px >= g.store.minX - 0.5 &&
        px <= g.store.maxX + 0.5 &&
        pz >= g.store.minZ - 0.5 &&
        pz <= g.store.maxZ + 0.5;

      // Pick closest same-floor target among alive player & alive squadmates/recruits
      let targetX = px;
      let targetZ = pz;
      let targetBot: SquadBotEntity | null = null;
      let bestTargetDist =
        store.playerDowned || !playerOnSameFloor ? 999 : Math.hypot(px - g.x, pz - g.z);
      let anyAllyInStore = playerInStore && !store.playerDowned;

      for (let bi = 0; bi < squadRef.current.length; bi++) {
        const b = squadRef.current[bi];
        if (b.status !== 'alive' || Math.abs(b.y - gFloorY) >= 3.5) continue;
        const bInStore =
          b.x >= g.store.minX - 0.5 &&
          b.x <= g.store.maxX + 0.5 &&
          b.z >= g.store.minZ - 0.5 &&
          b.z <= g.store.maxZ + 0.5;
        if (bInStore) anyAllyInStore = true;
        const bd = Math.hypot(b.x - g.x, b.z - g.z);
        if (bd < bestTargetDist) {
          bestTargetDist = bd;
          targetX = b.x;
          targetZ = b.z;
          targetBot = b;
        }
      }

      const distToHome = Math.sqrt(distToHomeSq);
      let luredByNoisemaker = false;
      if (activeLureTarget && distToHome < 28) {
        targetX = activeLureTarget.x;
        targetZ = activeLureTarget.z;
        targetBot = null;
        bestTargetDist = activeLureDist;
        luredByNoisemaker = true;
        g.threat = Math.max(g.threat, 40);
      } else if (anyAllyInStore && bestTargetDist < 13) {
        g.threat = Math.min(200, g.threat + dt * 28);
      } else {
        g.threat = Math.max(0, g.threat - dt * 14);
      }

      const isAggro =
        luredByNoisemaker ||
        ((g.threat > 10 || anyAllyInStore) && distToHome < 21 && bestTargetDist < 26);
      if (isAggro && !luredByNoisemaker) aggroCount++;

      // 1.5s AoE Slam Telegraph (strictly gated by vertical height!)
      if (g.aoeTimer > 0) {
        g.isMoving = false;
        g.aoeTimer += dt;
        if (g.aoeTimer >= AOE_TELEGRAPH_DURATION) {
          g.aoeTimer = 0;
          g.aoeCooldown = 4.2;
          g.attackCooldown = 1.1;
          playAoeSlamImpact();
          const slamDist = Math.hypot(px - g.x, pz - g.z);
          if (Math.abs(py - gFloorY) < 3.5 && slamDist <= 14) {
            triggerCameraShake(THREE.MathUtils.clamp(1 - slamDist / 14, 0.2, 0.85));
          }
          if (
            Math.abs(py - gFloorY) < 1.2 &&
            slamDist <= g.aoeRadius + 0.35
          ) {
            store.damagePlayer(
              g.store.guardianDamage,
              `${g.store.name} Guardian Slam`,
              computeDamageDirection(g.x, g.z)
            );
            playPlayerHurt();
            triggerCameraShake(0.9);
          }
          for (const b of squadRef.current) {
            if (
              b.status === 'alive' &&
              Math.abs(b.y - gFloorY) < 3.5 &&
              Math.hypot(b.x - g.x, b.z - g.z) <= g.aoeRadius + 0.35
            ) {
              damageSquadBot(b, g.store.guardianDamage * 0.85, `${g.store.name} Guardian Slam`);
            }
          }
        }
        continue;
      }

      const floorColliders = COLLIDERS_BY_FLOOR[g.store.floor];

      if (isAggro) {
        const desiredAngle = Math.atan2(-(targetX - g.x), -(targetZ - g.z));
        const angleStep = shortestAngleDelta(g.rotY, desiredAngle);
        const maxTurn = g.store.turnSpeed * dt;
        g.rotY += THREE.MathUtils.clamp(angleStep, -maxTurn, maxTurn);

        const meleeReach = 1.45 + 0.58 * g.store.guardianScale;
        if (
          !luredByNoisemaker &&
          g.store.hasAoeSlam &&
          g.aoeCooldown <= 0 &&
          bestTargetDist <= g.aoeRadius * 0.85
        ) {
          g.aoeTimer = 0.01;
          g.isMoving = false;
          playAoeSlamWarning();
          continue;
        }

        if (bestTargetDist > meleeReach * 0.88) {
          const stepX = -Math.sin(g.rotY) * GUARDIAN_WALK_SPEED * dt;
          const stepZ = -Math.cos(g.rotY) * GUARDIAN_WALK_SPEED * dt;
          const colRadius = Math.min(1.15, 0.45 * g.store.guardianScale + 0.2);
          const res = resolveCircleAABB(g.x + stepX, g.z + stepZ, colRadius, floorColliders);
          g.x = res.x;
          g.z = res.z;
          g.isMoving = true;
        } else {
          g.isMoving = false;
          if (g.attackCooldown <= 0 && Math.abs(angleStep) < 0.75) {
            g.attackCooldown = 1.45;
            g.attackAnim = 1.0;
            if (!luredByNoisemaker) {
              if (targetBot) {
                damageSquadBot(targetBot, g.store.guardianDamage * 0.85, `${g.store.name} Guardian`);
              } else if (playerOnSameFloor) {
                store.damagePlayer(
                  g.store.guardianDamage,
                  `${g.store.name} Guardian`,
                  computeDamageDirection(g.x, g.z)
                );
                playPlayerHurt();
                triggerCameraShake(0.65);
              }
            }
          }
        }
      } else if (distToHome > 1.2) {
        const toHomeX = g.store.guardianSpawn[0] - g.x;
        const toHomeZ = g.store.guardianSpawn[1] - g.z;
        const d = Math.hypot(toHomeX, toHomeZ);
        if (d > 0.6) {
          g.rotY = Math.atan2(-toHomeX, -toHomeZ);
          const colRadius = Math.min(1.15, 0.45 * g.store.guardianScale + 0.2);
          const res = resolveCircleAABB(
            g.x + (toHomeX / d) * GUARDIAN_WALK_SPEED * 0.8 * dt,
            g.z + (toHomeZ / d) * GUARDIAN_WALK_SPEED * 0.8 * dt,
            colRadius,
            floorColliders
          );
          g.x = res.x;
          g.z = res.z;
          g.isMoving = true;
        } else {
          g.isMoving = false;
        }
      } else {
        g.isMoving = false;
      }
    }

    // 6b. Smooth Walk-Over Auto-Collection for Enemy Resource Drops (within 1.35m on same floor)
    if (!store.playerDowned && dropsRef.current.length > 0) {
      for (let di = 0; di < dropsRef.current.length; di++) {
        const dr = dropsRef.current[di];
        if (Math.abs(dr.y - py) < 2.2 && Math.hypot(dr.x - px, dr.z - pz) < 1.35) {
          collectSupplyDropByIndex(di);
          break;
        }
      }
    }

    // 7. Difficulty-Calibrated Per-Floor Spawn Director & Roaming Mall Entities
    const diff = DIFFICULTIES[store.difficulty];
    const isNight = store.phase === 'NIGHT';
    const isPowerOutage = store.activeMallEvent?.kind === 'power_outage';
    const isExtractionWave = store.extractionActive && playerFloor === 1;
    const spawnInterval = isExtractionWave
      ? diff.extractionSpawnInterval
      : isNight
        ? diff.nightSpawnInterval
        : diff.daySpawnInterval;
    roamerSpawnAccum.current += dt;
    if (roamerSpawnAccum.current >= spawnInterval) {
      roamerSpawnAccum.current = 0;
      const alive = roamersRef.current.filter((r) => r.alive);
      const dayBonus = store.difficulty === 'scavenger' ? 0 : Math.min(2, Math.floor((store.day - 1) / 3));

      let activeRats = 0;
      let activeZombies = 0;
      let activeFerals = 0;
      let activeRaiders = 0;
      let activeBrutes = 0;
      let totalSurvivors = 0;

      for (let i = 0; i < alive.length; i++) {
        const r = alive[i];
        if (isSurvivorEntity(r)) totalSurvivors++;
        if (r.floor !== playerFloor) continue;
        if (r.kind === 'rat') activeRats++;
        else if (r.kind === 'zombie') activeZombies++;
        else if (r.kind === 'feral_runner') activeFerals++;
        else if (r.kind === 'mall_raider') activeRaiders++;
        else if (r.kind === 'infected_brute') activeBrutes++;
      }

      const activeCaps = isNight ? diff.nightCaps : diff.dayCaps;
      const exfilAddZ = isExtractionWave ? (store.difficulty === 'scavenger' ? 1 : 2) : 0;
      const exfilAddF = isExtractionWave ? 1 : 0;

      const targetRats = activeCaps.rat;
      const targetZombies = activeCaps.zombie + dayBonus + exfilAddZ;
      const targetFerals = activeCaps.feral_runner + exfilAddF;
      const targetRaiders = activeCaps.mall_raider;
      const targetBrutes =
        activeCaps.infected_brute + (playerFloor === 3 && store.difficulty !== 'scavenger' ? 1 : 0);

      const deficits: RoamerKind[] = [];
      if (activeRats < targetRats) deficits.push('rat');
      if (activeZombies < targetZombies) deficits.push('zombie');
      if (activeFerals < targetFerals) deficits.push('feral_runner');
      if (activeRaiders < targetRaiders) deficits.push('mall_raider');
      if (activeBrutes < targetBrutes) deficits.push('infected_brute');

      const maxActiveSpawnsPerTick =
        isExtractionWave || isNight ? diff.maxSpawnsPerTickNight : diff.maxSpawnsPerTickDay;
      const avoidPlayer: [number, number] = [px, pz];
      let spawnedThisTick = 0;

      while (deficits.length > 0 && spawnedThisTick < maxActiveSpawnsPerTick) {
        const pickIdx = Math.floor(Math.random() * deficits.length);
        const chosenKind = deficits.splice(pickIdx, 1)[0];
        const spawned = spawnRoamer(chosenKind, playerFloor, avoidPlayer, store.difficulty);
        if (isExtractionWave) {
          spawned.threat = 40;
          spawned.wanderTargetX = px;
          spawned.wanderTargetZ = pz;
        }
        alive.push(spawned);
        spawnedThisTick++;
      }

      // Gently top up inactive floors capped by difficulty preset
      const otherFloors = ([1, 2, 3] as FloorNumber[]).filter((f) => f !== playerFloor);
      const bgFloor = otherFloors[Math.floor(Math.random() * otherFloors.length)];
      let bgHostiles = 0;
      for (let i = 0; i < alive.length; i++) {
        if (alive[i].floor === bgFloor && isHostileRoamer(alive[i])) bgHostiles++;
      }
      if (bgHostiles < diff.bgFloorCap) {
        const bgPool: RoamerKind[] =
          store.difficulty === 'scavenger'
            ? ['rat', 'zombie', 'zombie', 'feral_runner']
            : ['rat', 'zombie', 'zombie', 'feral_runner', 'mall_raider', 'infected_brute'];
        alive.push(
          spawnRoamer(bgPool[Math.floor(Math.random() * bgPool.length)], bgFloor, undefined, store.difficulty)
        );
      }

      if (totalSurvivors < 9) {
        const allFloors: FloorNumber[] = [1, 2, 3];
        const sFloor = Math.random() < 0.45 ? playerFloor : allFloors[Math.floor(Math.random() * 3)];
        alive.push(
          spawnRoamer(
            Math.random() < 0.52 ? 'survivor_helpful' : 'survivor_thief',
            sFloor,
            sFloor === playerFloor ? avoidPlayer : undefined,
            store.difficulty
          )
        );
      }

      roamersRef.current = alive;
    }

    const activeDialogId = store.activeSurvivorDialog?.id ?? null;

    // Lightweight waypoint-chain steering + 0.75s/<0.25m perpendicular sidestep stuck recovery for all roamers
    const stepRoamerAlongWaypoints = (
      r: RoamerEntity,
      gx: number,
      gz: number,
      speed: number,
      radius: number,
      floorColliders: AABB[],
      isFleeMode = false,
      threatX = 0,
      threatZ = 0
    ): boolean => {
      // 1. Active perpendicular sidestep recovery
      if (r.sidestepTimer > 0) {
        r.sidestepTimer = Math.max(0, r.sidestepTimer - dt);
        const res = resolveCircleAABB(
          r.x + r.sidestepX * speed * 0.9 * dt,
          r.z + r.sidestepZ * speed * 0.9 * dt,
          radius,
          floorColliders
        );
        r.x = THREE.MathUtils.clamp(res.x, -MALL_HALF_W + 2, MALL_HALF_W - 2);
        r.z = THREE.MathUtils.clamp(res.z, -26, 26);
        r.rotY = Math.atan2(-r.sidestepX, -r.sidestepZ);
        r.isMoving = true;
        return true;
      }

      // 2. Refresh A* waypoint chain every ~0.42s or when goal shifts significantly
      r.navRecomputeTimer -= dt;
      const goalMoved = Math.hypot(gx - r.navGoalX, gz - r.navGoalZ) > 2.4;
      if (r.navRecomputeTimer <= 0 || r.navIndex >= r.navPath.length || goalMoved) {
        r.navPath = isFleeMode
          ? findFleePathOnFloor(r.floor, r.x, r.z, threatX, threatZ)
          : findPathOnFloor(r.floor, r.x, r.z, gx, gz);
        r.navIndex = 0;
        r.navGoalX = gx;
        r.navGoalZ = gz;
        r.navRecomputeTimer = 0.42;
      }

      // Advance completed waypoints
      while (r.navIndex < r.navPath.length - 1) {
        const wp = r.navPath[r.navIndex];
        if (Math.hypot(wp.x - r.x, wp.z - r.z) < 1.15) {
          r.navIndex++;
        } else {
          break;
        }
      }

      const activeWp = r.navPath[r.navIndex];
      const wx = activeWp ? activeWp.x : gx;
      const wz = activeWp ? activeWp.z : gz;
      const dx = wx - r.x;
      const dz = wz - r.z;
      const d = Math.hypot(dx, dz);
      if (d <= 0.45) {
        r.isMoving = false;
        r.stuckTimer = 0;
        r.stuckAnchorX = r.x;
        r.stuckAnchorZ = r.z;
        return false;
      }

      const vx = dx / d;
      const vz = dz / d;
      r.rotY = Math.atan2(-vx, -vz);
      const res = resolveCircleAABB(
        r.x + vx * speed * dt,
        r.z + vz * speed * dt,
        radius,
        floorColliders
      );
      r.x = THREE.MathUtils.clamp(res.x, -MALL_HALF_W + 2, MALL_HALF_W - 2);
      r.z = THREE.MathUtils.clamp(res.z, -26, 26);
      r.isMoving = true;

      // 3. Stuck detection: <0.25m progress over 0.75s -> perpendicular sidestep + re-path to nearest node
      r.stuckTimer += dt;
      if (r.stuckTimer >= 0.75) {
        const moved = Math.hypot(r.x - r.stuckAnchorX, r.z - r.stuckAnchorZ);
        if (moved < 0.25) {
          const leftClear = hasClearLine2D(r.x, r.z, r.x - vz * 1.6, r.z + vx * 1.6, r.floor, 0.35);
          const sign = leftClear ? 1 : -1;
          r.sidestepX = -vz * sign;
          r.sidestepZ = vx * sign;
          r.sidestepTimer = 0.42;
          const recoverNode = findNearestNavNode(r.floor, r.x, r.z, false);
          r.navPath = [{ x: recoverNode.x, z: recoverNode.z, nodeId: recoverNode.id }];
          r.navIndex = 0;
          r.navRecomputeTimer = 0;
        }
        r.stuckAnchorX = r.x;
        r.stuckAnchorZ = r.z;
        r.stuckTimer = 0;
      }

      return true;
    };

    for (const r of roamersRef.current) {
      if (!r.alive) continue;

      // Floor-based roamer AI culling: sleep roamers on inactive floors unless actively alerted/carrying loot
      if (
        (activeFloorMask & (1 << r.floor)) === 0 &&
        r.threat <= 0 &&
        r.hitFlashTimer <= 0 &&
        !r.stolenItem
      ) {
        r.isMoving = false;
        r.isSprinting = false;
        continue;
      }

      if (r.hitFlashTimer > 0) r.hitFlashTimer = Math.max(0, r.hitFlashTimer - dt);
      if (r.attackCooldown > 0) r.attackCooldown = Math.max(0, r.attackCooldown - dt);
      if (r.attackAnim > 0) r.attackAnim = Math.max(0, r.attackAnim - dt * 2.8);
      if (r.muzzleFlashTimer > 0) r.muzzleFlashTimer = Math.max(0, r.muzzleFlashTimer - dt);
      if (r.giftCooldown > 0) r.giftCooldown = Math.max(0, r.giftCooldown - dt);
      if (r.fleeTimer > 0) r.fleeTimer = Math.max(0, r.fleeTimer - dt);
      if (r.hesitationTimer > 0) r.hesitationTimer = Math.max(0, r.hesitationTimer - dt);
      if (r.slowTimer > 0) r.slowTimer = Math.max(0, r.slowTimer - dt);

      const moveMod = diff.enemySpeedMult * (r.slowTimer > 0 ? 0.48 : 1.0);
      const dmgMod = diff.enemyDamageMult;
      const outageAggroBoost = isPowerOutage ? 3.5 : 0;

      r.y = FLOOR_Y[r.floor];
      const floorColliders = COLLIDERS_BY_FLOOR[r.floor];
      const sameFloorAsPlayer = Math.abs(py - r.y) < 3.5;
      const distToPlayer = sameFloorAsPlayer ? Math.hypot(px - r.x, pz - r.z) : 999;
      const playerInAtrium = sameFloorAsPlayer && Math.abs(pz) < ATRIUM_HALF_Z + 0.8;

      // Check for active Noisemaker Lure on roamer's floor (pulls all infected away from squad)
      let roamerLure: ActiveLure | null = null;
      if (isInfectedRoamer(r)) {
        let bestLureD = LURE_DISTRACT_RADIUS;
        for (let li = 0; li < luresRef.current.length; li++) {
          const l = luresRef.current[li];
          if (l.life <= 0 || l.floor !== r.floor) continue;
          const ld = Math.hypot(l.x - r.x, l.z - r.z);
          if (ld < bestLureD) {
            bestLureD = ld;
            roamerLure = l;
          }
        }
      }

      if (r.kind === 'rat') {
        r.wanderTimer -= dt;
        const chasePlayer =
          !roamerLure &&
          sameFloorAsPlayer &&
          (distToPlayer < (isNight ? 14 : 9.5) + outageAggroBoost || r.threat > 12);
        if (chasePlayer) aggroCount++;

        let tx = r.wanderTargetX;
        let tz = r.wanderTargetZ;
        let speed = (isNight ? 3.7 : 2.9) * moveMod;

        if (roamerLure) {
          tx = roamerLure.x;
          tz = roamerLure.z;
          speed = 4.1 * moveMod;
        } else if (chasePlayer) {
          tx = px;
          tz = pz;
          speed = 4.0 * moveMod;
          if (distToPlayer < 1.15 && r.attackCooldown <= 0) {
            r.attackCooldown = 1.35;
            store.damagePlayer(Math.max(2, Math.round(4 * dmgMod)), 'Mall Rat', computeDamageDirection(r.x, r.z));
            playPlayerHurt();
            triggerCameraShake(0.28);
          }
        } else if (r.wanderTimer <= 0 || Math.hypot(tx - r.x, tz - r.z) < 1.2) {
          const [wx, wz] = pickPatrolWalkwayPoint(r.floor, r.x, r.z, 11);
          r.wanderTargetX = wx;
          r.wanderTargetZ = wz;
          r.wanderTimer = 2.8 + Math.random() * 2.4;
        }

        stepRoamerAlongWaypoints(r, tx, tz, speed, 0.3, floorColliders);
        if (!roamerLure && r.attackCooldown <= 0) {
          for (const b of squadRef.current) {
            if (
              b.status === 'alive' &&
              Math.abs(b.y - r.y) < 3.5 &&
              Math.hypot(b.x - r.x, b.z - r.z) < 1.2
            ) {
              r.attackCooldown = 1.4;
              damageSquadBot(b, Math.max(2, Math.round(4 * dmgMod)), 'Mall Rat');
              break;
            }
          }
        }
        r.threat = Math.max(0, r.threat - dt * 10);
      } else if (r.kind === 'zombie') {
        const detectRange = (isNight ? 20 : 13.5) + outageAggroBoost;
        if (!roamerLure && sameFloorAsPlayer && distToPlayer < detectRange) {
          r.threat = Math.min(120, r.threat + dt * (playerInAtrium ? 24 : 16));
        } else {
          r.threat = Math.max(0, r.threat - dt * 10);
        }

        const chasing = !roamerLure && sameFloorAsPlayer && r.threat > 10;
        if (chasing) aggroCount++;
        const speed = (roamerLure ? 2.75 : chasing ? (isNight ? 2.85 : 2.3) : 1.5) * moveMod;

        let tx = r.wanderTargetX;
        let tz = r.wanderTargetZ;
        if (roamerLure) {
          tx = roamerLure.x;
          tz = roamerLure.z;
        } else if (chasing) {
          tx = px;
          tz = pz;
        } else {
          r.wanderTimer -= dt;
          if (r.wanderTimer <= 0 || Math.hypot(tx - r.x, tz - r.z) < 1.3) {
            const [wx, wz] = pickPatrolWalkwayPoint(r.floor, r.x, r.z, 12);
            r.wanderTargetX = wx;
            r.wanderTargetZ = wz;
            r.wanderTimer = 3.8 + Math.random() * 2.8;
          }
        }

        if (chasing && distToPlayer < 1.55) {
          r.isMoving = false;
          r.rotY = Math.atan2(-(px - r.x), -(pz - r.z));
          if (r.attackCooldown <= 0) {
            r.attackCooldown = 1.45;
            store.damagePlayer(
              Math.max(4, Math.round((isNight ? 12 : 9) * dmgMod)),
              'Roaming Zombie',
              computeDamageDirection(r.x, r.z)
            );
            playPlayerHurt();
            triggerCameraShake(0.45);
          }
        } else {
          stepRoamerAlongWaypoints(r, tx, tz, speed, 0.52, floorColliders);
        }

        if (!roamerLure && r.attackCooldown <= 0) {
          for (const b of squadRef.current) {
            if (
              b.status === 'alive' &&
              Math.abs(b.y - r.y) < 3.5 &&
              Math.hypot(b.x - r.x, b.z - r.z) < 1.5
            ) {
              r.attackCooldown = 1.6;
              damageSquadBot(b, Math.max(4, Math.round((isNight ? 12 : 8) * dmgMod)), 'Roaming Zombie');
              break;
            }
          }
        }
      } else if (r.kind === 'feral_runner') {
        const detectRange = (isNight ? 23 : 16) + outageAggroBoost;
        if (!roamerLure && sameFloorAsPlayer && distToPlayer < detectRange) {
          r.threat = Math.min(140, r.threat + dt * 32);
        } else {
          r.threat = Math.max(0, r.threat - dt * 9);
        }

        const chasing = !roamerLure && sameFloorAsPlayer && r.threat > 8;
        if (chasing) aggroCount++;
        r.isSprinting = (chasing || !!roamerLure) && r.slowTimer <= 0;
        const speed = (roamerLure ? 4.4 : chasing ? (isNight ? 5.1 : 4.55) : 2.35) * moveMod;

        let tx = r.wanderTargetX;
        let tz = r.wanderTargetZ;
        if (roamerLure) {
          tx = roamerLure.x;
          tz = roamerLure.z;
        } else if (chasing) {
          tx = px;
          tz = pz;
        } else {
          r.wanderTimer -= dt;
          if (r.wanderTimer <= 0 || Math.hypot(tx - r.x, tz - r.z) < 1.3) {
            const [wx, wz] = pickPatrolWalkwayPoint(r.floor, r.x, r.z, 15);
            r.wanderTargetX = wx;
            r.wanderTargetZ = wz;
            r.wanderTimer = 3.0 + Math.random() * 2.2;
          }
        }

        if (chasing && distToPlayer < 1.5) {
          r.isMoving = false;
          r.rotY = Math.atan2(-(px - r.x), -(pz - r.z));
          if (r.attackCooldown <= 0) {
            r.attackCooldown = 1.05;
            r.attackAnim = 1.0;
            store.damagePlayer(
              Math.max(5, Math.round((isNight ? 13 : 10) * dmgMod)),
              'Feral Sprinter',
              computeDamageDirection(r.x, r.z)
            );
            playPlayerHurt();
            triggerCameraShake(0.5);
          }
        } else {
          stepRoamerAlongWaypoints(r, tx, tz, speed, 0.46, floorColliders);
        }

        if (!roamerLure && r.attackCooldown <= 0) {
          for (const b of squadRef.current) {
            if (
              b.status === 'alive' &&
              Math.abs(b.y - r.y) < 3.5 &&
              Math.hypot(b.x - r.x, b.z - r.z) < 1.5
            ) {
              r.attackCooldown = 1.15;
              r.attackAnim = 1.0;
              damageSquadBot(b, Math.max(5, Math.round((isNight ? 12 : 9) * dmgMod)), 'Feral Sprinter');
              break;
            }
          }
        }
      } else if (r.kind === 'infected_brute') {
        const detectRange = (isNight ? 21 : 14.5) + outageAggroBoost;
        if (!roamerLure && sameFloorAsPlayer && distToPlayer < detectRange) {
          r.threat = Math.min(150, r.threat + dt * 24);
        } else {
          r.threat = Math.max(0, r.threat - dt * 8);
        }

        const chasing = !roamerLure && sameFloorAsPlayer && r.threat > 10;
        if (chasing) aggroCount++;
        r.isSprinting = false;
        const speed = (roamerLure ? 2.4 : chasing ? (isNight ? 2.85 : 2.35) : 1.3) * moveMod;

        let tx = r.wanderTargetX;
        let tz = r.wanderTargetZ;
        if (roamerLure) {
          tx = roamerLure.x;
          tz = roamerLure.z;
        } else if (chasing) {
          tx = px;
          tz = pz;
        } else {
          r.wanderTimer -= dt;
          if (r.wanderTimer <= 0 || Math.hypot(tx - r.x, tz - r.z) < 1.5) {
            const [wx, wz] = pickPatrolWalkwayPoint(r.floor, r.x, r.z, 13);
            r.wanderTargetX = wx;
            r.wanderTargetZ = wz;
            r.wanderTimer = 4.2 + Math.random() * 2.5;
          }
        }

        if (chasing && distToPlayer < 1.95) {
          r.isMoving = false;
          r.rotY = Math.atan2(-(px - r.x), -(pz - r.z));
          if (r.attackCooldown <= 0) {
            r.attackCooldown = 1.75;
            r.attackAnim = 1.0;
            store.damagePlayer(
              Math.max(8, Math.round((isNight ? 22 : 17) * dmgMod)),
              'Atrium Brute',
              computeDamageDirection(r.x, r.z)
            );
            playPlayerHurt();
            triggerCameraShake(0.8);
          }
        } else {
          stepRoamerAlongWaypoints(r, tx, tz, speed, 0.64, floorColliders);
        }

        if (!roamerLure && r.attackCooldown <= 0) {
          for (const b of squadRef.current) {
            if (
              b.status === 'alive' &&
              Math.abs(b.y - r.y) < 3.5 &&
              Math.hypot(b.x - r.x, b.z - r.z) < 1.9
            ) {
              r.attackCooldown = 1.85;
              r.attackAnim = 1.0;
              damageSquadBot(b, Math.max(7, Math.round((isNight ? 20 : 15) * dmgMod)), 'Atrium Brute');
              break;
            }
          }
        }
      } else if (r.kind === 'mall_raider') {
        const detectRange = (isNight ? 22 : 16.5) + outageAggroBoost;
        if (sameFloorAsPlayer && distToPlayer < detectRange) {
          r.threat = Math.min(130, r.threat + dt * 28);
        } else {
          r.threat = Math.max(0, r.threat - dt * 9);
        }

        const engaging = sameFloorAsPlayer && (r.threat > 10 || distToPlayer < 12.5);
        if (engaging) {
          aggroCount++;
          const dx = px - r.x;
          const dz = pz - r.z;
          const d = Math.max(0.01, Math.hypot(dx, dz));

          if (r.hostileWeapon === 'pistol_9mm') {
            if (d > 11.0) {
              stepRoamerAlongWaypoints(r, px, pz, 3.7 * moveMod, 0.5, floorColliders);
              r.isSprinting = false;
            } else if (d < 4.2) {
              stepRoamerAlongWaypoints(r, px, pz, 2.4 * moveMod, 0.5, floorColliders, true, px, pz);
              r.isSprinting = false;
            } else {
              r.isMoving = false;
              r.isSprinting = false;
            }
            r.rotY = Math.atan2(-dx, -dz);

            if (d <= 16.5 && r.attackCooldown <= 0) {
              const dy = py + 1.25 - (r.y + 1.35);
              const d3 = Math.max(0.01, Math.hypot(dx, dy, dz));
              const blocked = raycastStaticColliders(
                r.x,
                r.y + 1.35,
                r.z,
                dx / d3,
                dy / d3,
                dz / d3,
                d3 - 0.5
              );
              if (blocked === null) {
                r.attackCooldown = 1.55;
                r.muzzleFlashTimer = 0.09;
                playGunshot('pistol_9mm');
                pushTracer([r.x, r.y + 1.35, r.z], [px, py + 1.25, pz], '#F87171');
                store.damagePlayer(
                  Math.max(4, Math.round(8 * dmgMod)),
                  'Mall Raider (9mm)',
                  computeDamageDirection(r.x, r.z)
                );
                playPlayerHurt();
                triggerCameraShake(0.36);
              }
            }
          } else {
            if (d > 1.7) {
              stepRoamerAlongWaypoints(r, px, pz, 4.4 * moveMod, 0.5, floorColliders);
              r.isSprinting = r.slowTimer <= 0;
            } else {
              r.isMoving = false;
              r.isSprinting = false;
              r.rotY = Math.atan2(-dx, -dz);
              if (r.attackCooldown <= 0) {
                r.attackCooldown = 1.25;
                r.attackAnim = 1.0;
                playMeleeSwing('Light');
                store.damagePlayer(
                  Math.max(5, Math.round(10 * dmgMod)),
                  'Mall Raider (Crowbar)',
                  computeDamageDirection(r.x, r.z)
                );
                playPlayerHurt();
                triggerCameraShake(0.45);
              }
            }
          }
        } else {
          r.isSprinting = false;
          r.wanderTimer -= dt;
          if (r.wanderTimer <= 0 || Math.hypot(r.wanderTargetX - r.x, r.wanderTargetZ - r.z) < 1.4) {
            const [wx, wz] = pickPatrolWalkwayPoint(r.floor, r.x, r.z, 14);
            r.wanderTargetX = wx;
            r.wanderTargetZ = wz;
            r.wanderTimer = 3.5 + Math.random() * 2.5;
          }
          stepRoamerAlongWaypoints(r, r.wanderTargetX, r.wanderTargetZ, 2.25 * moveMod, 0.5, floorColliders);
        }

        if (r.attackCooldown <= 0) {
          for (const b of squadRef.current) {
            if (
              b.status === 'alive' &&
              Math.abs(b.y - r.y) < 3.5 &&
              Math.hypot(b.x - r.x, b.z - r.z) < 1.75
            ) {
              r.attackCooldown = 1.4;
              r.attackAnim = 1.0;
              damageSquadBot(b, Math.max(4, Math.round(9 * dmgMod)), 'Mall Raider');
              break;
            }
          }
        }
      } else if (isSurvivorEntity(r)) {
        if (activeDialogId === r.id) {
          r.isMoving = false;
          r.isSprinting = false;
          r.hesitationTimer = 2.0;
          r.rotY = Math.atan2(-(px - r.x), -(pz - r.z));
          continue;
        }

        if (r.disposition === 'hostile') {
          if (!sameFloorAsPlayer) {
            r.isMoving = false;
            r.isSprinting = false;
            continue;
          }
          aggroCount++;
          if (r.hesitationTimer > 0) {
            r.isMoving = false;
            r.isSprinting = false;
            r.rotY = Math.atan2(-(px - r.x), -(pz - r.z));
            continue;
          }

          const dx = px - r.x;
          const dz = pz - r.z;
          const d = Math.max(0.01, Math.hypot(dx, dz));

          if (r.hostileWeapon === 'pistol_9mm') {
            if (d > 10.5) {
              stepRoamerAlongWaypoints(r, px, pz, 3.8, 0.5, floorColliders);
              r.isSprinting = false;
            } else if (d < 4.0) {
              stepRoamerAlongWaypoints(r, px, pz, 2.4, 0.5, floorColliders, true, px, pz);
              r.isSprinting = false;
            } else {
              r.isMoving = false;
              r.isSprinting = false;
            }
            r.rotY = Math.atan2(-dx, -dz);

            if (d <= 16.5 && r.attackCooldown <= 0) {
              const dy = py + 1.25 - (r.y + 1.35);
              const d3 = Math.max(0.01, Math.hypot(dx, dy, dz));
              const blocked = raycastStaticColliders(
                r.x,
                r.y + 1.35,
                r.z,
                dx / d3,
                dy / d3,
                dz / d3,
                d3 - 0.5
              );
              if (blocked === null) {
                r.attackCooldown = 1.5;
                r.muzzleFlashTimer = 0.09;
                playGunshot('pistol_9mm');
                pushTracer([r.x, r.y + 1.35, r.z], [px, py + 1.25, pz], '#F87171');
                store.damagePlayer(8, `Hostile ${r.name} (9mm)`, computeDamageDirection(r.x, r.z));
                playPlayerHurt();
              }
            }
          } else {
            if (d > 1.7) {
              stepRoamerAlongWaypoints(r, px, pz, 4.7, 0.5, floorColliders);
              r.isSprinting = true;
            } else {
              r.isMoving = false;
              r.isSprinting = false;
              r.rotY = Math.atan2(-dx, -dz);
              if (r.attackCooldown <= 0) {
                r.attackCooldown = 1.25;
                r.attackAnim = 1.0;
                playMeleeSwing('Light');
                store.damagePlayer(
                  10,
                  `Hostile ${r.name} (Crowbar)`,
                  computeDamageDirection(r.x, r.z)
                );
                playPlayerHurt();
              }
            }
          }
        } else if (r.disposition === 'friendly') {
          r.isSprinting = false;
          if (sameFloorAsPlayer && distToPlayer < 7.5 && playerInAtrium) {
            r.isMoving = false;
            r.isWaving = true;
            r.rotY = Math.atan2(-(px - r.x), -(pz - r.z));
            if (distToPlayer < 4.5 && r.giftCooldown <= 0) {
              r.giftCooldown = 55;
              const addedAmmo = store.addLooseAmmo(8);
              store.addConsumables(1, 0);
              playLootChime();
              store.showToast(
                addedAmmo
                  ? `${r.name} waved & tossed you +8 Ammo and +1 Food! Press [T] to trade/recruit.`
                  : `${r.name} waved & tossed you +1 Food! Press [T] to trade/recruit.`,
                'heal'
              );
            }
          } else {
            r.isWaving = false;
            r.wanderTimer -= dt;
            if (r.wanderTimer <= 0 || Math.hypot(r.wanderTargetX - r.x, r.wanderTargetZ - r.z) < 1.3) {
              const [wx, wz] = pickPatrolWalkwayPoint(r.floor, r.x, r.z, 12);
              r.wanderTargetX = wx;
              r.wanderTargetZ = wz;
              r.wanderTimer = 4.5 + Math.random() * 3;
            }
            stepRoamerAlongWaypoints(r, r.wanderTargetX, r.wanderTargetZ, 2.1, 0.5, floorColliders);
          }
        } else {
          if (r.hesitationTimer > 0) {
            r.isMoving = false;
            r.isSprinting = false;
            r.rotY = Math.atan2(-(px - r.x), -(pz - r.z));
            continue;
          }

          if ((r.stolenItem || r.fleeTimer > 0) && sameFloorAsPlayer) {
            const prevX = r.x;
            const prevZ = r.z;
            // Smart waypoint-chain fleeing along connected walkway/doorway nodes farthest from player
            stepRoamerAlongWaypoints(r, px, pz, 5.4, 0.5, floorColliders, true, px, pz);
            r.isSprinting = true;
            aggroCount++;

            // Only trigger 75% cornered fight-back if genuinely blocked by player/allies or unable to advance
            const stepDist = Math.hypot(r.x - prevX, r.z - prevZ);
            const newDist = Math.hypot(px - r.x, pz - r.z);
            let blockedByTeam = newDist < 2.4;
            if (!blockedByTeam && newDist < 6.5) {
              const activeWp = r.navPath[r.navIndex];
              if (activeWp) {
                const wdx = activeWp.x - r.x;
                const wdz = activeWp.z - r.z;
                const wd = Math.max(0.01, Math.hypot(wdx, wdz));
                const fvx = wdx / wd;
                const fvz = wdz / wd;
                // Check if player or any alive squadmate blocks the Thief's escape corridor
                const pDot = ((px - r.x) * fvx + (pz - r.z) * fvz);
                if (pDot > 0 && newDist < 3.6) blockedByTeam = true;
                if (!blockedByTeam) {
                  for (let bi = 0; bi < squadRef.current.length; bi++) {
                    const b = squadRef.current[bi];
                    if (b.status !== 'alive' || Math.abs(b.y - r.y) >= 3.5) continue;
                    const bd = Math.hypot(b.x - r.x, b.z - r.z);
                    if (bd < 2.2) {
                      blockedByTeam = true;
                      break;
                    }
                  }
                }
              }
            }
            const stalledOnRoute = stepDist < 1.2 * dt || (newDist < 5.2 && newDist <= r.lastEscapeDist + 0.03);
            if (newDist < 5.5 && (blockedByTeam || stalledOnRoute)) {
              r.corneredTimer += dt;
              if (r.corneredTimer >= 1.5) maybeTriggerFightBack(r, 'cornered');
            } else {
              r.corneredTimer = Math.max(0, r.corneredTimer - dt * 1.5);
            }
            r.lastEscapeDist = newDist;
          } else if (
            sameFloorAsPlayer &&
            distToPlayer < (isNight ? 15 : 11) &&
            playerInAtrium &&
            r.attackCooldown <= 0
          ) {
            aggroCount++;
            stepRoamerAlongWaypoints(r, px, pz, 5.4, 0.5, floorColliders);
            r.isSprinting = true;
            const d = Math.hypot(px - r.x, pz - r.z);

            if (d < 1.55) {
              const stolen = store.stealPlayerItem();
              if (stolen) {
                r.stolenItem = stolen;
                r.fleeTimer = 14;
                r.lastEscapeDist = d;
                r.navRecomputeTimer = 0;
                store.showToast(
                  `${r.name} (Thief) stole ${stolen.label}! Chase them or press [T] to pacify!`,
                  'warn'
                );
              } else {
                store.damagePlayer(6, `${r.name} (Thief)`, computeDamageDirection(r.x, r.z));
                r.fleeTimer = 8;
                r.lastEscapeDist = d;
                r.navRecomputeTimer = 0;
              }
              r.attackCooldown = 12;
              playPlayerHurt();
            }
          } else {
            if (sameFloorAsPlayer && distToPlayer < 2.6) {
              r.threatExposureTimer += dt;
              if (r.threatExposureTimer >= 2.5) maybeTriggerFightBack(r, 'crowded');
            } else {
              r.threatExposureTimer = Math.max(0, r.threatExposureTimer - dt);
            }

            r.isSprinting = false;
            r.wanderTimer -= dt;
            if (r.wanderTimer <= 0 || Math.hypot(r.wanderTargetX - r.x, r.wanderTargetZ - r.z) < 1.3) {
              const [wx, wz] = pickPatrolWalkwayPoint(r.floor, r.x, r.z, 12);
              r.wanderTargetX = wx;
              r.wanderTargetZ = wz;
              r.wanderTimer = 4.0 + Math.random() * 2.5;
            }
            stepRoamerAlongWaypoints(r, r.wanderTargetX, r.wanderTargetZ, 2.3, 0.5, floorColliders);
          }
        }
      }
    }

    // 8. AUTONOMOUS 4-PLAYER QUAD + UNLIMITED RECRUITS SIMULATION (3-Floor World-Space, Zero Tether!)
    const aiMode = store.aiMode;
    const squadCmd = store.squadCommand;
    const hungerMult = store.hasActiveTeamArchetype('quartermaster') ? 0.75 : 1.0;

    // Determine who should be rescued right now (zero-allocation scratch arrays)
    _downedIds.length = 0;
    _downedX.length = 0;
    _downedZ.length = 0;
    if (store.playerDowned) {
      _downedIds.push('player');
      _downedX.push(px);
      _downedZ.push(pz);
    }
    for (let i = 0; i < squadRef.current.length; i++) {
      const b = squadRef.current[i];
      if (b.isCore && b.status === 'downed') {
        _downedIds.push(b.id);
        _downedX.push(b.x);
        _downedZ.push(b.z);
      }
    }

    // Assign at most 1 dedicated rescuer per downed core member (Medic first, then Heavy, then closest alive Core bot)
    _rescueTgtIds.length = 0;
    _rescueBotIds.length = 0;
    const allowAutoRescue = aiMode === 'smart' || squadCmd === 'hold_rescue';
    if (allowAutoRescue && _downedIds.length > 0) {
      for (let ti = 0; ti < _downedIds.length; ti++) {
        const dtgtId = _downedIds[ti];
        const dtgtX = _downedX[ti];
        const dtgtZ = _downedZ[ti];
        const dtgtFloor: FloorNumber =
          dtgtId === 'player'
            ? playerFloor
            : (squadRef.current.find((s) => s.id === dtgtId)?.floor ?? 1);
        let bestRescuer: SquadBotEntity | null = null;
        let bestScore = Infinity;
        for (let ci = 0; ci < squadRef.current.length; ci++) {
          const cand = squadRef.current[ci];
          if (cand.status !== 'alive' || !cand.isCore) continue;
          let alreadyAssigned = false;
          for (let ri = 0; ri < _rescueBotIds.length; ri++) {
            if (_rescueBotIds[ri] === cand.id) {
              alreadyAssigned = true;
              break;
            }
          }
          if (alreadyAssigned) continue;
          const dist = Math.hypot(cand.x - dtgtX, cand.z - dtgtZ);
          const floorPenalty = Math.abs(cand.floor - dtgtFloor) * 14;
          const prioBonus =
            cand.archetypeId === 'medic' ? -25 : cand.archetypeId === 'heavy' ? -12 : 0;
          const score = dist + floorPenalty + prioBonus;
          if (score < bestScore) {
            bestScore = score;
            bestRescuer = cand;
          }
        }
        if (bestRescuer) {
          _rescueTgtIds.push(dtgtId);
          _rescueBotIds.push(bestRescuer.id);
        }
      }
    }

    // Track whether any AI bot is actively dragging/reviving the player this frame
    let playerDraggedByThisFrame: string | null = null;
    let playerReviveProgThisFrame = 0;

    // Medic passive aura check (from player or any alive Core Medic)
    const playerIsMedic = store.selectedArchetype === 'medic' && !store.playerDowned;

    for (let botIdx = 0; botIdx < squadRef.current.length; botIdx++) {
      const b = squadRef.current[botIdx];
      if (b.status === 'dead') continue;
      // Round-robin 4-frame stagger for heavy scans (15 Hz decision cadence, 60 Hz smooth steering)
      const runHeavyDecision = ((frameCountRef.current + botIdx) & 3) === 0;
      if (b.hitFlashTimer > 0) b.hitFlashTimer = Math.max(0, b.hitFlashTimer - dt);
      if (b.attackCooldown > 0) b.attackCooldown = Math.max(0, b.attackCooldown - dt);
      if (b.attackAnim > 0) b.attackAnim = Math.max(0, b.attackAnim - dt * 2.8);
      if (b.muzzleFlashTimer > 0) b.muzzleFlashTimer = Math.max(0, b.muzzleFlashTimer - dt);
      if (b.tauntTimer > 0) b.tauntTimer = Math.max(0, b.tauntTimer - dt);

      const botArch = b.archetypeId ? ARCHETYPES[b.archetypeId] : null;
      const distToPlayer = Math.hypot(b.x - px, b.z - pz);
      const sameFloorAsPlayer = Math.abs(b.y - py) < 3.5;

      // DOWNED CORE BOT LOGIC
      if (b.status === 'downed') {
        b.aiState = 'DOWNED';
        b.isMoving = false;
        b.medicAuraActive = false;
        b.bleedoutTime = Math.max(0, b.bleedoutTime - dt);

        if (b.bleedoutTime <= 0) {
          b.status = 'dead';
          b.isBeingDragged = false;
          b.draggedByBotId = null;
          b.isReviving = false;
          b.reviveChannelTimer = 0;
          if (playerDraggingAllyIdRef.current === b.id) playerDraggingAllyIdRef.current = null;
          store.showToast(`${b.name} bled out! Use Test: Down Ally to respawn Core allies.`, 'warn');
          continue;
        }

        // SAFEGUARD #3: Player dragging downed ally smoothly interpolates y along escalator ramps
        if (playerDraggingAllyIdRef.current === b.id && !store.playerDowned) {
          const behindX = px + Math.sin(playerYaw.current) * 1.45;
          const behindZ = pz + Math.cos(playerYaw.current) * 1.45;
          const lerpF = 1 - Math.exp(-10 * dt);
          const nextDragX = b.x + (behindX - b.x) * lerpF;
          const nextDragZ = b.z + (behindZ - b.z) * lerpF;
          const refY = Math.abs(py - b.y) < 2.2 ? Math.max(b.y, py - 0.6) : py;
          const res = resolveCircleAABBOnFloor(nextDragX, nextDragZ, refY, 0.48);
          b.x = res.x;
          b.z = res.z;
          const targetDragY = getWalkableFloorHeight(b.x, b.z, refY, 1.8);
          b.y = THREE.MathUtils.damp(b.y, targetDragY, 14, dt);
          b.floor = getFloorFromY(b.y);
          b.rotY = playerYaw.current;
        }

        // Player channeling [E] revive on this downed ally
        if (b.isReviving) {
          if (
            distToPlayer > 3.3 ||
            !sameFloorAsPlayer ||
            uiBlocked ||
            store.playerDowned ||
            b.isBeingDragged ||
            store.reviveKitCount <= 0
          ) {
            b.isReviving = false;
            b.reviveChannelTimer = 0;
            store.showToast('Revive cancelled (no Revive Kit spent).', 'info');
          } else {
            b.reviveChannelTimer += dt;
            if (b.reviveChannelTimer >= arch.reviveDuration) {
              if (store.consumeReviveKit()) {
                b.status = 'alive';
                b.aiState = 'FOLLOW';
                b.hp = Math.round(b.maxHp * arch.reviveHpRatio);
                b.bleedoutTime = BLEEDOUT_DURATION_SECONDS;
                b.isBeingDragged = false;
                b.draggedByBotId = null;
                b.isReviving = false;
                b.reviveChannelTimer = 0;
                playReviveComplete();
                store.showToast(
                  `Revived ${b.name} at ${Math.round(arch.reviveHpRatio * 100)}% HP!`,
                  'heal'
                );
              } else {
                b.isReviving = false;
                b.reviveChannelTimer = 0;
              }
            }
          }
        }
        continue;
      }

      // ALIVE BOT HUNGER & PASSIVE HEALING
      b.hunger = Math.max(10, b.hunger - dt * store.timeScale * 0.045 * hungerMult);

      // Medic passive heal aura (same floor only!)
      let beingMedicHealed = false;
      if (playerIsMedic && sameFloorAsPlayer && distToPlayer <= 8.5 && b.hp < b.maxHp) {
        b.hp = Math.min(b.maxHp, b.hp + 2.8 * dt);
        beingMedicHealed = true;
      }
      if (b.archetypeId === 'medic') {
        if (!store.playerDowned && sameFloorAsPlayer && distToPlayer <= 8.5 && store.hp < store.maxHp) {
          store.healPlayer(2.6 * dt);
        }
        for (const other of squadRef.current) {
          if (
            other.id !== b.id &&
            other.status === 'alive' &&
            other.hp < other.maxHp &&
            Math.abs(other.y - b.y) < 3.5
          ) {
            if (Math.hypot(other.x - b.x, other.z - b.z) <= 8.5) {
              other.hp = Math.min(other.maxHp, other.hp + 2.6 * dt);
            }
          }
        }
      }
      b.medicAuraActive = beingMedicHealed || b.archetypeId === 'medic';

      // Recruit Passive Perks (Forager & Field Nurse timers)
      if (!b.isCore && b.recruitPerk) {
        b.perkTimer -= dt;
        if (b.perkTimer <= 0) {
          if (b.recruitPerk === 'forager') {
            b.perkTimer = 22;
            if (Math.random() < 0.5) {
              store.addConsumables(1, 0);
              store.showToast(`${b.name} (Forager) scavenged +1 Food Ration for the team!`, 'loot');
            } else {
              const added = store.addLooseAmmo(8);
              if (!added) store.addConsumables(1, 0);
              store.showToast(
                added
                  ? `${b.name} (Forager) found +8 loose ammo for your weapon!`
                  : `${b.name} (Forager) found +1 Snack!`,
                'loot'
              );
            }
          } else if (b.recruitPerk === 'field_nurse') {
            b.perkTimer = 18;
            if (!store.playerDowned && store.hp < store.maxHp - 10) {
              store.healPlayer(22);
              store.showToast(`${b.name} (Field Nurse) patched you up (+22 HP)!`, 'heal');
            } else {
              const injuredAlly = squadRef.current.find(
                (o) => o.status === 'alive' && o.hp < o.maxHp - 10
              );
              if (injuredAlly) {
                injuredAlly.hp = Math.min(injuredAlly.maxHp, injuredAlly.hp + 26);
                store.showToast(`${b.name} (Field Nurse) bandaged ${injuredAlly.name}!`, 'heal');
              } else {
                store.addConsumables(0, 1);
                store.showToast(`${b.name} (Field Nurse) tossed you +1 Bandage!`, 'heal');
              }
            }
          }
        }
      }

      // Reload & Dry-Fire Backup Crowbar Melee Fallback
      const wDef = WEAPONS[b.weapon.id];
      if (wDef.kind === 'ranged') {
        if (b.reloadTimer > 0) {
          b.reloadTimer = Math.max(0, b.reloadTimer - dt);
          if (b.reloadTimer <= 0 && b.weapon.reserve > 0) {
            const need = wDef.magSize - b.weapon.ammo;
            const take = Math.min(need, b.weapon.reserve);
            b.weapon = {
              ...b.weapon,
              ammo: b.weapon.ammo + take,
              reserve: b.weapon.reserve - take,
            };
          }
        }
        if (b.weapon.ammo <= 0 && b.weapon.reserve > 0 && b.reloadTimer <= 0) {
          const reloadMult = botArch?.reloadSpeedMult ?? 1.0;
          b.reloadTimer = wDef.reloadTime / reloadMult;
        }
        b.usingBackupMelee = b.weapon.ammo <= 0 && b.weapon.reserve <= 0;
      } else {
        b.usingBackupMelee = false;
      }

      // Freeze slightly when player opens [T] Gear Menu on this specific ally
      if (store.activeAllyDialogId === b.id) {
        b.isMoving = false;
        b.rotY = Math.atan2(-(px - b.x), -(pz - b.z));
        continue;
      }

      // Check if assigned to DRAG_RESCUE a downed Core ally or Player (zero-alloc lookup)
      let assignedRescueTargetId: string | null = null;
      for (let ri = 0; ri < _rescueBotIds.length; ri++) {
        if (_rescueBotIds[ri] === b.id) {
          assignedRescueTargetId = _rescueTgtIds[ri];
          break;
        }
      }

      // Calculate effective movement speed for this bot
      const effectiveSpeedMult = botArch
        ? getEffectiveWeaponMoveSpeed(wDef.moveSpeedMult, botArch) * botArch.sprintSpeedMult
        : wDef.moveSpeedMult;
      const moveSpeed = 5.6 * effectiveSpeedMult;

      // Multi-floor escalator + per-floor A* waypoint steering with 0.75s/<0.25m stuck recovery
      const steerToward = (
        gx: number,
        gz: number,
        targetFloor: FloorNumber,
        spd: number,
        stopRadius: number,
        directOverride = false
      ): boolean => {
        const onSlopedRamp = Math.abs(b.y - FLOOR_Y[b.floor]) > 0.35;
        let goalX = gx;
        let goalZ = gz;
        let effStop = stopRadius;
        let forceDirect = directOverride || onSlopedRamp;

        if (b.floor !== targetFloor) {
          const [wx, wz] = getEscalatorWaypoint(b.x, b.z, b.floor, targetFloor);
          goalX = wx;
          goalZ = wz;
          effStop = 0.2;
          // On a flat floor inside a store, route via Doorway -> Walkway -> Escalator entrance first
          if (onSlopedRamp) forceDirect = true;
        }

        const totalDist = Math.hypot(goalX - b.x, goalZ - b.z);
        if (totalDist <= effStop) {
          b.isMoving = false;
          b.stuckTimer = 0;
          b.stuckAnchorX = b.x;
          b.stuckAnchorZ = b.z;
          return false;
        }

        // 1. Active perpendicular sidestep recovery
        if (b.sidestepTimer > 0 && !onSlopedRamp) {
          b.sidestepTimer = Math.max(0, b.sidestepTimer - dt);
          const res = resolveCircleAABBOnFloor(
            b.x + b.sidestepX * spd * 0.9 * dt,
            b.z + b.sidestepZ * spd * 0.9 * dt,
            b.y,
            0.48
          );
          b.x = res.x;
          b.z = res.z;
          b.y = getWalkableFloorHeight(b.x, b.z, b.y, 1.8);
          b.floor = getFloorFromY(b.y);
          b.rotY = Math.atan2(-b.sidestepX, -b.sidestepZ);
          b.isMoving = true;
          return true;
        }

        // 2. Waypoint-chain routing (Doorway Threshold -> Walkway Loop -> next Doorway)
        let destX = goalX;
        let destZ = goalZ;
        if (!forceDirect) {
          const curStore = getStoreContainingPoint(b.x, b.z, b.floor);
          const goalStore = getStoreContainingPoint(goalX, goalZ, b.floor);
          const clearSameRegion =
            curStore?.id === goalStore?.id &&
            hasClearLine2D(b.x, b.z, goalX, goalZ, b.floor, 0.44);

          if (!clearSameRegion) {
            b.navRecomputeTimer -= dt;
            const goalMoved = Math.hypot(goalX - b.navGoalX, goalZ - b.navGoalZ) > 2.4;
            if (b.navRecomputeTimer <= 0 || b.navIndex >= b.navPath.length || goalMoved) {
              b.navPath = findPathOnFloor(b.floor, b.x, b.z, goalX, goalZ);
              b.navIndex = 0;
              b.navGoalX = goalX;
              b.navGoalZ = goalZ;
              b.navRecomputeTimer = 0.42;
            }
            while (b.navIndex < b.navPath.length - 1) {
              const wp = b.navPath[b.navIndex];
              if (Math.hypot(wp.x - b.x, wp.z - b.z) < 1.15) {
                b.navIndex++;
              } else {
                break;
              }
            }
            const activeWp = b.navPath[b.navIndex];
            if (activeWp) {
              destX = activeWp.x;
              destZ = activeWp.z;
            }
          }
        }

        const dx = destX - b.x;
        const dz = destZ - b.z;
        const d = Math.hypot(dx, dz);
        if (d <= 0.08) {
          b.isMoving = false;
          return false;
        }
        let vx = dx / d;
        let vz = dz / d;

        // Separation steering from other alive squadmates on same elevation
        for (const o of squadRef.current) {
          if (o.id === b.id || o.status !== 'alive' || Math.abs(o.y - b.y) > 2.2) continue;
          const sx = b.x - o.x;
          const sz = b.z - o.z;
          const sd = Math.hypot(sx, sz);
          if (sd > 0.01 && sd < 1.35) {
            const push = (1.35 - sd) / 1.35;
            vx += (sx / sd) * push * 1.4;
            vz += (sz / sd) * push * 1.4;
          }
        }
        // Gentle separation from player when on same elevation and not rescuing player
        if (
          assignedRescueTargetId !== 'player' &&
          Math.abs(py - b.y) < 2.2 &&
          distToPlayer < 1.15 &&
          distToPlayer > 0.01
        ) {
          vx += ((b.x - px) / distToPlayer) * 0.9;
          vz += ((b.z - pz) / distToPlayer) * 0.9;
        }

        const vLen = Math.max(0.01, Math.hypot(vx, vz));
        vx /= vLen;
        vz /= vLen;
        const res = resolveCircleAABBOnFloor(
          b.x + vx * spd * dt,
          b.z + vz * spd * dt,
          b.y,
          0.48
        );
        b.x = res.x;
        b.z = res.z;
        b.y = getWalkableFloorHeight(b.x, b.z, b.y, 1.8);
        b.floor = getFloorFromY(b.y);
        b.rotY = Math.atan2(-vx, -vz);
        b.isMoving = true;

        // 3. Stuck recovery: <0.25m covered over 0.75s -> perpendicular sidestep + re-path to nearest node
        if (!onSlopedRamp) {
          b.stuckTimer += dt;
          if (b.stuckTimer >= 0.75) {
            const moved = Math.hypot(b.x - b.stuckAnchorX, b.z - b.stuckAnchorZ);
            if (moved < 0.25) {
              const leftClear = hasClearLine2D(
                b.x,
                b.z,
                b.x - vz * 1.6,
                b.z + vx * 1.6,
                b.floor,
                0.38
              );
              const sign = leftClear ? 1 : -1;
              b.sidestepX = -vz * sign;
              b.sidestepZ = vx * sign;
              b.sidestepTimer = 0.42;
              const recoverNode = findNearestNavNode(b.floor, b.x, b.z, false);
              b.navPath = [{ x: recoverNode.x, z: recoverNode.z, nodeId: recoverNode.id }];
              b.navIndex = 0;
              b.navRecomputeTimer = 0;
            }
            b.stuckAnchorX = b.x;
            b.stuckAnchorZ = b.z;
            b.stuckTimer = 0;
          }
        }
        return true;
      };

      // STATE 1: DRAG_RESCUE (SMART automatic OR DUMB via [7]) — supports cross-floor escalator routing!
      if (assignedRescueTargetId) {
        b.aiState = 'DRAG_RESCUE';
        if (b.rescueTargetId !== assignedRescueTargetId) {
          b.rescueTargetId = assignedRescueTargetId;
          b.rescueStage = 'approach';
          b.rescueDragTimer = 0;
          b.rescueReviveTimer = 0;
        }

        const isRescuingPlayer = assignedRescueTargetId === 'player';
        const targetBot = isRescuingPlayer
          ? null
          : squadRef.current.find((o) => o.id === assignedRescueTargetId && o.status === 'downed') ??
            null;

        if (!isRescuingPlayer && !targetBot) {
          b.rescueTargetId = null;
          continue;
        }

        const tx = isRescuingPlayer ? px : targetBot!.x;
        const ty = isRescuingPlayer ? py : targetBot!.y;
        const tz = isRescuingPlayer ? pz : targetBot!.z;
        const targetFloor: FloorNumber = isRescuingPlayer ? playerFloor : targetBot!.floor;
        const distToTarget = Math.hypot(tx - b.x, tz - b.z);

        // Find nearest threat on the target's floor
        let threatX = 0;
        let threatZ = 0;
        let nearestThreatDist = 999;
        for (const g of guardiansRef.current) {
          if (!g.alive || Math.abs(g.store.floorY - ty) >= 3.5) continue;
          const gd = Math.hypot(g.x - tx, g.z - tz);
          if (gd < nearestThreatDist) {
            nearestThreatDist = gd;
            threatX = g.x;
            threatZ = g.z;
          }
        }
        for (const r of roamersRef.current) {
          if (
            !r.alive ||
            Math.abs(r.y - ty) >= 3.5 ||
            (isSurvivorEntity(r) && r.disposition !== 'hostile')
          ) {
            continue;
          }
          const rd = Math.hypot(r.x - tx, r.z - tz);
          if (rd < nearestThreatDist) {
            nearestThreatDist = rd;
            threatX = r.x;
            threatZ = r.z;
          }
        }

        if (b.rescueStage === 'approach') {
          if (b.floor !== targetFloor || distToTarget > 1.55) {
            steerToward(tx, tz, targetFloor, moveSpeed * 1.15, 1.4);
          } else {
            b.rescueStage = nearestThreatDist < 8.0 ? 'drag' : 'revive';
            b.rescueDragTimer = 1.65;
            b.rescueReviveTimer = 0;
          }
        } else if (b.rescueStage === 'drag') {
          b.rescueDragTimer -= dt;
          const dragMultBot = botArch?.dragSpeedMult ?? 0.6;
          let safeX = tx - threatX;
          let safeZ = tz - threatZ;
          if (Math.hypot(safeX, safeZ) < 0.1) {
            safeX = -tx;
            safeZ = -tz;
          }
          const sl = Math.max(0.01, Math.hypot(safeX, safeZ));
          const goalX = b.x + (safeX / sl) * 4.5;
          const goalZ = b.z + (safeZ / sl) * 4.5;
          steerToward(goalX, goalZ, b.floor, moveSpeed * dragMultBot, 0.2);

          if (isRescuingPlayer) {
            playerDraggedByThisFrame = b.name;
            const behindX = b.x + Math.sin(b.rotY) * 1.25;
            const behindZ = b.z + Math.cos(b.rotY) * 1.25;
            const res = resolveCircleAABBOnFloor(
              playerPos.current.x + (behindX - playerPos.current.x) * (1 - Math.exp(-10 * dt)),
              playerPos.current.z + (behindZ - playerPos.current.z) * (1 - Math.exp(-10 * dt)),
              playerPos.current.y,
              0.52
            );
            playerPos.current.x = res.x;
            playerPos.current.z = res.z;
            playerPos.current.y = getWalkableFloorHeight(res.x, res.z, b.y, 1.8);
          } else if (targetBot) {
            targetBot.draggedByBotId = b.id;
            const behindX = b.x + Math.sin(b.rotY) * 1.25;
            const behindZ = b.z + Math.cos(b.rotY) * 1.25;
            const res = resolveCircleAABBOnFloor(
              targetBot.x + (behindX - targetBot.x) * (1 - Math.exp(-10 * dt)),
              targetBot.z + (behindZ - targetBot.z) * (1 - Math.exp(-10 * dt)),
              targetBot.y,
              0.48
            );
            targetBot.x = res.x;
            targetBot.z = res.z;
            targetBot.y = getWalkableFloorHeight(res.x, res.z, b.y, 1.8);
            targetBot.floor = getFloorFromY(targetBot.y);
          }

          if (b.rescueDragTimer <= 0 || nearestThreatDist >= 9.0) {
            if (targetBot) targetBot.draggedByBotId = null;
            b.rescueStage = 'revive';
            b.rescueReviveTimer = 0;
          }
        } else if (b.rescueStage === 'revive') {
          b.isMoving = false;
          b.rotY = Math.atan2(-(tx - b.x), -(tz - b.z));
          if (store.reviveKitCount <= 0) {
            b.perkTimer -= dt;
            if (b.perkTimer <= 0) {
              b.perkTimer = 6;
              store.setSquadCallout(
                `${b.name}: Dragged to cover, but we need a Medical/Pharmacy Revive Kit!`
              );
            }
          } else {
            const revDur = botArch?.reviveDuration ?? 4.0;
            const revRatio = botArch?.reviveHpRatio ?? 0.5;
            b.rescueReviveTimer += dt;
            const prog = Math.min(1, b.rescueReviveTimer / revDur);
            if (isRescuingPlayer) {
              playerReviveProgThisFrame = prog;
            } else if (targetBot) {
              targetBot.isReviving = true;
              targetBot.reviveChannelTimer = b.rescueReviveTimer;
            }

            if (b.rescueReviveTimer >= revDur) {
              if (store.consumeReviveKit()) {
                playReviveComplete();
                if (isRescuingPlayer) {
                  store.revivePlayerFromDowned(revRatio, b.name);
                  store.setSquadCallout(`${b.name}: Got you back up! Stay behind cover!`);
                } else if (targetBot) {
                  targetBot.status = 'alive';
                  targetBot.aiState = 'FOLLOW';
                  targetBot.hp = Math.round(targetBot.maxHp * revRatio);
                  targetBot.bleedoutTime = BLEEDOUT_DURATION_SECONDS;
                  targetBot.isReviving = false;
                  targetBot.reviveChannelTimer = 0;
                  targetBot.draggedByBotId = null;
                  store.showToast(`${b.name} revived ${targetBot.name} with a Revive Kit!`, 'heal');
                }
              }
              b.rescueTargetId = null;
              b.rescueReviveTimer = 0;
            }
          }
        }
        continue;
      } else {
        b.rescueTargetId = null;
      }

      // SMART AI AoE Slam Dodge (same-floor guardians only!)
      if (aiMode === 'smart') {
        let dodgeX = 0;
        let dodgeZ = 0;
        for (const g of guardiansRef.current) {
          if (!g.alive || g.aoeTimer <= 0 || Math.abs(g.store.floorY - b.y) >= 3.5) continue;
          const gd = Math.hypot(b.x - g.x, b.z - g.z);
          if (gd < g.aoeRadius + 1.8) {
            const dx = b.x - g.x;
            const dz = b.z - g.z;
            const l = Math.max(0.01, gd);
            dodgeX += dx / l;
            dodgeZ += dz / l;
          }
        }
        if (Math.hypot(dodgeX, dodgeZ) > 0.1) {
          b.aiState = 'ENGAGE_KITE';
          steerToward(b.x + dodgeX * 5, b.z + dodgeZ * 5, b.floor, moveSpeed * 1.15, 0.1, true);
          continue;
        }
      }

      // Autonomous Looting (same floor drops & shelves — scans staggered every 4 frames)
      const wantsLoot =
        squadCmd === 'loot' ||
        (aiMode === 'smart' &&
          (b.archetypeId === 'scavenger' || b.archetypeId === 'quartermaster') &&
          squadCmd !== 'hold_rescue');

      if (wantsLoot) {
        let bestDrop: SupplyDrop | null = null;
        let bestDropIdx = -1;
        let bestDropD = 16;

        if (runHeavyDecision) {
          for (let di = 0; di < dropsRef.current.length; di++) {
            const d = dropsRef.current[di];
            if (Math.abs(d.y - b.y) >= 3.5) continue;
            const dd = Math.hypot(d.x - b.x, d.z - b.z);
            if (dd < bestDropD) {
              bestDropD = dd;
              bestDrop = d;
              bestDropIdx = di;
            }
          }
          b.cachedDropId = bestDrop ? bestDrop.id : null;
        } else if (b.cachedDropId) {
          for (let di = 0; di < dropsRef.current.length; di++) {
            const d = dropsRef.current[di];
            if (d.id === b.cachedDropId && Math.abs(d.y - b.y) < 3.5) {
              bestDrop = d;
              bestDropIdx = di;
              bestDropD = Math.hypot(d.x - b.x, d.z - b.z);
              break;
            }
          }
          if (!bestDrop) b.cachedDropId = null;
        }

        if (bestDrop && bestDropIdx !== -1) {
          b.aiState = 'WANDER_LOOT';
          if (bestDropD > 1.8) {
            steerToward(bestDrop.x, bestDrop.z, b.floor, moveSpeed, 1.5);
            continue;
          } else {
            const collected = dropsRef.current[bestDropIdx];
            b.cachedDropId = null;
            dropsRef.current = dropsRef.current.filter((_, idx) => idx !== bestDropIdx);
            setDrops(dropsRef.current);
            store.addConsumables(
              collected.foodAmount,
              collected.bandageAmount,
              collected.reviveKitAmount ?? 0
            );
            if ((collected.clothAmount ?? 0) > 0 || (collected.scrapAmount ?? 0) > 0) {
              store.addMaterials(collected.clothAmount ?? 0, collected.scrapAmount ?? 0);
            }
            if (collected.ammoAmount > 0) store.addLooseAmmo(collected.ammoAmount);
            if (collected.isFullRefill) store.refillEquippedGuns(0.6);
            playLootChime();
            store.showToast(`${b.name} collected ${collected.label} for the squad!`, 'loot');
            continue;
          }
        }

        // Look for unlooted shelves across the entire floor in [6] LOOT mode (or nearby 28m for Scavengers)
        const floorShelves = SHELVES_BY_FLOOR[b.floor];
        let bestShelf: (typeof floorShelves)[number] | null = null;
        let bestShelfD = squadCmd === 'loot' ? 95 : 28;
        if (runHeavyDecision) {
          let bestSafeScore = Infinity;
          let fallbackShelf: (typeof floorShelves)[number] | null = null;
          let fallbackDist = bestShelfD;
          for (let si = 0; si < floorShelves.length; si++) {
            const sh = floorShelves[si];
            if (sh.lootType === 'bed' || lootedShelvesRef.current[sh.id]) continue;
            const sd = Math.hypot(sh.x - b.x, sh.z - b.z);
            if (sd >= bestShelfD) continue;

            // In SMART mode, strongly prefer cleared/low-risk stores first, while still routing cleanly to any unlooted store
            const gStore = guardiansRef.current.find((g) => g.store.id === sh.storeId);
            const isSafe = !gStore || !gStore.alive || gStore.store.guardianTier <= 2;
            const score = sd + (aiMode === 'smart' && !isSafe ? 26 : 0);
            if (score < bestSafeScore) {
              bestSafeScore = score;
              bestShelf = sh;
            }
            if (sd < fallbackDist) {
              fallbackDist = sd;
              fallbackShelf = sh;
            }
          }
          if (!bestShelf) bestShelf = fallbackShelf;
          if (bestShelf) bestShelfD = Math.hypot(bestShelf.x - b.x, bestShelf.z - b.z);
          b.cachedShelfId = bestShelf ? bestShelf.id : null;
        } else if (b.cachedShelfId && !lootedShelvesRef.current[b.cachedShelfId]) {
          for (let si = 0; si < floorShelves.length; si++) {
            const sh = floorShelves[si];
            if (sh.id === b.cachedShelfId) {
              bestShelf = sh;
              bestShelfD = Math.hypot(sh.x - b.x, sh.z - b.z);
              break;
            }
          }
        } else {
          b.cachedShelfId = null;
        }

        if (bestShelf) {
          b.aiState = 'WANDER_LOOT';
          if (bestShelfD > 2.3) {
            steerToward(bestShelf.x, bestShelf.z, b.floor, moveSpeed, 2.0);
            continue;
          } else {
            b.cachedShelfId = null;
            lootedShelvesRef.current = { ...lootedShelvesRef.current, [bestShelf.id]: true };
            setLootedShelves(lootedShelvesRef.current);
            playLootChime();
            if (bestShelf.lootType === 'weapon' && bestShelf.weaponId) {
              const foundRank = WEAPON_POWER_RANK[bestShelf.weaponId];
              const curRank = WEAPON_POWER_RANK[b.weapon.id];
              if (foundRank > curRank) {
                b.weapon = createWeaponInstance(bestShelf.weaponId);
                b.usingBackupMelee = false;
                store.showToast(
                  `${b.name} scavenged & equipped ${WEAPONS[bestShelf.weaponId].name}!`,
                  'loot'
                );
              } else {
                const res = store.pickupWeapon(bestShelf.weaponId);
                store.showToast(
                  `${b.name} shared ${WEAPONS[bestShelf.weaponId].name}: ${res.message}`,
                  'loot'
                );
              }
            } else {
              const sMult = botArch?.shelfLootMult ?? 1.0;
              const storeMeta = STORE_BY_ID[bestShelf.storeId];
              const isMedical = Boolean(storeMeta?.isMedical);
              const isFoodStore =
                bestShelf.storeId === 'food_court' ||
                bestShelf.storeId === 'f2_cafeteria' ||
                bestShelf.storeId === 'f3_bistro';
              store.addConsumables(
                Math.ceil((isFoodStore ? 2 : 1) * sMult),
                isMedical ? 2 : 1,
                isMedical ? 1 : 0
              );
              store.addLooseAmmo(Math.ceil(10 * sMult));
              store.showToast(
                isMedical
                  ? `${b.name} looted ${storeMeta?.name ?? 'Medical'} (+1 Revive Kit & Bandages)!`
                  : `${b.name} scavenged supplies & ammo for the Quad!`,
                'loot'
              );
            }
            continue;
          }
        }
      }

      // Scan for combat target on same elevation (SAFEGUARD #2: |dy| < 3.5)
      const effectiveIsRanged = wDef.kind === 'ranged' && !b.usingBackupMelee;
      const detectRadius = squadCmd === 'attack' ? 24 : effectiveIsRanged ? 17 : 11.5;
      const useFocusAnchor =
        squadCmd === 'attack' &&
        focusTargetPointRef.current !== null &&
        focusTargetPointRef.current[2] === b.floor;
      const anchorX = useFocusAnchor ? focusTargetPointRef.current![0] : b.x;
      const anchorZ = useFocusAnchor ? focusTargetPointRef.current![1] : b.z;

      let targetGuardian: GuardianEntity | null = null;
      let targetRoamer: RoamerEntity | null = null;

      if (runHeavyDecision) {
        let bestEnemyScore = detectRadius;

        for (let gi = 0; gi < guardiansRef.current.length; gi++) {
          const g = guardiansRef.current[gi];
          if (!g.alive || Math.abs(g.store.floorY - b.y) >= 3.5) continue;
          if (aiMode === 'smart' && g.threat <= 5 && squadCmd !== 'attack') continue;
          const dFromBot = Math.hypot(g.x - b.x, g.z - b.z);
          if (dFromBot >= detectRadius) continue;
          const dFromAnchor = Math.hypot(g.x - anchorX, g.z - anchorZ);
          if (dFromAnchor < bestEnemyScore) {
            bestEnemyScore = dFromAnchor;
            targetGuardian = g;
            targetRoamer = null;
          }
        }

        for (let ri = 0; ri < roamersRef.current.length; ri++) {
          const r = roamersRef.current[ri];
          if (!r.alive || Math.abs(r.y - b.y) >= 3.5) continue;
          if (!isHostileRoamer(r)) continue;
          const dFromBot = Math.hypot(r.x - b.x, r.z - b.z);
          if (dFromBot >= detectRadius) continue;
          const dFromAnchor = Math.hypot(r.x - anchorX, r.z - anchorZ);
          if (dFromAnchor < bestEnemyScore) {
            bestEnemyScore = dFromAnchor;
            targetRoamer = r;
            targetGuardian = null;
          }
        }

        b.cachedTargetGuardianId = targetGuardian ? targetGuardian.store.id : null;
        b.cachedTargetRoamerId = targetRoamer ? targetRoamer.id : null;

        // Refresh Spotter aura cache on same staggered tick (same floor!)
        let spotterFound = false;
        for (let oi = 0; oi < squadRef.current.length; oi++) {
          const o = squadRef.current[oi];
          if (o.status === 'alive' && o.recruitPerk === 'spotter' && Math.abs(o.y - b.y) < 3.5) {
            const dx = o.x - b.x;
            const dz = o.z - b.z;
            if (dx * dx + dz * dz <= 196) {
              spotterFound = true;
              break;
            }
          }
        }
        b.cachedSpotterNear = spotterFound;
      } else {
        if (b.cachedTargetGuardianId) {
          for (let gi = 0; gi < guardiansRef.current.length; gi++) {
            const g = guardiansRef.current[gi];
            if (g.store.id === b.cachedTargetGuardianId) {
              if (
                g.alive &&
                Math.abs(g.store.floorY - b.y) < 3.5 &&
                !(aiMode === 'smart' && g.threat <= 5 && squadCmd !== 'attack') &&
                Math.hypot(g.x - b.x, g.z - b.z) < detectRadius + 2.5
              ) {
                targetGuardian = g;
              } else {
                b.cachedTargetGuardianId = null;
              }
              break;
            }
          }
        } else if (b.cachedTargetRoamerId) {
          for (let ri = 0; ri < roamersRef.current.length; ri++) {
            const r = roamersRef.current[ri];
            if (r.id === b.cachedTargetRoamerId) {
              const stillHostile = r.alive && Math.abs(r.y - b.y) < 3.5 && isHostileRoamer(r);
              if (stillHostile && Math.hypot(r.x - b.x, r.z - b.z) < detectRadius + 2.5) {
                targetRoamer = r;
              } else {
                b.cachedTargetRoamerId = null;
              }
              break;
            }
          }
        }
      }

      // STATE 2: ENGAGE_KITE (Independent melee swings + ranged fire + archetype kiting)
      if (targetGuardian || targetRoamer) {
        b.aiState = 'ENGAGE_KITE';
        const ex = targetGuardian ? targetGuardian.x : targetRoamer!.x;
        const ey = targetGuardian
          ? targetGuardian.store.floorY + 1.15 * targetGuardian.store.guardianScale
          : targetRoamer!.y +
            (targetRoamer!.kind === 'rat'
              ? 0.3
              : targetRoamer!.kind === 'infected_brute'
                ? 1.4
                : 1.15);
        const ez = targetGuardian ? targetGuardian.z : targetRoamer!.z;
        const distToEnemy = Math.hypot(ex - b.x, ez - b.z);

        // SMART Runner periodic AI Taunt to draw heat off teammates!
        if (
          aiMode === 'smart' &&
          b.archetypeId === 'runner' &&
          b.tauntTimer <= 0 &&
          distToEnemy < 14
        ) {
          b.tauntTimer = 11;
          broadcastAggro(b.x, b.y, b.z, 22, 30, 1.8, targetGuardian?.store.id, 'runner');
        }

        const meleeReach = targetGuardian
          ? 1.85 + 0.5 * targetGuardian.store.guardianScale
          : 1.95;
        const preferredDist = effectiveIsRanged
          ? aiMode === 'dumb'
            ? 4.0
            : b.archetypeId === 'marksman'
              ? 12.0
              : b.archetypeId === 'medic'
                ? 9.5
                : 8.0
          : meleeReach * 0.9;

        if (squadCmd !== 'hold_rescue') {
          if (effectiveIsRanged) {
            if (distToEnemy > preferredDist + 1.5) {
              steerToward(ex, ez, b.floor, moveSpeed, preferredDist);
            } else if (aiMode === 'smart' && distToEnemy < preferredDist - 2.6) {
              const awayX = b.x - ex;
              const awayZ = b.z - ez;
              const al = Math.max(0.01, Math.hypot(awayX, awayZ));
              steerToward(
                b.x + (awayX / al) * 4,
                b.z + (awayZ / al) * 4,
                b.floor,
                moveSpeed * 0.9,
                0.2,
                true
              );
            } else {
              b.isMoving = false;
            }
          } else {
            if (distToEnemy > meleeReach) {
              steerToward(ex, ez, b.floor, moveSpeed * 1.05, meleeReach * 0.85);
            } else if (
              aiMode === 'smart' &&
              b.archetypeId === 'runner' &&
              b.attackCooldown > 0.15
            ) {
              const awayX = b.x - ex;
              const awayZ = b.z - ez;
              const al = Math.max(0.01, Math.hypot(awayX, awayZ));
              steerToward(
                b.x + (awayX / al) * 3,
                b.z + (awayZ / al) * 3,
                b.floor,
                moveSpeed,
                0.2,
                true
              );
            } else {
              b.isMoving = false;
            }
          }
        } else {
          b.isMoving = false;
        }

        b.rotY = Math.atan2(-(ex - b.x), -(ez - b.z));

        // Execute Bot Attack!
        if (b.attackCooldown <= 0 && b.reloadTimer <= 0) {
          const spotterNear = b.cachedSpotterNear;
          const diploMult = b.diplomatBuffed ? 1.3 : 1.0;

          if (effectiveIsRanged) {
            const originY = b.y + 1.32;
            const rdx = ex - b.x;
            const rdy = ey - originY;
            const rdz = ez - b.z;
            const dist3D = Math.max(0.01, Math.hypot(rdx, rdy, rdz));
            const blocked = raycastStaticColliders(
              b.x,
              originY,
              b.z,
              rdx / dist3D,
              rdy / dist3D,
              rdz / dist3D,
              Math.max(0.1, dist3D - 0.6)
            );
            if (blocked === null && distToEnemy <= wDef.range) {
              const savedAmmo =
                (botArch?.ammoSaveChance ?? 0) > 0 && Math.random() < (botArch?.ammoSaveChance ?? 0);
              if (!savedAmmo) {
                b.weapon = { ...b.weapon, ammo: Math.max(0, b.weapon.ammo - 1) };
              }
              b.attackCooldown = Math.max(0.28, wDef.cooldown * 1.35);
              b.muzzleFlashTimer = 0.08;
              playGunshot(wDef.id);

              let dmgMult =
                (botArch?.rangedDamageMult ?? 1.0) * diploMult * (spotterNear ? 1.1 : 1.0);
              if (wDef.id === 'ak_rifle') dmgMult *= botArch?.akDamageMult ?? 1.0;
              if (wDef.id === 'suppressed_ar') dmgMult *= botArch?.suppressedArDamageMult ?? 1.0;
              const botDmg = Math.round(wDef.damage * 0.72 * dmgMult);

              pushTracer([b.x, originY, b.z], [ex, ey, ez], b.accentColor);

              if (targetGuardian) {
                damageGuardian(targetGuardian, botDmg, wDef.noiseRadius * 0.6, 0.7, false);
              } else if (targetRoamer) {
                damageRoamer(targetRoamer, botDmg, wDef.noiseRadius * 0.6, 0.7, false);
              }
            }
          } else if (distToEnemy <= meleeReach + 0.45) {
            const activeMeleeDef = b.usingBackupMelee ? WEAPONS.crowbar : wDef;
            const activeMeleeBaseDmg = b.usingBackupMelee
              ? WEAPONS.crowbar.damage
              : getWeaponDamage(b.weapon);
            b.attackCooldown = Math.max(0.45, activeMeleeDef.cooldown * 1.25);
            b.attackAnim = 1.0;
            const brawlerMult = b.recruitPerk === 'brawler' ? 1.25 : 1.0;
            const botDmg = Math.round(
              activeMeleeBaseDmg *
                0.78 *
                (botArch?.meleeDamageMult ?? 1.0) *
                diploMult *
                brawlerMult
            );
            const kb: [number, number] | undefined =
              b.recruitPerk === 'brawler' ? [b.x, b.z] : undefined;

            if (targetGuardian) {
              damageGuardian(targetGuardian, botDmg, activeMeleeDef.noiseRadius * 0.5, 0.7, false, kb);
            } else if (targetRoamer) {
              damageRoamer(targetRoamer, botDmg, activeMeleeDef.noiseRadius * 0.5, 0.7, false, kb);
            }
          }
        }
        continue;
      }

      // STATE 3: HOLD POSITION ([7] when nobody is downed)
      if (squadCmd === 'hold_rescue') {
        b.aiState = 'HOLD';
        steerToward(b.holdX, b.holdZ, b.holdFloor, moveSpeed * 0.85, 0.6);
        continue;
      }

      // STATE 4: ACTIVE ROAMING — DUMB wandering OR SMART [6] LOOT / Patrol walkway roaming!
      if (
        (aiMode === 'dumb' && squadCmd !== 'follow') ||
        (aiMode === 'smart' && squadCmd === 'loot')
      ) {
        b.aiState = 'WANDER_LOOT';
        b.wanderTimer -= dt;
        if (b.wanderTimer <= 0 || Math.hypot(b.wanderX - b.x, b.wanderZ - b.z) < 1.5) {
          if (aiMode === 'dumb') {
            // DUMB bots recklessly wander into random stores on their floor (still via clean doorways!)
            const floorStores = STORES_BY_FLOOR[b.floor];
            const randStore = floorStores[Math.floor(Math.random() * floorStores.length)];
            b.wanderX = randStore.centerX;
            b.wanderZ = randStore.centerZ;
            b.wanderTimer = 5.5 + Math.random() * 4;
          } else {
            // SMART bots actively patrol walkway loop nodes cleanly when floor shelves are cleared
            const [wx, wz] = pickPatrolWalkwayPoint(b.floor, b.x, b.z, 14);
            b.wanderX = wx;
            b.wanderZ = wz;
            b.wanderTimer = 5.0 + Math.random() * 3.5;
          }
        }
        steerToward(b.wanderX, b.wanderZ, b.floor, moveSpeed * 0.92, 1.2);
        continue;
      }

      // STATE 4B: SMART FOCUS ATTACK advance when ordered to [5] Attack a distant point
      if (
        aiMode === 'smart' &&
        squadCmd === 'attack' &&
        focusTargetPointRef.current !== null
      ) {
        const [fx, fz, ff] = focusTargetPointRef.current;
        if (b.floor !== ff || Math.hypot(fx - b.x, fz - b.z) > 4.2) {
          b.aiState = 'ENGAGE_KITE';
          steerToward(fx, fz, ff, moveSpeed * 1.05, 3.6);
          continue;
        }
      }

      // STATE 5: FOLLOW (True 3-Floor World-Space Follow + >22m Anti-Strand Escalator Landing Warp!)
      b.aiState = 'FOLLOW';
      if (b.floor !== playerFloor) {
        if (distToPlayer > 22) {
          // Smooth anti-strand warp to the nearest escalator landing on player's floor
          let bestLandX = px;
          let bestLandZ = pz;
          let bestLandD = Infinity;
          for (let ri = 0; ri < ESCALATOR_RAMPS.length; ri++) {
            const ramp = ESCALATOR_RAMPS[ri];
            if (ramp.fromFloor === playerFloor || ramp.toFloor === playerFloor) {
              const isHigh = ramp.toFloor === playerFloor;
              const rawX = isHigh ? ramp.highX : ramp.lowX;
              const dirAway = Math.sign(rawX - (isHigh ? ramp.lowX : ramp.highX));
              const lx = THREE.MathUtils.clamp(rawX + dirAway * 2.4, -MALL_HALF_W + 2, MALL_HALF_W - 2);
              const lz =
                playerFloor === 3 ? 7.6 : ramp.zCenter;
              const d = Math.hypot(lx - px, lz - pz);
              if (d < bestLandD) {
                bestLandD = d;
                bestLandX = lx;
                bestLandZ = lz;
              }
            }
          }
          b.x = bestLandX + ((botIdx % 3) - 1) * 0.85;
          b.z = bestLandZ;
          b.y = FLOOR_Y[playerFloor];
          b.floor = playerFloor;
          b.navPath = [];
          b.navIndex = 0;
          b.navRecomputeTimer = 0;
          b.stuckTimer = 0;
          b.isMoving = false;
        } else {
          steerToward(px, pz, playerFloor, moveSpeed * 1.25, 2.5);
        }
      } else if (distToPlayer > 2.5) {
        const catchupSpd = distToPlayer > 8.0 ? moveSpeed * 1.25 : moveSpeed;
        steerToward(px, pz, playerFloor, catchupSpd, 2.5);
      } else {
        b.isMoving = false;
      }
    }

    // Capture player rescue drag/progress in refs (synced to Zustand at 8 Hz)
    playerDraggedByRef.current = playerDraggedByThisFrame;
    playerReviveProgRef.current = playerReviveProgThisFrame;

    // 9. Direct 60 FPS transform sync for active Guardians, Roamers, & All Squad Bots
    for (let i = 0; i < guardiansRef.current.length; i++) {
      const g = guardiansRef.current[i];
      if (!g.alive || g.sleeping) continue;
      const grp = guardianGroupRefs.current[g.store.id];
      if (grp) {
        grp.position.set(g.x, g.store.floorY, g.z);
        grp.rotation.y = g.rotY;
      }
    }
    for (let i = 0; i < roamersRef.current.length; i++) {
      const r = roamersRef.current[i];
      if (!r.alive) continue;
      const grp = roamerGroupRefs.current[r.id];
      if (grp) {
        grp.position.set(r.x, r.y, r.z);
        grp.rotation.y = r.rotY;
      }
    }
    for (let i = 0; i < squadRef.current.length; i++) {
      const b = squadRef.current[i];
      if (b.status === 'dead') continue;
      const grp = squadGroupRefs.current[b.id];
      if (grp) {
        grp.position.set(b.x, b.y, b.z);
        grp.rotation.y = b.rotY;
      }
    }

    // Update zero-React-rerender WORLD_TELEMETRY for the 2D Tactical Radar & Full Map
    WORLD_TELEMETRY.playerX = px;
    WORLD_TELEMETRY.playerY = py;
    WORLD_TELEMETRY.playerZ = pz;
    WORLD_TELEMETRY.playerYaw = camYaw.current;
    WORLD_TELEMETRY.playerFloor = playerFloor;
    WORLD_TELEMETRY.floorAlerts[1] = false;
    WORLD_TELEMETRY.floorAlerts[2] = false;
    WORLD_TELEMETRY.floorAlerts[3] = false;

    let botDotCount = 0;
    for (let i = 0; i < squadRef.current.length; i++) {
      const b = squadRef.current[i];
      if (b.status === 'dead') continue;
      const isDown = b.status === 'downed';
      if (b.isCore && isDown) {
        WORLD_TELEMETRY.floorAlerts[b.floor] = true;
      }
      const roleInitial = b.isCore ? getArchetypeInitial(b.archetypeId) : '';
      let dot = WORLD_TELEMETRY.bots[botDotCount];
      if (!dot) {
        dot = {
          id: b.id,
          name: b.name,
          x: b.x,
          z: b.z,
          y: b.y,
          floor: b.floor,
          isCore: b.isCore,
          roleInitial,
          accentColor: b.accentColor,
          downed: isDown,
        };
        WORLD_TELEMETRY.bots.push(dot);
      } else {
        dot.id = b.id;
        dot.name = b.name;
        dot.x = b.x;
        dot.z = b.z;
        dot.y = b.y;
        dot.floor = b.floor;
        dot.isCore = b.isCore;
        dot.roleInitial = roleInitial;
        dot.accentColor = b.accentColor;
        dot.downed = isDown;
      }
      botDotCount++;
    }
    WORLD_TELEMETRY.bots.length = botDotCount;

    // Pooled live threat blips (Guardians + Roaming Zombies / Rats / Hostile Survivors)
    let threatCount = 0;
    for (let i = 0; i < guardiansRef.current.length; i++) {
      const g = guardiansRef.current[i];
      if (!g.alive) continue;
      const alerted = g.threat > 0.15;
      if (alerted) {
        WORLD_TELEMETRY.floorAlerts[g.store.floor] = true;
      }
      let td = WORLD_TELEMETRY.threats[threatCount];
      if (!td) {
        td = {
          x: g.x,
          z: g.z,
          floor: g.store.floor,
          kind: 'guardian',
          alerted,
          tier: g.store.guardianTier,
        };
        WORLD_TELEMETRY.threats.push(td);
      } else {
        td.x = g.x;
        td.z = g.z;
        td.floor = g.store.floor;
        td.kind = 'guardian';
        td.alerted = alerted;
        td.tier = g.store.guardianTier;
      }
      threatCount++;
    }
    for (let i = 0; i < roamersRef.current.length; i++) {
      const r = roamersRef.current[i];
      if (!r.alive || !isHostileRoamer(r)) continue;
      const alerted = r.threat > 0.15;
      if (alerted) {
        WORLD_TELEMETRY.floorAlerts[r.floor] = true;
      }
      const kind =
        r.kind === 'infected_brute'
          ? 'brute'
          : r.kind === 'zombie' || r.kind === 'feral_runner'
            ? 'zombie'
            : r.kind === 'rat'
              ? 'rat'
              : 'hostile';
      const tier = r.kind === 'infected_brute' ? 2 : 1;
      let td = WORLD_TELEMETRY.threats[threatCount];
      if (!td) {
        td = {
          x: r.x,
          z: r.z,
          floor: r.floor,
          kind,
          alerted,
          tier,
        };
        WORLD_TELEMETRY.threats.push(td);
      } else {
        td.x = r.x;
        td.z = r.z;
        td.floor = r.floor;
        td.kind = kind;
        td.alerted = alerted;
        td.tier = tier;
      }
      threatCount++;
    }
    WORLD_TELEMETRY.threats.length = threatCount;

    // Sync active thrown Noisemaker Lures into WORLD_TELEMETRY for Tactical Radar
    let lureDotCount = 0;
    for (let i = 0; i < luresRef.current.length; i++) {
      const l = luresRef.current[i];
      if (l.life <= 0) continue;
      let ld = WORLD_TELEMETRY.activeLures[lureDotCount];
      if (!ld) {
        ld = { x: l.x, z: l.z, floor: l.floor, remaining: l.life };
        WORLD_TELEMETRY.activeLures.push(ld);
      } else {
        ld.x = l.x;
        ld.z = l.z;
        ld.floor = l.floor;
        ld.remaining = l.life;
      }
      lureDotCount++;
    }
    WORLD_TELEMETRY.activeLures.length = lureDotCount;

    // Update unlooted-store lookup map (zero allocation)
    const lootMap = lootedShelvesRef.current;
    for (let i = 0; i < STORES.length; i++) {
      WORLD_TELEMETRY.storeHasUnlooted[STORES[i].id] = false;
    }
    for (let i = 0; i < STORE_SHELVES.length; i++) {
      const sh = STORE_SHELVES[i];
      if (sh.lootType === 'bed') continue;
      if (!lootMap[sh.id]) {
        WORLD_TELEMETRY.storeHasUnlooted[sh.storeId] = true;
      }
    }

    // 9b. Stage 1 (3–10.5m) Floating #F59E0B Amber Diamond 3D Sprites (pure Three.js pool, zero DOM)
    const elapsedT = state.clock.elapsedTime;
    let spriteIdx = 0;
    const placeStage1Sprite = (wx: number, wy: number, wz: number, dist: number) => {
      if (spriteIdx >= STAGE1_SPRITE_POOL_SIZE) return;
      const sp = stage1SpriteRefs.current[spriteIdx];
      if (!sp) return;
      const bob = Math.sin(elapsedT * 3.1 + spriteIdx * 0.9) * 0.1;
      const scale = THREE.MathUtils.clamp(0.42 + (dist - 3) * 0.028, 0.38, 0.62);
      sp.position.set(wx, wy + bob, wz);
      sp.scale.set(scale, scale, 1);
      sp.visible = true;
      spriteIdx++;
    };

    const floorShelvesStage1 = SHELVES_BY_FLOOR[playerFloor];
    for (let i = 0; i < floorShelvesStage1.length && spriteIdx < STAGE1_SPRITE_POOL_SIZE; i++) {
      const sh = floorShelvesStage1[i];
      if (sh.lootType === 'bed' || lootMap[sh.id]) continue;
      const d = Math.hypot(sh.x - px, sh.z - pz);
      if (d >= 3.0 && d <= 10.5) {
        placeStage1Sprite(sh.x, FLOOR_Y[sh.floor] + 2.15, sh.z, d);
      }
    }
    for (let i = 0; i < dropsRef.current.length && spriteIdx < STAGE1_SPRITE_POOL_SIZE; i++) {
      const dr = dropsRef.current[i];
      if (Math.abs(dr.y - py) > 3.0) continue;
      const d = Math.hypot(dr.x - px, dr.z - pz);
      if (d >= 2.8 && d <= 11.0) {
        placeStage1Sprite(dr.x, dr.y + 1.35, dr.z, d);
      }
    }
    for (let i = 0; i < roamersRef.current.length && spriteIdx < STAGE1_SPRITE_POOL_SIZE; i++) {
      const r = roamersRef.current[i];
      if (!r.alive || !isSurvivorEntity(r) || r.floor !== playerFloor) continue;
      const d = Math.hypot(r.x - px, r.z - pz);
      if (d >= 3.0 && d <= 10.5) {
        placeStage1Sprite(r.x, r.y + 2.45, r.z, d);
      }
    }
    for (let i = spriteIdx; i < STAGE1_SPRITE_POOL_SIZE; i++) {
      const sp = stage1SpriteRefs.current[i];
      if (sp && sp.visible) sp.visible = false;
    }

    // 9c. Day 7 Floor 1 Extraction Zone Hold Logic & Pulsing Emerald Pillar Visuals
    if (store.extractionActive) {
      const inZone =
        playerFloor === 1 && !store.playerDowned && Math.hypot(px, pz) <= EXFIL_RADIUS;
      if (inZone) {
        extractionProgressRef.current = Math.min(
          EXTRACTION_HOLD_SECONDS,
          extractionProgressRef.current + dt
        );
        extractionPulseTimerRef.current -= dt;
        if (extractionPulseTimerRef.current <= 0) {
          extractionPulseTimerRef.current = 1.0;
          playExtractionPulse(extractionProgressRef.current / EXTRACTION_HOLD_SECONDS);
        }
        // Alert nearby Floor 1 roamers to converge on the Extraction Zone
        extractionAlertTimerRef.current -= dt;
        if (extractionAlertTimerRef.current <= 0) {
          extractionAlertTimerRef.current = 1.6;
          for (let i = 0; i < roamersRef.current.length; i++) {
            const r = roamersRef.current[i];
            if (!r.alive || r.floor !== 1) continue;
            if (isHostileRoamer(r)) {
              const dEx = Math.hypot(r.x, r.z);
              if (dEx < 44) {
                r.threat = Math.max(r.threat, 45);
                r.wanderTargetX = px;
                r.wanderTargetZ = pz;
                r.wanderTimer = 3.5;
              }
            }
          }
        }
        if (extractionProgressRef.current >= EXTRACTION_HOLD_SECONDS) {
          playExtractionVictory();
          store.completeExtractionVictory();
          return;
        }
      } else {
        // Confirmed Phase 1 behavior: pause and slowly decay progress when stepping outside
        if (extractionProgressRef.current > 0) {
          extractionProgressRef.current = Math.max(0, extractionProgressRef.current - dt * 2.5);
        }
        extractionPulseTimerRef.current = 0.25;
      }

      // Animate Floor 1 Extraction Emerald Pillar & Expanding Ring (zero React state churn)
      const pulse = 0.5 + 0.5 * Math.sin(elapsedT * (inZone ? 6.5 : 3.2));
      const wave = (elapsedT * (inZone ? 0.95 : 0.55)) % 1;
      if (exfilPillarMatRef.current) {
        exfilPillarMatRef.current.opacity = inZone ? 0.22 + pulse * 0.14 : 0.14 + pulse * 0.08;
      }
      if (exfilCoreMatRef.current) {
        exfilCoreMatRef.current.opacity = inZone ? 0.42 + pulse * 0.22 : 0.26 + pulse * 0.12;
      }
      if (exfilDiscMatRef.current) {
        exfilDiscMatRef.current.opacity = inZone ? 0.24 + pulse * 0.1 : 0.1 + pulse * 0.05;
      }
      if (exfilPulseRingRef.current && exfilPulseMatRef.current) {
        const s = 1 + wave * (EXFIL_RADIUS - 0.5);
        exfilPulseRingRef.current.scale.set(s, s, 1);
        exfilPulseMatRef.current.opacity = (1 - wave) * (inZone ? 0.85 : 0.55);
      }

      if (inZone !== store.extractionInside) {
        store.setExtractionState(inZone, extractionProgressRef.current);
      }
    } else {
      extractionProgressRef.current = 0;
    }

    // 9d. Camera-Projected 2D HUD Overlays (Off-Screen Core Ally Arrows + Escalator Distance Tags)
    camera.getWorldDirection(_projCamFwd);
    _projCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    _projCamRight.crossVectors(_projCamFwd, _projCamUp).normalize();

    let offAllyCount = 0;
    for (let i = 0; i < squadRef.current.length; i++) {
      const b = squadRef.current[i];
      if (!b.isCore || b.status === 'dead') continue;
      const isDown = b.status === 'downed';
      const dist = Math.hypot(b.x - px, b.y - py, b.z - pz);

      _projScratch.set(b.x, b.y + 1.55, b.z);
      _projToTarget.copy(_projScratch).sub(camera.position);
      const inFront = _projToTarget.dot(_projCamFwd) > 0.1;

      _projScratch.project(camera);
      let nx = _projScratch.x;
      let ny = _projScratch.y;
      const onScreen = inFront && Math.abs(nx) <= 0.94 && Math.abs(ny) <= 0.88;

      // Show whenever DOWNED, OR whenever off-screen and > 16m away
      if (!isDown && (onScreen || dist <= 16)) continue;

      let screenX: number;
      let screenY: number;
      let angleDeg = 0;
      let isEdgeClamped = false;

      if (onScreen && isDown) {
        // On-screen downed SOS badge floats cleanly above the downed ally
        screenX = (nx * 0.5 + 0.5) * 100;
        screenY = THREE.MathUtils.clamp((-ny * 0.5 + 0.5) * 100 - 4, 12, 86);
        angleDeg = 90;
        isEdgeClamped = false;
      } else {
        // Off-screen (or behind camera): compute screen-space direction vector & clamp to viewport edge
        let dirX: number;
        let dirY: number;
        if (!inFront) {
          dirX = _projToTarget.dot(_projCamRight);
          dirY = -_projToTarget.dot(_projCamUp);
          // Push behind-camera targets toward the bottom/side edge cleanly
          if (Math.hypot(dirX, dirY) < 0.001) {
            dirX = 0;
            dirY = 1;
          }
        } else {
          dirX = nx;
          dirY = -ny;
        }
        const len = Math.max(0.0001, Math.hypot(dirX, dirY));
        const ux = dirX / len;
        const uy = dirY / len;
        // Intersect ray from screen center (50,50) with safe inner box [7..93] x [13..87]
        const halfW = 43;
        const halfH = 37;
        const tx = Math.abs(ux) > 0.0001 ? halfW / Math.abs(ux) : 9999;
        const ty = Math.abs(uy) > 0.0001 ? halfH / Math.abs(uy) : 9999;
        const tEdge = Math.min(tx, ty);
        screenX = 50 + ux * tEdge;
        screenY = 50 + uy * tEdge;
        angleDeg = Math.atan2(uy, ux) * (180 / Math.PI);
        isEdgeClamped = true;
      }

      let marker = WORLD_TELEMETRY.offscreenAllies[offAllyCount];
      if (!marker) {
        marker = {
          id: b.id,
          name: b.name,
          floor: b.floor,
          distance: Math.round(dist),
          accentColor: b.accentColor,
          downed: isDown,
          bleedoutTime: Math.ceil(b.bleedoutTime),
          screenX,
          screenY,
          angleDeg,
          isEdgeClamped,
        };
        WORLD_TELEMETRY.offscreenAllies.push(marker);
      } else {
        marker.id = b.id;
        marker.name = b.name;
        marker.floor = b.floor;
        marker.distance = Math.round(dist);
        marker.accentColor = b.accentColor;
        marker.downed = isDown;
        marker.bleedoutTime = Math.ceil(b.bleedoutTime);
        marker.screenX = screenX;
        marker.screenY = screenY;
        marker.angleDeg = angleDeg;
        marker.isEdgeClamped = isEdgeClamped;
      }
      offAllyCount++;
    }
    WORLD_TELEMETRY.offscreenAllies.length = offAllyCount;

    // Active-Floor Escalator Projected Distance Tags
    let escTagCount = 0;
    for (let i = 0; i < ESCALATOR_RAMPS.length; i++) {
      const ramp = ESCALATOR_RAMPS[i];
      const goesUp = ramp.fromFloor === playerFloor;
      const goesDown = ramp.toFloor === playerFloor;
      if (!goesUp && !goesDown) continue;

      const ex = goesUp ? ramp.lowX : ramp.highX;
      const ey = (goesUp ? ramp.lowY : ramp.highY) + 2.6;
      const ez = ramp.zCenter;
      const dist = Math.hypot(ex - px, ez - pz);
      if (dist < 3.5 || dist > 54) continue;

      _projScratch.set(ex, ey, ez);
      _projToTarget.copy(_projScratch).sub(camera.position);
      if (_projToTarget.dot(_projCamFwd) <= 0.25) continue;
      _projScratch.project(camera);
      if (Math.abs(_projScratch.x) > 0.92 || Math.abs(_projScratch.y) > 0.84) continue;

      const sx = (_projScratch.x * 0.5 + 0.5) * 100;
      const sy = (-_projScratch.y * 0.5 + 0.5) * 100;
      const label = goesUp
        ? `▲ F${ramp.fromFloor}→F${ramp.toFloor}`
        : `▼ F${ramp.toFloor}→F${ramp.fromFloor}`;
      const tagId = `${ramp.id}-${goesUp ? 'up' : 'dn'}`;

      let tag = WORLD_TELEMETRY.escalatorTags[escTagCount];
      if (!tag) {
        tag = { id: tagId, label, distance: Math.round(dist), screenX: sx, screenY: sy };
        WORLD_TELEMETRY.escalatorTags.push(tag);
      } else {
        tag.id = tagId;
        tag.label = label;
        tag.distance = Math.round(dist);
        tag.screenX = sx;
        tag.screenY = sy;
      }
      escTagCount++;
    }
    WORLD_TELEMETRY.escalatorTags.length = escTagCount;

    // 10. Throttled 8 Hz (~125ms) HUD, Timer, Prompt & Visual Sync
    hudSyncAccum.current += dt;
    if (hudSyncAccum.current >= 0.125) {
      const syncDt = hudSyncAccum.current;
      hudSyncAccum.current = 0;

      // Sync extraction progress at 8 Hz when active
      if (store.extractionActive) {
        const inZoneNow =
          playerFloor === 1 && !store.playerDowned && Math.hypot(px, pz) <= EXFIL_RADIUS;
        store.setExtractionState(inZoneNow, extractionProgressRef.current);
      }

      // Advance 7-Day clock & noise decay at 8 Hz (smoothly using exact syncDt)
      const timeEvt = store.tickTime(syncDt);
      if (timeEvt.enteredNight) {
        playNightfallSiren();
        if (!store.flashlightOn) {
          store.setFlashlightOn(true);
          playFlashlightClick(true);
        }
        if (store.day < 7 && nightEventTriggeredDayRef.current !== store.day) {
          nightEventDelayRef.current = 14 + Math.random() * 7;
        }
        store.setSquadCallout(
          'Nightfall! Flashlight engaged [F] — clear any Bed Store (F1/F2/F3) to rest until dawn.'
        );
      }

      // Dynamic Night Event Director (1 spooky event per night on Nights 1–6)
      if (store.phase === 'NIGHT' && store.day < 7 && activeEventTimerRef.current <= 0) {
        if (nightEventDelayRef.current > 0 && nightEventTriggeredDayRef.current !== store.day) {
          nightEventDelayRef.current -= syncDt;
          if (nightEventDelayRef.current <= 0) {
            nightEventTriggeredDayRef.current = store.day;
            const roll = Math.random();
            if (roll < 0.36) {
              // 1) Mall Power Outage (22s blackout + red emergency flicker)
              playPowerOutage(false);
              if (!store.flashlightOn) {
                store.setFlashlightOn(true);
                playFlashlightClick(true);
              }
              activeEventTimerRef.current = 22;
              activeEventMetaRef.current = {
                id: Date.now(),
                kind: 'power_outage',
                title: 'MALL POWER OUTAGE',
                detail: 'Backup grid offline · Flashlight [F] recommended',
                remaining: 22,
                duration: 22,
              };
              store.setActiveMallEvent({ ...activeEventMetaRef.current });
              store.showToast('MALL POWER OUTAGE — Emergency grid offline for 22s!', 'warn');
            } else if (roll < 0.72) {
              // 2) Supply Flare Drop (45s emerald beacon + radar ping + guarded high-value cache)
              const [fx, fz] = pickSafeSpawnPointOnFloor(playerFloor, px, pz, 14);
              const fy = FLOOR_Y[playerFloor];
              playFlareIgnite();
              spawnDrop({
                x: fx,
                y: fy,
                z: fz,
                floor: playerFloor,
                kind: 'brute_stash',
                label: 'Supply Flare Cache (Full Ammo, 2 Food, Bandage, 3 Scrap & 2 Cloth)',
                ammoAmount: 24,
                foodAmount: 2,
                bandageAmount: 1,
                clothAmount: 2,
                scrapAmount: 3,
                isFullRefill: true,
              });
              // Guard the flare with 2 infected
              const guardA = spawnRoamer('zombie', playerFloor, [px, pz], store.difficulty);
              guardA.x = fx + 1.8;
              guardA.z = fz + 1.2;
              const guardB = spawnRoamer('feral_runner', playerFloor, [px, pz], store.difficulty);
              guardB.x = fx - 1.8;
              guardB.z = fz - 1.2;
              roamersRef.current = [...roamersRef.current, guardA, guardB];

              activeFlareRef.current = { x: fx, y: fy, z: fz, floor: playerFloor, remaining: 45 };
              setActiveFlare({ ...activeFlareRef.current });
              WORLD_TELEMETRY.activeFlare = { x: fx, z: fz, floor: playerFloor, remaining: 45 };
              activeEventTimerRef.current = 45;
              activeEventMetaRef.current = {
                id: Date.now(),
                kind: 'supply_flare',
                title: `SUPPLY FLARE · FLOOR ${playerFloor}`,
                detail: 'Emerald beacon pinged on Radar · High-value crate guarded nearby',
                remaining: 45,
                duration: 45,
                flarePos: [fx, fy, fz],
                flareFloor: playerFloor,
              };
              store.setActiveMallEvent({ ...activeEventMetaRef.current });
              store.showToast(`SUPPLY FLARE ON FLOOR ${playerFloor} — Check your Tactical Radar!`, 'heal');
            } else {
              // 3) Security Lockdown Surge (20s distant klaxon + focused pack moving in)
              playLockdownAlarm();
              const packCount =
                store.difficulty === 'scavenger' ? 2 : store.difficulty === 'nightmare' ? 4 : 3;
              const added: RoamerEntity[] = [];
              for (let pi = 0; pi < packCount; pi++) {
                const k: RoamerKind = pi % 2 === 0 ? 'feral_runner' : 'zombie';
                const sp = spawnRoamer(k, playerFloor, [px, pz], store.difficulty);
                sp.threat = 55;
                sp.wanderTargetX = px;
                sp.wanderTargetZ = pz;
                added.push(sp);
              }
              roamersRef.current = [...roamersRef.current, ...added];
              activeEventTimerRef.current = 20;
              activeEventMetaRef.current = {
                id: Date.now(),
                kind: 'lockdown_surge',
                title: 'SECURITY LOCKDOWN SURGE',
                detail: 'Alarm drew infected toward your floor · Hold chokepoints or deploy [B] Traps',
                remaining: 20,
                duration: 20,
              };
              store.setActiveMallEvent({ ...activeEventMetaRef.current });
              store.showToast('SECURITY ALARM — Infected pack surging onto your floor!', 'warn');
            }
          }
        }
      } else if (activeEventTimerRef.current > 0 && activeEventMetaRef.current) {
        activeEventTimerRef.current = Math.max(0, activeEventTimerRef.current - syncDt);
        if (activeFlareRef.current) {
          activeFlareRef.current.remaining = activeEventTimerRef.current;
          WORLD_TELEMETRY.activeFlare = {
            x: activeFlareRef.current.x,
            z: activeFlareRef.current.z,
            floor: activeFlareRef.current.floor,
            remaining: activeEventTimerRef.current,
          };
        }
        if (activeEventTimerRef.current <= 0) {
          const finishedKind = activeEventMetaRef.current.kind;
          activeEventMetaRef.current = null;
          store.setActiveMallEvent(null);
          if (finishedKind === 'power_outage') {
            playPowerOutage(true);
            store.showToast('Backup generators restored — Mall emergency power online.', 'info');
          } else if (finishedKind === 'supply_flare') {
            activeFlareRef.current = null;
            setActiveFlare(null);
            WORLD_TELEMETRY.activeFlare = null;
          }
        } else {
          store.setActiveMallEvent({
            ...activeEventMetaRef.current,
            remaining: activeEventTimerRef.current,
          });
        }
      }

      // Spatial Creature Vocals (proximity-attenuated zombie groans, rat squeaks, sprinter shrieks, brute roars)
      vocalTimerRef.current -= syncDt;
      if (vocalTimerRef.current <= 0) {
        vocalTimerRef.current = 2.6 + Math.random() * 2.4;
        let closestHostile: RoamerEntity | null = null;
        let closestDist = 24;
        for (let i = 0; i < roamersRef.current.length; i++) {
          const rm = roamersRef.current[i];
          if (!rm.alive || !isHostileRoamer(rm) || rm.floor !== playerFloor) continue;
          if (isSurvivorEntity(rm)) continue;
          const d = Math.hypot(rm.x - px, rm.z - pz);
          if (d < closestDist && (closestHostile === null || Math.random() < 0.45)) {
            closestDist = d;
            closestHostile = rm;
          }
        }
        if (closestHostile) {
          const atten = THREE.MathUtils.clamp(1 - closestDist / 24, 0.08, 0.95);
          playCreatureVocal(
            closestHostile.kind as 'rat' | 'zombie' | 'feral_runner' | 'infected_brute' | 'mall_raider',
            atten
          );
        }
      }

      // Occasional Eerie Abandoned-Mall PA Static Chimes
      paChimeTimerRef.current -= syncDt;
      if (paChimeTimerRef.current <= 0) {
        paChimeTimerRef.current = 32 + Math.random() * 26;
        playMallPaChime();
      }

      // Low-HP Cardiac Heartbeat Pulse (<38% HP or Downed)
      const hpRatioHeart = store.maxHp > 0 ? store.hp / store.maxHp : 1;
      if (store.playerDowned || hpRatioHeart <= 0.38) {
        heartbeatTimerRef.current -= syncDt;
        if (heartbeatTimerRef.current <= 0) {
          const severity = store.playerDowned
            ? 1.0
            : THREE.MathUtils.clamp((0.38 - hpRatioHeart) / 0.38, 0.2, 1.0);
          playHeartbeat(severity);
          heartbeatTimerRef.current = THREE.MathUtils.lerp(1.05, 0.54, severity);
        }
      } else {
        heartbeatTimerRef.current = 0.25;
      }

      store.decayNoise(syncDt);

      // Update active floor, zone name & contextual callouts
      store.setCurrentFloor(playerFloor);
      const zone = getZoneNameAt(px, pz, playerFloor);
      store.setCurrentZone(zone.fullLabel);
      if (zone.fullLabel !== lastZoneCalloutRef.current && firstAliveCore) {
        lastZoneCalloutRef.current = zone.fullLabel;
        const speaker = firstAliveCore;
        if (zone.store?.isMedical) {
          store.setSquadCallout(
            `${speaker.name}: ${zone.name}! Grab Revive Kits here — watch the Tier 4 brute red slam!`
          );
        } else if (zone.store?.hasBeds) {
          store.setSquadCallout(
            `${speaker.name}: Clear the ${zone.name} Guardian so the Quad can sleep here after sunset.`
          );
        } else if (zone.name === 'Food Court') {
          store.setSquadCallout(
            `${speaker.name}: Food Court Guardian hits hard (26 dmg). Kite around the counters!`
          );
        } else if (
          zone.name === 'Security Office' ||
          zone.name === 'Sporting Goods' ||
          zone.name === 'Military Surplus'
        ) {
          store.setSquadCallout(
            `${speaker.name}: ${zone.name} has heavy firearms — share extras with the Quad via [T]!`
          );
        }
      }

      // Sync reload progress bar at 8 Hz
      if (reloadTimer.current > 0) {
        const prog = 1 - reloadTimer.current / Math.max(0.01, reloadDuration.current);
        store.setReloadState(true, prog);
      }

      // Sync player downed bleed-out & rescue progress at 8 Hz
      if (store.playerDowned) {
        store.setPlayerDownedState({
          playerBleedoutTime: playerBleedoutRef.current,
          playerBeingDraggedBy: playerDraggedByRef.current,
          playerReviveProgress: playerReviveProgRef.current,
        });
      }

      // Stage 2 (<2.8m / close-range) Enriched Contextual Interaction Prompt (8 Hz, active floor)
      let nextPrompt: InteractionPrompt | null = null;
      if (!store.playerDowned) {
        for (let i = 0; i < squadRef.current.length; i++) {
          const b = squadRef.current[i];
          if (!b.isCore || b.status !== 'downed') continue;
          if (Math.abs(b.y - py) < 3.2 && Math.hypot(b.x - px, b.z - pz) <= 3.1) {
            if (b.isReviving) {
              const reviveProg = Math.min(1, b.reviveChannelTimer / Math.max(0.1, arch.reviveDuration));
              nextPrompt = {
                key: 'E',
                action: `Reviving ${b.name}`,
                detail: 'Stay close until channel completes',
                badge: 'Downed Ally',
                badgeTone: 'red',
                progress: reviveProg,
                progressLabel: `${Math.round(reviveProg * 100)}%`,
              };
            } else if (store.reviveKitCount > 0) {
              nextPrompt = {
                key: 'E',
                action: `Revive ${b.name} (${arch.reviveDuration}s)`,
                detail: `Uses 1 Revive Kit (${store.reviveKitCount} left) · [G] ${playerDraggingAllyIdRef.current === b.id ? 'Release' : 'Drag'}`,
                badge: 'Downed Ally',
                badgeTone: 'red',
              };
            } else {
              nextPrompt = {
                key: 'G',
                action: `${playerDraggingAllyIdRef.current === b.id ? 'Release' : 'Drag'} ${b.name} to Cover`,
                detail: 'Needs 1 Pharmacy Revive Kit to revive',
                badge: 'Downed Ally',
                badgeTone: 'red',
              };
            }
            break;
          }
        }

        if (!nextPrompt) {
          for (let i = 0; i < dropsRef.current.length; i++) {
            const d = dropsRef.current[i];
            if (Math.abs(d.y - py) < 3.0 && Math.hypot(d.x - px, d.z - pz) < 2.8) {
              nextPrompt = {
                key: 'E',
                action: d.label,
                detail: 'Collect field drop',
                badge: 'Supply Drop',
                badgeTone: 'amber',
              };
              break;
            }
          }
        }

        if (!nextPrompt) {
          const floorShelves = SHELVES_BY_FLOOR[playerFloor];
          for (let i = 0; i < floorShelves.length; i++) {
            const shelf = floorShelves[i];
            const cx = Math.max(shelf.x - shelf.width / 2, Math.min(px, shelf.x + shelf.width / 2));
            const cz = Math.max(shelf.z - shelf.depth / 2, Math.min(pz, shelf.z + shelf.depth / 2));
            if (Math.hypot(px - cx, pz - cz) < 2.8) {
              const storeMeta = STORE_BY_ID[shelf.storeId];
              if (shelf.lootType === 'bed') {
                const cleared = store.storeStates[shelf.storeId]?.cleared;
                nextPrompt = cleared
                  ? {
                      key: 'E',
                      action:
                        store.phase === 'NIGHT'
                          ? 'Rest Until Dawn'
                          : `${storeMeta?.name ?? 'Store'} Mattress`,
                      detail:
                        store.phase === 'NIGHT'
                          ? 'Skip night, auto-ration & restore Quad vitality'
                          : 'Available once Night falls',
                      badge: 'Rest Bed',
                      badgeTone: 'purple',
                    }
                  : {
                      key: 'E',
                      action: 'Bed Locked by Guardian',
                      detail: `Defeat the ${storeMeta?.name ?? 'Store'} Guardian first`,
                      badge: 'Locked Bed',
                      badgeTone: 'slate',
                    };
                break;
              }
              if (!lootedShelvesRef.current[shelf.id]) {
                if (shelf.lootType === 'weapon' && shelf.weaponId) {
                  const w = WEAPONS[shelf.weaponId];
                  nextPrompt = {
                    key: 'E',
                    action: `Take ${w.name}`,
                    detail: w.description,
                    badge: 'Weapon Rack',
                    badgeTone: 'amber',
                  };
                } else if (storeMeta?.isMedical) {
                  nextPrompt = {
                    key: 'E',
                    action: `Loot ${storeMeta.name}`,
                    detail: 'Bandages, Ammo & +1 Revive Kit',
                    badge: 'Pharmacy Shelf',
                    badgeTone: 'emerald',
                  };
                } else {
                  nextPrompt = {
                    key: 'E',
                    action: `Loot ${storeMeta?.name ?? 'Store'}`,
                    detail: 'Food, Bandages, Ammo & Crafting Materials',
                    badge: `${storeMeta?.name ?? 'Supply'} Shelf`,
                    badgeTone: 'amber',
                  };
                }
                break;
              }
            }
          }
        }

        if (!nextPrompt) {
          let nearAlly: SquadBotEntity | null = null;
          let nearAllyDist = 2.9;
          for (let i = 0; i < squadRef.current.length; i++) {
            const b = squadRef.current[i];
            if (b.status !== 'alive' || Math.abs(b.y - py) >= 3.0) continue;
            const d = Math.hypot(b.x - px, b.z - pz);
            if (d < nearAllyDist) {
              nearAllyDist = d;
              nearAlly = b;
            }
          }
          if (nearAlly) {
            const tag = nearAlly.archetypeId
              ? ARCHETYPES[nearAlly.archetypeId].name
              : RECRUIT_PERKS[nearAlly.recruitPerk!].name;
            nextPrompt = {
              key: 'T',
              action: `Share Gear with ${nearAlly.name}`,
              detail: 'Bandages, Food, Ammo or Weapon Swap',
              badge: nearAlly.isCore ? `Core · ${tag}` : `Recruit · ${tag}`,
              badgeTone: 'emerald',
            };
          }
        }

        if (!nextPrompt) {
          let nearestSurv: RoamerEntity | null = null;
          let bestSurvDist = 3.2;
          for (let i = 0; i < roamersRef.current.length; i++) {
            const r = roamersRef.current[i];
            if (!r.alive || !isSurvivorEntity(r) || Math.abs(r.y - py) >= 3.0) continue;
            const d = Math.hypot(r.x - px, r.z - pz);
            if (d < bestSurvDist) {
              bestSurvDist = d;
              nearestSurv = r;
            }
          }
          if (nearestSurv) {
            const badge =
              nearestSurv.disposition === 'friendly'
                ? 'Friendly Survivor'
                : nearestSurv.disposition === 'hostile'
                  ? 'Hostile Survivor'
                  : 'Wary Thief';
            const badgeTone =
              nearestSurv.disposition === 'friendly'
                ? 'emerald'
                : nearestSurv.disposition === 'hostile'
                  ? 'red'
                  : 'amber';
            const detail =
              nearestSurv.disposition === 'friendly'
                ? 'Gift supplies, trade ammo/weapons, or recruit'
                : 'Offer Food or Bandage to pacify & turn Friendly';
            nextPrompt = {
              key: 'T',
              action: `Talk to ${nearestSurv.name}`,
              detail,
              badge,
              badgeTone,
            };
          }
        }
      }
      store.setInteractionPrompt(nextPrompt);

      store.setStamina(staminaRef.current);
      store.setActiveAggroCount(aggroCount);
      store.setTauntCooldown(tauntCooldownRef.current);
      store.syncSquadMembersHud(buildSquadHudSnapshot());

      // Only trigger a React scene re-render on discrete structural entity events
      // (spawn/death, downed/revived, weapon swap, disposition/loot change) — ZERO 8 Hz re-render spam!
      let structSig = `${squadRef.current.length}|${roamersRef.current.length}|`;
      for (let i = 0; i < squadRef.current.length; i++) {
        const b = squadRef.current[i];
        structSig += `${b.id}:${b.status}:${b.weapon.id}:${b.usingBackupMelee ? 1 : 0},`;
      }
      let aliveGuardians = 0;
      for (let i = 0; i < guardiansRef.current.length; i++) {
        if (guardiansRef.current[i].alive) aliveGuardians++;
      }
      structSig += `|g${aliveGuardians}|`;
      for (let i = 0; i < roamersRef.current.length; i++) {
        const r = roamersRef.current[i];
        if (!r.alive) continue;
        structSig += `${r.id}:${r.disposition}:${r.hostileWeapon ?? ''}:${r.stolenItem ? 1 : 0},`;
      }
      if (structSig !== lastEntityStructSigRef.current) {
        lastEntityStructSigRef.current = structSig;
        forceVisualTick((v) => (v + 1) % 100000);
      }
    }
  });

  const hasMarksman = useGameStore.getState().hasActiveTeamArchetype('marksman');

  return (
    <group>
      <MallEnvironment
        lootedShelves={lootedShelves}
        isSoftwareGl={isSoftwareGl}
        activeFloor={currentFloor}
      />

      {/* Pooled Muzzle-Flash Light (active only in NORMAL mode, never casts shadows) */}
      <pointLight
        ref={muzzleLightRef}
        color="#FDE68A"
        intensity={0}
        distance={11}
        decay={2}
        castShadow={false}
      />

      {/* Runner [X] Taunt Expanding Floor Shockwave Ring */}
      <mesh
        ref={tauntRingMeshRef}
        visible={false}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.08, 0]}
        geometry={TAUNT_RING_GEO}
      >
        <meshBasicMaterial color="#22D3EE" transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>

      {/* Player Third-Person Faceted Tactical Rig */}
      <group ref={playerGroupRef} position={[0, 0, 0]} visible={cameraMode === 'third'}>
        <PlayerMesh
          weaponId={activeWeaponId}
          animRef={playerAnimRef}
          enableWeaponSpotLight={enableDynamicLights && cameraMode === 'third' && !playerDowned}
          useSoftShadow={useSoftShadow}
          castShadow={enableRealShadows && cameraMode === 'third'}
        />
      </group>

      {/* Stylized First-Person Viewmodel (hidden while Downed) */}
      <FirstPersonViewmodel
        weaponId={activeWeaponId}
        animRef={playerAnimRef}
        visible={cameraMode === 'first' && status === 'playing' && !playerDowned}
        enableWeaponSpotLight={enableDynamicLights}
      />

      {/* 3 Core Autonomous Squadmates + Unlimited Recruited Atrium Survivors (Ref-driven, 1-draw Far LOD) */}
      {squadRef.current.map(
        (b) =>
          b.status !== 'dead' && (
            <group
              key={b.id}
              ref={(el) => {
                squadGroupRefs.current[b.id] = el;
              }}
              position={[b.x, b.y, b.z]}
              rotation={[0, b.rotY, 0]}
            >
              <SquadmateMesh
                live={b}
                bleedoutDuration={BLEEDOUT_DURATION_SECONDS}
                isCore={b.isCore}
                archetypeId={b.archetypeId}
                accentColor={b.accentColor}
                weaponId={b.weapon.id}
                usingBackupMelee={b.usingBackupMelee}
                status={b.status}
                useSoftShadow={useSoftShadow}
                enableShadows={enableRealShadows}
                shoulderLightOn={b.isCore && isDarkPhase && b.status === 'alive'}
              />
            </group>
          )
      )}

      {/* 30 Store Guardians Across Floors 1–3 (Off-floor sleeping culled on ALL presets, 1-draw Far LOD) */}
      {guardiansRef.current.map((g) => {
        if (!g.alive) return null;
        return (
          <group
            key={g.store.id}
            ref={(el) => {
              guardianGroupRefs.current[g.store.id] = el;
            }}
            position={[g.x, g.store.floorY, g.z]}
            rotation={[0, g.rotY, 0]}
          >
            <EnemyMesh
              live={g}
              floor={g.store.floor}
              floorY={g.store.floorY}
              scale={g.store.guardianScale}
              tier={g.store.guardianTier}
              accentColor={g.store.accentColor}
              aoeDuration={AOE_TELEGRAPH_DURATION}
              hasMarksman={hasMarksman}
              marksmanTagDistSq={marksmanTagDistSq}
              guardianName={g.store.name}
              useSoftShadow={useSoftShadow}
              enableShadows={enableRealShadows}
            />
          </group>
        );
      })}

      {/* Roaming Mall Entities Across All 3 Floors (Indoor off-floor slab culling + 1-draw Far LOD) */}
      {roamersRef.current.map((r) => {
        if (!r.alive) return null;
        return (
          <group
            key={r.id}
            ref={(el) => {
              roamerGroupRefs.current[r.id] = el;
            }}
            position={[r.x, r.y, r.z]}
            rotation={[0, r.rotY, 0]}
          >
            <RoamerMesh
              live={r}
              kind={r.kind}
              disposition={isSurvivorEntity(r) ? r.disposition : undefined}
              hostileWeapon={r.hostileWeapon}
              hasStolenLoot={!!r.stolenItem}
              useSoftShadow={useSoftShadow}
              enableShadows={enableRealShadows}
              cullOffFloorMode={gfxMode === 'normal' ? 'indoor_only' : 'all'}
            />
          </group>
        );
      })}

      {/* Glowing Supply / Ammo Drops */}
      {drops.map((d) => (
        <SupplyDropVisual key={d.id} drop={d} />
      ))}

      {/* [F]/[L] Tactical Flashlight Beam (ONLY shadow-casting SpotLight) + Volumetric Cone */}
      <primitive object={flashlightTarget} />
      <spotLight
        ref={flashlightRef}
        target={flashlightTarget}
        color="#FFF5E1"
        intensity={flashlightOn ? 24 : 0}
        distance={36}
        angle={0.56}
        penumbra={0.58}
        decay={1.35}
        castShadow={enableRealShadows && flashlightOn}
      />
      <mesh
        ref={flashlightConeRef}
        visible={false}
        geometry={FLASHLIGHT_CONE_GEO}
        material={flashlightConeMat}
        frustumCulled={false}
        renderOrder={6}
      />

      {/* Active [B] Craftable Floor Spike Traps */}
      {activeTraps.map((trap) => (
        <SpikeTrapVisual key={trap.id} trap={trap} />
      ))}

      {/* Active Dynamic Supply Flare Beacon */}
      {activeFlare && <SupplyFlareVisual flare={activeFlare} />}

      {/* Active [C] Noisemaker Distraction Lures */}
      {activeLures.map((l) => (
        <NoisemakerLureVisual
          key={l.id}
          lure={l}
          groupRef={(el) => {
            lureGroupRefs.current[l.id] = el;
          }}
        />
      ))}

      {/* Firearm Raycast Bullet Tracers */}
      {tracers.map((tr) => (
        <TracerBeam key={tr.id} tracer={tr} />
      ))}

      {/* Pooled Stage 1 (3–10.5m) Floating #F59E0B Amber Diamond 3D Sprites (zero nested React DOM) */}
      {Array.from({ length: STAGE1_SPRITE_POOL_SIZE }).map((_, idx) => (
        <sprite
          key={`stage1-diamond-${idx}`}
          ref={(el) => {
            stage1SpriteRefs.current[idx] = el;
          }}
          visible={false}
          material={stage1DiamondMat}
        />
      ))}

      {/* Day 7 Main Entrance Extraction Zone (Floor 1 Central Atrium — tall pulsing emerald pillar + 5.5m perimeter) */}
      {extractionActive && (
        <group position={[0, 0, 0]}>
          <mesh position={[0, 12, 0]} geometry={EXFIL_PILLAR_GEO}>
            <meshBasicMaterial
              ref={exfilPillarMatRef}
              color="#10B981"
              transparent
              opacity={0.18}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 12, 0]} geometry={EXFIL_CORE_GEO}>
            <meshBasicMaterial
              ref={exfilCoreMatRef}
              color="#6EE7B7"
              transparent
              opacity={0.32}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={EXFIL_DISC_GEO}>
            <meshBasicMaterial
              ref={exfilDiscMatRef}
              color="#10B981"
              transparent
              opacity={0.14}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={EXFIL_RING_GEO}>
            <meshBasicMaterial
              color="#34D399"
              transparent
              opacity={0.85}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh
            ref={exfilPulseRingRef}
            position={[0, 0.08, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={EXFIL_PULSE_RING_GEO}
          >
            <meshBasicMaterial
              ref={exfilPulseMatRef}
              color="#A7F3D0"
              transparent
              opacity={0.65}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
