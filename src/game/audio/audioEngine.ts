import type { RaceAudioEvent } from '../core/types';
import { EngineSynth, type EngineTelemetry } from './engineSynth';
import { MusicPlayer, type MusicMood } from './musicPlayer';
import { triggerChampionFanfare, triggerRaceSfx, triggerUiClick } from './sfxPlayer';

export interface AudioVolumes {
  master: number;
  music: number;
  sfx: number;
}

/**
 * Owns the single Web Audio context, gain buses, engine synth, SFX, and synth-rock music.
 * Unlocks strictly after first user gesture and silences automatically on pause or tab blur.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineSynth: EngineSynth | null = null;
  private musicPlayer: MusicPlayer | null = null;
  private volumes: AudioVolumes = { master: 0.8, music: 0.45, sfx: 0.85 };
  private mood: MusicMood = 'menu';
  private suspendedByHost = false;
  private unlocked = false;

  public unlock = (): void => {
    if (this.unlocked && this.ctx) {
      if (!this.suspendedByHost && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const Ctor =
      typeof window !== 'undefined'
        ? (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
        : undefined;
    if (!Ctor) return;

    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      const music = ctx.createGain();
      const sfx = ctx.createGain();
      master.connect(ctx.destination);
      music.connect(master);
      sfx.connect(master);

      this.ctx = ctx;
      this.masterGain = master;
      this.musicGain = music;
      this.sfxGain = sfx;
      this.engineSynth = new EngineSynth(ctx, sfx);
      this.musicPlayer = new MusicPlayer(ctx, music);
      this.unlocked = true;

      this.applyVolumes();
      this.musicPlayer.setMood(this.suspendedByHost ? 'paused' : this.mood);
      if (!this.suspendedByHost && ctx.state === 'suspended') {
        void ctx.resume();
      }
    } catch {
      this.unlocked = false;
    }
  };

  public setVolumes(next: AudioVolumes): void {
    this.volumes = {
      master: Math.max(0, Math.min(1, next.master)),
      music: Math.max(0, Math.min(1, next.music)),
      sfx: Math.max(0, Math.min(1, next.sfx)),
    };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const effectiveMaster = this.suspendedByHost ? 0 : this.volumes.master;
    this.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.volumes.music, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.04);
  }

  public setMood(next: MusicMood): void {
    this.mood = next;
    this.musicPlayer?.setMood(this.suspendedByHost ? 'paused' : next);
  }

  public setPausedOrHidden(silenced: boolean): void {
    this.suspendedByHost = silenced;
    this.applyVolumes();
    this.musicPlayer?.setMood(silenced ? 'paused' : this.mood);
    if (silenced) {
      this.engineSynth?.update({
        active: false,
        speedRatio: 0,
        throttle: false,
        braking: false,
        leanRatio: 0,
        offTrack: false,
        onKerb: false,
        recovering: false,
        crashing: false,
      });
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } else if (this.ctx && this.ctx.state === 'suspended' && this.unlocked) {
      void this.ctx.resume();
    }
  }

  public updateEngine(state: EngineTelemetry): void {
    if (!this.engineSynth || this.suspendedByHost) return;
    this.engineSynth.update(state);
  }

  public playRaceEvent(event: RaceAudioEvent): void {
    if (!this.ctx || !this.sfxGain || this.suspendedByHost || this.ctx.state !== 'running') return;
    triggerRaceSfx(this.ctx, this.sfxGain, event);
  }

  public playChampionFanfare(): void {
    if (!this.ctx || !this.sfxGain || this.suspendedByHost || this.ctx.state !== 'running') return;
    triggerChampionFanfare(this.ctx, this.sfxGain);
  }

  public playUiClick(): void {
    if (!this.ctx || !this.sfxGain || this.suspendedByHost || this.ctx.state !== 'running') return;
    triggerUiClick(this.ctx, this.sfxGain);
  }

  public dispose(): void {
    this.engineSynth?.dispose();
    this.musicPlayer?.dispose();
    this.engineSynth = null;
    this.musicPlayer = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.unlocked = false;
  }
}
