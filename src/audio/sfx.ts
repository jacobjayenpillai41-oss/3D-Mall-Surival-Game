import { useGameStore } from '../store/useGameStore';
import type { WeaponId } from '../data/weapons';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ensureAudioBuses(ctx: AudioContext): { master: GainNode; sfx: GainNode; music: GainNode } {
  if (!masterGain || masterGain.context !== ctx) {
    masterGain = ctx.createGain();
    masterGain.connect(ctx.destination);
    sfxGain = ctx.createGain();
    sfxGain.connect(masterGain);
    musicGain = ctx.createGain();
    musicGain.connect(masterGain);
  }
  const { isMuted, masterVolume, sfxVolume, musicVolume } = useGameStore.getState();
  masterGain.gain.value = isMuted ? 0 : Math.max(0, Math.min(1, masterVolume));
  sfxGain!.gain.value = Math.max(0, Math.min(1, sfxVolume));
  musicGain!.gain.value = Math.max(0, Math.min(1, musicVolume));
  return { master: masterGain, sfx: sfxGain!, music: musicGain! };
}

export function syncAudioVolume() {
  if (!audioCtx || !masterGain || !sfxGain || !musicGain) return;
  const { isMuted, masterVolume, sfxVolume, musicVolume } = useGameStore.getState();
  const now = audioCtx.currentTime;
  const masterTarget = isMuted ? 0 : Math.max(0, Math.min(1, masterVolume));
  masterGain.gain.setTargetAtTime(masterTarget, now, 0.02);
  sfxGain.gain.setTargetAtTime(Math.max(0, Math.min(1, sfxVolume)), now, 0.02);
  musicGain.gain.setTargetAtTime(Math.max(0, Math.min(1, musicVolume)), now, 0.02);
}

function getOrCreateContext(): AudioContext | null {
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
  return audioCtx;
}

function getAudioBus(): { ctx: AudioContext; out: GainNode } | null {
  const { isMuted, masterVolume, sfxVolume } = useGameStore.getState();
  if (isMuted || masterVolume <= 0.001 || sfxVolume <= 0.001) return null;
  const ctx = getOrCreateContext();
  if (!ctx) return null;
  const { sfx } = ensureAudioBuses(ctx);
  return { ctx, out: sfx };
}

export function getAudioContextAndMusicBus(): {
  ctx: AudioContext;
  musicOut: GainNode;
  noiseBuffer: AudioBuffer;
} | null {
  const ctx = getOrCreateContext();
  if (!ctx) return null;
  const { music } = ensureAudioBuses(ctx);
  return { ctx, musicOut: music, noiseBuffer: getNoiseBuffer(ctx) };
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 2.0);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function unlockAudio() {
  const ctx = getOrCreateContext();
  if (ctx) {
    ensureAudioBuses(ctx);
  }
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

// =============================================================================
// HORROR & SURVIVAL IMMERSION SFX (Flashlight, Spike Traps, Spatial Vocals,
// Heartbeat, Abandoned-Mall PA Chimes, Dynamic Night Events)
// =============================================================================

export function playFlashlightClick(on: boolean) {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(on ? 1950 : 1420, now);
  osc.frequency.exponentialRampToValueAtTime(on ? 920 : 640, now + 0.025);
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.032);

  // Subtle mechanical switch snap noise
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = on ? 3200 : 2400;
  filter.Q.value = 2.4;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.08, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
  src.connect(filter);
  filter.connect(ng);
  ng.connect(out);
  src.start(now);
  src.stop(now + 0.025);
}

export function playTrapDeploy() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;

  // Heavy metallic base drop + armed latch click
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(210, now);
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.14);
  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + 0.17);

  [0.09, 0.16].forEach((offset, idx) => {
    const c = ctx.createOscillator();
    const cg = ctx.createGain();
    c.type = 'square';
    c.frequency.setValueAtTime(idx === 0 ? 860 : 1280, now + offset);
    cg.gain.setValueAtTime(0.09, now + offset);
    cg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
    c.connect(cg);
    cg.connect(out);
    c.start(now + offset);
    c.stop(now + offset + 0.05);
  });
}

export function playTrapSnap(distanceAttenuation = 1) {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const atten = Math.max(0.15, Math.min(1, distanceAttenuation));

  // Sharp steel clamp crack
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2600, now);
  filter.frequency.exponentialRampToValueAtTime(620, now + 0.14);
  filter.Q.value = 1.8;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.28 * atten, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  src.connect(filter);
  filter.connect(ng);
  ng.connect(out);
  src.start(now);
  src.stop(now + 0.16);

  // Metallic spike ring
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(480, now);
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
  og.gain.setValueAtTime(0.18 * atten, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
  osc.connect(og);
  og.connect(out);
  osc.start(now);
  osc.stop(now + 0.25);
}

export type CreatureVocalKind =
  | 'rat'
  | 'zombie'
  | 'feral_runner'
  | 'infected_brute'
  | 'mall_raider';

export function playCreatureVocal(kind: CreatureVocalKind, distanceAttenuation = 0.65) {
  const bus = getAudioBus();
  if (!bus) return;
  const atten = Math.max(0.05, Math.min(1, distanceAttenuation));
  if (atten < 0.06) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;

  if (kind === 'rat') {
    // High nervous double squeak
    [0, 0.085].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const base = i === 0 ? 2300 : 2650;
      osc.frequency.setValueAtTime(base, now + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 1.38, now + offset + 0.03);
      osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + offset + 0.065);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.075 * atten, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.075);
    });
    return;
  }

  if (kind === 'zombie') {
    // Eerie hollow guttural zombie groan with formant filter sweep
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const formant = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    const pitch = 92 + Math.random() * 24;
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.linearRampToValueAtTime(pitch * 0.72, now + 0.56);
    osc2.frequency.setValueAtTime(pitch * 1.03, now);
    osc2.frequency.linearRampToValueAtTime(pitch * 0.75, now + 0.56);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(420, now);
    formant.frequency.exponentialRampToValueAtTime(210, now + 0.54);
    formant.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14 * atten, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(formant);
    osc2.connect(formant);
    formant.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.6);
    osc2.stop(now + 0.6);
    return;
  }

  if (kind === 'feral_runner') {
    // Sharp feral screech / hiss
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.3);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.value = 2.4;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11 * atten, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.34);
    return;
  }

  if (kind === 'infected_brute') {
    // Deep terrifying guttural brute roar + sub chest rumble
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.72);
    sub.frequency.setValueAtTime(52, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 0.72);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(360, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.7);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22 * atten, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);

    osc.connect(lp);
    sub.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.78);
    sub.stop(now + 0.78);
    return;
  }

  // mall_raider: brief muffled tactical radio static squelch
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1750, now);
  bp.Q.value = 4.2;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.06 * atten, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  src.connect(bp);
  bp.connect(gain);
  gain.connect(out);
  src.start(now);
  src.stop(now + 0.12);
}

export function playHeartbeat(intensity = 0.65) {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;
  const level = Math.max(0.06, Math.min(0.28, 0.24 * intensity));

  // Authentic double "lub-dub" cardiac pulse
  [
    { offset: 0, startF: 62, endF: 36, vol: level },
    { offset: 0.19, startF: 54, endF: 32, vol: level * 0.72 },
  ].forEach(({ offset, startF, endF, vol }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startF, now + offset);
    osc.frequency.exponentialRampToValueAtTime(endF, now + offset + 0.12);
    gain.gain.setValueAtTime(0.001, now + offset);
    gain.gain.linearRampToValueAtTime(vol, now + offset + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now + offset);
    osc.stop(now + offset + 0.16);
  });
}

export function playMallPaChime() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;

  // Brief crackling PA mic-key static before chime
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  const nFilter = ctx.createBiquadFilter();
  nFilter.type = 'bandpass';
  nFilter.frequency.value = 1400;
  nFilter.Q.value = 3.0;
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.001, now);
  nGain.gain.linearRampToValueAtTime(0.045, now + 0.04);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  noise.connect(nFilter);
  nFilter.connect(nGain);
  nGain.connect(out);
  noise.start(now);
  noise.stop(now + 0.24);

  // Haunting echoed 2-note abandoned shopping-mall PA chime (D5 -> A4)
  const paFilter = ctx.createBiquadFilter();
  paFilter.type = 'bandpass';
  paFilter.frequency.value = 960;
  paFilter.Q.value = 2.6;
  paFilter.connect(out);

  const notes = [587.33, 440.0];
  notes.forEach((freq, idx) => {
    // Primary + 2 distant atrium reflections
    [0, 0.28, 0.56].forEach((echoDelay, eIdx) => {
      const t = now + 0.16 + idx * 0.36 + echoDelay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const amp = eIdx === 0 ? 0.085 : eIdx === 1 ? 0.038 : 0.016;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(gain);
      gain.connect(paFilter);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  });
}

export function playPowerOutage(restoring = false) {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;

  // Heavy electrical breaker clunk
  const click = ctx.createBufferSource();
  click.buffer = getNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'lowpass';
  bp.frequency.value = 950;
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0.24, now);
  cg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  click.connect(bp);
  bp.connect(cg);
  cg.connect(out);
  click.start(now);
  click.stop(now + 0.09);

  // Transformer wind-down (outage) or generator spin-up (restore)
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  sub.type = 'sine';
  lp.type = 'lowpass';
  lp.frequency.value = restoring ? 420 : 280;

  if (!restoring) {
    osc.frequency.setValueAtTime(140, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(28, now + 1.1);
    sub.frequency.setValueAtTime(60, now + 0.04);
    sub.frequency.exponentialRampToValueAtTime(18, now + 1.1);
    gain.gain.setValueAtTime(0.18, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
  } else {
    osc.frequency.setValueAtTime(34, now + 0.03);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.65);
    sub.frequency.setValueAtTime(24, now + 0.03);
    sub.frequency.exponentialRampToValueAtTime(60, now + 0.65);
    gain.gain.setValueAtTime(0.01, now + 0.03);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
  }

  osc.connect(lp);
  sub.connect(lp);
  lp.connect(gain);
  gain.connect(out);
  osc.start(now + 0.03);
  sub.start(now + 0.03);
  osc.stop(now + 1.2);
  sub.stop(now + 1.2);
}

export function playFlareIgnite() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;

  // Pop + bright pyrotechnic hiss
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(320, now);
  osc.frequency.exponentialRampToValueAtTime(90, now + 0.12);
  og.gain.setValueAtTime(0.22, now);
  og.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(og);
  og.connect(out);
  osc.start(now);
  osc.stop(now + 0.15);

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.setValueAtTime(2800, now);
  hp.frequency.exponentialRampToValueAtTime(1200, now + 0.75);
  hp.Q.value = 1.4;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.001, now);
  ng.gain.linearRampToValueAtTime(0.16, now + 0.06);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
  src.connect(hp);
  hp.connect(ng);
  ng.connect(out);
  src.start(now);
  src.stop(now + 0.85);
}

export function playLockdownAlarm() {
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;
  const now = ctx.currentTime;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 680;
  filter.Q.value = 2.1;
  filter.connect(out);

  [0, 0.55].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now + offset);
    osc.frequency.linearRampToValueAtTime(310, now + offset + 0.42);
    gain.gain.setValueAtTime(0.001, now + offset);
    gain.gain.linearRampToValueAtTime(0.14, now + offset + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.46);
    osc.connect(gain);
    gain.connect(filter);
    osc.start(now + offset);
    osc.stop(now + offset + 0.48);
  });
}
