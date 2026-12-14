import { getAudioContextAndMusicBus } from './sfx';
import { useGameStore } from '../store/useGameStore';

export interface AdaptiveMusicState {
  status: 'title' | 'playing' | 'gameover' | 'victory';
  phase: 'DAY' | 'NIGHT';
  isPaused: boolean;
  aggroCount: number;
  extractionActive: boolean;
  powerOutage: boolean;
  lockdownSurge: boolean;
  hpRatio: number;
}

let started = false;
let ctxRef: AudioContext | null = null;
let musicOutRef: GainNode | null = null;
let noiseBufRef: AudioBuffer | null = null;

// Persistent continuous ambient layers (low CPU footprint)
let hvacGain: GainNode | null = null;
let hvacFilter: BiquadFilterNode | null = null;
let droneGain: GainNode | null = null;
let droneFilter: BiquadFilterNode | null = null;
let subDreadGain: GainNode | null = null;
let tensionPadGain: GainNode | null = null;

let schedulerTimer: number | null = null;
let stepIndex = 0;
let nextMotifTime = 0;

let latestState: AdaptiveMusicState = {
  status: 'title',
  phase: 'DAY',
  isPaused: false,
  aggroCount: 0,
  extractionActive: false,
  powerOutage: false,
  lockdownSurge: false,
  hpRatio: 1,
};

// Haunting A-Phrygian / A-minor sparse motif frequencies (abandoned mall piano/synth)
const HAUNTING_NOTES = [220.0, 233.08, 261.63, 293.66, 329.63, 349.23, 440.0, 466.16];
// Dark rhythmic combat bassline pattern (A1, A1, Bb1, A1, F1, A1, G1, E1)
const COMBAT_BASS_PATTERN = [55.0, 0, 55.0, 58.27, 55.0, 0, 43.65, 49.0];

function scheduleHauntingNote(ctx: AudioContext, out: GainNode, freq: number, volume: number) {
  const now = ctx.currentTime;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1150, now);
  lp.frequency.exponentialRampToValueAtTime(420, now + 1.8);
  lp.connect(out);

  // Soft primary electric-piano chime + distant atrium echo
  [0, 0.34, 0.72].forEach((delay, idx) => {
    const t = now + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t);
    const amp = volume * (idx === 0 ? 1 : idx === 1 ? 0.38 : 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.65);
    osc.connect(g);
    g.connect(lp);
    osc.start(t);
    osc.stop(t + 1.7);
  });
}

function scheduleCombatPulse(
  ctx: AudioContext,
  out: GainNode,
  freq: number,
  intensity: number,
  withPerc: boolean
) {
  const now = ctx.currentTime;
  if (freq > 0) {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160 + intensity * 260, now);
    lp.frequency.exponentialRampToValueAtTime(75, now + 0.21);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075 + intensity * 0.095, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
    osc.connect(lp);
    lp.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  if (withPerc && noiseBufRef) {
    // Muted industrial metallic pulse hit
    const src = ctx.createBufferSource();
    src.buffer = noiseBufRef;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(stepIndex % 4 === 0 ? 220 : 1150, now);
    bp.Q.value = stepIndex % 4 === 0 ? 1.5 : 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.045 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (stepIndex % 4 === 0 ? 0.11 : 0.045));
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now);
    src.stop(now + 0.12);
  }
}

function tickScheduler() {
  if (!started || !ctxRef || !musicOutRef) return;
  const store = useGameStore.getState();
  if (store.isMuted || store.masterVolume <= 0.001 || store.musicVolume <= 0.001) return;
  if (ctxRef.state !== 'running') return;

  const st = latestState;
  const now = ctxRef.currentTime;
  const duck = st.isPaused || st.status === 'gameover' || st.status === 'victory' ? 0.28 : 1.0;

  // Compute combat tension (0..1)
  const combatRaw =
    st.status !== 'playing' || st.isPaused
      ? 0
      : Math.min(
          1,
          (st.aggroCount > 0 ? 0.35 + Math.min(0.65, st.aggroCount * 0.14) : 0) +
            (st.extractionActive ? 0.55 : 0) +
            (st.lockdownSurge ? 0.45 : 0) +
            (st.powerOutage ? 0.25 : 0)
        );

  // Rhythmic combat/extraction ostinato
  if (combatRaw > 0.15) {
    const bassFreq = COMBAT_BASS_PATTERN[stepIndex % COMBAT_BASS_PATTERN.length];
    const withPerc = combatRaw > 0.38 && (stepIndex % 2 === 0 || (combatRaw > 0.7 && stepIndex % 1 === 0));
    scheduleCombatPulse(ctxRef, musicOutRef, bassFreq, combatRaw * duck, withPerc);
  }

  // Sparse haunting abandoned-mall piano/synth motif when not overwhelmed by combat
  if (now >= nextMotifTime && st.status !== 'gameover' && st.status !== 'victory') {
    const noteFreq = HAUNTING_NOTES[Math.floor(Math.random() * HAUNTING_NOTES.length)];
    const motifVol = (st.phase === 'NIGHT' || st.status === 'title' ? 0.048 : 0.036) * duck;
    if (combatRaw < 0.72) {
      scheduleHauntingNote(ctxRef, musicOutRef, noteFreq, motifVol);
    }
    const baseGap = st.phase === 'NIGHT' || st.powerOutage ? 3.8 : 5.6;
    nextMotifTime = now + baseGap + Math.random() * 4.5;
  }

  stepIndex = (stepIndex + 1) % 64;
}

export function startMusicEngine() {
  if (started) {
    if (ctxRef && ctxRef.state === 'suspended') {
      ctxRef.resume().catch(() => {});
    }
    return;
  }
  const bus = getAudioContextAndMusicBus();
  if (!bus) return;
  const { ctx, musicOut, noiseBuffer } = bus;
  ctxRef = ctx;
  musicOutRef = musicOut;
  noiseBufRef = noiseBuffer;
  started = true;

  const now = ctx.currentTime;

  // 1) Abandoned-mall hollow HVAC / ventilation noise bed
  const hvacSrc = ctx.createBufferSource();
  hvacSrc.buffer = noiseBuffer;
  hvacSrc.loop = true;
  hvacFilter = ctx.createBiquadFilter();
  hvacFilter.type = 'bandpass';
  hvacFilter.frequency.setValueAtTime(240, now);
  hvacFilter.Q.value = 1.8;
  hvacGain = ctx.createGain();
  hvacGain.gain.setValueAtTime(0.0001, now);
  hvacSrc.connect(hvacFilter);
  hvacFilter.connect(hvacGain);
  hvacGain.connect(musicOut);
  hvacSrc.start(now);

  // 2) Eerie detuned dark ambient mall drone (A1 + E2)
  const dOsc1 = ctx.createOscillator();
  const dOsc2 = ctx.createOscillator();
  dOsc1.type = 'sine';
  dOsc2.type = 'triangle';
  dOsc1.frequency.setValueAtTime(55.0, now);
  dOsc2.frequency.setValueAtTime(82.41, now);
  dOsc2.detune.setValueAtTime(-7, now);
  droneFilter = ctx.createBiquadFilter();
  droneFilter.type = 'lowpass';
  droneFilter.frequency.setValueAtTime(240, now);
  droneGain = ctx.createGain();
  droneGain.gain.setValueAtTime(0.0001, now);
  dOsc1.connect(droneFilter);
  dOsc2.connect(droneFilter);
  droneFilter.connect(droneGain);
  droneGain.connect(musicOut);
  dOsc1.start(now);
  dOsc2.start(now);

  // 3) Night dread sub-bass rumble (E1)
  const subOsc = ctx.createOscillator();
  subOsc.type = 'sine';
  subOsc.frequency.setValueAtTime(41.2, now);
  subDreadGain = ctx.createGain();
  subDreadGain.gain.setValueAtTime(0.0001, now);
  subOsc.connect(subDreadGain);
  subDreadGain.connect(musicOut);
  subOsc.start(now);

  // 4) Eerie minor-second horror glass shimmer (fades in during Night / Power Outage / Low HP)
  const tOsc1 = ctx.createOscillator();
  const tOsc2 = ctx.createOscillator();
  tOsc1.type = 'sine';
  tOsc2.type = 'sine';
  tOsc1.frequency.setValueAtTime(440.0, now);
  tOsc2.frequency.setValueAtTime(466.16, now); // eerie minor-2nd beating
  const tFilter = ctx.createBiquadFilter();
  tFilter.type = 'bandpass';
  tFilter.frequency.setValueAtTime(520, now);
  tFilter.Q.value = 3.5;
  tensionPadGain = ctx.createGain();
  tensionPadGain.gain.setValueAtTime(0.0001, now);
  tOsc1.connect(tFilter);
  tOsc2.connect(tFilter);
  tFilter.connect(tensionPadGain);
  tensionPadGain.connect(musicOut);
  tOsc1.start(now);
  tOsc2.start(now);

  nextMotifTime = now + 1.8;

  if (schedulerTimer === null && typeof window !== 'undefined') {
    schedulerTimer = window.setInterval(tickScheduler, 250);
  }

  updateMusicEngine(latestState);
}

export function updateMusicEngine(next: AdaptiveMusicState) {
  latestState = next;
  if (!started || !ctxRef || !hvacGain || !droneGain || !droneFilter || !subDreadGain || !tensionPadGain || !hvacFilter) {
    return;
  }

  const now = ctxRef.currentTime;
  const duck = next.isPaused ? 0.3 : next.status === 'gameover' || next.status === 'victory' ? 0.25 : 1.0;
  const isTitle = next.status === 'title';
  const isNight = next.status === 'playing' && next.phase === 'NIGHT';
  const combatLevel =
    next.status === 'playing'
      ? Math.min(1, next.aggroCount * 0.2 + (next.extractionActive ? 0.65 : 0) + (next.lockdownSurge ? 0.5 : 0))
      : 0;
  const lowHpDread = next.status === 'playing' && next.hpRatio < 0.38 ? (0.38 - next.hpRatio) / 0.38 : 0;

  // Target levels for each continuous layer
  const targetHvac = (isTitle ? 0.032 : next.powerOutage ? 0.012 : isNight ? 0.042 : 0.034) * duck;
  const targetHvacFreq = next.powerOutage ? 140 : isNight ? 200 : 280;

  const targetDrone =
    (isTitle ? 0.095 : next.powerOutage ? 0.145 : isNight ? 0.13 : 0.075 + combatLevel * 0.05) * duck;
  const targetDroneCutoff =
    isTitle ? 210 : next.powerOutage ? 170 : isNight ? 290 + combatLevel * 180 : 210 + combatLevel * 220;

  const targetSub =
    (next.powerOutage ? 0.13 : isNight ? 0.095 : 0.015) * duck + combatLevel * 0.075 * duck;

  const targetTension =
    (isTitle ? 0.012 : next.powerOutage ? 0.036 : isNight ? 0.022 : 0.002) * duck +
    lowHpDread * 0.024 * duck;

  hvacGain.gain.setTargetAtTime(Math.max(0.0001, targetHvac), now, 0.45);
  hvacFilter.frequency.setTargetAtTime(targetHvacFreq, now, 0.5);
  droneGain.gain.setTargetAtTime(Math.max(0.0001, targetDrone), now, 0.45);
  droneFilter.frequency.setTargetAtTime(targetDroneCutoff, now, 0.45);
  subDreadGain.gain.setTargetAtTime(Math.max(0.0001, targetSub), now, 0.45);
  tensionPadGain.gain.setTargetAtTime(Math.max(0.0001, targetTension), now, 0.5);
}
