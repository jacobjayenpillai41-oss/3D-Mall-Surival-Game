import { Component, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { MallWorld } from './scene/MallWorld';
import { detectSoftwareWebGL } from './scene/softwareGl';
import { GameHUD } from './components/GameHUD';
import { GameModals } from './components/GameModals';
import { InventoryModal } from './components/InventoryModal';
import { SurvivorDialogModal } from './components/SurvivorDialogModal';
import { AllyGearModal } from './components/AllyGearModal';
import { SettingsPauseModal } from './components/SettingsPauseModal';
import { TacticalMapModal } from './components/TacticalMapModal';
import { DebriefModal } from './components/DebriefModal';
import { useGameStore } from './store/useGameStore';
import { syncAudioVolume, unlockAudio } from './audio/sfx';
import { startMusicEngine, updateMusicEngine } from './audio/musicEngine';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class SceneErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || '3D WebGL context unavailable.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#0B0E13] text-slate-200 p-6">
          <div className="max-w-md rounded-xl tactical-hud p-6 text-center">
            <h1 className="font-display text-2xl font-bold uppercase text-white">
              3D Viewport Unavailable
            </h1>
            <p className="text-sm text-slate-400 mt-2">{this.state.message}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const STATIC_GL_CONFIG = {
  antialias: true,
  powerPreference: 'high-performance' as const,
  toneMapping: THREE.ACESFilmicToneMapping,
  toneMappingExposure: 1.15,
};

export default function App() {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const gfxMode = useGameStore((s) => s.gfxMode);
  const status = useGameStore((s) => s.status);
  const phase = useGameStore((s) => s.phase);
  const isSettingsOpen = useGameStore((s) => s.isSettingsOpen);
  const activeAggroCount = useGameStore((s) => s.activeAggroCount);
  const extractionActive = useGameStore((s) => s.extractionActive);
  const activeMallEvent = useGameStore((s) => s.activeMallEvent);
  const hp = useGameStore((s) => s.hp);
  const maxHp = useGameStore((s) => s.maxHp);
  const [contextLost, setContextLost] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);

  // Unlock Web Audio & start adaptive horror ambience on the first user gesture
  useEffect(() => {
    const onFirstGesture = () => {
      unlockAudio();
      syncAudioVolume();
      startMusicEngine();
    };
    window.addEventListener('pointerdown', onFirstGesture, { once: true });
    window.addEventListener('keydown', onFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  // Keep adaptive horror soundtrack synced with Title, Day/Night, Pause, Combat & Events
  useEffect(() => {
    updateMusicEngine({
      status,
      phase,
      isPaused: isSettingsOpen,
      aggroCount: activeAggroCount,
      extractionActive,
      powerOutage: activeMallEvent?.kind === 'power_outage',
      lockdownSurge: activeMallEvent?.kind === 'lockdown_surge',
      hpRatio: maxHp > 0 ? hp / maxHp : 1,
    });
  }, [status, phase, isSettingsOpen, activeAggroCount, extractionActive, activeMallEvent, hp, maxHp]);

  // Strict runtime DPR caps (1.0 POTATO / 1.15 BALANCED / Auto 1.0-1.35 NORMAL) — zero WebGL context reset
  const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 2 : 2;
  const targetDpr = isSoftwareGl
    ? 1.0
    : gfxMode === 'potato'
      ? 1.0
      : gfxMode === 'balanced'
        ? Math.min(nativeDpr, 1.15)
        : Math.min(nativeDpr, 1.35);

  const handleReloadMall = () => {
    setContextLost(false);
    setCanvasKey((k) => k + 1);
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#0B0E13]"
      onContextMenu={(e) => e.preventDefault()}
    >
      <SceneErrorBoundary>
        <div key={canvasKey} className="w-full h-full">
          <Canvas
            shadows={isSoftwareGl ? false : 'soft'}
            dpr={targetDpr}
            camera={{ fov: 62, near: 0.05, far: 210, position: [0, 8, 12] }}
            gl={STATIC_GL_CONFIG}
            onCreated={({ gl }) => {
              gl.outputColorSpace = THREE.SRGBColorSpace;
              gl.shadowMap.enabled = !isSoftwareGl && useGameStore.getState().gfxMode !== 'potato';
              gl.shadowMap.type = THREE.PCFSoftShadowMap;
              setContextLost(false);
              const dom = gl.domElement;
              const onLost = (e: Event) => {
                e.preventDefault();
                setContextLost(true);
              };
              const onRestored = () => {
                setContextLost(false);
              };
              dom.addEventListener('webglcontextlost', onLost, false);
              dom.addEventListener('webglcontextrestored', onRestored, false);
            }}
          >
            <MallWorld isSoftwareGl={isSoftwareGl} />
          </Canvas>
        </div>

        {contextLost && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#06080C]/90 backdrop-blur-[10px] text-slate-200">
            <div className="rounded-xl tactical-glass-modal p-6 text-center shadow-2xl max-w-sm">
              <p className="font-display text-xl font-bold uppercase text-white">
                WebGL Context Restoring
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Waiting for GPU recovery, or reload the 3D mall viewport below.
              </p>
              <button
                type="button"
                onClick={handleReloadMall}
                className="mt-4 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold uppercase tracking-wider text-xs cursor-pointer transition-colors"
              >
                Reload Mall
              </button>
            </div>
          </div>
        )}
      </SceneErrorBoundary>

      <GameHUD />
      <InventoryModal />
      <SurvivorDialogModal />
      <AllyGearModal />
      <TacticalMapModal />
      <GameModals />
      <DebriefModal />
      <SettingsPauseModal />
    </div>
  );
}
