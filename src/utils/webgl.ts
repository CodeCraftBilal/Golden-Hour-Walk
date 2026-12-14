/**
 * Software WebGL detection and procedural Web Audio sound synthesis
 * (friendly dog bark + gentle golden-hour park breeze).
 */

let cachedIsSoftwareGl: boolean | null = null;

export function detectSoftwareGl(): boolean {
  if (cachedIsSoftwareGl !== null) return cachedIsSoftwareGl;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedIsSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedIsSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedIsSoftwareGl;
  } catch {
    cachedIsSoftwareGl = false;
    return false;
  }
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Synthesizes a warm, friendly double golden-retriever bark using Web Audio API.
 */
export function playDogBark(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const triggerSingleBark = (startTime: number, pitchScale: number, duration: number) => {
    // Vocal formant oscillator
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240 * pitchScale, startTime);
    osc.frequency.exponentialRampToValueAtTime(420 * pitchScale, startTime + 0.035);
    osc.frequency.exponentialRampToValueAtTime(165 * pitchScale, startTime + duration);

    // Sub-harmonic warmth
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(125 * pitchScale, startTime);
    sub.frequency.exponentialRampToValueAtTime(95 * pitchScale, startTime + duration);

    // Bandpass filter shaped like a dog muzzle resonance
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(680 * pitchScale, startTime);
    filter.frequency.exponentialRampToValueAtTime(340 * pitchScale, startTime + duration);
    filter.Q.value = 2.4;

    // Short breathy burst noise
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = 950;
    noiseFilter.Q.value = 1.4;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.09, startTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(0.24, startTime + 0.022);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);

    osc.start(startTime);
    sub.start(startTime);
    noise.start(startTime);
    osc.stop(startTime + duration + 0.02);
    sub.stop(startTime + duration + 0.02);
    noise.stop(startTime + duration + 0.02);
  };

  triggerSingleBark(now, 1.0, 0.17);
  triggerSingleBark(now + 0.23, 1.09, 0.15);
}

/**
 * Subtle ambient golden-hour park breeze and occasional distant bird chirp.
 */
export class AmbientParkAudio {
  private breezeNode: AudioBufferSourceNode | null = null;
  private breezeGain: GainNode | null = null;
  private chirpTimer: number | null = null;
  private active = false;

  public setEnabled(enabled: boolean): void {
    if (enabled === this.active) return;
    if (enabled) {
      this.start();
    } else {
      this.stop();
    }
  }

  private start(): void {
    const ctx = getAudioContext();
    if (!ctx) return;
    this.active = true;

    // Gentle filtered pink-ish wind loop
    const length = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      channel[i] = (b0 + b1 + b2) * 0.35;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 1.0);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.breezeNode = src;
    this.breezeGain = gain;

    const scheduleChirp = () => {
      if (!this.active) return;
      this.playDistantBirdChirp();
      this.chirpTimer = window.setTimeout(scheduleChirp, 4200 + Math.random() * 4800);
    };
    this.chirpTimer = window.setTimeout(scheduleChirp, 1800);
  }

  private playDistantBirdChirp(): void {
    const ctx = getAudioContext();
    if (!ctx || !this.active) return;
    const now = ctx.currentTime;
    const notes = Math.random() > 0.4 ? 2 : 3;
    const baseFreq = 2400 + Math.random() * 700;

    for (let i = 0; i < notes; i++) {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * (1 + i * 0.06), t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.24, t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, t + 0.095);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.018, t + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.11);
    }
  }

  private stop(): void {
    this.active = false;
    if (this.chirpTimer !== null) {
      window.clearTimeout(this.chirpTimer);
      this.chirpTimer = null;
    }
    if (this.breezeGain && audioCtx) {
      try {
        this.breezeGain.gain.cancelScheduledValues(audioCtx.currentTime);
        this.breezeGain.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.35);
      } catch {
        // ignore audio context shutdown error
      }
    }
    if (this.breezeNode) {
      const node = this.breezeNode;
      this.breezeNode = null;
      window.setTimeout(() => {
        try {
          node.stop();
        } catch {
          // ignore
        }
      }, 400);
    }
  }

  public dispose(): void {
    this.stop();
  }
}
