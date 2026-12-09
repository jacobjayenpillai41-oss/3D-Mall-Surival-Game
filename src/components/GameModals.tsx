import { Check, Monitor, Play, Settings } from 'lucide-react';
import { ARCHETYPE_LIST, ARCHETYPES } from '../data/archetypes';
import { useGameStore } from '../store/useGameStore';
import { syncAudioVolume, unlockAudio } from '../audio/sfx';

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

export function GameModals() {
  const status = useGameStore((s) => s.status);
  const selectedArchetype = useGameStore((s) => s.selectedArchetype);
  const selectArchetype = useGameStore((s) => s.selectArchetype);
  const aiMode = useGameStore((s) => s.aiMode);
  const startGame = useGameStore((s) => s.startGame);
  const openSettings = useGameStore((s) => s.openSettings);

  if (status !== 'title') return null;

  const activeArch = ARCHETYPES[selectedArchetype];

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col items-center justify-between p-4 pb-3 overflow-y-auto backdrop-blur-[10px]"
      style={{
        background:
          'radial-gradient(ellipse at center, rgba(11, 14, 19, 0.56) 0%, rgba(6, 8, 12, 0.9) 100%)',
      }}
    >
      <div className="w-full max-w-5xl rounded-2xl tactical-glass-modal p-5 sm:p-7 shadow-2xl my-auto">
        {/* Subtle Non-Blocking Mobile / Narrow Viewport Notice */}
        <div className="md:hidden mb-4 flex items-center gap-2.5 px-3 py-2 rounded-lg bg-amber-500/12 border border-amber-500/35 text-[11px] text-amber-200">
          <Monitor className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Best experienced on Desktop with Keyboard + Mouse</span>
        </div>

        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-white/12">
          <div>
            <p className="text-xs font-mono-num font-semibold text-amber-400 tracking-wider uppercase">
              3 Floors · 30 Stores · 7-Day Extraction
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold uppercase text-white tracking-wider leading-none mt-1">
              Atrium 7
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-2xl leading-relaxed">
              Command a 4-player Quad across 3 open-atrium floors and 30 escalating stores. Pick 1
              of 7 Squad Archetypes — 3 autonomous AI teammates deploy beside you with unpicked
              roles (guaranteed Medic) and Crowbars. Recruit roaming survivors with{' '}
              <span className="font-mono-num text-amber-300">[T]</span> to expand your squad.
            </p>
          </div>

          <div className="flex flex-col items-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openSettings}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 hover:border-amber-400/50 text-xs font-display font-bold uppercase tracking-wider text-slate-100 transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              Settings
            </button>
            <div className="text-[11px] text-slate-400 font-mono-num text-right leading-relaxed">
              <div>[4–7] Squad Orders · [T] Gear / Recruit</div>
              <div>[V] Camera · [M] Map · [P] Pause</div>
            </div>
          </div>
        </div>

        {/* 7 Selectable Squad Archetype Cards */}
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="font-display text-sm font-bold uppercase text-slate-200 tracking-wider">
              Select Squad Archetype · 7 Roles
            </span>
            <span className="text-[11px] font-mono-num text-slate-400">
              3 unique AI roles deploy automatically · All 4 start with Crowbars
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {ARCHETYPE_LIST.map((arch) => {
              const isSelected = arch.id === selectedArchetype;
              return (
                <button
                  key={arch.id}
                  type="button"
                  onClick={() => selectArchetype(arch.id)}
                  className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-[#131821] border-amber-500 shadow-[0_0_0_1px_rgba(245,158,11,0.35)]'
                      : 'bg-[#0E1116]/75 border-white/12 hover:border-white/25 hover:bg-[#131821]/85'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                          style={{ backgroundColor: arch.accentColor }}
                        />
                        <span className="font-display font-bold uppercase text-base text-white truncate">
                          {arch.name}
                        </span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
                    </div>

                    <div
                      className="text-[10.5px] font-mono-num font-semibold mt-0.5"
                      style={{ color: arch.accentColor }}
                    >
                      {arch.roleTag}
                    </div>

                    <ul className="mt-2.5 pt-2 border-t border-white/10 space-y-1">
                      {arch.perks.map((perk) => (
                        <li
                          key={perk}
                          className="text-[11px] text-slate-300 leading-snug flex items-start gap-1.5"
                        >
                          <span
                            className="w-1 h-1 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: arch.accentColor }}
                          />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                    <span>HP {arch.maxHp}</span>
                    <span>PACK {arch.maxBackpackSlots}</span>
                    <span>REV {arch.reviveDuration}s</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Deploy Footer */}
        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-white/12">
          <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-display font-bold uppercase text-sm text-white">
              {activeArch.name}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-num text-[11px] text-slate-300">
              {activeArch.maxHp} HP
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-num text-[11px] text-slate-300">
              {activeArch.maxBackpackSlots}-Slot Pack
            </span>
            {activeArch.startingBandages > 0 && (
              <>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono-num text-[11px] text-emerald-400">
                  +{activeArch.startingBandages} Bandage{activeArch.startingBandages > 1 ? 's' : ''}
                </span>
              </>
            )}
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span
              className={`font-mono-num text-[11px] font-semibold ${
                aiMode === 'smart' ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {aiMode.toUpperCase()} AI
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              unlockAudio();
              syncAudioVolume();
              startGame();
            }}
            className="w-full sm:w-auto flex items-center justify-center gap-2 py-3 px-7 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold uppercase tracking-wider text-base transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            Deploy Quad — Day 1
          </button>
        </div>
      </div>

      {/* Minimal Tactical Dark Glass Footer Bar */}
      <footer className="w-full max-w-5xl mt-3 px-4 py-2.5 rounded-xl bg-[#0E1116]/86 border border-white/12 flex flex-col lg:flex-row items-center justify-between gap-2.5 text-[11px] text-slate-400 shadow-lg">
        <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1">
          <span className="font-mono-num font-semibold text-slate-200 whitespace-nowrap">
            Created by jacobpillai · MIT License
          </span>
          <span className="hidden sm:inline text-white/15" aria-hidden="true">
            |
          </span>
          <span className="font-mono-num text-[10.5px] text-slate-400 text-center lg:text-left">
            WASD Move · LMB Attack · E Loot · T Ally/Survivor · Tab Bag · M Map · P Settings
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={CREATOR_YOUTUBE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-red-500/15 border border-white/12 hover:border-red-400/45 text-[11px] font-mono-num font-medium text-slate-200 hover:text-white transition-colors"
          >
            <YouTubeGlyph className="w-3.5 h-3.5 text-red-400" />
            <span>YouTube @jacobpillai</span>
          </a>
          <a
            href={CREATOR_GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-amber-500/15 border border-white/12 hover:border-amber-400/45 text-[11px] font-mono-num font-medium text-slate-200 hover:text-white transition-colors"
          >
            <GitHubGlyph className="w-3.5 h-3.5 text-slate-300" />
            <span>GitHub</span>
          </a>
        </div>
      </footer>
    </div>
  );
}


