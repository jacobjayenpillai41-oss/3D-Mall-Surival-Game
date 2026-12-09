import { useState } from 'react';
import {
  Brain,
  Camera,
  Gauge,
  LogOut,
  Play,
  Radio,
  Sliders,
  Skull,
  UserCheck,
  UserX,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { useGameStore, type GfxMode } from '../store/useGameStore';
import { playLootChime, syncAudioVolume, unlockAudio } from '../audio/sfx';
import {
  CREATOR_GITHUB_URL,
  CREATOR_YOUTUBE_URL,
  GitHubGlyph,
  YouTubeGlyph,
} from './GameModals';

export function SettingsPauseModal() {
  const [showSandboxTools, setShowSandboxTools] = useState(false);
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
  const isMuted = useGameStore((s) => s.isMuted);
  const toggleMute = useGameStore((s) => s.toggleMute);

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
  const coreMembers = squadMembers.filter((m) => m.isCore);
  const anyCoreAlive = coreMembers.some((m) => m.status === 'alive');
  const anyCoreDead = coreMembers.some((m) => m.status === 'dead');

  const gfxOptions: { id: GfxMode; label: string; desc: string }[] = [
    { id: 'potato', label: 'POTATO', desc: '1.0x DPR · Max FPS' },
    { id: 'balanced', label: 'BALANCED', desc: '1.5x DPR · Baked AO' },
    { id: 'normal', label: 'NORMAL', desc: 'Native DPR · Dynamic FX' },
  ];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06080C]/72 backdrop-blur-[10px] overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSettings();
      }}
    >
      <div className="w-full max-w-2xl rounded-xl tactical-glass-modal shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/12">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold uppercase text-white leading-none">
                {isPlaying ? 'System Paused · Settings' : 'Tactical Settings'}
              </h2>
              <p className="text-[11px] font-mono-num text-slate-400 mt-1">
                {isPlaying
                  ? 'Simulation frozen · Press [P], [~], or [ESC] to resume'
                  : 'All preferences save automatically across sessions'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeSettings}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/12 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Settings Sections */}
        <div className="px-6 py-5 space-y-5 max-h-[72vh] overflow-y-auto">
          {/* 1. GRAPHICS */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-display text-sm font-bold uppercase text-amber-400">
                <Gauge className="w-3.5 h-3.5" />
                Graphics & Display
              </span>
              <span className="text-[10px] font-mono-num text-slate-400">
                Zero WebGL context reset
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {gfxOptions.map((opt) => {
                const active = gfxMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGfxMode(opt.id)}
                    className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-500/18 border-amber-500 text-white'
                        : 'bg-white/[0.03] border-white/12 text-slate-300 hover:bg-white/[0.06] hover:border-white/25'
                    }`}
                  >
                    <div
                      className={`font-mono-num text-xs font-bold ${
                        active ? 'text-amber-400' : 'text-white'
                      }`}
                    >
                      {opt.label}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{opt.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                <div className="text-xs font-semibold text-slate-200">Show Live FPS Counter</div>
                <div className="text-[11px] text-slate-400">
                  Display tabular frame rate inside the top status pill
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showFps}
                onClick={() => setShowFps(!showFps)}
                className={`px-3 py-1.5 rounded-md font-mono-num text-[11px] font-bold border transition-colors cursor-pointer ${
                  showFps
                    ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                    : 'bg-white/[0.04] border-white/12 text-slate-400 hover:text-white'
                }`}
              >
                {showFps ? 'ON' : 'OFF'}
              </button>
            </div>
          </section>

          <div className="border-t border-white/10" />

          {/* 2. AUDIO */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-display text-sm font-bold uppercase text-amber-400">
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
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
                    : 'bg-white/[0.04] border-white/12 text-slate-200 hover:bg-white/[0.08]'
                }`}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {isMuted ? 'MUTED' : 'SFX ACTIVE'}
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="min-w-[115px] text-xs font-semibold text-slate-200">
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
                  playLootChime();
                }}
                onTouchEnd={() => {
                  unlockAudio();
                  syncAudioVolume();
                  playLootChime();
                }}
                className="flex-1 tactical-range"
                aria-label="Master Volume"
              />
              <span className="w-12 text-right font-mono-num text-xs font-bold text-amber-400">
                {isMuted ? '0%' : `${Math.round(masterVolume * 100)}%`}
              </span>
            </div>
          </section>

          <div className="border-t border-white/10" />

          {/* 3. GAMEPLAY & CONTROLS */}
          <section className="space-y-3.5">
            <span className="inline-flex items-center gap-2 font-display text-sm font-bold uppercase text-amber-400">
              <Camera className="w-3.5 h-3.5" />
              Gameplay & Controls
            </span>

            {/* Mouse Sensitivity */}
            <div className="flex items-center gap-4">
              <div className="min-w-[140px]">
                <div className="text-xs font-semibold text-slate-200">Look Sensitivity</div>
                <div className="text-[10px] text-slate-400">Pointer Lock & Right-Drag</div>
              </div>
              <input
                type="range"
                min={30}
                max={250}
                step={5}
                value={Math.round(mouseSensitivity * 100)}
                onChange={(e) => setMouseSensitivity(Number(e.target.value) / 100)}
                className="flex-1 tactical-range"
                aria-label="Mouse Look Sensitivity"
              />
              <span className="w-12 text-right font-mono-num text-xs font-bold text-amber-400">
                {mouseSensitivity.toFixed(2)}x
              </span>
            </div>

            {/* Default Camera + AI Mode Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/10">
                <span className="text-xs font-semibold text-slate-200 whitespace-nowrap">
                  Default Camera
                </span>
                <div className="flex items-center gap-1 p-0.5 rounded-md bg-black/40 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setDefaultCameraMode('first')}
                    className={`px-2.5 py-1 rounded font-mono-num text-[11px] font-bold transition-colors cursor-pointer ${
                      defaultCameraMode === 'first'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    1ST
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefaultCameraMode('third')}
                    className={`px-2.5 py-1 rounded font-mono-num text-[11px] font-bold transition-colors cursor-pointer ${
                      defaultCameraMode === 'third'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    3RD
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/10">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 whitespace-nowrap">
                  <Brain className="w-3.5 h-3.5 text-emerald-400" />
                  Squad AI
                </span>
                <div className="flex items-center gap-1 p-0.5 rounded-md bg-black/40 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setAiMode('dumb')}
                    className={`px-2.5 py-1 rounded font-mono-num text-[11px] font-bold transition-colors cursor-pointer ${
                      aiMode === 'dumb'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    DUMB
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiMode('smart')}
                    className={`px-2.5 py-1 rounded font-mono-num text-[11px] font-bold transition-colors cursor-pointer ${
                      aiMode === 'smart'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    SMART
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 4. SANDBOX / DEV TOOLS (In-Run Only, Default OFF for Public Release) */}
          {isPlaying && (
            <>
              <div className="border-t border-white/10" />
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-2 font-display text-sm font-bold uppercase text-slate-200">
                      <Wrench className="w-3.5 h-3.5 text-amber-400" />
                      Show Sandbox / Dev Tools
                    </span>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Optional rescue & Day 7 extraction test triggers
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showSandboxTools}
                    onClick={() => setShowSandboxTools((v) => !v)}
                    className={`px-3 py-1.5 rounded-md font-mono-num text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
                      showSandboxTools
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                        : 'bg-white/[0.04] border-white/12 text-slate-400 hover:text-white'
                    }`}
                  >
                    {showSandboxTools ? 'ON' : 'OFF'}
                  </button>
                </div>

                {showSandboxTools && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {!anyCoreAlive && anyCoreDead ? (
                      <button
                        type="button"
                        onClick={() => {
                          triggerTestRespawnAlly();
                          closeSettings();
                        }}
                        className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-500/50 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4 text-emerald-400" />
                        <span>Respawn Core Allies</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!anyCoreAlive}
                        onClick={() => {
                          triggerTestDownAlly();
                          closeSettings();
                        }}
                        className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                          !anyCoreAlive
                            ? 'bg-red-950/50 border-red-500/30 text-red-400/60 cursor-not-allowed'
                            : 'bg-white/[0.04] hover:bg-red-500/20 border-white/12 hover:border-red-500/50 text-slate-200 cursor-pointer'
                        }`}
                      >
                        <UserX className="w-4 h-4 text-red-400" />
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
                      className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                        playerDowned
                          ? 'bg-red-950/50 border-red-500/30 text-red-400/60 cursor-not-allowed'
                          : 'bg-white/[0.04] hover:bg-red-500/20 border-white/12 hover:border-red-500/50 text-slate-200 cursor-pointer'
                      }`}
                    >
                      <Skull className="w-4 h-4 text-red-400" />
                      <span>{playerDowned ? 'Player Already Downed' : 'Test: Down Self'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        jumpToDay7Extraction();
                        playLootChime();
                      }}
                      className="sm:col-span-2 flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-500/16 hover:bg-emerald-500/28 border border-emerald-500/50 text-xs font-semibold text-emerald-200 transition-colors cursor-pointer"
                    >
                      <Radio className="w-4 h-4 text-emerald-400" />
                      <span>Test: Jump to Day 7 Extraction (Unlock Floor 1 Zone)</span>
                    </button>
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* Footer Actions + Creator Socials */}
        <div className="px-6 py-3.5 border-t border-white/12 bg-black/25 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {isPlaying ? (
              <>
                <button
                  type="button"
                  onClick={returnToTitle}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/[0.04] hover:bg-red-500/20 border border-white/12 hover:border-red-500/45 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-red-400" />
                  Return to Menu
                </button>

                <button
                  type="button"
                  onClick={closeSettings}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-sm uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Resume Game
                </button>
              </>
            ) : (
              <div className="w-full flex justify-end">
                <button
                  type="button"
                  onClick={closeSettings}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-sm uppercase tracking-wider transition-colors cursor-pointer"
                >
                  Save & Close
                </button>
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-red-500/15 border border-white/12 hover:border-red-400/45 text-[10.5px] font-mono-num text-slate-300 hover:text-white transition-colors"
              >
                <YouTubeGlyph className="w-3 h-3 text-red-400" />
                <span>YouTube @jacobpillai</span>
              </a>
              <a
                href={CREATOR_GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-amber-500/15 border border-white/12 hover:border-amber-400/45 text-[10.5px] font-mono-num text-slate-300 hover:text-white transition-colors"
              >
                <GitHubGlyph className="w-3 h-3 text-slate-300" />
                <span>GitHub</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
