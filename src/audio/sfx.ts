import { useGameStore } from '../store/useGameStore';
import type { WeaponId } from '../data/weapons';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensureMasterGain(ctx: AudioContext): GainNode {
  if (!masterGain || masterGain.context !== ctx) {
    masterGain = ctx.createGain();
    masterGain.connect(ctx.destination);
  }
  const { isMuted, masterVolume } = useGameStore.getState();
  masterGain.gain.value = isMuted ? 0 : Math.max(0, Math.min(1, masterVolume));
  return masterGain;
}

export function syncAudioVolume() {
  if (!audioCtx || !masterGain) return;
  const { isMuted, masterVolume } = useGameStore.getState();
  const target = isMuted ? 0 : Math.max(0, Math.min(1, masterVolume));
  masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
}

function getAudioBus(): { ctx: AudioContext; out: GainNode } | null {
  const { isMuted, masterVolume } = useGameStore.getState();
  if (isMuted || masterVolume <= 0.001) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  const out = ensureMasterGain(audioCtx);
  return { ctx: audioCtx, out };
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function unlockAudio() {
  getAudioBus();
}

export function playMeleeSwing(weight: 'Light' | 'Medium' | 'Heavy') {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  const startFreq = weight === 'Light' ? 950 : weight === 'Medium' ? 620 : 380;
  const endFreq = weight === 'Light' ? 320 : weight === 'Medium' ? 190 : 110;
  const dur = weight === 'Light' ? 0.12 : weight === 'Medium' ? 0.19 : 0.28;

  filter.frequency.setValueAtTime(startFreq, now);
  filter.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(weight === 'Heavy' ? 0.24 : 0.16, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  src.start(now);
  src.stop(now + dur + 0.02);
}

export function playGunshot(weaponId: WeaponId) {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;

  if (weaponId === 'toy_blaster') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);
    return;
  }

  if (weaponId === 'suppressed_ar') {
    // Crisp silenced "thwip"
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1600, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + 0.08);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.05);
    og.gain.setValueAtTime(0.14, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(og);
    og.connect(out);
    osc.start(now);
    osc.stop(now + 0.07);
    return;
  }

  // Loud firearms (9mm, Tactical .45, AK Rifle)
  const isRifle = weaponId === 'ak_rifle';
  const isHeavy = weaponId === 'tactical_45' || isRifle;
  const dur = isRifle ? 0.18 : 0.14;

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(isRifle ? 3200 : 2400, now);
  filter.frequency.exponentialRampToValueAtTime(280, now + dur);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(isHeavy ? 0.3 : 0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  src.start(now);
  src.stop(now + dur + 0.02);

  // Low punch transient
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(isHeavy ? 180 : 220, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
  og.gain.setValueAtTime(isHeavy ? 0.22 : 0.16, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(og);
  og.connect(out);
  osc.start(now);
  osc.stop(now + 0.11);
}

export function playHitConfirm(kill = false) {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = kill ? 'square' : 'triangle';
  osc.frequency.setValueAtTime(kill ? 680 : 880, now);
  osc.frequency.exponentialRampToValueAtTime(kill ? 1080 : 540, now + (kill ? 0.14 : 0.06));
  gain.gain.setValueAtTime(kill ? 0.16 : 0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + (kill ? 0.15 : 0.07));
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.16);
}

export function playEmptyClick() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(1100, now);
  gain.gain.setValueAtTime(0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.035);
}

export function playReload() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  [0, 0.14].forEach((offset, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(i === 0 ? 340 : 560, now + offset);
    gain.gain.setValueAtTime(0.11, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + offset);
    osc.stop(now + offset + 0.08);
  });
}

export function playLootChime() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.055);
    gain.gain.setValueAtTime(0.12, now + idx * 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.16);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + idx * 0.055);
    osc.stop(now + idx * 0.055 + 0.18);
  });
}

export function playPlayerHurt() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(160, now);
  osc.frequency.exponentialRampToValueAtTime(58, now + 0.18);
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.22);
}

export function playAoeSlamWarning() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(95, now);
  osc.frequency.linearRampToValueAtTime(155, now + 0.4);
  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.48);
}

export function playAoeSlamImpact() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, now);
  osc.frequency.exponentialRampToValueAtTime(28, now + 0.38);
  gain.gain.setValueAtTime(0.35, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.45);
}

export function playNightfallSiren() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.linearRampToValueAtTime(220, now + 0.65);
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.72);
}

export function playRestChime() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.09);
    gain.gain.setValueAtTime(0.11, now + i * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + i * 0.09);
    osc.stop(now + i * 0.09 + 0.38);
  });
}

export function playFootstep(sprinting: boolean) {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(sprinting ? 140 : 115, now);
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.045);
  gain.gain.setValueAtTime(sprinting ? 0.06 : 0.035, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.055);
}

export function playTauntShout() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(280, now);
  osc.frequency.exponentialRampToValueAtTime(540, now + 0.14);
  osc.frequency.exponentialRampToValueAtTime(320, now + 0.36);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.2, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.4);
}

export function playReviveComplete() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  [440, 554.37, 659.25, 880].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.07);
    gain.gain.setValueAtTime(0.14, now + i * 0.07);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.24);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + i * 0.07);
    osc.stop(now + i * 0.07 + 0.26);
  });
}

export function playPacifySuccess() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  [523.25, 659.25, 1046.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.065);
    gain.gain.setValueAtTime(0.12, now + i * 0.065);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.2);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + i * 0.065);
    osc.stop(now + i * 0.065 + 0.22);
  });
}

export function playCraftSuccess() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  // Crisp mechanical ratchet + warm confirmation harmonic
  [392.0, 587.33, 783.99].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = i === 0 ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.055);
    gain.gain.setValueAtTime(i === 0 ? 0.09 : 0.13, now + i * 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.16);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + i * 0.055);
    osc.stop(now + i * 0.055 + 0.18);
  });
}

export function playNoisemakerBeep(distanceAttenuation = 1) {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const vol = Math.max(0.025, Math.min(0.18, 0.16 * distanceAttenuation));
  [0, 0.085].forEach((offset, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(i === 0 ? 1560 : 1980, now + offset);
    gain.gain.setValueAtTime(vol, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + offset);
    osc.stop(now + offset + 0.065);
  });
}

export function playExtractionPulse(progressRatio = 0) {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const baseFreq = 440 + Math.max(0, Math.min(1, progressRatio)) * 320;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.12);
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.18);
}

export function playExtractionVictory() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.11);
    gain.gain.setValueAtTime(0.16, now + i * 0.11);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.45);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + i * 0.11);
    osc.stop(now + i * 0.11 + 0.48);
  });
}
