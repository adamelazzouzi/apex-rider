import { GAME_CONFIG } from '../core/config';

export type MusicMood = 'menu' | 'intro' | 'race' | 'paused';

// Driving synth-rock riff in D minor (frequencies in Hz)
const BASS_PATTERN = [
  73.42, 73.42, 0, 73.42, 87.31, 0, 73.42, 0,
  58.27, 58.27, 0, 58.27, 65.41, 0, 73.42, 87.31,
];
const LEAD_PATTERN = [
  293.66, 0, 349.23, 0, 440.0, 0, 392.0, 349.23,
  233.08, 0, 293.66, 0, 329.63, 0, 293.66, 0,
];

/**
 * Procedural synth-rock instrumental sequencer with punchy bass pulse and drum groove.
 * Louder & brighter in menus / Grand Final intro; filtered and discrete during racing.
 */
export class MusicPlayer {
  private readonly ctx: AudioContext;
  private readonly musicBus: GainNode;
  private readonly moodGain: GainNode;
  private readonly filter: BiquadFilterNode;
  private readonly noiseBuf: AudioBuffer;
  private mood: MusicMood = 'paused';
  private timerId = 0;
  private stepIndex = 0;
  private nextNoteTime = 0;
  private disposed = false;

  constructor(ctx: AudioContext, musicBus: GainNode) {
    this.ctx = ctx;
    this.musicBus = musicBus;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 1800;

    this.moodGain = ctx.createGain();
    this.moodGain.gain.value = 0;

    this.filter.connect(this.moodGain).connect(this.musicBus);

    const len = Math.floor(ctx.sampleRate * 0.2);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    let seed = 424242;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      data[i] = (seed / 4294967296) * 2 - 1;
    }

    this.nextNoteTime = ctx.currentTime + 0.05;
    this.timerId = window.setInterval(this.schedule, 45);
  }

  public setMood(next: MusicMood): void {
    if (this.mood === next) return;
    this.mood = next;
    const now = this.ctx.currentTime;
    if (next === 'paused') {
      this.moodGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const cfg = GAME_CONFIG.audio;
    if (next === 'menu') {
      this.moodGain.gain.setTargetAtTime(cfg.menuMusicScale, now, 0.14);
      this.filter.frequency.setTargetAtTime(2100, now, 0.14);
    } else if (next === 'intro') {
      this.moodGain.gain.setTargetAtTime(cfg.finalIntroMusicScale, now, 0.12);
      this.filter.frequency.setTargetAtTime(2800, now, 0.12);
    } else {
      this.moodGain.gain.setTargetAtTime(cfg.raceMusicScale, now, 0.18);
      this.filter.frequency.setTargetAtTime(1100, now, 0.18);
    }
  }

  private readonly schedule = (): void => {
    if (this.disposed || this.mood === 'paused' || this.ctx.state !== 'running') {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
      return;
    }
    const bpm = this.mood === 'race' ? GAME_CONFIG.audio.musicBpmRace : GAME_CONFIG.audio.musicBpmMenu;
    const eighthSec = 60 / bpm / 2;

    while (this.nextNoteTime < this.ctx.currentTime + 0.16) {
      this.playStep(this.stepIndex, this.nextNoteTime, eighthSec);
      this.nextNoteTime += eighthSec;
      this.stepIndex = (this.stepIndex + 1) % 16;
    }
  };

  private playStep(step: number, time: number, dur: number): void {
    // Tight kick on quarter beats + upbeat drive on step 14
    if (step % 4 === 0 || step === 14) {
      const kick = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(132, time);
      kick.frequency.exponentialRampToValueAtTime(42, time + 0.12);
      env.gain.setValueAtTime(0.32, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
      kick.connect(env).connect(this.filter);
      kick.start(time);
      kick.stop(time + 0.18);
    }

    // Crisp rock snare on backbeats (4, 12)
    if (step === 4 || step === 12) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.14, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
      src.connect(bp).connect(env).connect(this.filter);
      src.start(time);
    }

    // Eighth-note hi-hat pulse
    if (step % 2 === 1) {
      const hat = this.ctx.createBufferSource();
      hat.buffer = this.noiseBuf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5400;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.045, time);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
      hat.connect(hp).connect(env).connect(this.filter);
      hat.start(time);
    }

    // Driving synth-rock bassline
    const bassFreq = BASS_PATTERN[step];
    if (bassFreq > 0) {
      const bass = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime(bassFreq, time);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.14, time + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur * 0.88);
      bass.connect(env).connect(this.filter);
      bass.start(time);
      bass.stop(time + dur);
    }

    // Muted lead synth riff (more pronounced in menus/intro)
    const leadFreq = LEAD_PATTERN[step];
    if (leadFreq > 0 && this.mood !== 'race') {
      const lead = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      lead.type = 'triangle';
      lead.frequency.setValueAtTime(leadFreq, time);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(0.08, time + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur * 1.45);
      lead.connect(env).connect(this.filter);
      lead.start(time);
      lead.stop(time + dur * 1.55);
    }
  }

  public dispose(): void {
    this.disposed = true;
    window.clearInterval(this.timerId);
  }
}
