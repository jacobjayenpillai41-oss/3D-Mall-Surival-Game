import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bandage,
  CloudSun,
  Crosshair,
  Hammer,
  Package,
  Radio,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  Users,
  Utensils,
} from 'lucide-react';
import { ARCHETYPES } from '../data/archetypes';
import { DIFFICULTIES } from '../data/difficulty';
import { MAX_DAYS, useGameStore } from '../store/useGameStore';
import { playLootChime, playRestChime, syncAudioVolume, unlockAudio } from '../audio/sfx';

function useAnimatedNumber(target: number, active: boolean, durationMs = 650): number {
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!active) {
      setVal(0);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(target * eased));
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, active, durationMs]);

  return val;
}

export function DebriefModal() {
  const debrief = useGameStore((s) => s.activeDebrief);
  const selectedArchetype = useGameStore((s) => s.selectedArchetype);
  const difficulty = useGameStore((s) => s.difficulty);
  const foodCount = useGameStore((s) => s.foodCount);
  const bandageCount = useGameStore((s) => s.bandageCount);
  const continueToNextDay = useGameStore((s) => s.continueToNextDay);
  const restartGame = useGameStore((s) => s.restartGame);
  const returnToTitle = useGameStore((s) => s.returnToTitle);

  const isVisible = debrief !== null;
  const isDaySurvived = debrief?.kind === 'day_survived';
  const isVictory = debrief?.kind === 'victory';
  const isOverrun = debrief?.kind === 'gameover';

  const totalElims =
    (debrief?.totalStats.guardiansDefeated ?? 0) + (debrief?.totalStats.roamersDefeated ?? 0);

  const primaryElims = isDaySurvived ? (debrief?.dayStats.eliminations ?? 0) : totalElims;
  const primaryLoot = isDaySurvived
    ? (debrief?.dayStats.shelvesLooted ?? 0)
    : (debrief?.totalStats.itemsLooted ?? 0);
  const primaryCrafted = isDaySurvived
    ? (debrief?.dayStats.itemsCrafted ?? 0)
    : (debrief?.totalStats.itemsCrafted ?? 0);
  const primaryRecruits = isDaySurvived
    ? (debrief?.dayStats.survivorsRecruited ?? 0)
    : (debrief?.totalStats.recruitsJoined ?? 0);

  const animElims = useAnimatedNumber(primaryElims, isVisible);
  const animLoot = useAnimatedNumber(primaryLoot, isVisible);
  const animCrafted = useAnimatedNumber(primaryCrafted, isVisible);
  const animRecruits = useAnimatedNumber(primaryRecruits, isVisible);

  if (!debrief) return null;

  const activeArch = ARCHETYPES[selectedArchetype];
  const activeDiff = DIFFICULTIES[difficulty];
  const isEnteringDay7 = isDaySurvived && debrief.nextDay >= MAX_DAYS;

  const headerTitle = isVictory
    ? `EXTRACTION COMPLETE — DAY ${MAX_DAYS}`
    : isOverrun
      ? `OVERRUN — DAY ${debrief.dayCompleted}`
      : `DAY ${debrief.dayCompleted} SURVIVED`;

  const headerSub = isVictory
    ? debrief.reason ?? 'Floor 1 Central Atrium held for 15 seconds — full Quad airlifted.'
    : isOverrun
      ? debrief.reason ?? 'All Core Quad members fell before Day 7 extraction.'
      : debrief.viaSleep
        ? `Rested safely until dawn · Preparing for Day ${debrief.nextDay} of ${MAX_DAYS}`
        : `Endured the night shift · Preparing for Day ${debrief.nextDay} of ${MAX_DAYS}`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-6 overflow-y-auto backdrop-blur-[10px] select-none"
      style={{
        background:
          'radial-gradient(ellipse at center, rgba(10, 13, 18, 0.72) 0%, rgba(5, 7, 11, 0.94) 100%)',
      }}
    >
      <div className="w-full max-w-4xl rounded-2xl tactical-glass-modal shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden my-auto">
        {/* TOP HEADER BANNER */}
        <div
          className={`px-6 py-5 border-b border-white/12 flex flex-wrap items-center justify-between gap-4 ${
            isOverrun
              ? 'tactical-hazard-stripes bg-[#1C0B0E]/75'
              : isVictory
                ? 'bg-gradient-to-r from-[#0A221B]/85 via-[#111920]/70 to-[#241B0A]/75'
                : 'bg-[#0C1816]/75'
          }`}
        >
          <div className="flex items-center gap-4 min-w-0">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center border shrink-0 ${
                isVictory
                  ? 'bg-emerald-500/18 border-emerald-400/55 text-emerald-300'
                  : isOverrun
                    ? 'bg-red-500/18 border-red-500/55 text-red-400'
                    : 'bg-emerald-500/15 border-emerald-400/45 text-emerald-400'
              }`}
            >
              {isVictory ? (
                <Trophy className="w-6 h-6" />
              ) : isOverrun ? (
                <ShieldAlert className="w-6 h-6" />
              ) : (
                <ShieldCheck className="w-6 h-6" />
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`font-mono-num text-[10.5px] font-bold uppercase tracking-widest ${
                    isOverrun ? 'text-red-400' : isVictory ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {isVictory
                    ? 'ATRIUM 7 · EXTRACTION CONFIRMED'
                    : isOverrun
                      ? 'ATRIUM 7 · SQUAD SIGNAL LOST'
                      : `ATRIUM 7 · ${debrief.viaSleep ? 'REST DEBRIEF' : 'DAWN DEBRIEF'}`}
                </span>
                <span className="text-white/20">|</span>
                <span className="font-mono-num text-[10.5px] text-slate-300">
                  {activeArch.name} Lead
                </span>
                <span className="text-white/20">|</span>
                <span
                  className="font-mono-num text-[10.5px] font-bold uppercase"
                  style={{ color: activeDiff.accentColor }}
                >
                  {activeDiff.label}
                </span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wider text-white leading-none mt-1">
                {headerTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-snug">{headerSub}</p>
            </div>
          </div>

          <div className="font-mono-num text-right shrink-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Days Cleared</div>
            <div className="text-2xl font-extrabold text-white">
              {debrief.totalStats.daysSurvived}
              <span className="text-slate-500 text-base">/{MAX_DAYS}</span>
            </div>
          </div>
        </div>

        {/* TWO-COLUMN TACTICAL DEBRIEF BODY */}
        <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-white/10">
          {/* LEFT COLUMN: Squad Status & Overnight Auto-Consumption */}
          <div className="md:col-span-6 p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-[0.14em] text-slate-200">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                Quad Status Report
              </span>
              <span className="font-mono-num text-[10.5px] text-slate-400">
                {debrief.squadRows.filter((r) => r.status === 'alive').length} /{' '}
                {debrief.squadRows.length} Active
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {debrief.squadRows.map((row) => {
                const isAlive = row.status === 'alive';
                const isDown = row.status === 'downed';
                const hpPct = isAlive
                  ? Math.max(0, Math.min(100, (row.hp / Math.max(1, row.maxHp)) * 100))
                  : 0;
                return (
                  <div
                    key={row.id}
                    className={`p-2.5 rounded-xl border bg-[#0B0E13]/85 ${
                      !isAlive ? 'border-red-500/35 opacity-75' : 'border-white/10'
                    }`}
                    style={{
                      borderLeftWidth: '3px',
                      borderLeftColor: !isAlive ? '#EF4444' : row.accentColor,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-display font-bold text-sm uppercase tracking-wide text-white truncate">
                          {row.name}
                        </span>
                        <span className="font-mono-num text-[10px] text-slate-400 truncate">
                          {row.roleLabel}
                        </span>
                        {row.ateOvernight && (
                          <span className="font-mono-num text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/18 border border-amber-400/35 text-amber-300">
                            +RATION
                          </span>
                        )}
                        {row.healedOvernight && (
                          <span className="font-mono-num text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/18 border border-emerald-400/35 text-emerald-300">
                            +PATCHED
                          </span>
                        )}
                      </div>
                      <span
                        className={`font-mono-num text-xs font-bold shrink-0 ${
                          !isAlive
                            ? 'text-red-400'
                            : row.hp <= row.maxHp * 0.4
                              ? 'text-red-400'
                              : 'text-emerald-400'
                        }`}
                      >
                        {isDown ? 'DOWNED' : !isAlive ? 'KIA' : `${row.hp}/${row.maxHp} HP`}
                      </span>
                    </div>

                    <div className="w-full h-1.5 bg-black/65 rounded-full overflow-hidden mt-1.5">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${hpPct}%`,
                          backgroundColor:
                            !isAlive || row.hp <= row.maxHp * 0.35 ? '#EF4444' : '#10B981',
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400 mt-1">
                      <span>Hunger {row.hunger}%</span>
                      <span>{row.isPlayer ? 'Squad Leader' : 'Core AI'}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Overnight Ration & Medical Auto-Consumption Summary */}
            {isDaySurvived && (
              <div className="mt-auto p-3 rounded-xl bg-[#090C11]/90 border border-white/10 flex flex-col gap-2">
                <div className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-slate-300">
                  Overnight Supply Auto-Consumption
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/8">
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <Utensils className="w-3.5 h-3.5 text-amber-400" />
                      Food Used
                    </span>
                    <span className="font-bold text-amber-300">
                      -{debrief.overnightFoodUsed}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/8">
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <Bandage className="w-3.5 h-3.5 text-emerald-400" />
                      Meds Used
                    </span>
                    <span className="font-bold text-emerald-300">
                      -{debrief.overnightMedsUsed}
                    </span>
                  </div>
                </div>
                <div className="text-[10.5px] font-mono-num text-slate-400">
                  Remaining Pack Stock: <span className="text-slate-200">{foodCount} Food</span> ·{' '}
                  <span className="text-slate-200">{bandageCount} Bandages</span>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Animated Stat Counters + Tomorrow's Forecast */}
          <div className="md:col-span-6 p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-extrabold uppercase tracking-[0.14em] text-slate-200">
                {isDaySurvived ? `Day ${debrief.dayCompleted} Performance` : 'Full Run Telemetry'}
              </span>
              <span className="font-mono-num text-[10.5px] text-slate-400">
                {debrief.totalStats.storesCleared} Stores Cleared
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-[#0B0E13]/85 border border-white/10">
                <div className="flex items-center gap-1.5 text-[10.5px] font-display font-bold uppercase tracking-wider text-slate-400">
                  <Crosshair className="w-3.5 h-3.5 text-red-400" />
                  Threats Eliminated
                </div>
                <div className="font-mono-num text-2xl font-extrabold text-white mt-1">
                  {animElims}
                </div>
                {isDaySurvived && (
                  <div className="font-mono-num text-[10px] text-slate-500 mt-0.5">
                    Run Total: {totalElims}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#0B0E13]/85 border border-white/10">
                <div className="flex items-center gap-1.5 text-[10.5px] font-display font-bold uppercase tracking-wider text-slate-400">
                  <Package className="w-3.5 h-3.5 text-amber-400" />
                  Shelves Looted
                </div>
                <div className="font-mono-num text-2xl font-extrabold text-amber-300 mt-1">
                  {animLoot}
                </div>
                {isDaySurvived && (
                  <div className="font-mono-num text-[10px] text-slate-500 mt-0.5">
                    Run Total: {debrief.totalStats.itemsLooted}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#0B0E13]/85 border border-white/10">
                <div className="flex items-center gap-1.5 text-[10.5px] font-display font-bold uppercase tracking-wider text-slate-400">
                  <Hammer className="w-3.5 h-3.5 text-emerald-400" />
                  Items Crafted
                </div>
                <div className="font-mono-num text-2xl font-extrabold text-emerald-300 mt-1">
                  {animCrafted}
                </div>
                {isDaySurvived && (
                  <div className="font-mono-num text-[10px] text-slate-500 mt-0.5">
                    Run Total: {debrief.totalStats.itemsCrafted}
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#0B0E13]/85 border border-white/10">
                <div className="flex items-center gap-1.5 text-[10.5px] font-display font-bold uppercase tracking-wider text-slate-400">
                  <Users className="w-3.5 h-3.5 text-sky-400" />
                  Survivors Recruited
                </div>
                <div className="font-mono-num text-2xl font-extrabold text-sky-300 mt-1">
                  {animRecruits}
                </div>
                {isDaySurvived && (
                  <div className="font-mono-num text-[10px] text-slate-500 mt-0.5">
                    Run Total: {debrief.totalStats.recruitsJoined}
                  </div>
                )}
              </div>
            </div>

            {/* Tomorrow's Forecast Box */}
            <div
              className={`mt-auto p-3.5 rounded-xl border flex flex-col gap-2 ${
                isEnteringDay7
                  ? 'bg-[#08241C]/80 border-emerald-400/50'
                  : isOverrun
                    ? 'bg-[#1D0C10]/70 border-red-500/35'
                    : 'bg-[#0B0E13]/88 border-amber-500/30'
              }`}
            >
              <div className="flex items-center gap-2">
                {isEnteringDay7 ? (
                  <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <CloudSun className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                <span
                  className={`font-display text-xs font-extrabold uppercase tracking-[0.14em] ${
                    isEnteringDay7
                      ? 'text-emerald-300'
                      : isOverrun
                        ? 'text-red-300'
                        : 'text-amber-300'
                  }`}
                >
                  {isDaySurvived ? `Tomorrow's Forecast · ${debrief.forecastTitle}` : debrief.forecastTitle}
                </span>
              </div>

              <ul className="space-y-1.5">
                {debrief.forecastLines.map((line, i) => (
                  <li
                    key={i}
                    className="text-xs text-slate-300 leading-snug flex items-start gap-2"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                        isEnteringDay7
                          ? 'bg-emerald-400'
                          : isOverrun
                            ? 'bg-red-400'
                            : 'bg-amber-400'
                      }`}
                    />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* FOOTER CTA BAR */}
        <div className="px-6 py-4 border-t border-white/12 bg-[#080B10]/90 flex flex-wrap items-center justify-between gap-3">
          {isDaySurvived ? (
            <>
              <span className="font-mono-num text-xs text-slate-400">
                All 30 store shelves restock at dawn · Recruited survivors stay with your Quad
              </span>
              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  syncAudioVolume();
                  playRestChime();
                  continueToNextDay();
                }}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold uppercase tracking-wider text-sm transition-colors cursor-pointer shadow-[0_0_24px_rgba(245,158,11,0.28)]"
              >
                <span>
                  {isEnteringDay7
                    ? 'Begin Day 7 Extraction'
                    : `Continue to Day ${debrief.nextDay}`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  playLootChime();
                  returnToTitle();
                }}
                className="inline-flex items-center gap-2 py-2.5 px-5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/12 text-slate-200 font-display font-bold uppercase tracking-wider text-xs transition-colors cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-amber-400" />
                Change Squad Archetype
              </button>

              <button
                type="button"
                onClick={() => {
                  unlockAudio();
                  syncAudioVolume();
                  restartGame();
                }}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold uppercase tracking-wider text-sm transition-colors cursor-pointer shadow-[0_0_24px_rgba(245,158,11,0.28)]"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Run ({activeArch.name})</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
