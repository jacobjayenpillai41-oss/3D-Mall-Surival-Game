import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cross,
  Map as MapIcon,
  Moon,
  ShieldAlert,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { STORES_BY_FLOOR, type FloorNumber } from '../data/mallLayout';
import { WORLD_TELEMETRY } from '../scene/worldTelemetry';
import { MAX_DAYS, useGameStore } from '../store/useGameStore';
import { renderTacticalRadar } from './radarRenderer';

const MAP_CANVAS_W = 760;
const MAP_CANVAS_H = 456;
const FLOORS: FloorNumber[] = [1, 2, 3];

export function TacticalMapModal() {
  const status = useGameStore((s) => s.status);
  const isFullMapOpen = useGameStore((s) => s.isFullMapOpen);
  const closeFullMap = useGameStore((s) => s.closeFullMap);
  const currentFloor = useGameStore((s) => s.currentFloor);
  const currentZone = useGameStore((s) => s.currentZone);
  const day = useGameStore((s) => s.day);
  const phase = useGameStore((s) => s.phase);
  const storeStates = useGameStore((s) => s.storeStates);

  const [selectedFloor, setSelectedFloor] = useState<FloorNumber>(currentFloor);
  const selectedFloorRef = useRef<FloorNumber>(currentFloor);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const alertDotRefs = useRef<Record<FloorNumber, HTMLSpanElement | null>>({
    1: null,
    2: null,
    3: null,
  });

  // Sync viewed floor to player's active floor whenever the modal opens
  useEffect(() => {
    if (isFullMapOpen) {
      setSelectedFloor(currentFloor);
      selectedFloorRef.current = currentFloor;
    }
  }, [isFullMapOpen, currentFloor]);

  useEffect(() => {
    selectedFloorRef.current = selectedFloor;
  }, [selectedFloor]);

  useEffect(() => {
    if (status !== 'playing' || !isFullMapOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(MAP_CANVAS_W * dpr);
    canvas.height = Math.round(MAP_CANVAS_H * dpr);

    let rafId = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (now - lastDraw < 66) return; // ~15 FPS throttled live tactical map
      lastDraw = now;

      const state = useGameStore.getState();

      for (let i = 0; i < FLOORS.length; i++) {
        const fl = FLOORS[i];
        const dotEl = alertDotRefs.current[fl];
        if (dotEl) {
          dotEl.style.opacity = WORLD_TELEMETRY.floorAlerts[fl] ? '1' : '0';
        }
      }

      renderTacticalRadar({
        ctx,
        width: MAP_CANVAS_W,
        height: MAP_CANVAS_H,
        dpr,
        floor: selectedFloorRef.current,
        storeStates: state.storeStates,
        day: state.day,
        now,
        detailed: true,
      });
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [status, isFullMapOpen]);

  if (status !== 'playing' || !isFullMapOpen) return null;

  const floorStores = STORES_BY_FLOOR[selectedFloor];
  const floorClearedCount = floorStores.filter((st) => storeStates[st.id]?.cleared).length;
  const totalCleared = Object.values(storeStates).filter((s) => s.cleared).length;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#07090D]/74 backdrop-blur-[10px] select-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeFullMap();
      }}
    >
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl tactical-glass-modal shadow-[0_28px_80px_rgba(0,0,0,0.82)] overflow-hidden">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <MapIcon className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-xl font-extrabold uppercase tracking-wider text-white leading-none">
                  Atrium 7 · Tactical Mall Map
                </h2>
                <span className="text-white/20" aria-hidden="true">
                  |
                </span>
                <span className="font-mono-num text-xs font-bold text-amber-400">
                  DAY {day}/{MAX_DAYS}
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-mono-num text-[11px] font-bold ${
                    phase === 'NIGHT' ? 'text-red-400' : 'text-amber-300'
                  }`}
                >
                  {phase === 'NIGHT' ? (
                    <Moon className="w-3 h-3" />
                  ) : (
                    <Sun className="w-3 h-3" />
                  )}
                  {phase}
                </span>
              </div>
              <p className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                Current Position: <span className="text-slate-200">{currentZone}</span> · Mall
                Cleared:{' '}
                <span className="text-emerald-400 font-semibold">{totalCleared}/30 Stores</span>
              </p>
            </div>
          </div>

          {/* Floor Switcher Tabs + Close Button */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#090C11] border border-white/12">
              {FLOORS.map((fl) => {
                const isSelected = selectedFloor === fl;
                const isHere = currentFloor === fl;
                const clearedOnFloor = STORES_BY_FLOOR[fl].filter(
                  (st) => storeStates[st.id]?.cleared
                ).length;
                return (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => setSelectedFloor(fl)}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-mono-num text-xs font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-white/6'
                    }`}
                  >
                    <span>F{fl}</span>
                    <span
                      className={`text-[10px] ${
                        isSelected ? 'text-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {clearedOnFloor}/10
                    </span>
                    {isHere && !isSelected && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-white"
                        title="Your current floor"
                      />
                    )}
                    <span
                      ref={(el) => {
                        alertDotRefs.current[fl] = el;
                      }}
                      style={{ opacity: 0 }}
                      className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_6px_#EF4444] aggro-pulse-anim"
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={closeFullMap}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/6 hover:bg-white/14 border border-white/12 text-xs font-mono-num font-bold text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <span>CLOSE [M / ESC]</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Main Content: Vector Blueprint Canvas + Store Status & Legend Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-5 overflow-y-auto">
          {/* Left 8 Cols: High-Res Tactical Blueprint Canvas + Color-Coded Legend */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div className="p-2.5 rounded-xl bg-[#080B10] border border-white/12 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                style={{ width: '100%', maxWidth: MAP_CANVAS_W, aspectRatio: `${MAP_CANVAS_W} / ${MAP_CANVAS_H}` }}
                className="rounded-lg border border-white/8 block"
              />
            </div>

            {/* Complete Color-Coded Tactical Map Legend */}
            <div className="px-4 py-3 rounded-xl bg-[#0B0E13]/90 border border-white/10">
              <div className="font-display text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-2">
                Tactical Symbology & Map Key
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-[11px] font-mono-num text-slate-200">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-white border border-amber-400 shrink-0" />
                  <span>You + FOV Cone</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-amber-400 text-[#090C11] font-extrabold text-[9px] inline-flex items-center justify-center shrink-0">
                    M
                  </span>
                  <span>Core Squad (M/H/R/S/K/Q/D)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-300 shrink-0" />
                  <span>Recruit Ally</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_6px_#EF4444] shrink-0" />
                  <span>Guardian / Threat</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rotate-45 bg-amber-500 inline-block shrink-0" />
                  <span>Unlooted Store</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-[2px] bg-emerald-500/25 border border-emerald-400 text-emerald-300 text-[8px] inline-flex items-center justify-center font-bold shrink-0">
                    ▲
                  </span>
                  <span>Escalator / Exfil LZ</span>
                </div>
                <div className="flex items-center gap-2">
                  <Cross className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>Pharmacy / Clinic</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-2 rounded-[2px] bg-purple-400 inline-block shrink-0" />
                  <span>Bed Store (Rest)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 4 Cols: Floor Store Directory (Cleared / Guardian / Loot / Role Status) */}
          <div className="lg:col-span-4 flex flex-col rounded-xl bg-[#0B0E13]/90 border border-white/10 overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/10">
              <span className="font-display text-sm font-extrabold uppercase tracking-wider text-white">
                Floor {selectedFloor} Directory
              </span>
              <span className="font-mono-num text-[11px] font-bold text-emerald-400">
                {floorClearedCount} / 10 CLEARED
              </span>
            </div>

            <div className="p-2.5 flex flex-col gap-1.5 overflow-y-auto max-h-[470px]">
              {floorStores.map((st) => {
                const stState = storeStates[st.id];
                const cleared = Boolean(stState?.cleared);
                const hasUnlooted = Boolean(WORLD_TELEMETRY.storeHasUnlooted[st.id]);

                return (
                  <div
                    key={st.id}
                    className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                      cleared
                        ? 'bg-emerald-950/25 border-emerald-500/28'
                        : 'bg-[#10141D] border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-bold text-xs uppercase tracking-wide text-white truncate">
                          {st.name}
                        </span>
                        {st.isMedical && (
                          <span className="px-1.5 py-0.25 rounded bg-emerald-500/20 border border-emerald-400/35 font-mono-num text-[9px] font-bold text-emerald-300 shrink-0">
                            MED
                          </span>
                        )}
                        {st.hasBeds && (
                          <span className="px-1.5 py-0.25 rounded bg-purple-500/20 border border-purple-400/35 font-mono-num text-[9px] font-bold text-purple-300 shrink-0">
                            BEDS
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono-num text-slate-400">
                        <span>{st.side === 'north' ? 'North Wing' : 'South Wing'}</span>
                        {hasUnlooted && (
                          <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                            <Sparkles className="w-2.5 h-2.5" />
                            Unlooted
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {cleared ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/18 border border-emerald-400/35 font-mono-num text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          CLEAR
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/16 border border-red-400/35 font-mono-num text-[10px] font-bold text-red-300">
                          <ShieldAlert className="w-3 h-3" />
                          T{st.guardianTier}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
