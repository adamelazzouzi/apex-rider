import type { RaceAudioEvent } from '../core/types';

function playTone(
  ctx: AudioContext,
  dest: GainNode,
  freq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  startOffset = 0,
  endFreq?: number,
): void {
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t0 + duration);
  }
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(env).connect(dest);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function playImpactNoise(
  ctx: AudioContext,
  dest: GainNode,
  duration: number,
  cutoff: number,
  gainPeak: number,
): void {
  const len = Math.max(64, Math.floor(ctx.sampleRate * duration));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 918273;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 4294967296) * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const env = ctx.createGain();
  const t0 = ctx.currentTime;
  env.gain.setValueAtTime(gainPeak, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  src.connect(filter).connect(env).connect(dest);
  src.start(t0);
}

/**
 * Triggers discrete synthesized race cues on the SFX bus.
 */
export function triggerRaceSfx(ctx: AudioContext, sfxBus: GainNode, event: RaceAudioEvent): void {
  switch (event) {
    case 'countdown_tick':
      playTone(ctx, sfxBus, 520, 0.14, 'triangle', 0.22);
      break;
    case 'go':
      playTone(ctx, sfxBus, 784, 0.12, 'sawtooth', 0.18);
      playTone(ctx, sfxBus, 1046.5, 0.36, 'triangle', 0.24, 0.02);
      break;
    case 'overtake':
      playTone(ctx, sfxBus, 587.3, 0.09, 'triangle', 0.16);
      playTone(ctx, sfxBus, 880, 0.18, 'triangle', 0.18, 0.07);
      break;
    case 'lap':
      playTone(ctx, sfxBus, 440, 0.1, 'triangle', 0.18);
      playTone(ctx, sfxBus, 659.25, 0.16, 'triangle', 0.2, 0.09);
      break;
    case 'last_lap':
      playTone(ctx, sfxBus, 587.3, 0.11, 'sawtooth', 0.12);
      playTone(ctx, sfxBus, 784, 0.11, 'sawtooth', 0.13, 0.12);
      playTone(ctx, sfxBus, 1046.5, 0.28, 'triangle', 0.22, 0.24);
      break;
    case 'penalty':
      playTone(ctx, sfxBus, 240, 0.16, 'sawtooth', 0.18, 0, 175);
      playTone(ctx, sfxBus, 175, 0.24, 'square', 0.12, 0.16, 130);
      break;
    case 'bump':
      playImpactNoise(ctx, sfxBus, 0.12, 520, 0.22);
      playTone(ctx, sfxBus, 115, 0.1, 'triangle', 0.18, 0, 58);
      break;
    case 'crash':
      playImpactNoise(ctx, sfxBus, 0.38, 720, 0.34);
      playTone(ctx, sfxBus, 135, 0.3, 'sawtooth', 0.24, 0, 46);
      break;
    case 'finish':
      playTone(ctx, sfxBus, 523.25, 0.14, 'triangle', 0.2);
      playTone(ctx, sfxBus, 659.25, 0.14, 'triangle', 0.2, 0.11);
      playTone(ctx, sfxBus, 783.99, 0.18, 'triangle', 0.22, 0.22);
      playTone(ctx, sfxBus, 1046.5, 0.48, 'triangle', 0.26, 0.35);
      break;
  }
}

export function triggerChampionFanfare(ctx: AudioContext, sfxBus: GainNode): void {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((f, idx) => {
    playTone(ctx, sfxBus, f, idx === notes.length - 1 ? 0.72 : 0.16, 'triangle', 0.22, idx * 0.11);
  });
}

export function triggerUiClick(ctx: AudioContext, sfxBus: GainNode): void {
  playTone(ctx, sfxBus, 660, 0.045, 'sine', 0.08, 0, 520);
}
