"use client";

import type { SfxKind } from "./types";

/**
 * Synthesized sound effects for the effect machines (no external audio files).
 * The number of simultaneous voices is capped for stability.
 */
const MAX_VOICES = 10;
const SETTINGS_KEY = "stage-builder:sfx-audio";

class SfxAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Shared hall reverb: every effect sends a little into it, so it sounds like a venue. */
  private verb: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private voices: { stop: (t?: number) => void; end: number }[] = [];
  private fog: { src: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode } | null = null;
  volume = 0.6;
  muted = false;
  /** Sound desk channel gain (fader × mute × master), on top of the user volume. */
  mix = 1;
  private listeners = new Set<() => void>();

  constructor() {
    if (typeof window === "undefined") return;
    try {
      const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      if (typeof s.volume === "number") this.volume = s.volume;
      if (typeof s.muted === "boolean") this.muted = s.muted;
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

  private save() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ volume: this.volume, muted: this.muted }));
    } catch {
      /* storage unavailable */
    }
    for (const l of this.listeners) l();
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyGain();
    this.save();
  }

  /** Sound desk: SFX channel gain 0..1. */
  setMix(k: number) {
    if (Math.abs(k - this.mix) < 1e-3) return;
    this.mix = Math.max(0, Math.min(1.5, k));
    this.applyGain();
  }

  private applyGain() {
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume * this.mix, this.ctx.currentTime, 0.05);
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.setVolume(this.volume);
  }

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume * this.mix;
        // soft limiter so several effects at once do not distort
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 8;
        this.master.connect(comp).connect(this.ctx.destination);
        // synthetic hall: 2.2 s of decaying stereo noise as the impulse response
        const rate = this.ctx.sampleRate;
        const ir = this.ctx.createBuffer(2, Math.round(rate * 2.2), rate);
        for (let ch = 0; ch < 2; ch++) {
          const d = ir.getChannelData(ch);
          for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2) * (i < rate * 0.012 ? i / (rate * 0.012) : 1);
        }
        const conv = this.ctx.createConvolver();
        conv.buffer = ir;
        this.verb = this.ctx.createGain();
        this.verb.gain.value = 0.32;
        this.verb.connect(conv).connect(this.master);
        const len = this.ctx.sampleRate * 2;
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch {
        return null;
      }
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  /** Browser autoplay rule: unlock on the first user interaction. */
  unlock() {
    this.ensure();
  }

  private noiseSrc(ctx: AudioContext) {
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    s.loopStart = Math.random();
    return s;
  }

  private voice(end: number, nodes: AudioScheduledSourceNode[]) {
    const now = this.ctx!.currentTime;
    this.voices = this.voices.filter((v) => v.end > now);
    if (this.voices.length >= MAX_VOICES) {
      // release the oldest voice
      const old = this.voices.shift();
      old?.stop(now + 0.05);
    }
    const v = {
      end,
      stop: (t?: number) => {
        for (const n of nodes) {
          try {
            n.stop(t);
          } catch {
            /* already stopped */
          }
        }
      },
    };
    this.voices.push(v);
  }

  /** Sound of a single shot. pan: -1..1, power 0..1. */
  play(kind: SfxKind, duration: number, power: number, pan: number) {
    if (this.muted || this.volume <= 0) return;
    const ctx = this.ensure();
    if (!ctx || !this.noise || !this.master) return;
    const t = ctx.currentTime + 0.01;
    const out = ctx.createStereoPanner();
    out.pan.value = Math.max(-1, Math.min(1, pan));
    out.connect(this.master);
    if (this.verb) out.connect(this.verb);
    const p = 0.4 + power * 0.6;
    // the newer machines borrow the sound of their closest relative
    if (kind === "bubble" || kind === "snow") return;
    if (kind === "waterfall") kind = "spark";
    if (kind === "streamer") kind = "confetti";
    if (kind === "pyro") {
      // launch thump now, the burst's crackle when the shell opens
      setTimeout(() => this.play("spark", 1.4, power, pan), 1050);
      kind = "confetti";
    }

    switch (kind) {
      case "co2": {
        const n = this.noiseSrc(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 900;
        const bp = ctx.createBiquadFilter();
        bp.type = "peaking";
        bp.frequency.value = 4500;
        bp.gain.value = 6;
        const g = ctx.createGain();
        const d = Math.max(0.3, duration);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.9 * p, t + 0.04);
        g.gain.setValueAtTime(0.8 * p, t + d * 0.8);
        g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.5);
        n.connect(hp).connect(bp).connect(g).connect(out);
        // the body of the jet: band of low noise under the hiss
        const body = this.noiseSrc(ctx);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 260;
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0, t);
        bg.gain.linearRampToValueAtTime(0.7 * p, t + 0.03);
        bg.gain.exponentialRampToValueAtTime(0.001, t + d + 0.3);
        body.connect(lp).connect(bg).connect(out);
        n.start(t);
        body.start(t);
        n.stop(t + d + 0.6);
        body.stop(t + d + 0.4);
        this.voice(t + d + 0.6, [n, body]);
        break;
      }
      case "confetti": {
        // pop
        const o = ctx.createOscillator();
        o.type = "sine";
        // the cannon's air blast: a deep thump that drops fast
        o.frequency.setValueAtTime(120, t);
        o.frequency.exponentialRampToValueAtTime(32, t + 0.3);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.0001, t);
        og.gain.exponentialRampToValueAtTime(1.2 * p, t + 0.008);
        og.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        o.connect(og).connect(out);
        const click = this.noiseSrc(ctx);
        const clp = ctx.createBiquadFilter();
        clp.type = "lowpass";
        clp.frequency.setValueAtTime(6000, t);
        clp.frequency.exponentialRampToValueAtTime(500, t + 0.12);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.9 * p, t);
        cg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        click.connect(clp).connect(cg).connect(out);
        // paper rustle
        const rustle = this.noiseSrc(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 3200;
        bp.Q.value = 0.8;
        const rg = ctx.createGain();
        rg.gain.setValueAtTime(0, t + 0.15);
        rg.gain.linearRampToValueAtTime(0.18 * p, t + 0.5);
        rg.gain.exponentialRampToValueAtTime(0.001, t + 3.5);
        // fast amplitude modulation = rustle
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 23;
        const lg = ctx.createGain();
        lg.gain.value = 0.08 * p;
        lfo.connect(lg).connect(rg.gain);
        rustle.connect(bp).connect(rg).connect(out);
        for (const s of [o, click, rustle, lfo]) s.start(t);
        o.stop(t + 0.5);
        click.stop(t + 0.16);
        rustle.stop(t + 3.6);
        lfo.stop(t + 3.6);
        this.voice(t + 3.6, [o, click, rustle, lfo]);
        break;
      }
      case "spark": {
        // crackle: quickly gated noise
        const n = this.noiseSrc(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 2500;
        const g = ctx.createGain();
        const d = Math.max(0.4, duration);
        g.gain.setValueAtTime(0, t);
        let tt = t;
        while (tt < t + d) {
          const a = (0.15 + Math.random() * 0.45) * p;
          g.gain.setValueAtTime(a, tt);
          g.gain.exponentialRampToValueAtTime(0.002, tt + 0.012 + Math.random() * 0.02);
          tt += 0.015 + Math.random() * 0.04;
        }
        const hiss = this.noiseSrc(ctx);
        const hf = ctx.createBiquadFilter();
        hf.type = "highpass";
        hf.frequency.value = 5000;
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(0.07 * p, t);
        hg.gain.linearRampToValueAtTime(0.0001, t + d + 0.2);
        hiss.connect(hf).connect(hg).connect(out);
        n.connect(hp).connect(g).connect(out);
        n.start(t);
        hiss.start(t);
        n.stop(t + d + 0.1);
        hiss.stop(t + d + 0.25);
        this.voice(t + d + 0.25, [n, hiss]);
        break;
      }
      case "flame": {
        const n = this.noiseSrc(ctx);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(300, t);
        lp.frequency.linearRampToValueAtTime(1800, t + 0.12);
        lp.frequency.exponentialRampToValueAtTime(400, t + duration + 0.6);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(1.1 * p, t + 0.08);
        g.gain.setValueAtTime(0.9 * p, t + Math.max(0.1, duration * 0.7));
        g.gain.exponentialRampToValueAtTime(0.001, t + duration + 0.7);
        // low rumble
        const o = ctx.createOscillator();
        o.type = "triangle";
        o.frequency.setValueAtTime(70, t);
        o.frequency.exponentialRampToValueAtTime(35, t + duration + 0.5);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.5 * p, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + duration + 0.6);
        n.connect(lp).connect(g).connect(out);
        o.connect(og).connect(out);
        n.start(t);
        o.start(t);
        n.stop(t + duration + 0.8);
        o.stop(t + duration + 0.7);
        this.voice(t + duration + 0.8, [n, o]);
        break;
      }
      case "fog": {
        // fog machine: pump click + hiss (setFog handles the continuous part)
        const n = this.noiseSrc(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1800;
        bp.Q.value = 0.6;
        const g = ctx.createGain();
        const d = Math.max(0.5, duration);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.35 * p, t + 0.15);
        g.gain.setValueAtTime(0.3 * p, t + d);
        g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.8);
        const pump = ctx.createOscillator();
        pump.type = "square";
        pump.frequency.value = 50;
        const pg = ctx.createGain();
        pg.gain.setValueAtTime(0.06 * p, t);
        pg.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        n.connect(bp).connect(g).connect(out);
        pump.connect(pg).connect(out);
        n.start(t);
        pump.start(t);
        n.stop(t + d + 0.9);
        pump.stop(t + 0.3);
        this.voice(t + d + 0.9, [n, pump]);
        break;
      }
    }
  }

  /** Continuous fog machine sound: level 0..1 (share of running machines), pan -1..1. */
  setFog(level: number, pan: number) {
    if (level <= 0 || this.muted) {
      if (this.fog && this.ctx) {
        const f = this.fog;
        this.fog = null;
        f.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
        try {
          f.src.stop(this.ctx.currentTime + 1);
        } catch {
          /* already stopped */
        }
      }
      return;
    }
    const ctx = this.ensure();
    if (!ctx || !this.noise || !this.master) return;
    if (!this.fog) {
      const src = this.noiseSrc(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1500;
      bp.Q.value = 0.5;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const p = ctx.createStereoPanner();
      src.connect(bp).connect(gain).connect(p).connect(this.master);
      src.start();
      this.fog = { src, gain, pan: p };
    }
    this.fog.gain.gain.setTargetAtTime(0.12 + level * 0.12, ctx.currentTime, 0.3);
    this.fog.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime, 0.3);
  }
}

export const sfxAudio = new SfxAudio();
