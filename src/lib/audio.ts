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
    if (this.gain && this.ctx) this.gain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ volume: this.volume }));
    } catch {
      /* storage unavailable */
    }
    this.emit();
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
      this.gain.gain.value = this.volume;
      // source → analyser (full level, for beat detection) → gain → speakers
      src.connect(this.analyser).connect(this.gain).connect(this.ctx.destination);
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
