"use client";

const SETTINGS_KEY = "stage-builder:music-audio";

/** Simple music player + bass level detector for sound-reactive lighting. */
class AudioEngine {
  el: HTMLAudioElement | null = null;
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  data: Uint8Array<ArrayBuffer> | null = null;
  level = 0; // smoothed bass 0..1
  beat = false;
  fileName = "";
  /** Music volume 0..1 (does not affect the beat detector, which taps the signal before the gain). */
  volume = 0.8;
  private gain: GainNode | null = null;
  private eq: { lo: BiquadFilterNode; mid: BiquadFilterNode; hi: BiquadFilterNode; pan: StereoPannerNode } | null = null;
  /** Sound desk channel: gain (fader × mute × master), EQ in dB, pan -1..1. */
  private mix = { gain: 1, lo: 0, mid: 0, hi: 0, pan: 0 };
  private avg = 0;
  private lastBeat = 0;
  private url = "";
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window === "undefined") return;
    try {
      const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      if (typeof s.volume === "number") this.volume = s.volume;
    } catch {
      /* ignore corrupt settings */
    }
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyMix();
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ volume: this.volume }));
    } catch {
      /* storage unavailable */
    }
    this.emit();
  }

  /** Sound desk channel settings (see mixer.ts). */
  setMix(m: { gain: number; lo: number; mid: number; hi: number; pan: number }) {
    this.mix = m;
    this.applyMix();
  }

  private applyMix() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.gain?.gain.setTargetAtTime(this.volume * this.mix.gain, t, 0.05);
    if (this.eq) {
      this.eq.lo.gain.setTargetAtTime(this.mix.lo, t, 0.05);
      this.eq.mid.gain.setTargetAtTime(this.mix.mid, t, 0.05);
      this.eq.hi.gain.setTargetAtTime(this.mix.hi, t, 0.05);
      this.eq.pan.pan.setTargetAtTime(this.mix.pan, t, 0.05);
    }
  }

  load(file: File) {
    if (!this.el) {
      this.el = new Audio();
      this.el.loop = true;
      this.ctx = new AudioContext();
      const src = this.ctx.createMediaElementSource(this.el);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.6;
      this.gain = this.ctx.createGain();
      this.gain.gain.value = this.volume * this.mix.gain;
      const lo = this.ctx.createBiquadFilter();
      lo.type = "lowshelf";
      lo.frequency.value = 120;
      const mid = this.ctx.createBiquadFilter();
      mid.type = "peaking";
      mid.frequency.value = 1000;
      mid.Q.value = 0.8;
      const hi = this.ctx.createBiquadFilter();
      hi.type = "highshelf";
      hi.frequency.value = 6000;
      const pan = this.ctx.createStereoPanner();
      this.eq = { lo, mid, hi, pan };
      // source → analyser (full level, for beat detection) → EQ → pan → gain → speakers
      src.connect(this.analyser).connect(lo).connect(mid).connect(hi).connect(pan).connect(this.gain).connect(this.ctx.destination);
      this.applyMix();
      this.data = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(file);
    this.el.src = this.url;
    this.fileName = file.name;
    void this.ctx!.resume();
    const p = this.el.play();
    void p.then(() => this.emit());
    return p;
  }

  toggle() {
    if (!this.el) return false;
    if (this.el.paused) {
      void this.ctx?.resume();
      void this.el.play();
      this.emit();
      return true;
    }
    this.el.pause();
    this.emit();
    return false;
  }

  get playing() {
    return !!this.el && !this.el.paused;
  }

  /** Call once per frame. */
  update(now: number) {
    this.beat = false;
    if (!this.analyser || !this.data || !this.playing) {
      this.level *= 0.9;
      return;
    }
    this.analyser.getByteFrequencyData(this.data);
    // roughly the 0–170 Hz range
    let sum = 0;
    const n = 8;
    for (let i = 1; i <= n; i++) sum += this.data[i];
    const bass = sum / n / 255;
    this.level = this.level * 0.5 + bass * 0.5;
    this.avg = this.avg * 0.95 + bass * 0.05;
    if (bass > this.avg * 1.25 && bass > 0.35 && now - this.lastBeat > 220) {
      this.beat = true;
      this.lastBeat = now;
    }
  }
}

export const audio = new AudioEngine();
