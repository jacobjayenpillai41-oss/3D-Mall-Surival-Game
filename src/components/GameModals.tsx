import { Check, Crosshair, Lock, Monitor, Play, Settings, ShieldAlert } from 'lucide-react';
import { ARCHETYPE_LIST, ARCHETYPES } from '../data/archetypes';
import { DIFFICULTIES, DIFFICULTY_LIST } from '../data/difficulty';
import { useGameStore } from '../store/useGameStore';
import { syncAudioVolume, unlockAudio } from '../audio/sfx';
import { startMusicEngine } from '../audio/musicEngine';

export const CREATOR_YOUTUBE_URL = 'https://www.youtube.com/@jacobpillai';
export const CREATOR_GITHUB_URL = 'https://github.com/jacobjayenpillai41-oss/3D-Mall-Surival-Game';

export function YouTubeGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814ZM9.545 15.568V8.432L15.818 12l-6.273 3.568Z" />
    </svg>
  );
}

export function GitHubGlyph({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function AtriumShieldMark() {
  return (
    <svg
      viewBox="0 0 36 42"
      fill="none"
      className="w-7 h-8 sm:w-8 sm:h-9 shrink-0"
      aria-hidden="true"
    >
      <path
        d="M3 4.5C3 3.67 3.67 3 4.5 3h27c.83 0 1.5.67 1.5 1.5v19.2c0 1.6-.77 3.1-2.08 4.02L18 39 5.08 27.72A4.9 4.9 0 0 1 3 23.7V4.5Z"
        fill="rgba(245, 158, 11, 0.16)"
        stroke="#F59E0B"
        strokeWidth="2.2"
      />
      <path
        d="M10.5 13.5 18 20.5l7.5-7"
        stroke="#FBBF24"
        strokeWidth="2.4"
        strokeLinecap="square"
      />
      <path
        d="M10.5 21.5 18 28.5l7.5-7"
        stroke="#F59E0B"
        strokeWidth="2.4"
        strokeLinecap="square"
      />
    </svg>
  );
}

function CornerBrackets({ active = false }: { active?: boolean }) {
  const tone = active ? 'border-amber-400/80' : 'border-white/22';
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 border-t border-l ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1.5 right-1.5 w-2.5 h-2.5 border-t border-r ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1.5 left-1.5 w-2.5 h-2.5 border-b border-l ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1.5 right-1.5 w-2.5 h-2.5 border-b border-r ${tone}`}
      />
    </>
  );
}

function OperatorSilhouette({ badge }: { badge: 'medic' | 'recon' | 'support' }) {
  return (
    <div className="relative flex flex-col items-center">
      <svg viewBox="0 0 36 36" fill="none" className="w-9 h-9 text-slate-300/80" aria-hidden="true">
        <circle cx="18" cy="11" r="5.5" fill="currentColor" />
        <path
          d="M7.5 30.5c0-5.8 4.7-10.5 10.5-10.5s10.5 4.7 10.5 10.5v1.5h-21v-1.5Z"
          fill="currentColor"
        />
      </svg>
      <span className="absolute -bottom-0.5 -right-1 w-4 h-4 rounded-full bg-[#0E131B] border border-white/25 flex items-center justify-center text-[9px] font-mono-num font-bold text-slate-200">
        {badge === 'medic' ? '+' : badge === 'recon' ? '⌖' : '⚙'}
      </span>
    </div>
  );
}

const HEADER_SHORTCUTS = [
  { key: '4-7', label: 'Squad Orders' },
  { key: 'T', label: 'Gear / Recruit' },
  { key: 'V', label: 'Camera' },
  { key: 'M', label: 'Map' },
  { key: 'P', label: 'Pause' },
] as const;

export function GameModals() {
  const status = useGameStore((s) => s.status);
  const selectedArchetype = useGameStore((s) => s.selectedArchetype);
  const selectArchetype = useGameStore((s) => s.selectArchetype);
  const difficulty = useGameStore((s) => s.difficulty);
  const setDifficulty = useGameStore((s) => s.setDifficulty);
  const aiMode = useGameStore((s) => s.aiMode);
  const startGame = useGameStore((s) => s.startGame);
  const openSettings = useGameStore((s) => s.openSettings);

  if (status !== 'title') return null;

  const activeArch = ARCHETYPES[selectedArchetype];
  const activeDiff = DIFFICULTIES[difficulty];

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto backdrop-blur-[2px]"
      style={{
        background:
          'linear-gradient(180deg, rgba(7, 10, 15, 0.56) 0%, rgba(9, 13, 19, 0.36) 28%, rgba(8, 11, 16, 0.80) 64%, rgba(6, 8, 12, 0.96) 100%)',
      }}
    >
      {/* Main Full-Viewport Content Area */}
      <div className="w-full max-w-[1380px] mx-auto px-4 sm:px-8 pt-5 sm:pt-7 pb-4 flex-1 flex flex-col justify-between gap-5">
        {/* Subtle Non-Blocking Mobile / Narrow Viewport Notice */}
        <div className="md:hidden flex items-center gap-2.5 px-3 py-2 rounded-lg bg-amber-500/14 border border-amber-500/40 text-[11px] text-amber-200">
          <Monitor className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Best experienced on Desktop with Keyboard + Mouse</span>
        </div>

        {/* Top Hero Header */}
        <header className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-[11px] sm:text-xs font-mono-num font-bold uppercase tracking-[0.14em] text-amber-400">
              <span>3 Floors</span>
              <span className="text-amber-500/70" aria-hidden="true">
                ▪
              </span>
              <span>30 Stores</span>
              <span className="text-amber-500/70" aria-hidden="true">
                ▪
              </span>
              <span>7-Day Extraction</span>
            </div>

            <div className="flex items-center gap-3 mt-1">
              <h1 className="font-display text-5xl sm:text-6xl font-extrabold uppercase text-white tracking-wider leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
                Atrium 7
              </h1>
              <AtriumShieldMark />
            </div>

            <p className="text-xs sm:text-sm text-slate-200/90 mt-2.5 leading-relaxed drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
              Command a 4-player Quad across 3 open-atrium floors and 30 escalating stores.
              <br className="hidden sm:inline" /> Pick 1 of 7 Squad Archetypes — 3 autonomous AI
              teammates deploy beside you.
            </p>
          </div>

          <div className="flex flex-col lg:items-end gap-3 shrink-0">
            <button
              type="button"
              onClick={openSettings}
              className="self-start lg:self-end inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#111620]/85 hover:bg-[#192130] border border-white/20 hover:border-amber-400/60 text-xs font-display font-bold uppercase tracking-widest text-slate-100 transition-colors cursor-pointer shadow-lg backdrop-blur-md"
            >
              <Settings className="w-3.5 h-3.5 text-slate-300" />
              <span>Settings</span>
            </button>

            <div className="hidden sm:flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11.5px] text-slate-200/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
              {HEADER_SHORTCUTS.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <kbd className="px-1.5 py-0.5 rounded bg-[#0D121A]/90 border border-white/18 font-mono-num text-[10px] font-semibold text-slate-100">
                    [{item.key}]
                  </kbd>
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          </div>
        </header>

        {/* Middle + Bottom Tactical Selection Block */}
        <div className="mt-auto space-y-3.5">
          {/* Grid Section Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-sm sm:text-base font-bold uppercase tracking-wider text-white">
              <span>Select Squad Archetype</span>
              <span className="text-slate-400" aria-hidden="true">
                ▪
              </span>
              <span>7 Roles</span>
            </div>
            <span className="text-xs text-slate-300/90">
              3 unique AI roles deploy automatically · All 4 start with Crowbars
            </span>
          </div>

          {/* 4x2 Symmetrical Grid (7 Archetypes + 8th AI Squad Auto-Fill Card) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {ARCHETYPE_LIST.map((arch) => {
              const isSelected = arch.id === selectedArchetype;
              return (
                <button
                  key={arch.id}
                  type="button"
                  onClick={() => selectArchetype(arch.id)}
                  className={`relative overflow-hidden text-left p-4 rounded-xl border transition-all duration-150 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isSelected
                      ? 'tactical-start-card-selected border-amber-400'
                      : 'tactical-start-card border-white/14 hover:border-white/30'
                  }`}
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 tactical-amber-grid-bg"
                    />
                  )}
                  <CornerBrackets active={isSelected} />

                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-[3px] shrink-0"
                          style={{ backgroundColor: arch.accentColor }}
                        />
                        <span className="font-display font-extrabold uppercase text-lg text-white tracking-wide truncate leading-none">
                          {arch.name}
                        </span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                    </div>

                    <div
                      className="text-xs font-medium mt-1"
                      style={{ color: arch.accentColor }}
                    >
                      {arch.roleTag}
                    </div>

                    <ul className="mt-3 pt-2.5 border-t border-white/10 space-y-1.5">
                      {arch.perks.map((perk) => (
                        <li
                          key={perk}
                          className="text-[11.5px] text-slate-200/90 leading-snug flex items-start gap-2"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: arch.accentColor }}
                          />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Framed 3-Column Bottom Stat Bar */}
                  <div
                    className={`relative z-10 mt-3.5 grid grid-cols-3 divide-x divide-white/10 rounded-md py-1.5 px-1 text-center font-mono-num text-[11px] border ${
                      isSelected
                        ? 'bg-[#090C11]/90 border-amber-500/35'
                        : 'bg-[#090C11]/82 border-white/10'
                    }`}
                  >
                    <div className="px-1">
                      <span className="text-slate-400 mr-1">HP</span>
                      <span className="font-bold text-white">{arch.maxHp}</span>
                    </div>
                    <div className="px-1">
                      <span className="text-slate-400 mr-1">PACK</span>
                      <span className="font-bold text-white">{arch.maxBackpackSlots}</span>
                    </div>
                    <div className="px-1">
                      <span className="text-slate-400 mr-1">REV</span>
                      <span className="font-bold text-white">{arch.reviveDuration}s</span>
                    </div>
                  </div>
                </button>
              );
            })}

            {/* 8th Symmetrical Card: AI Squad Auto-Fill (3) */}
            <div className="relative overflow-hidden p-4 rounded-xl border border-white/14 tactical-start-card flex flex-col justify-between">
              <CornerBrackets />

              {/* Subtle Radar Crosshair Motif in Top-Right */}
              <svg
                viewBox="0 0 120 120"
                fill="none"
                className="pointer-events-none absolute -top-2 -right-2 w-28 h-28 text-slate-400/20"
                aria-hidden="true"
              >
                <circle cx="68" cy="52" r="36" stroke="currentColor" strokeWidth="1" />
                <circle cx="68" cy="52" r="22" stroke="currentColor" strokeWidth="1" />
                <line x1="68" y1="8" x2="68" y2="96" stroke="currentColor" strokeWidth="1" />
                <line x1="24" y1="52" x2="112" y2="52" stroke="currentColor" strokeWidth="1" />
              </svg>

              <div className="relative z-10">
                <div className="flex items-center gap-2">
                  <Crosshair className="w-4 h-4 text-slate-300 shrink-0" />
                  <span className="font-display font-extrabold uppercase text-lg text-white tracking-wide leading-none">
                    AI Squad Auto-Fill (3)
                  </span>
                </div>

                <p className="text-xs text-slate-300/90 mt-2 leading-relaxed">
                  {selectedArchetype === 'medic'
                    ? '3 Unpicked Roles Deploy Automatically'
                    : 'Guaranteed Medic + 2 Unpicked Roles'}
                  <br />
                  <span className="text-slate-400">All 4 Start With Crowbars</span>
                </p>
              </div>

              <div className="relative z-10 my-3 flex items-center justify-center gap-5">
                <OperatorSilhouette badge="medic" />
                <OperatorSilhouette badge="recon" />
                <OperatorSilhouette badge="support" />
              </div>

              <div className="relative z-10 pt-2 border-t border-white/10 text-center font-mono-num text-[10.5px] uppercase tracking-[0.12em] text-slate-400">
                AI Teammate Deployment Ready
              </div>
            </div>
          </div>

          {/* Difficulty Mode Selector (Start Screen Only — Locked Once Deployed) */}
          <div className="pt-0.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                <span>Difficulty Preset</span>
                <span className="text-slate-500" aria-hidden="true">
                  ▪
                </span>
                <span className="text-slate-300 font-normal normal-case text-xs">
                  Controls zombie density, combat intensity & loot pacing
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-mono-num text-[10.5px] text-slate-400">
                <Lock className="w-3 h-3 text-slate-500" />
                Locked once Day 1 begins
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {DIFFICULTY_LIST.map((preset) => {
                const isSelected = preset.id === difficulty;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setDifficulty(preset.id);
                      unlockAudio();
                      syncAudioVolume();
                      startMusicEngine();
                    }}
                    className={`relative text-left px-3.5 py-2.5 rounded-lg border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#121823]/95 shadow-[0_0_20px_rgba(0,0,0,0.45)]'
                        : 'bg-[#0B0F16]/85 border-white/12 hover:border-white/28 hover:bg-[#101622]/90'
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: preset.accentColor,
                            boxShadow: `0 0 18px ${preset.accentColor}26`,
                          }
                        : undefined
                    }
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                          style={{ backgroundColor: preset.accentColor }}
                        />
                        <span className="font-display font-extrabold uppercase text-sm tracking-wider text-white">
                          {preset.label}
                        </span>
                        <span
                          className="font-mono-num text-[10px] font-semibold uppercase tracking-wide"
                          style={{ color: preset.accentColor }}
                        >
                          {preset.tagline}
                        </span>
                      </div>
                      <div className="font-mono-num text-[10.5px] text-slate-400 mt-1 truncate">
                        {preset.summary}
                      </div>
                    </div>
                    {isSelected && (
                      <Check
                        className="w-4 h-4 shrink-0"
                        style={{ color: preset.accentColor }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Summary Bar + Glowing Amber Deploy CTA */}
          <div className="flex flex-col lg:flex-row items-stretch gap-3.5 pt-0.5">
            <div className="relative flex-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 py-3.5 rounded-lg bg-[#0D1118]/92 border border-white/14 backdrop-blur-md">
              <CornerBrackets />

              <span
                className="w-3 h-3 rounded-[3px] shrink-0"
                style={{ backgroundColor: activeArch.accentColor }}
              />
              <span className="font-display font-extrabold uppercase text-lg text-white tracking-wide leading-none">
                {activeArch.name}
              </span>

              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-num text-xs text-slate-300">{activeArch.maxHp} HP</span>

              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-num text-xs text-slate-300">
                {activeArch.maxBackpackSlots}-SLOT PACK
              </span>

              {activeArch.startingBandages > 0 && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono-num text-xs text-emerald-400">
                    +{activeArch.startingBandages} BANDAGE{activeArch.startingBandages > 1 ? 'S' : ''}
                  </span>
                </>
              )}

              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span
                className="font-mono-num text-xs font-bold uppercase"
                style={{ color: activeDiff.accentColor }}
              >
                {activeDiff.label}
              </span>

              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span
                className={`font-mono-num text-xs font-semibold ${
                  aiMode === 'smart' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {aiMode.toUpperCase()} AI
              </span>
            </div>

            <div className="lg:w-[310px] shrink-0 p-1 rounded-xl border border-amber-400/55 bg-amber-500/10 shadow-[0_0_28px_rgba(245,158,11,0.28)]">
              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  syncAudioVolume();
                  startMusicEngine();
                  startGame();
                }}
                className="w-full h-full flex items-center justify-center gap-2.5 py-3 px-6 rounded-lg bg-gradient-to-b from-[#FBBF24] to-[#D97706] hover:from-[#FCD34D] hover:to-[#F59E0B] text-slate-950 font-display font-extrabold uppercase tracking-wider text-lg transition-all cursor-pointer whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Deploy Quad — Day 1</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Edge-to-Edge Tactical Dark Glass Footer Strip */}
      <footer className="w-full border-t border-white/10 bg-[#070A0F]/92 px-4 sm:px-8 py-2.5">
        <div className="max-w-[1380px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-2.5 text-[11.5px] text-slate-400">
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <span className="text-slate-300 font-medium">Created by jacobpillai</span>
            <span className="text-white/20" aria-hidden="true">
              ·
            </span>
            <span>MIT License</span>
          </div>

          <div className="flex flex-wrap items-center justify-center lg:justify-end gap-x-4 gap-y-2">
            <div className="hidden md:flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400">
              <span>
                <strong className="font-mono-num text-slate-200">WASD</strong> Move
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="font-mono-num text-slate-200">LMB</strong> Attack
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="font-mono-num text-slate-200">E</strong> Loot
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="font-mono-num text-slate-200">T</strong> Ally/Survivor
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="font-mono-num text-slate-200">Tab</strong> Bag
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="font-mono-num text-slate-200">L</strong> Light
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="font-mono-num text-slate-200">M</strong> Map
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span>
                <strong className="font-mono-num text-slate-200">P</strong> Settings
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={CREATOR_YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-red-500/15 border border-white/14 hover:border-red-400/50 text-[11px] font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap"
              >
                <YouTubeGlyph className="w-3.5 h-3.5 text-red-500" />
                <span>YouTube @jacobpillai</span>
              </a>
              <a
                href={CREATOR_GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-amber-500/15 border border-white/14 hover:border-amber-400/50 text-[11px] font-medium text-slate-200 hover:text-white transition-colors whitespace-nowrap"
              >
                <GitHubGlyph className="w-3.5 h-3.5 text-slate-200" />
                <span>GitHub</span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}



