import type { CSSProperties } from 'react';
import {
  ArrowLeft,
  Camera,
  Gauge,
  Lock,
  Pause,
  Play,
  Radio,
  Sliders,
  Skull,
  UserCheck,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DIFFICULTIES } from '../data/difficulty';
import { useGameStore, type GfxMode } from '../store/useGameStore';
import { playLootChime, syncAudioVolume, unlockAudio } from '../audio/sfx';
import { startMusicEngine } from '../audio/musicEngine';
import {
  CREATOR_GITHUB_URL,
  CREATOR_YOUTUBE_URL,
  GitHubGlyph,
  YouTubeGlyph,
} from './GameModals';

function SectionCorners({ tone = 'border-white/25' }: { tone?: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r ${tone}`}
      />
    </>
  );
}

function ButtonFrameBrackets({
  tone = 'border-white/30',
  children,
}: {
  tone?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative p-1.5">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-0 w-3 h-2.5 border-t-2 border-l-2 rounded-tl-[3px] ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 right-0 w-3 h-2.5 border-t-2 border-r-2 rounded-tr-[3px] ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 left-0 w-3 h-2.5 border-b-2 border-l-2 rounded-bl-[3px] ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 right-0 w-3 h-2.5 border-b-2 border-r-2 rounded-br-[3px] ${tone}`}
      />
      {children}
    </div>
  );
}

export function SettingsPauseModal() {
  const showSandboxTools = useGameStore((s) => s.showSandboxTools);
  const setShowSandboxTools = useGameStore((s) => s.setShowSandboxTools);
  const status = useGameStore((s) => s.status);
  const isSettingsOpen = useGameStore((s) => s.isSettingsOpen);
  const closeSettings = useGameStore((s) => s.closeSettings);
  const returnToTitle = useGameStore((s) => s.returnToTitle);

  const gfxMode = useGameStore((s) => s.gfxMode);
  const setGfxMode = useGameStore((s) => s.setGfxMode);
  const showFps = useGameStore((s) => s.showFps);
  const setShowFps = useGameStore((s) => s.setShowFps);

  const masterVolume = useGameStore((s) => s.masterVolume);
  const setMasterVolume = useGameStore((s) => s.setMasterVolume);
  const musicVolume = useGameStore((s) => s.musicVolume);
  const setMusicVolume = useGameStore((s) => s.setMusicVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const setSfxVolume = useGameStore((s) => s.setSfxVolume);
  const isMuted = useGameStore((s) => s.isMuted);
  const toggleMute = useGameStore((s) => s.toggleMute);

  const difficulty = useGameStore((s) => s.difficulty);
  const mouseSensitivity = useGameStore((s) => s.mouseSensitivity);
  const setMouseSensitivity = useGameStore((s) => s.setMouseSensitivity);
  const defaultCameraMode = useGameStore((s) => s.defaultCameraMode);
  const setDefaultCameraMode = useGameStore((s) => s.setDefaultCameraMode);
  const aiMode = useGameStore((s) => s.aiMode);
  const setAiMode = useGameStore((s) => s.setAiMode);

  const squadMembers = useGameStore((s) => s.squadMembers);
  const playerDowned = useGameStore((s) => s.playerDowned);
  const triggerTestDownAlly = useGameStore((s) => s.triggerTestDownAlly);
  const triggerTestDownSelf = useGameStore((s) => s.triggerTestDownSelf);
  const triggerTestRespawnAlly = useGameStore((s) => s.triggerTestRespawnAlly);
  const jumpToDay7Extraction = useGameStore((s) => s.jumpToDay7Extraction);

  if (!isSettingsOpen) return null;

  const isPlaying = status === 'playing';
  const activeDiff = DIFFICULTIES[difficulty];
  const coreMembers = squadMembers.filter((m) => m.isCore);
  const anyCoreAlive = coreMembers.some((m) => m.status === 'alive');
  const anyCoreDead = coreMembers.some((m) => m.status === 'dead');

  const gfxOptions: { id: GfxMode; label: string; desc: string }[] = [
    { id: 'potato', label: 'POTATO', desc: '1.0x DPR · No Shadows · Max FPS' },
    { id: 'balanced', label: 'BALANCED', desc: '1.15x DPR · 1024 Shadows (30Hz)' },
    { id: 'normal', label: 'NORMAL', desc: 'Auto 1.0–1.35x DPR · 1024 Shadows (30Hz) · Full FX' },
  ];

  const volumePct = isMuted ? 0 : Math.round(masterVolume * 100);
  const musicPct = isMuted ? 0 : Math.round(musicVolume * 100);
  const sfxPct = isMuted ? 0 : Math.round(sfxVolume * 100);
  const sensPct = Math.round(((Math.round(mouseSensitivity * 100) - 30) / (250 - 30)) * 100);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06080C]/72 backdrop-blur-[10px] overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSettings();
      }}
    >
      <div className="relative w-full max-w-[920px] rounded-2xl tactical-glass-modal shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden my-auto">
        {/* Header Band with Subtle Corner Brackets */}
        <div className="relative flex items-center justify-between px-6 sm:px-7 py-5 border-b border-white/12 bg-white/[0.015]">
          <SectionCorners tone="border-white/25" />

          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/65 shadow-[0_0_16px_rgba(245,158,11,0.22)] flex items-center justify-center text-amber-400 shrink-0">
              {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Sliders className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-[26px] font-extrabold uppercase tracking-wider text-white leading-none">
                {isPlaying ? 'System Paused · Settings' : 'Tactical Settings'}
              </h2>
              <p className="text-xs font-mono-num text-slate-400 mt-1.5">
                {isPlaying
                  ? 'Simulation frozen · Press [P], [~], or [ESC] to resume'
                  : 'All preferences save automatically across sessions'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeSettings}
            className="w-9 h-9 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/16 hover:border-white/30 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-Column Settings Body */}
        <div className="relative px-6 sm:px-7 py-5 max-h-[68vh] overflow-y-auto">
          <SectionCorners tone="border-white/20" />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* LEFT COLUMN: Graphics & Display + Audio */}
            <div className="space-y-5">
              {/* 1. GRAPHICS & DISPLAY */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-amber-400">
                    <Gauge className="w-4 h-4" />
                    Graphics & Display
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    Zero WebGL context reset
                  </span>
                </div>

                {/* Vertical Stacked Graphics Preset Cards */}
                <div className="space-y-2">
                  {gfxOptions.map((opt) => {
                    const active = gfxMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGfxMode(opt.id)}
                        className={`w-full px-4 py-3 rounded-lg border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-white/[0.03] border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.16)]'
                            : 'bg-white/[0.025] border-white/12 hover:bg-white/[0.05] hover:border-white/25'
                        }`}
                      >
                        <div
                          className={`font-display text-sm font-extrabold uppercase tracking-wider leading-none ${
                            active ? 'text-amber-300' : 'text-white'
                          }`}
                        >
                          {opt.label}
                        </div>
                        <div className="text-[11.5px] text-slate-400 mt-1">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Framed Live FPS Toggle Card */}
                <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white/[0.025] border border-white/12">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-white">
                      Show Live FPS Counter
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Display tabular frame rate inside the top status pill
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showFps}
                    onClick={() => setShowFps(!showFps)}
                    className={`min-w-[46px] px-3 py-1.5 rounded-md font-mono-num text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
                      showFps
                        ? 'bg-emerald-500/18 border-emerald-400/70 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                        : 'bg-white/[0.04] border-white/16 text-slate-400 hover:text-white'
                    }`}
                  >
                    {showFps ? 'ON' : 'OFF'}
                  </button>
                </div>
              </section>

              {/* 2. AUDIO */}
              <section className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-amber-400">
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    Audio
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      toggleMute();
                      syncAudioVolume();
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-mono-num text-[11px] font-bold border transition-colors cursor-pointer ${
                      isMuted
                        ? 'bg-red-500/20 border-red-500/60 text-red-300'
                        : 'bg-white/[0.04] border-white/16 text-slate-200 hover:bg-white/[0.08]'
                    }`}
                  >
                    {isMuted ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    {isMuted ? 'MUTED' : 'SFX ACTIVE'}
                  </button>
                </div>

                {/* Framed Audio Volume Sliders Card (Master, Music & Ambience, SFX) */}
                <div className="space-y-2.5 px-4 py-3 rounded-lg bg-white/[0.025] border border-white/12">
                  <div className="flex items-center gap-3.5">
                    <div className="min-w-[116px] text-[12.5px] font-semibold text-white">
                      Master Volume
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(masterVolume * 100)}
                      onChange={(e) => {
                        const next = Number(e.target.value) / 100;
                        setMasterVolume(next);
                        syncAudioVolume();
                      }}
                      onMouseUp={() => {
                        unlockAudio();
                        syncAudioVolume();
                        startMusicEngine();
                        playLootChime();
                      }}
                      onTouchEnd={() => {
                        unlockAudio();
                        syncAudioVolume();
                        startMusicEngine();
                        playLootChime();
                      }}
                      style={{ '--range-pct': `${volumePct}%` } as CSSProperties}
                      className="flex-1 tactical-range"
                      aria-label="Master Volume"
                    />
                    <span className="min-w-[48px] px-2 py-0.5 rounded-md bg-[#090C11] border border-white/12 text-center font-mono-num text-[11px] font-bold text-amber-400">
                      {volumePct}%
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5 pt-2 border-t border-white/8">
                    <div className="min-w-[116px] text-[12px] font-medium text-slate-300">
                      Music & Ambience
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(musicVolume * 100)}
                      onChange={(e) => {
                        const next = Number(e.target.value) / 100;
                        setMusicVolume(next);
                        unlockAudio();
                        syncAudioVolume();
                        startMusicEngine();
                      }}
                      style={{ '--range-pct': `${musicPct}%` } as CSSProperties}
                      className="flex-1 tactical-range"
                      aria-label="Music and Ambience Volume"
                    />
                    <span className="min-w-[48px] px-2 py-0.5 rounded-md bg-[#090C11] border border-white/12 text-center font-mono-num text-[11px] font-bold text-amber-400">
                      {musicPct}%
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5 pt-2 border-t border-white/8">
                    <div className="min-w-[116px] text-[12px] font-medium text-slate-300">
                      SFX Volume
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(sfxVolume * 100)}
                      onChange={(e) => {
                        const next = Number(e.target.value) / 100;
                        setSfxVolume(next);
                        syncAudioVolume();
                      }}
                      onMouseUp={() => {
                        unlockAudio();
                        syncAudioVolume();
                        playLootChime();
                      }}
                      onTouchEnd={() => {
                        unlockAudio();
                        syncAudioVolume();
                        playLootChime();
                      }}
                      style={{ '--range-pct': `${sfxPct}%` } as CSSProperties}
                      className="flex-1 tactical-range"
                      aria-label="SFX Volume"
                    />
                    <span className="min-w-[48px] px-2 py-0.5 rounded-md bg-[#090C11] border border-white/12 text-center font-mono-num text-[11px] font-bold text-amber-400">
                      {sfxPct}%
                    </span>
                  </div>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: Gameplay & Controls + Sandbox Toggle */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-amber-400">
                  <Camera className="w-4 h-4" />
                  Gameplay & Controls
                </span>
              </div>

              {/* Look Sensitivity Slider Card */}
              <div className="flex items-center gap-3.5 px-4 py-3 rounded-lg bg-white/[0.025] border border-white/12">
                <div className="min-w-[120px]">
                  <div className="text-[13px] font-semibold text-white leading-tight">
                    Look Sensitivity
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5">
                    Pointer Lock & Right-Drag
                  </div>
                </div>
                <input
                  type="range"
                  min={30}
                  max={250}
                  step={5}
                  value={Math.round(mouseSensitivity * 100)}
                  onChange={(e) => setMouseSensitivity(Number(e.target.value) / 100)}
                  style={{ '--range-pct': `${sensPct}%` } as CSSProperties}
                  className="flex-1 tactical-range"
                  aria-label="Mouse Look Sensitivity"
                />
                <span className="min-w-[56px] px-2 py-1 rounded-md bg-[#090C11] border border-white/12 text-center font-mono-num text-xs font-bold text-amber-400">
                  {mouseSensitivity.toFixed(2)}x
                </span>
              </div>

              {/* Default Camera Row Card */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white/[0.025] border border-white/12">
                <span className="text-[13px] font-semibold text-white whitespace-nowrap">
                  Default Camera
                </span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#090C11] border border-white/12">
                  <button
                    type="button"
                    onClick={() => setDefaultCameraMode('first')}
                    className={`px-3 py-1 rounded-md font-mono-num text-[11px] font-bold transition-colors cursor-pointer ${
                      defaultCameraMode === 'first'
                        ? 'bg-gradient-to-b from-[#FBBF24] to-[#D97706] text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    1ST
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultCameraMode('third')}
                    className={`px-3 py-1 rounded-md font-mono-num text-[11px] font-bold transition-colors cursor-pointer ${
                      defaultCameraMode === 'third'
                        ? 'bg-gradient-to-b from-[#FBBF24] to-[#D97706] text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    3RD
                  </button>
                </div>
              </div>

              {/* Squad AI Row Card */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white/[0.025] border border-white/12">
                <span className="text-[13px] font-semibold text-white whitespace-nowrap">
                  Squad AI
                </span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#090C11] border border-white/12">
                  <button
                    type="button"
                    onClick={() => setAiMode('dumb')}
                    className={`px-3 py-1 rounded-md font-mono-num text-[11px] font-bold transition-colors cursor-pointer ${
                      aiMode === 'dumb'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    DUMB
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiMode('smart')}
                    className={`px-3 py-1 rounded-md font-mono-num text-[11px] font-bold transition-colors cursor-pointer ${
                      aiMode === 'smart'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    SMART
                  </button>
                </div>
              </div>

              {/* Active Run Difficulty Read-Only Row (Locked during runs) */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white/[0.025] border border-white/12">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-white leading-tight">
                    Difficulty Mode
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                    <span>{isPlaying ? 'Locked for active run' : 'Change on Start Screen'}</span>
                  </div>
                </div>
                <span
                  className="px-2.5 py-1 rounded-md bg-[#090C11] border font-mono-num text-[11px] font-bold uppercase tracking-wider shrink-0"
                  style={{
                    color: activeDiff.accentColor,
                    borderColor: `${activeDiff.accentColor}66`,
                  }}
                >
                  {activeDiff.label}
                </span>
              </div>

              {/* Sandbox / Dev Tools Toggle Card (Live GPU Draw Calls/Triangles + In-Run Triggers) */}
              <div className="rounded-lg bg-white/[0.025] border border-white/12 overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="font-display text-sm font-extrabold uppercase tracking-wider text-white leading-none">
                      Show Sandbox / Dev Tools
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      Live GPU draw calls &amp; triangles in HUD + test triggers
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showSandboxTools}
                    onClick={() => setShowSandboxTools(!showSandboxTools)}
                    className={`min-w-[46px] px-3 py-1.5 rounded-md font-mono-num text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
                      showSandboxTools
                        ? 'bg-amber-500/20 border-amber-400/65 text-amber-300'
                        : 'bg-white/[0.04] border-white/16 text-slate-400 hover:text-white'
                    }`}
                  >
                    {showSandboxTools ? 'ON' : 'OFF'}
                  </button>
                </div>

                {showSandboxTools && isPlaying && (
                    <div className="px-4 pb-3.5 pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {!anyCoreAlive && anyCoreDead ? (
                        <button
                          type="button"
                          onClick={() => {
                            triggerTestRespawnAlly();
                            closeSettings();
                          }}
                          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-500/50 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Respawn Allies</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!anyCoreAlive}
                          onClick={() => {
                            triggerTestDownAlly();
                            closeSettings();
                          }}
                          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                            !anyCoreAlive
                              ? 'bg-red-950/50 border-red-500/30 text-red-400/60 cursor-not-allowed'
                              : 'bg-white/[0.04] hover:bg-red-500/20 border-white/12 hover:border-red-500/50 text-slate-200 cursor-pointer'
                          }`}
                        >
                          <UserX className="w-3.5 h-3.5 text-red-400" />
                          <span>Test: Down Ally</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={playerDowned}
                        onClick={() => {
                          triggerTestDownSelf();
                          closeSettings();
                        }}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                          playerDowned
                            ? 'bg-red-950/50 border-red-500/30 text-red-400/60 cursor-not-allowed'
                            : 'bg-white/[0.04] hover:bg-red-500/20 border-white/12 hover:border-red-500/50 text-slate-200 cursor-pointer'
                        }`}
                      >
                        <Skull className="w-3.5 h-3.5 text-red-400" />
                        <span>{playerDowned ? 'Already Downed' : 'Test: Down Self'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          jumpToDay7Extraction();
                          playLootChime();
                        }}
                        className="sm:col-span-2 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/16 hover:bg-emerald-500/28 border border-emerald-500/50 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer"
                      >
                        <Radio className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Test: Jump to Day 7 Extraction (Unlock F1 Zone)</span>
                      </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions Band + Quiet Attribution Row */}
        <div className="px-6 sm:px-7 py-4 border-t border-white/12 bg-black/30 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {isPlaying ? (
              <>
                <ButtonFrameBrackets tone="border-white/25">
                  <button
                    type="button"
                    onClick={returnToTitle}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-white/[0.05] hover:bg-red-500/20 border border-white/16 hover:border-red-400/55 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-slate-300" />
                    <span>Return to Menu</span>
                  </button>
                </ButtonFrameBrackets>

                <ButtonFrameBrackets tone="border-amber-400/80">
                  <button
                    type="button"
                    onClick={closeSettings}
                    className="inline-flex items-center gap-2.5 px-7 py-2.5 rounded-md bg-gradient-to-b from-[#FBBF24] to-[#D97706] hover:from-[#FCD34D] hover:to-[#F59E0B] text-slate-950 font-display font-extrabold text-base uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap shadow-[0_0_22px_rgba(245,158,11,0.3)]"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Resume Game</span>
                  </button>
                </ButtonFrameBrackets>
              </>
            ) : (
              <div className="w-full flex justify-end">
                <ButtonFrameBrackets tone="border-amber-400/80">
                  <button
                    type="button"
                    onClick={closeSettings}
                    className="inline-flex items-center gap-2 px-7 py-2.5 rounded-md bg-gradient-to-b from-[#FBBF24] to-[#D97706] hover:from-[#FCD34D] hover:to-[#F59E0B] text-slate-950 font-display font-extrabold text-base uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap shadow-[0_0_22px_rgba(245,158,11,0.3)]"
                  >
                    Save & Close
                  </button>
                </ButtonFrameBrackets>
              </div>
            )}
          </div>

          <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="font-mono-num">Atrium 7 · Created by jacobpillai · MIT</span>
            <div className="flex items-center gap-2">
              <a
                href={CREATOR_YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-red-500/15 border border-white/12 hover:border-red-400/45 text-[11px] font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                <YouTubeGlyph className="w-3.5 h-3.5 text-red-500" />
                <span>YouTube @jacobpillai</span>
              </a>
              <a
                href={CREATOR_GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-amber-500/15 border border-white/12 hover:border-amber-400/45 text-[11px] font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                <GitHubGlyph className="w-3.5 h-3.5 text-slate-300" />
                <span>GitHub</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

