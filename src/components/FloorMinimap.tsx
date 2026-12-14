import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { FloorNumber } from '../data/mallLayout';
import { WORLD_TELEMETRY } from '../scene/worldTelemetry';
import { useGameStore } from '../store/useGameStore';
import { renderTacticalRadar } from './radarRenderer';

const CANVAS_W = 248;
const CANVAS_H = 150;
const FLOORS: FloorNumber[] = [1, 2, 3];

function extractSubZoneLabel(currentZone: string, viewedFloor: FloorNumber, playerFloor: FloorNumber): string {
  if (viewedFloor !== playerFloor) {
    return viewedFloor === 1
      ? 'F1 · Atrium Preview'
      : `F${viewedFloor} · Mezzanine Preview`;
  }
  const idx = currentZone.indexOf('·');
  if (idx >= 0) {
    return currentZone.slice(idx + 1).trim();
  }
  return currentZone;
}

export function FloorMinimap() {
  const status = useGameStore((s) => s.status);
  const currentFloor = useGameStore((s) => s.currentFloor);
  const currentZone = useGameStore((s) => s.currentZone);
  const openFullMap = useGameStore((s) => s.openFullMap);

  const [viewedFloor, setViewedFloor] = useState<FloorNumber>(currentFloor);
  const viewedFloorRef = useRef<FloorNumber>(currentFloor);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const alertDotRefs = useRef<Record<FloorNumber, HTMLSpanElement | null>>({
    1: null,
    2: null,
    3: null,
  });

  // Automatically follow the player whenever they climb/descend to a new floor
  useEffect(() => {
    setViewedFloor(currentFloor);
    viewedFloorRef.current = currentFloor;
  }, [currentFloor]);

  useEffect(() => {
    viewedFloorRef.current = viewedFloor;
  }, [viewedFloor]);

  useEffect(() => {
    if (status !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(CANVAS_W * dpr);
    canvas.height = Math.round(CANVAS_H * dpr);

    let rafId = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (now - lastDraw < 66) return; // ~15 FPS throttled 2D draw (zero React re-renders)
      lastDraw = now;

      const state = useGameStore.getState();

      // Update per-floor pulsing crimson alert dots directly via DOM refs (zero React churn)
      for (let i = 0; i < FLOORS.length; i++) {
        const fl = FLOORS[i];
        const dotEl = alertDotRefs.current[fl];
        if (dotEl) {
          dotEl.style.opacity = WORLD_TELEMETRY.floorAlerts[fl] ? '1' : '0';
        }
      }

      renderTacticalRadar({
        ctx,
        width: CANVAS_W,
        height: CANVAS_H,
        dpr,
        floor: viewedFloorRef.current,
        storeStates: state.storeStates,
        day: state.day,
        now,
        detailed: false,
      });
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [status]);

  if (status !== 'playing') return null;

  const subZone = extractSubZoneLabel(currentZone, viewedFloor, currentFloor);

  return (
    <div className="absolute top-3.5 right-4 w-[262px] pointer-events-auto flex flex-col">
      {/* Attached Top-Edge Floor Switcher Tabs (F1 | F2 | F3) */}
      <div className="flex items-end gap-1.5 pl-1">
        {FLOORS.map((fl) => {
          const isViewed = viewedFloor === fl;
          const isPlayerHere = currentFloor === fl;
          return (
            <button
              key={fl}
              type="button"
              onClick={() => setViewedFloor(fl)}
              title={
                isPlayerHere
                  ? `Floor ${fl} (Your current floor)`
                  : `Click to preview Floor ${fl} radar`
              }
              className={`relative inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg border border-b-0 text-[11px] font-mono-num font-bold transition-colors cursor-pointer ${
                isViewed
                  ? 'bg-[#12161F]/95 border-amber-400/75 text-amber-400 shadow-[0_-2px_10px_rgba(245,158,11,0.18)]'
                  : 'bg-[#0E1116]/82 border-white/14 text-slate-400 hover:text-slate-200 hover:border-white/25'
              }`}
            >
              <span>F{fl}</span>
              {/* Subtle player presence pip when previewing another floor */}
              {isPlayerHere && !isViewed && (
                <span className="w-1.5 h-1.5 rounded-full bg-white/75" />
              )}
              {/* Pulsing crimson alert dot when Core ally downed or enemies alerted on this floor */}
              <span
                ref={(el) => {
                  alertDotRefs.current[fl] = el;
                }}
                style={{ opacity: 0 }}
                className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_6px_#EF4444] aggro-pulse-anim transition-opacity duration-150"
              />
            </button>
          );
        })}
      </div>

      {/* Zero-Blur Tactical Radar Body */}
      <div className="rounded-b-xl rounded-tr-xl bg-[#0D1118]/92 border border-white/14 shadow-[0_10px_28px_rgba(0,0,0,0.55)] overflow-hidden">
        <div className="p-1.5 bg-[#090C11]/94 flex justify-center">
          <canvas
            ref={canvasRef}
            style={{ width: CANVAS_W, height: CANVAS_H }}
            onClick={openFullMap}
            title="Click or press [M] to open Full-Screen Tactical Map"
            className="rounded-md border border-white/10 block cursor-pointer"
          />
        </div>

        {/* Slim Footer Strip: Sub-Zone Name + [M] Full Map Hint */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-white/10 bg-[#0D1118]/95">
          <span className="font-display font-bold text-xs uppercase tracking-wider text-slate-100 truncate">
            {subZone}
          </span>
          <button
            type="button"
            onClick={openFullMap}
            className="inline-flex items-center gap-1 font-mono-num text-[10.5px] font-bold text-amber-400 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Open Full-Screen Tactical Map (M)"
          >
            <span>[M] Full Map</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

