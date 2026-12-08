import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertOctagon,
  Backpack,
  Bandage,
  BellRing,
  ChevronDown,
  ChevronUp,
  Cross,
  Crosshair,
  Eye,
  Flame,
  HeartPulse,
  Keyboard,
  Megaphone,
  Moon,
  Navigation,
  Package,
  Radio,
  Settings,
  Shield,
  ShieldPlus,
  Skull,
  Sun,
  Users,
  Utensils,
} from 'lucide-react';
import {
  ARCHETYPES,
  RECRUIT_PERKS,
  getEffectiveWeaponMoveSpeed,
} from '../data/archetypes';
import {
  BLEEDOUT_DURATION_SECONDS,
  EXTRACTION_HOLD_SECONDS,
  MAX_DAYS,
  useGameStore,
  type DamageDirection,
  type PromptBadgeTone,
  type SquadCommandType,
  type TimeScale,
} from '../store/useGameStore';
import { getWeaponShortName, WEAPONS } from '../data/weapons';
import { playLootChime } from '../audio/sfx';
import {
  WORLD_TELEMETRY,
  type OffscreenAllyMarker,
  type ProjectedEscalatorTag,
} from '../scene/worldTelemetry';
import { FloorMinimap } from './FloorMinimap';

function formatMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function renderAiStateIcon(aiState: string, status: string): { icon: ReactNode; label: string } {
  if (status === 'downed') {
    return {
      icon: <AlertOctagon className="w-3.5 h-3.5 text-red-400" />,
      label: 'Downed — Needs Rescue',
    };
  }
  if (status === 'dead') {
    return {
      icon: <Skull className="w-3.5 h-3.5 text-slate-500" />,
      label: 'Out of Action',
    };
  }
  switch (aiState) {
    case 'FOLLOW':
      return {
        icon: <Navigation className="w-3.5 h-3.5 text-slate-300" />,
        label: 'Following Squad',
      };
    case 'WANDER_LOOT':
      return {
        icon: <Package className="w-3.5 h-3.5 text-amber-400" />,
        label: 'Looting Stores',
      };
    case 'ENGAGE_KITE':
      return {
        icon: <Crosshair className="w-3.5 h-3.5 text-red-400" />,
        label: 'Engaging Hostiles',
      };
    case 'DRAG_RESCUE':
      return {
        icon: <HeartPulse className="w-3.5 h-3.5 text-emerald-400" />,
        label: 'Rescuing Teammate',
      };
    case 'HOLD':
      return {
        icon: <Shield className="w-3.5 h-3.5 text-sky-400" />,
        label: 'Holding Position',
      };
    default:
      return {
        icon: <Navigation className="w-3.5 h-3.5 text-slate-400" />,
        label: aiState,
      };
  }
}

function getDirectionalVignetteStyle(dir: DamageDirection, alpha: number): React.CSSProperties {
  const strong = `rgba(239, 68, 68, ${(0.56 * alpha).toFixed(3)})`;
  const mid = `rgba(239, 68, 68, ${(0.22 * alpha).toFixed(3)})`;
  const edge = `rgba(239, 68, 68, ${(0.18 * alpha).toFixed(3)})`;
  switch (dir) {
    case 'top':
      return {
        background: `linear-gradient(180deg, ${strong} 0%, ${mid} 22%, transparent 46%)`,
        boxShadow: `inset 0 0 40px 6px ${edge}`,
      };
    case 'bottom':
      return {
        background: `linear-gradient(0deg, ${strong} 0%, ${mid} 22%, transparent 46%)`,
        boxShadow: `inset 0 0 40px 6px ${edge}`,
      };
    case 'left':
      return {
        background: `linear-gradient(90deg, ${strong} 0%, ${mid} 20%, transparent 44%)`,
        boxShadow: `inset 0 0 40px 6px ${edge}`,
      };
    case 'right':
      return {
        background: `linear-gradient(270deg, ${strong} 0%, ${mid} 20%, transparent 44%)`,
        boxShadow: `inset 0 0 40px 6px ${edge}`,
      };
    case 'all':
    default:
      return {
        boxShadow: `inset 0 0 110px 30px ${strong}`,
      };
  }
}

function getPromptBadgeClasses(tone?: PromptBadgeTone): string {
  switch (tone) {
    case 'emerald':
      return 'bg-emerald-500/18 border-emerald-400/45 text-emerald-300';
    case 'red':
      return 'bg-red-500/20 border-red-500/55 text-red-300';
    case 'purple':
      return 'bg-purple-500/20 border-purple-400/50 text-purple-200';
    case 'slate':
      return 'bg-white/8 border-white/15 text-slate-300';
    case 'amber':
    default:
      return 'bg-amber-500/18 border-amber-400/45 text-amber-300';
  }
}

/**
 * Isolated 20 Hz 2D overlay reading camera-projected WORLD_TELEMETRY (zero nested React DOM inside <Canvas>,
 * zero backdrop-filter blur on live gameplay HUD).
 */
function WorldProjectedOverlay({ hidden }: { hidden: boolean }) {
  const [snapshot, setSnapshot] = useState<{
    allies: OffscreenAllyMarker[];
    escalators: ProjectedEscalatorTag[];
  }>({ allies: [], escalators: [] });

  useEffect(() => {
    if (hidden) return;
    const sample = () => {
      setSnapshot({
        allies: WORLD_TELEMETRY.offscreenAllies.map((a) => ({ ...a })),
        escalators: WORLD_TELEMETRY.escalatorTags.map((e) => ({ ...e })),
      });
    };
    sample();
    const id = window.setInterval(sample, 50);
    return () => window.clearInterval(id);
  }, [hidden]);

  if (hidden) return null;

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      {/* Active-Floor Escalator Floating Distance Tags */}
      {snapshot.escalators.map((esc) => (
        <div
          key={esc.id}
          className="fixed -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-[#0E1116]/84 border border-emerald-400/40 flex items-center gap-1.5 whitespace-nowrap shadow-[0_2px_10px_rgba(0,0,0,0.55)]"
          style={{ left: `${esc.screenX}%`, top: `${esc.screenY}%` }}
        >
          <span className="font-mono-num text-[10px] font-bold text-emerald-300">{esc.label}</span>
          <span className="text-white/20 text-[9px]">·</span>
          <span className="font-mono-num text-[10px] font-semibold text-slate-200">
            {esc.distance}M
          </span>
        </div>
      ))}

      {/* Off-Screen & Downed Core Ally Directional Arrow Badges */}
      {snapshot.allies.map((ally) => (
        <div
          key={ally.id}
          className={`fixed -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2 py-1 rounded-lg border shadow-[0_4px_14px_rgba(0,0,0,0.65)] whitespace-nowrap ${
            ally.downed
              ? 'bg-[#2A0B0F]/92 border-red-500/80 aggro-pulse-anim'
              : 'bg-[#0E1116]/88 border-white/16'
          }`}
          style={{
            left: `${ally.screenX}%`,
            top: `${ally.screenY}%`,
            borderLeftWidth: '3px',
            borderLeftColor: ally.downed ? '#EF4444' : ally.accentColor,
          }}
        >
          <svg
            viewBox="0 0 16 16"
            className={`w-3.5 h-3.5 shrink-0 ${ally.downed ? 'text-red-400' : 'text-amber-400'}`}
            style={{ transform: `rotate(${ally.angleDeg}deg)` }}
            fill="currentColor"
          >
            <path d="M14 8L3 2.5L5.8 8L3 13.5L14 8Z" />
          </svg>
          <div className="flex flex-col leading-none">
            <div className="flex items-center gap-1">
              <span className="font-display font-bold text-[11.5px] uppercase tracking-wide text-white">
                {ally.name}
              </span>
              <span className="font-mono-num text-[9.5px] font-bold px-1 rounded bg-white/10 text-slate-200">
                F{ally.floor}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-0.5 font-mono-num text-[9.5px]">
              <span className={ally.downed ? 'text-red-300 font-bold' : 'text-slate-300'}>
                {ally.downed ? `DOWN ${ally.bleedoutTime}s` : `${ally.distance}M`}
              </span>
              {ally.downed && <span className="text-red-200/80">· {ally.distance}M</span>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function GameHUD() {
  const status = useGameStore((s) => s.status);
  const selectedArchetype = useGameStore((s) => s.selectedArchetype);
  const day = useGameStore((s) => s.day);
  const phase = useGameStore((s) => s.phase);
  const phaseTime = useGameStore((s) => s.phaseTime);
  const timeScale = useGameStore((s) => s.timeScale);
  const setTimeScale = useGameStore((s) => s.setTimeScale);

  const aiMode = useGameStore((s) => s.aiMode);
  const showFps = useGameStore((s) => s.showFps);
  const fps = useGameStore((s) => s.fps);
  const openSettings = useGameStore((s) => s.openSettings);
  const isSettingsOpen = useGameStore((s) => s.isSettingsOpen);
  const isFullMapOpen = useGameStore((s) => s.isFullMapOpen);

  const squadCommand = useGameStore((s) => s.squadCommand);
  const issueSquadCommand = useGameStore((s) => s.issueSquadCommand);
  const squadMembers = useGameStore((s) => s.squadMembers);
  const squadCallout = useGameStore((s) => s.squadCallout);
  const showRecruitsDrawer = useGameStore((s) => s.showRecruitsDrawer);
  const toggleRecruitsDrawer = useGameStore((s) => s.toggleRecruitsDrawer);

  const hp = useGameStore((s) => s.hp);
  const maxHp = useGameStore((s) => s.maxHp);
  const stamina = useGameStore((s) => s.stamina);
  const hunger = useGameStore((s) => s.hunger);
  const playerDowned = useGameStore((s) => s.playerDowned);
  const playerBleedoutTime = useGameStore((s) => s.playerBleedoutTime);
  const playerBeingDraggedBy = useGameStore((s) => s.playerBeingDraggedBy);
  const playerReviveProgress = useGameStore((s) => s.playerReviveProgress);

  const slots = useGameStore((s) => s.slots);
  const activeSlot = useGameStore((s) => s.activeSlot);
  const setActiveSlot = useGameStore((s) => s.setActiveSlot);
  const foodCount = useGameStore((s) => s.foodCount);
  const bandageCount = useGameStore((s) => s.bandageCount);
  const medkitCount = useGameStore((s) => s.medkitCount);
  const noisemakerCount = useGameStore((s) => s.noisemakerCount);
  const reviveKitCount = useGameStore((s) => s.reviveKitCount);
  const consumeFood = useGameStore((s) => s.consumeFood);
  const consumeSmartHeal = useGameStore((s) => s.consumeSmartHeal);
  const isReloading = useGameStore((s) => s.isReloading);
  const reloadProgress = useGameStore((s) => s.reloadProgress);
  const tauntCooldown = useGameStore((s) => s.tauntCooldown);

  const currentZone = useGameStore((s) => s.currentZone);
  const currentFloor = useGameStore((s) => s.currentFloor);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const toggleCameraMode = useGameStore((s) => s.toggleCameraMode);
  const isPointerLocked = useGameStore((s) => s.isPointerLocked);
  const isInventoryOpen = useGameStore((s) => s.isInventoryOpen);
  const activeSurvivorDialog = useGameStore((s) => s.activeSurvivorDialog);
  const activeAllyDialogId = useGameStore((s) => s.activeAllyDialogId);
  const toggleInventory = useGameStore((s) => s.toggleInventory);
  const backpackCount = useGameStore((s) => s.backpack.length);
  const maxBackpackSlots = useGameStore((s) => s.maxBackpackSlots);

  const noiseLevel = useGameStore((s) => s.noiseLevel);
  const activeAggroCount = useGameStore((s) => s.activeAggroCount);
  const showControlsLegend = useGameStore((s) => s.showControlsLegend);
  const toggleControlsLegend = useGameStore((s) => s.toggleControlsLegend);

  const hitmarkerUntil = useGameStore((s) => s.hitmarkerUntil);
  const damageFlashUntil = useGameStore((s) => s.damageFlashUntil);
  const damageFlashDir = useGameStore((s) => s.damageFlashDir);
  const damagePopups = useGameStore((s) => s.damagePopups);
  const interactionPrompt = useGameStore((s) => s.interactionPrompt);
  const toast = useGameStore((s) => s.toast);
  const extractionActive = useGameStore((s) => s.extractionActive);
  const extractionProgress = useGameStore((s) => s.extractionProgress);
  const extractionInside = useGameStore((s) => s.extractionInside);
  const activeDebrief = useGameStore((s) => s.activeDebrief);

  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (hitmarkerUntil <= now && damageFlashUntil <= now) return;
    const id = window.setInterval(() => setNow(performance.now()), 32);
    return () => window.clearInterval(id);
  }, [hitmarkerUntil, damageFlashUntil, now]);

  if (status !== 'playing') return null;

  const arch = ARCHETYPES[selectedArchetype];
  const activeWeapon = slots[activeSlot];
  const activeDef = activeWeapon ? WEAPONS[activeWeapon.id] : null;
  const effectiveMoveMult = getEffectiveWeaponMoveSpeed(activeDef?.moveSpeedMult ?? 1, arch);
  const speedPct = Math.round(effectiveMoveMult * 100);
  const hasWeightPenalty = speedPct < 100;

  const coreMembers = squadMembers.filter((m) => m.isCore);
  const recruitMembers = squadMembers.filter((m) => !m.isCore && m.status === 'alive');
  const draggingAlly = coreMembers.find((m) => m.isBeingDragged) ?? null;
  const revivingAlly = coreMembers.find((m) => m.isReviving) ?? null;

  const modalOpen =
    isSettingsOpen ||
    isFullMapOpen ||
    isInventoryOpen ||
    activeDebrief !== null ||
    activeSurvivorDialog !== null ||
    activeAllyDialogId !== null;
  const showHitmarker = hitmarkerUntil > now;
  const flashRemainingMs = Math.max(0, damageFlashUntil - now);
  const flashAlpha = Math.min(1, flashRemainingMs / 320);

  const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const staminaPct = Math.max(0, Math.min(100, stamina));
  const hungerPct = Math.max(0, Math.min(100, hunger));
  const isCriticalHp = hp <= maxHp * 0.3;
  const isAlerted = activeAggroCount > 0 || noiseLevel > 45;

  const timeScales: TimeScale[] = [1, 5, 10];
  const squadOrders: { id: SquadCommandType; keyLabel: string; label: string }[] = [
    { id: 'follow', keyLabel: '4', label: 'Follow' },
    { id: 'attack', keyLabel: '5', label: 'Focus' },
    { id: 'loot', keyLabel: '6', label: 'Loot' },
    { id: 'hold_rescue', keyLabel: '7', label: 'Hold / Rescue' },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 select-none">
      {/* Camera-Projected 2D Overlays (Off-Screen Core Allies & Active-Floor Escalator Distance Tags) */}
      <WorldProjectedOverlay hidden={modalOpen} />

      {/* Directional Crimson Screen-Edge Vignette Flash (replaces red hit text banner) */}
      {flashAlpha > 0.01 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={getDirectionalVignetteStyle(damageFlashDir, flashAlpha)}
        />
      )}

      {/* TOP-CENTER: Sleek Floating Tactical Pill (zero blur) */}
      <div className="absolute top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-3.5 py-1.5 rounded-full tactical-hud shadow-[0_8px_24px_rgba(0,0,0,0.45)] pointer-events-auto max-w-[92vw]">
        {/* Day & Phase Timer */}
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <span className="font-display font-extrabold text-[15px] uppercase tracking-wider text-white leading-none">
            DAY {day}/{MAX_DAYS}
          </span>
          <span className="text-white/20" aria-hidden="true">
            |
          </span>
          <span
            className={`inline-flex items-center gap-1 font-display font-bold text-xs uppercase tracking-wider ${
              phase === 'NIGHT' ? 'text-red-400' : 'text-amber-400'
            }`}
          >
            {phase === 'NIGHT' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            {phase}
          </span>
          <span className="font-mono-num text-xs font-bold text-white">
            {formatMMSS(phaseTime)}
          </span>
        </div>

        {/* Speed Multiplier [1x | 5x | 10x] */}
        <div className="flex items-center gap-0.5 bg-[#090B0F] p-0.5 rounded-full border border-white/10 shrink-0">
          {timeScales.map((scale) => (
            <button
              key={scale}
              type="button"
              onClick={() => setTimeScale(scale)}
              className={`px-2 py-0.5 text-[10.5px] font-mono-num font-bold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                timeScale === scale
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
              title={`Simulation speed ${scale}x`}
            >
              {scale}x
            </button>
          ))}
        </div>

        <div className="h-3.5 w-px bg-white/12 shrink-0" />

        {/* Floor & Zone Readout */}
        <div className="flex items-center gap-1.5 min-w-0 shrink-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: arch.accentColor }}
            title={`Role: ${arch.name}`}
          />
          <span className="font-display font-bold text-[13px] uppercase tracking-wider text-slate-100 truncate max-w-[180px]">
            {currentZone}
          </span>
        </div>

        {/* Optional Tiny Tabular FPS Readout */}
        {showFps && (
          <>
            <div className="h-3.5 w-px bg-white/12 shrink-0" />
            <span
              className={`font-mono-num text-[11px] font-bold whitespace-nowrap shrink-0 ${
                fps >= 55 ? 'text-emerald-400' : fps >= 35 ? 'text-amber-400' : 'text-red-400'
              }`}
              title="Live 3D Frame Rate"
            >
              {fps} FPS
            </span>
          </>
        )}

        <div className="h-3.5 w-px bg-white/12 shrink-0" />

        {/* Settings / Pause Menu Trigger [P] */}
        <button
          type="button"
          onClick={openSettings}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/5 hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/45 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer shrink-0"
          title="Pause, Settings & Dev Tools (P or ~)"
          aria-label="Open Pause and Settings Menu"
        >
          <Settings className="w-3.5 h-3.5" />
          <span className="font-mono-num text-[10px] font-bold">P</span>
        </button>
      </div>

      {/* TOP-LEFT: Compact Frameless Core Quad Strips (no heavy outer box) */}
      <div className="absolute top-4 left-4 w-56 flex flex-col gap-1.5 pointer-events-auto">
        <div className="flex items-center justify-between px-1">
          <span className="inline-flex items-center gap-1.5 font-display font-bold text-[11px] uppercase tracking-[0.14em] text-slate-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            <Radio className="w-3 h-3 text-amber-400" />
            Core Quad
          </span>
          <span
            className={`font-mono-num text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#0E1116]/85 border border-white/10 ${
              aiMode === 'smart' ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {aiMode} AI
          </span>
        </div>

        {/* 3 Core Member Fade Strips with 3px role-colored left accent border */}
        <div className="flex flex-col gap-1">
          {coreMembers.map((member) => {
            const isDown = member.status === 'downed';
            const isDead = member.status === 'dead';
            const stateBadge = renderAiStateIcon(member.aiState, member.status);
            const barPct = isDown
              ? Math.max(0, Math.min(100, (member.bleedoutTime / BLEEDOUT_DURATION_SECONDS) * 100))
              : member.status === 'alive'
                ? Math.max(0, Math.min(100, (member.hp / member.maxHp) * 100))
                : 0;

            return (
              <div
                key={member.id}
                className={`px-2.5 py-1.5 rounded-r-md transition-opacity ${
                  isDown
                    ? 'tactical-quad-fade-downed'
                    : isDead
                      ? 'tactical-quad-fade opacity-50'
                      : 'tactical-quad-fade'
                }`}
                style={{
                  borderLeft: `3px solid ${isDown ? '#EF4444' : isDead ? '#475569' : member.accentColor}`,
                }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-display font-bold text-[13px] uppercase tracking-wide text-white truncate leading-none">
                      {member.name}
                    </span>
                    <span
                      className={`font-mono-num text-[9.5px] font-bold px-1 rounded leading-tight shrink-0 ${
                        isDown
                          ? 'bg-red-500 text-white'
                          : member.floor !== currentFloor
                            ? 'bg-amber-500/25 text-amber-300 border border-amber-400/40'
                            : 'bg-white/10 text-slate-300'
                      }`}
                      title={`Currently on Floor ${member.floor}`}
                    >
                      F{member.floor}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isDown ? (
                      <span className="font-mono-num text-[10px] font-bold text-red-300">
                        {Math.ceil(member.bleedoutTime)}s
                      </span>
                    ) : member.status === 'alive' ? (
                      <span className="font-mono-num text-[10px] text-slate-300">
                        {Math.ceil(member.hp)}
                      </span>
                    ) : (
                      <span className="font-mono-num text-[9.5px] font-bold text-slate-500">
                        OUT
                      </span>
                    )}
                    <span
                      className="inline-flex items-center justify-center"
                      title={stateBadge.label}
                    >
                      {stateBadge.icon}
                    </span>
                  </div>
                </div>

                {/* Thin HP / Bleedout Track */}
                <div className="w-full h-1 bg-black/55 rounded-full mt-1 overflow-hidden">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      backgroundColor: isDown
                        ? '#EF4444'
                        : member.hp <= member.maxHp * 0.35
                          ? '#EF4444'
                          : member.accentColor,
                      width: `${barPct}%`,
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[9.5px] font-mono-num text-slate-400 mt-0.5">
                  <span className="truncate">
                    {member.usingBackupMelee ? 'Crowbar (Dry)' : getWeaponShortName(member.weapon)}
                  </span>
                  {isDown && (
                    <span className="text-amber-300 font-semibold">
                      {member.isBeingDragged ? 'Dragging [G]' : '[G] Drag · [E] Rev'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Collapsible Recruits Drawer */}
        <div className="flex flex-col">
          <button
            type="button"
            onClick={toggleRecruitsDrawer}
            className="w-full flex items-center justify-between px-2.5 py-1 rounded-md tactical-hud hover:border-white/25 text-[11px] font-medium text-slate-200 cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3 h-3 text-amber-400" />
              <span className="font-display font-bold uppercase tracking-wider text-[11.5px]">
                Recruits
              </span>
              <span className="font-mono-num font-bold text-amber-300">
                {recruitMembers.length}
              </span>
            </span>
            {showRecruitsDrawer ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          {showRecruitsDrawer && (
            <div className="mt-1 p-1.5 rounded-md tactical-hud max-h-40 overflow-y-auto flex flex-col gap-1">
              {recruitMembers.length === 0 ? (
                <div className="px-2 py-1.5 text-[10.5px] text-slate-400 text-center">
                  Gift Friendly Survivors [T] to recruit.
                </div>
              ) : (
                recruitMembers.map((rec) => {
                  const perk = rec.recruitPerk ? RECRUIT_PERKS[rec.recruitPerk] : null;
                  const wep = WEAPONS[rec.weapon.id];
                  return (
                    <div
                      key={rec.id}
                      className="px-2 py-1 rounded bg-[#0B0E13]/90 border border-white/8"
                    >
                      <div className="flex items-center justify-between text-[10.5px] gap-1">
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <span className="font-semibold text-white truncate">{rec.name}</span>
                          <span className="font-mono-num text-[9px] font-bold px-1 rounded bg-white/10 text-slate-300 shrink-0">
                            F{rec.floor}
                          </span>
                        </span>
                        <span
                          className="font-mono-num text-[9.5px] font-semibold shrink-0"
                          style={{ color: perk?.accentColor ?? '#F59E0B' }}
                        >
                          {perk?.name ?? 'Survivor'}
                        </span>
                      </div>
                      <div className="w-full h-1 bg-black/60 rounded-full mt-1 overflow-hidden">
                        <div
                          className={`h-full ${rec.hp <= rec.maxHp * 0.35 ? 'bg-red-500' : 'bg-emerald-400'}`}
                          style={{
                            width: `${Math.max(0, Math.min(100, (rec.hp / rec.maxHp) * 100))}%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[9.5px] font-mono-num text-slate-400 mt-0.5">
                        <span className="truncate">
                          {rec.usingBackupMelee ? 'Crowbar (Dry)' : wep.shortName}
                        </span>
                        <span>
                          {Math.ceil(rec.hp)}/{rec.maxHp}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Subtle 1-Line Radio Comms */}
        <p className="px-1 text-[10.5px] text-slate-200/90 leading-snug line-clamp-2 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
          “{squadCallout}”
        </p>
      </div>

      {/* TOP-RIGHT: Compact 2D Floor Minimap ([M] Toggle) */}
      <FloorMinimap />

      {/* DAY 7 EXTRACTION OBJECTIVE BANNER & 15-SECOND HOLD BAR (zero blur) */}
      {extractionActive && !modalOpen && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-1">
          <div
            className={`px-4 py-1.5 rounded-lg border shadow-[0_8px_22px_rgba(0,0,0,0.55)] flex flex-col items-center gap-1 min-w-[290px] ${
              extractionInside
                ? 'bg-[#08241C]/92 border-emerald-400/75'
                : 'bg-[#0E1116]/90 border-emerald-500/45'
            }`}
          >
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-emerald-400 aggro-pulse-anim shrink-0" />
              <span className="font-display font-extrabold text-xs uppercase tracking-[0.14em] text-emerald-300">
                {extractionInside
                  ? `HOLDING EXTRACTION ZONE — ${Math.max(0, EXTRACTION_HOLD_SECONDS - extractionProgress).toFixed(1)}s`
                  : extractionProgress > 0.05
                    ? `RETURN TO F1 EXTRACTION ZONE — DECAYING (${Math.max(0, EXTRACTION_HOLD_SECONDS - extractionProgress).toFixed(1)}s)`
                    : 'DAY 7: REACH F1 EXTRACTION ZONE'}
              </span>
            </div>
            {(extractionInside || extractionProgress > 0.05) && (
              <div className="w-full h-1.5 bg-black/70 rounded-full overflow-hidden border border-emerald-400/25">
                <div
                  className={`h-full transition-all duration-100 ${
                    extractionInside ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{
                    width: `${Math.max(0, Math.min(100, (extractionProgress / EXTRACTION_HOLD_SECONDS) * 100))}%`,
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pointer Lock Hint */}
      {!isPointerLocked && !modalOpen && !toast && !playerDowned && !extractionActive && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="px-3 py-1 rounded-full tactical-hud text-[10.5px] font-mono-num text-slate-300 whitespace-nowrap">
            Click viewport to lock aim (or Right-Drag) · [T] Ally Gear / Survivors · [P] Pause
          </div>
        </div>
      )}

      {/* Transient Event Toast (loot, heal, squad, warnings — never damage hit spam) */}
      {toast && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none ${
            extractionActive ? 'top-[104px]' : 'top-14'
          }`}
        >
          <div
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border shadow-lg whitespace-nowrap ${
              toast.tone === 'warn'
                ? 'bg-[#2A0E12]/94 border-red-500/50 text-red-100'
                : toast.tone === 'loot'
                  ? 'bg-[#261B0A]/94 border-amber-400/50 text-amber-100'
                  : toast.tone === 'heal'
                    ? 'bg-[#09241B]/94 border-emerald-400/50 text-emerald-100'
                    : 'tactical-hud text-slate-100'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* PLAYER DOWNED SOS OVERLAY */}
      {playerDowned && (
        <div className="absolute top-[22%] left-1/2 -translate-x-1/2 w-[360px] max-w-[92vw] p-4 rounded-xl bg-[#240B0E]/95 border border-red-500/60 shadow-2xl pointer-events-none flex flex-col gap-2 text-center">
          <div className="flex items-center justify-center gap-2 text-red-200 font-display font-extrabold text-base uppercase tracking-wider">
            <AlertOctagon className="w-4 h-4 text-red-400 shrink-0" />
            <span>YOU ARE DOWNED — CRAWLING</span>
          </div>

          <div className="flex items-center justify-between text-xs font-mono-num text-red-100">
            <span>Bleed-out Timer</span>
            <span className="font-bold text-white">{Math.ceil(playerBleedoutTime)}s</span>
          </div>
          <div className="w-full h-2 bg-black/70 rounded overflow-hidden border border-red-400/30">
            <div
              className="h-full bg-red-500 transition-all duration-100"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, (playerBleedoutTime / BLEEDOUT_DURATION_SECONDS) * 100)
                )}%`,
              }}
            />
          </div>

          {playerReviveProgress > 0.01 ? (
            <div className="mt-1 flex flex-col gap-1">
              <div className="text-xs font-semibold text-emerald-300">
                {playerBeingDraggedBy ?? 'Teammate'} is reviving you ({Math.round(playerReviveProgress * 100)}%)
              </div>
              <div className="w-full h-2 bg-black/70 rounded overflow-hidden">
                <div
                  className="h-full bg-emerald-400"
                  style={{ width: `${Math.round(playerReviveProgress * 100)}%` }}
                />
              </div>
            </div>
          ) : playerBeingDraggedBy ? (
            <div className="text-xs font-semibold text-amber-200">
              {playerBeingDraggedBy} is dragging you to safety...
            </div>
          ) : (
            <div className="text-xs text-red-100/90 leading-snug">
              {reviveKitCount <= 0
                ? '0 Pharmacy Revive Kits in stock! Core allies are scavenging Pharmacy or dragging you.'
                : aiMode === 'dumb'
                  ? 'DUMB AI active — Press [7] Hold/Rescue to summon a Core teammate!'
                  : 'SMART AI Core teammate is moving to drag & revive you with a Pharmacy Kit.'}
            </div>
          )}
        </div>
      )}

      {/* CENTER RETICLE & HITMARKER */}
      {!modalOpen && !playerDowned && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="relative w-5 h-5 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
            <div className="absolute top-0 w-0.5 h-1.5 bg-white/80" />
            <div className="absolute bottom-0 w-0.5 h-1.5 bg-white/80" />
            <div className="absolute left-0 h-0.5 w-1.5 bg-white/80" />
            <div className="absolute right-0 h-0.5 w-1.5 bg-white/80" />
            {showHitmarker && (
              <svg
                viewBox="0 0 24 24"
                className="absolute w-7 h-7 text-amber-400 drop-shadow-[0_0_3px_rgba(0,0,0,0.95)]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              >
                <line x1="4" y1="4" x2="9" y2="9" />
                <line x1="20" y1="4" x2="15" y2="9" />
                <line x1="4" y1="20" x2="9" y2="15" />
                <line x1="20" y1="20" x2="15" y2="15" />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Reload Progress Bar */}
      {isReloading && !modalOpen && !playerDowned && (
        <div className="absolute top-[54%] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
          <span className="text-[10.5px] font-display font-bold uppercase tracking-widest text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            Reloading
          </span>
          <div className="w-24 h-1.5 bg-[#0E1116]/90 rounded-full overflow-hidden border border-white/15">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${Math.round(reloadProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Stage 2 (<2.8m) Enriched 2D HUD Prompt Pill & Channel Progress Bar (zero blur) */}
      {(revivingAlly || interactionPrompt) && !modalOpen && !playerDowned && (
        <div className="absolute top-[58%] left-1/2 -translate-x-1/2 pointer-events-none">
          {revivingAlly ? (
            <div className="min-w-[270px] px-3.5 py-2.5 rounded-xl tactical-hud border-emerald-400/50 shadow-2xl flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-md tactical-keycap flex items-center justify-center font-mono-num text-xs font-bold text-emerald-300 shrink-0">
                    E
                  </span>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm uppercase tracking-wider text-white leading-none">
                        Reviving {revivingAlly.name}
                      </span>
                      <span className="font-mono-num text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded border bg-emerald-500/20 border-emerald-400/45 text-emerald-300">
                        Channeling
                      </span>
                    </div>
                    <span className="text-[10.5px] text-slate-300 leading-tight mt-0.5">
                      Stay nearby — moving away cancels
                    </span>
                  </div>
                </div>
                <span className="font-mono-num text-xs font-bold text-emerald-300">
                  {Math.round(revivingAlly.reviveProgress * 100)}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-black/70 rounded-full overflow-hidden border border-white/10">
                <div
                  className="h-full bg-emerald-400 transition-all duration-100"
                  style={{ width: `${Math.round(revivingAlly.reviveProgress * 100)}%` }}
                />
              </div>
            </div>
          ) : interactionPrompt ? (
            <div className="min-w-[240px] max-w-[360px] px-3.5 py-2.5 rounded-xl tactical-hud shadow-2xl flex flex-col gap-1.5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-md tactical-keycap flex items-center justify-center font-mono-num text-xs font-extrabold text-amber-400 shrink-0">
                  {interactionPrompt.key}
                </span>
                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-bold text-sm uppercase tracking-wider text-white leading-tight truncate">
                      {interactionPrompt.action}
                    </span>
                    {interactionPrompt.badge && (
                      <span
                        className={`font-mono-num text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded border shrink-0 ${getPromptBadgeClasses(
                          interactionPrompt.badgeTone
                        )}`}
                      >
                        {interactionPrompt.badge}
                      </span>
                    )}
                  </div>
                  {interactionPrompt.detail && (
                    <span className="text-[11px] text-slate-300 leading-tight mt-0.5 truncate">
                      {interactionPrompt.detail}
                    </span>
                  )}
                </div>
              </div>
              {typeof interactionPrompt.progress === 'number' && interactionPrompt.progress > 0 && (
                <div className="w-full h-1.5 bg-black/70 rounded-full overflow-hidden border border-white/10">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-100"
                    style={{ width: `${Math.round(interactionPrompt.progress * 100)}%` }}
                  />
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* Floating 3D-Projected Damage Numbers */}
      {damagePopups.map((p) => (
        <div
          key={p.id}
          className={`damage-popup-anim fixed pointer-events-none font-mono-num font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
            p.crit ? 'text-xl' : 'text-base'
          }`}
          style={{
            left: `${p.screenX}%`,
            top: `${p.screenY}%`,
            color: p.color,
          }}
        >
          {p.text}
        </div>
      ))}

      {/* BOTTOM-LEFT: Frameless Player Vitals + 3D Square Quick Keycaps */}
      <div className="absolute bottom-4 left-4 flex items-end gap-3 pointer-events-auto">
        {/* Frameless Horizontal Bars Column */}
        <div className="w-56 flex flex-col gap-2">
          {/* Archetype + Revive Kits Header Line */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-sm uppercase tracking-wider text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: arch.accentColor }}
              />
              {arch.name}
            </span>
            <span
              className="inline-flex items-center gap-1 font-mono-num text-[11px] font-bold text-emerald-400 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
              title="Shared Pharmacy Revive Kits"
            >
              <Cross className="w-3 h-3" />+{reviveKitCount} Kit{reviveKitCount === 1 ? '' : 's'}
            </span>
          </div>

          {/* Active Weight / Dragging Status Strip */}
          {(hasWeightPenalty || draggingAlly) && (
            <div className="flex items-center gap-2 flex-wrap">
              {hasWeightPenalty && activeDef && (
                <span className="px-1.5 py-0.5 rounded bg-[#0E1116]/88 border border-amber-400/35 font-mono-num text-[10px] font-bold text-amber-300">
                  {activeDef.weightClass} · {speedPct}% SPD
                </span>
              )}
              {draggingAlly && (
                <span className="px-1.5 py-0.5 rounded bg-[#0E1116]/88 border border-sky-400/40 font-mono-num text-[10px] font-bold text-sky-300">
                  DRAG {draggingAlly.name.toUpperCase()} [G]
                </span>
              )}
            </div>
          )}

          {/* Health Bar (Frameless with Glowing End-Cap) */}
          <div className="flex flex-col gap-0.5">
            <div className="flex items-baseline justify-between">
              <span className="font-display font-bold text-[11px] uppercase tracking-[0.12em] text-slate-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                Health
              </span>
              <span
                className={`font-mono-num text-xs font-bold drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] ${
                  isCriticalHp ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {Math.ceil(hp)}
                <span className="text-slate-400 font-normal">/{maxHp}</span>
              </span>
            </div>
            <div className="w-full h-2.5 bg-[#0E1116]/78 rounded-sm border border-white/12 overflow-hidden">
              <div
                className={`relative h-full transition-all duration-100 ${
                  isCriticalHp ? 'bg-red-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${hpPct}%` }}
              >
                {hpPct > 2 && (
                  <span
                    className={`absolute right-0 top-0 bottom-0 w-1 ${
                      isCriticalHp
                        ? 'bg-red-200 shadow-[0_0_8px_#EF4444]'
                        : 'bg-emerald-200 shadow-[0_0_8px_#10B981]'
                    }`}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Stamina Bar */}
          <div className="flex flex-col gap-0.5">
            <div className="flex items-baseline justify-between">
              <span className="font-display font-bold text-[10.5px] uppercase tracking-[0.12em] text-slate-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                Stamina
              </span>
              <span className="font-mono-num text-[11px] font-bold text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                {Math.round(stamina)}
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#0E1116]/78 rounded-sm border border-white/10 overflow-hidden">
              <div
                className="relative h-full bg-amber-400"
                style={{ width: `${staminaPct}%` }}
              >
                {staminaPct > 2 && (
                  <span className="absolute right-0 top-0 bottom-0 w-1 bg-amber-100 shadow-[0_0_7px_#F59E0B]" />
                )}
              </div>
            </div>
          </div>

          {/* Hunger Bar */}
          <div className="flex flex-col gap-0.5">
            <div className="flex items-baseline justify-between">
              <span className="font-display font-bold text-[10.5px] uppercase tracking-[0.12em] text-slate-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                Hunger
              </span>
              <span className="font-mono-num text-[11px] font-bold text-orange-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                {Math.round(hunger)}
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#0E1116]/78 rounded-sm border border-white/10 overflow-hidden">
              <div
                className="relative h-full bg-orange-400"
                style={{ width: `${hungerPct}%` }}
              >
                {hungerPct > 2 && (
                  <span className="absolute right-0 top-0 bottom-0 w-1 bg-orange-100 shadow-[0_0_7px_#FB923C]" />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3D Square Tactile Keycap Buttons: [F] Food, [Q] Heal, [X] Taunt */}
        <div className="flex items-end gap-1.5">
          <button
            type="button"
            disabled={foodCount <= 0 || playerDowned}
            onClick={() => {
              if (consumeFood()) playLootChime();
            }}
            title="Eat Food Ration [F]"
            className={`relative w-12 h-12 rounded-lg tactical-keycap flex flex-col items-center justify-center transition-colors ${
              foodCount > 0 && !playerDowned
                ? 'hover:border-amber-400/50 cursor-pointer'
                : 'opacity-45 cursor-not-allowed'
            }`}
          >
            <span className="absolute top-1 left-1.5 font-mono-num text-[9.5px] font-bold text-slate-400">
              F
            </span>
            <Utensils className="w-4 h-4 text-orange-400 mt-1" />
            <span className="font-mono-num text-[10.5px] font-bold text-white leading-none mt-0.5">
              {foodCount}
            </span>
          </button>

          {(() => {
            const totalHeals = bandageCount + medkitCount;
            const willUseMedkit = medkitCount > 0 && (hp < 45 || bandageCount <= 0);
            const canHeal = totalHeals > 0 && hp < maxHp && !playerDowned;
            return (
              <button
                type="button"
                disabled={!canHeal}
                onClick={() => {
                  if (consumeSmartHeal()) playLootChime();
                }}
                title={
                  willUseMedkit
                    ? `Use Trauma Medkit (+75 HP) [Q] · ${medkitCount} Medkit, ${bandageCount} Bandage`
                    : `Apply Bandage (+35 HP) [Q] · Auto-uses Medkit under 45 HP (${medkitCount} Medkit)`
                }
                className={`relative w-12 h-12 rounded-lg tactical-keycap flex flex-col items-center justify-center transition-colors ${
                  canHeal
                    ? willUseMedkit
                      ? 'border-emerald-400/70 hover:border-emerald-300 cursor-pointer'
                      : 'hover:border-emerald-400/50 cursor-pointer'
                    : 'opacity-45 cursor-not-allowed'
                }`}
              >
                <span className="absolute top-1 left-1.5 font-mono-num text-[9.5px] font-bold text-slate-400">
                  Q
                </span>
                {willUseMedkit ? (
                  <ShieldPlus className="w-4 h-4 text-emerald-300 mt-1" />
                ) : (
                  <Bandage className="w-4 h-4 text-emerald-400 mt-1" />
                )}
                <span className="font-mono-num text-[10.5px] font-bold text-white leading-none mt-0.5">
                  {totalHeals}
                </span>
              </button>
            );
          })()}

          {noisemakerCount > 0 && (
            <button
              type="button"
              disabled={playerDowned}
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' }));
              }}
              title="Throw Noisemaker Lure (6s distraction) [C]"
              className={`relative w-12 h-12 rounded-lg tactical-keycap flex flex-col items-center justify-center transition-colors ${
                !playerDowned
                  ? 'border-amber-400/55 hover:border-amber-300 cursor-pointer'
                  : 'opacity-45 cursor-not-allowed'
              }`}
            >
              <span className="absolute top-1 left-1.5 font-mono-num text-[9.5px] font-bold text-amber-400">
                C
              </span>
              <BellRing className="w-4 h-4 text-amber-400 mt-1" />
              <span className="font-mono-num text-[10.5px] font-bold text-amber-200 leading-none mt-0.5">
                {noisemakerCount}
              </span>
            </button>
          )}

          {arch.hasTaunt && (
            <button
              type="button"
              disabled={tauntCooldown > 0.05 || playerDowned}
              onClick={() => {
                window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX' }));
              }}
              title="Runner Taunt Shout [X]"
              className={`relative w-12 h-12 rounded-lg tactical-keycap flex flex-col items-center justify-center transition-colors ${
                tauntCooldown <= 0.05 && !playerDowned
                  ? 'hover:border-cyan-400/60 cursor-pointer'
                  : 'opacity-55 cursor-not-allowed'
              }`}
            >
              <span className="absolute top-1 left-1.5 font-mono-num text-[9.5px] font-bold text-slate-400">
                X
              </span>
              <Megaphone className="w-4 h-4 text-cyan-400 mt-1" />
              <span className="font-mono-num text-[9.5px] font-bold text-cyan-200 leading-none mt-0.5">
                {tauntCooldown > 0.05 ? `${tauntCooldown.toFixed(0)}s` : 'RDY'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* BOTTOM-CENTER: Compact Squad Command Strip [4-7] */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 hidden lg:flex items-center gap-1 p-1 rounded-xl tactical-hud shadow-[0_6px_20px_rgba(0,0,0,0.45)] pointer-events-auto">
        {squadOrders.map((order) => {
          const isActive = squadCommand === order.id;
          return (
            <button
              key={order.id}
              type="button"
              onClick={() => issueSquadCommand(order.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-display font-bold uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/4 hover:bg-white/10 text-slate-200 border border-white/8'
              }`}
            >
              <span
                className={`font-mono-num text-[10.5px] font-bold ${
                  isActive ? 'text-slate-950' : 'text-amber-400'
                }`}
              >
                {order.keyLabel}
              </span>
              <span>{order.label}</span>
            </button>
          );
        })}
      </div>

      {/* BOTTOM-RIGHT: Pulsing Noise/Aggro + 3-Slot Weapon Hotbar + Collapsed [H] Controls */}
      <div className="absolute bottom-4 right-4 flex flex-col items-end gap-1.5 pointer-events-auto w-[348px] max-w-[92vw]">
        {/* Expandable Controls Cheat-Sheet Popover (expands upward ONLY when [H] is active) */}
        {showControlsLegend && (
          <div className="w-full p-3 rounded-xl tactical-hud shadow-2xl text-[11px] text-slate-300 grid grid-cols-2 gap-x-3 gap-y-1.5">
            <div className="col-span-2 flex items-center justify-between pb-1.5 mb-0.5 border-b border-white/10">
              <span className="font-display font-bold uppercase tracking-wider text-xs text-amber-400">
                Tactical Keybinds
              </span>
              <span className="font-mono-num text-[10px] text-slate-400">[H] Hide</span>
            </div>
            <div>
              <span className="font-mono-num text-white font-semibold">WASD</span> Move ·{' '}
              <span className="font-mono-num text-white font-semibold">Shift</span> Sprint
            </div>
            <div>
              <span className="font-mono-num text-white font-semibold">Space</span> Jump ·{' '}
              <span className="font-mono-num text-white font-semibold">R</span> Reload
            </div>
            <div>
              <span className="font-mono-num text-white font-semibold">LMB</span> Fire ·{' '}
              <span className="font-mono-num text-white font-semibold">E</span> Loot / Revive
            </div>
            <div>
              <span className="font-mono-num text-white font-semibold">Tab/I</span> Pack ·{' '}
              <span className="font-mono-num text-white font-semibold">V</span> Camera
            </div>
            <div>
              <span className="font-mono-num text-white font-semibold">T</span> Ally / Survivor ·{' '}
              <span className="font-mono-num text-white font-semibold">M</span> Map
            </div>
            <div>
              <span className="font-mono-num text-white font-semibold">G</span> Drag Ally ·{' '}
              <span className="font-mono-num text-white font-semibold">X</span> Taunt
            </div>
            <div>
              <span className="font-mono-num text-white font-semibold">4–7</span> Orders ·{' '}
              <span className="font-mono-num text-white font-semibold">1–3</span> Weapons
            </div>
            <div>
              <span className="font-mono-num text-white font-semibold">F/Q</span> Food/Heal ·{' '}
              <span className="font-mono-num text-amber-300 font-semibold">C</span> Lure ·{' '}
              <span className="font-mono-num text-amber-300 font-semibold">P/~</span> Menu
            </div>
          </div>
        )}

        {/* Pulsing Noise & Aggro Meter */}
        <div
          className={`w-full px-3 py-1.5 rounded-lg tactical-hud flex items-center justify-between gap-2.5 ${
            isAlerted ? 'border-red-500/50' : ''
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Flame
              className={`w-3.5 h-3.5 shrink-0 ${
                isAlerted ? 'text-red-400 aggro-pulse-anim' : 'text-slate-400'
              }`}
            />
            <span className="font-display font-bold text-xs uppercase tracking-wider text-white truncate">
              {activeAggroCount > 0
                ? `${activeAggroCount} Hostile${activeAggroCount > 1 ? 's' : ''} Alerted`
                : 'Low Profile'}
            </span>
            {arch.aggroMult > 1 && (
              <span className="font-mono-num text-[9.5px] text-amber-300 shrink-0">2x AGGRO</span>
            )}
            {arch.noiseMult < 1 && (
              <span className="font-mono-num text-[9.5px] text-emerald-300 shrink-0">-20% NOISE</span>
            )}
          </div>

          <div className="w-24 h-1.5 bg-black/65 rounded-full overflow-hidden shrink-0 border border-white/10">
            <div
              className={`h-full transition-all duration-100 ${
                noiseLevel > 60
                  ? 'bg-red-500'
                  : noiseLevel > 25
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.max(4, Math.min(100, noiseLevel))}%` }}
            />
          </div>
        </div>

        {/* 3-Slot Weapon Hotbar */}
        <div className="grid grid-cols-3 gap-1.5 w-full">
          {([0, 1, 2] as const).map((idx) => {
            const inst = slots[idx];
            const def = inst ? WEAPONS[inst.id] : null;
            const isSelected = activeSlot === idx;
            const isEmpty = !def || !inst;
            const slotSpd = def
              ? Math.round(getEffectiveWeaponMoveSpeed(def.moveSpeedMult, arch) * 100)
              : 100;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveSlot(idx)}
                className={`flex flex-col justify-between text-left p-2 rounded-lg border transition-colors min-h-[68px] cursor-pointer ${
                  isSelected
                    ? 'bg-[#171B24]/95 border-amber-400 shadow-[0_0_0_1px_rgba(245,158,11,0.45)]'
                    : isEmpty
                      ? 'tactical-hud opacity-55 hover:opacity-80'
                      : 'tactical-hud hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={`font-mono-num text-[10.5px] font-bold ${
                      isSelected ? 'text-amber-400' : 'text-slate-500'
                    }`}
                  >
                    [{idx + 1}]
                  </span>
                  {def && (
                    <span className="text-[9.5px] font-mono-num text-slate-400">{slotSpd}%</span>
                  )}
                </div>

                {def && inst ? (
                  <>
                    <div className="font-display font-bold text-[13px] uppercase tracking-wide text-white truncate mt-0.5 leading-tight">
                      {getWeaponShortName(inst)}
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] font-mono-num mt-0.5">
                      <span className="text-slate-400 text-[9.5px]">{def.weightClass}</span>
                      <span
                        className={
                          def.kind === 'ranged' && inst.ammo === 0
                            ? 'text-red-400 font-bold'
                            : 'text-amber-300 font-bold'
                        }
                      >
                        {def.kind === 'melee' ? '∞' : `${inst.ammo}/${inst.reserve}`}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="text-[10.5px] font-mono-num text-slate-500 mt-2">EMPTY</div>
                )}
              </button>
            );
          })}
        </div>

        {/* Compact Utility Row: Backpack [Tab], Camera [V], Controls Toggle [H] */}
        <div className="flex items-center justify-end gap-1.5 w-full">
          <button
            type="button"
            onClick={() => toggleInventory()}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md tactical-hud text-[10.5px] font-mono-num font-semibold cursor-pointer transition-colors ${
              backpackCount >= maxBackpackSlots
                ? 'border-amber-400/50 text-amber-300'
                : 'text-slate-300 hover:text-white hover:border-white/25'
            }`}
            title="Open Backpack Inventory (Tab or I)"
          >
            <Backpack className="w-3 h-3 text-amber-400" />
            <span>
              [Tab] {backpackCount}/{maxBackpackSlots}
            </span>
          </button>

          <button
            type="button"
            onClick={() => toggleCameraMode()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md tactical-hud text-[10.5px] font-mono-num font-semibold text-slate-300 hover:text-white hover:border-white/25 cursor-pointer transition-colors"
            title="Toggle First / Third Person (V)"
          >
            <Eye className="w-3 h-3 text-amber-400" />
            <span>[V] {cameraMode === 'first' ? '1ST' : '3RD'}</span>
          </button>

          <button
            type="button"
            onClick={toggleControlsLegend}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md tactical-hud text-[10.5px] font-mono-num font-semibold cursor-pointer transition-colors ${
              showControlsLegend
                ? 'border-amber-400/60 text-amber-300'
                : 'text-slate-300 hover:text-white hover:border-white/25'
            }`}
            title="Toggle Controls Reference (H)"
          >
            <Keyboard className="w-3 h-3 text-amber-400" />
            <span>[H] Controls</span>
          </button>
        </div>
      </div>
    </div>
  );
}
