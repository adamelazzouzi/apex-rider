import { GAME_CONFIG } from '../core/config';

export interface EngineTelemetry {
  active: boolean;
  speedRatio: number; // 0..1+
  throttle: boolean;
  braking: boolean;
  leanRatio: number; // 0..1
  offTrack: boolean;
  onKerb: boolean;
  recovering: boolean;
  crashing: boolean;
}

const GEAR_SHIFTS = [0, 0.22, 0.4, 0.57, 0.73, 0.87, 1.12];

/**
 * Pure helper mapping bike speed ratio to a crisp inline-4 600 cc RPM factor (0..1)
 * across 6 automatic virtual gears so acceleration sounds progressive and alive.
 */
export function computeVirtualRpm(speedRatio: number, throttle: boolean): number {
  const clamped = Math.max(0, Math.min(1.12, speedRatio));
  if (clamped < 0.02) return throttle ? 0.26 : 0.09;
  for (let g = 0; g < GEAR_SHIFTS.length - 1; g++) {
    const lo = GEAR_SHIFTS[g];
    const hi = GEAR_SHIFTS[g + 1];
    if (clamped <= hi || g === GEAR_SHIFTS.length - 2) {
      const gearFrac = Math.max(0, Math.min(1, (clamped - lo) / Math.max(0.01, hi - lo)));
      const floor = g === 0 ? 0.14 : 0.46;
      return Math.min(1, floor + gearFrac * (1 - floor));
    }
  }
  return 0.9;
}

function createNoiseBuffer(ctx: AudioContext, durationSec = 2): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * durationSec);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 271828;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 4294967296) * 2 - 1;
  }
  return buf;
}

function createSoftClipCurve(): Float32Array<ArrayBuffer> {
  const samples = 256;
  const buf = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buf);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * 2.2);
  }
  return curve;
}

/**
 * Continuous synthesized inline-4 600 cc engine, braking hiss, tire scrub, and kerb rumble.
 */
export class EngineSynth {
  private readonly ctx: AudioContext;
  private readonly oscFundamental: OscillatorNode;
  private readonly oscHarmonic: OscillatorNode;
  private readonly oscSub: OscillatorNode;
  private readonly engineFilter: BiquadFilterNode;
  private readonly engineGain: GainNode;
  private readonly brakeGain: GainNode;
  private readonly brakeFilter: BiquadFilterNode;
  private readonly tireGain: GainNode;
  private readonly tireFilter: BiquadFilterNode;
  private readonly kerbOsc: OscillatorNode;
  private readonly kerbGain: GainNode;
  private readonly noiseSources: AudioBufferSourceNode[] = [];
  private smoothedRpm = 0.09;
  private disposed = false;

  constructor(ctx: AudioContext, sfxBus: GainNode) {
    this.ctx = ctx;

    // Inline-4 harmonics: saw fundamental + high-pitched 2nd harmonic + subtle sub pulse
    const shaper = ctx.createWaveShaper();
    shaper.curve = createSoftClipCurve();

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 650;
    this.engineFilter.Q.value = 3.2;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;

    this.oscFundamental = ctx.createOscillator();
    this.oscFundamental.type = 'sawtooth';
    this.oscFundamental.frequency.value = 110;

    this.oscHarmonic = ctx.createOscillator();
    this.oscHarmonic.type = 'triangle';
    this.oscHarmonic.frequency.value = 220;

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.value = 0.55;

    this.oscSub = ctx.createOscillator();
    this.oscSub.type = 'square';
    this.oscSub.frequency.value = 55;

    const subGain = ctx.createGain();
    subGain.gain.value = 0.22;

    this.oscFundamental.connect(shaper);
    this.oscHarmonic.connect(harmonicGain).connect(shaper);
    this.oscSub.connect(subGain).connect(shaper);
    shaper.connect(this.engineFilter).connect(this.engineGain).connect(sfxBus);

    // Filtered noise buses for brake disc hiss and tire/gravel scrub
    const noiseBuf = createNoiseBuffer(ctx, 2);

    const brakeNoise = ctx.createBufferSource();
    brakeNoise.buffer = noiseBuf;
    brakeNoise.loop = true;
    this.brakeFilter = ctx.createBiquadFilter();
    this.brakeFilter.type = 'bandpass';
    this.brakeFilter.frequency.value = 1950;
    this.brakeFilter.Q.value = 2.6;
    this.brakeGain = ctx.createGain();
    this.brakeGain.gain.value = 0;
    brakeNoise.connect(this.brakeFilter).connect(this.brakeGain).connect(sfxBus);

    const tireNoise = ctx.createBufferSource();
    tireNoise.buffer = noiseBuf;
    tireNoise.loop = true;
    this.tireFilter = ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 480;
    this.tireFilter.Q.value = 1.4;
    this.tireGain = ctx.createGain();
    this.tireGain.gain.value = 0;
    tireNoise.connect(this.tireFilter).connect(this.tireGain).connect(sfxBus);

    // Low cyclic rumble for painted kerb strips
    this.kerbOsc = ctx.createOscillator();
    this.kerbOsc.type = 'sawtooth';
    this.kerbOsc.frequency.value = 34;
    const kerbFilter = ctx.createBiquadFilter();
    kerbFilter.type = 'lowpass';
    kerbFilter.frequency.value = 140;
    this.kerbGain = ctx.createGain();
    this.kerbGain.gain.value = 0;
    this.kerbOsc.connect(kerbFilter).connect(this.kerbGain).connect(sfxBus);

    this.noiseSources.push(brakeNoise, tireNoise);

    this.oscFundamental.start();
    this.oscHarmonic.start();
    this.oscSub.start();
    this.kerbOsc.start();
    brakeNoise.start();
    tireNoise.start();
  }

  public update(state: EngineTelemetry): void {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    const tau = 0.055;

    if (!state.active || state.recovering || state.crashing) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.brakeGain.gain.setTargetAtTime(0, now, 0.06);
      this.tireGain.gain.setTargetAtTime(0, now, 0.06);
      this.kerbGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }

    const targetRpm = computeVirtualRpm(state.speedRatio, state.throttle);
    this.smoothedRpm += (targetRpm - this.smoothedRpm) * 0.24;

    // Inline-4 600 cc pitch sweep: crisp 92 Hz idle up to ~440 Hz redline
    const baseFreq = 92 + this.smoothedRpm * 348;
    this.oscFundamental.frequency.setTargetAtTime(baseFreq, now, tau);
    this.oscHarmonic.frequency.setTargetAtTime(baseFreq * 2.005, now, tau);
    this.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, tau);

    const cutoff = 420 + this.smoothedRpm * 1650 + (state.throttle ? 480 : 0);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, tau);

    const loadGain = GAME_CONFIG.audio.engineBaseGain * (state.throttle ? 1.0 : 0.62);
    const engineVol = loadGain * (0.55 + this.smoothedRpm * 0.45);
    this.engineGain.gain.setTargetAtTime(engineVol, now, 0.06);

    // Braking disc air/squeal hiss
    const brakeActive = state.braking && state.speedRatio > 0.06;
    const brakeVol = brakeActive ? Math.min(0.11, 0.04 + state.speedRatio * 0.08) : 0;
    this.brakeFilter.frequency.setTargetAtTime(1400 + state.speedRatio * 1200, now, 0.05);
    this.brakeGain.gain.setTargetAtTime(brakeVol, now, 0.045);

    // Tire scrub on hard lean OR rough gravel rumble off-track
    let tireVol = 0;
    let tireFreq = 420;
    if (state.offTrack && state.speedRatio > 0.05) {
      tireVol = Math.min(0.16, 0.06 + state.speedRatio * 0.14);
      tireFreq = 260 + state.speedRatio * 160;
    } else if (state.leanRatio > 0.35 && state.speedRatio > 0.25) {
      tireVol = Math.min(0.09, (state.leanRatio - 0.3) * state.speedRatio * 0.12);
      tireFreq = 620 + state.leanRatio * 480;
    }
    this.tireFilter.frequency.setTargetAtTime(tireFreq, now, 0.06);
    this.tireGain.gain.setTargetAtTime(tireVol, now, 0.05);

    // Kerb strip rattle frequency scales with bike speed
    const kerbVol = state.onKerb && state.speedRatio > 0.08 ? Math.min(0.14, 0.05 + state.speedRatio * 0.09) : 0;
    this.kerbOsc.frequency.setTargetAtTime(22 + state.speedRatio * 34, now, 0.04);
    this.kerbGain.gain.setTargetAtTime(kerbVol, now, 0.03);
  }

  public dispose(): void {
    this.disposed = true;
    try {
      this.oscFundamental.stop();
      this.oscHarmonic.stop();
      this.oscSub.stop();
      this.kerbOsc.stop();
      for (const s of this.noiseSources) s.stop();
    } catch {
      // Ignore already-stopped nodes during teardown
    }
  }
}
