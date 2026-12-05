"use client";

import { useStage } from "@/store/useStage";
import { audio } from "./audio";
import { youtubeLevel } from "./mixer";
import { youtube } from "./youtube";
import { monitor } from "./monitor";
import { sfxAudio } from "./sfxAudio";
import { FX_RESET, SHOWS } from "./shows";
import { decodeUniverse, EnttecPro, encodeUniverse } from "./dmx";
import { computeLights, type FxClock, hexToNum, type LiveLight, musicalRate, numToHex } from "./fx";
import { ParticleSystem } from "./particles";
import type { LightProps, StageObject } from "./types";

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function lerpColor(a: string, b: string, k: number) {
  const x = hexToNum(a);
  const y = hexToNum(b);
  const c = (s: number) => Math.round(lerp((x >> s) & 255, (y >> s) & 255, k));
  return numToHex((c(16) << 16) | (c(8) << 8) | c(0));
}

/** Fixture effect layers / strobes and animated LED content keep a stage moving with no global effect. */
function sceneMotion(objects: StageObject[]) {
  let lights = false;
  let leds = false;
  for (const o of objects) {
    const l = o.light;
    if (l && l.on && ((l.strobe ?? 0) > 0 || (l.layers && Object.keys(l.layers).length > 0))) lights = true;
    if (o.led && o.led.mode !== "solid" && o.led.mode !== "off" && o.led.brightness > 0) leds = true;
    if (lights && leds) break;
  }
  return { lights, leds };
}

/**
 * Shared simulation engine: effects, cue fades, DMX in/out, particles.
 * The 2D and 3D renderers call tick() once per frame.
 */
class Engine {
  clock: FxClock = { t: 0, real: 0, beat: 0, fxBeat: 0, chase: 0, audioLevel: 0, audioActive: false };
  /** Recent tap times (ms) for tempo detection. */
  private taps: number[] = [];
  /** Follow mode: the beat may not run past this until the next tap. */
  private beatLimit = 1 - 1e-3;
  /** Listeners notified on every tap / detected beat (UI beat lamps). */
  beatListeners = new Set<() => void>();
  live = new Map<string, LiveLight>();
  /** Effective objects (after DMX input and fades). */
  objects: StageObject[] = [];
  byId = new Map<string, StageObject>();
  particles = new ParticleSystem();
  private mix: { subs: Record<string, number>; flash: string[] } = { subs: {}, flash: [] };

  universe = new Uint8Array(512);
  private prevIn = new Uint8Array(512);
  dmxDevice = new EnttecPro();
  private lastSend = 0;
  /** Last update of the input universe (USB). */
  lastInput = 0;

  private fade: { from: Map<string, LightProps>; t0: number; dur: number } | null = null;
  private last = -1;

  constructor() {
    this.dmxDevice.onFrame = (data) => {
      if (useStage.getState().dmxMode === "in") {
        this.universe.set(data.subarray(0, 512));
        this.lastInput = performance.now();
      }
    };
  }

  /** What keeps moving on its own in the current layout (recomputed when the layout changes). */
  private motion = { lights: false, leds: false };
  private motionFor: StageObject[] | null = null;

  /** Beat at which the current show step started. */
  private showStepStart = 0;
  private lastFogSound = 0;
  private fogKey = "";
  private installed = false;

  /** One-time wiring: memory cleanup, quality. */
  private install() {
    if (this.installed) return;
    this.installed = true;
    monitor.install();
    monitor.cleanupHandlers.add((level) => {
      const s = useStage.getState();
      const keep = level === "hard" ? 10 : 30;
      if (s.past.length > keep || (level === "hard" && s.future.length)) {
        useStage.setState({ past: s.past.slice(-keep), future: level === "hard" ? [] : s.future });
      }
      if (level === "hard") this.particles.clear();
    });
  }

  tick(now: number) {
    if (now - this.last < 1) return;
    this.install();
    const dtMs = this.last < 0 ? 16 : now - this.last;
    monitor.frame(now, dtMs);
    try {
      this.step(now, Math.min(0.1, dtMs / 1000));
    } catch (e) {
      // a single broken frame must not stop rendering
      monitor.error(`Engine: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  private step(now: number, dt: number) {
    this.last = now;
    const s = useStage.getState();
    const { fx } = s;

    audio.update(now);
    this.clock.real += dt;
    // YouTube cannot be measured: its "level" is a kick envelope on the beat clock
    const yt = youtube.playing;
    this.clock.audioActive = audio.playing || yt;
    this.clock.audioLevel = audio.playing ? audio.level : yt ? youtubeLevel(this.clock.beat) : 0;
    // sound-reactive mode: detected beats act like taps (tempo + phase)
    if (fx.audio && audio.playing && audio.beat) this.tap(now, true);
    this.advanceBeat(dt, s.bpm, fx.speed, s.beatFollow && !(fx.audio && audio.playing));

    let objs = s.objects;

    if (s.dmxMode === "in") {
      const r = decodeUniverse(objs, this.universe, this.prevIn);
      objs = r.objects;
      for (const o of r.fire) this.trigger(o);
      this.prevIn.set(this.universe);
    }

    if (this.fade) {
      const k = Math.min(1, (now - this.fade.t0) / (this.fade.dur * 1000));
      if (k >= 1) this.fade = null;
      else {
        const from = this.fade.from;
        objs = objs.map((o) => {
          const f = from.get(o.id);
          if (!f || !o.light) return o;
          const t = o.light;
          const fi = f.on ? f.intensity : 0;
          const ti = t.on ? t.intensity : 0;
          return {
            ...o,
            light: {
              ...t,
              on: fi > 0 || ti > 0,
              intensity: lerp(fi, ti, k),
              color: lerpColor(f.color, t.color, k),
              pan: lerp(f.pan, t.pan, k),
              tilt: lerp(f.tilt, t.tilt, k),
              beam: lerp(f.beam, t.beam, k),
            },
          };
        });
      }
    }

    // rebuild the lookup only when the object list actually changed
    if (objs !== this.objects) {
      this.objects = objs;
      this.byId = new Map(objs.map((o) => [o.id, o]));
    }
    this.mix.subs = s.subs;
    this.mix.flash = s.flash;
    // the store list defines the layout, so fades (new arrays every frame) keep the target cache warm
    this.live = computeLights(objs, fx, this.clock, this.mix, this.live, s.objects);
    this.particles.max = monitor.profile.maxParticles;
    this.particles.step(dt, objs);
    if (this.particles.list.length > this.particles.max) this.particles.list.splice(0, this.particles.list.length - this.particles.max);

    monitor.counts.particles = this.particles.list.length;
    monitor.counts.objects = objs.length;
    monitor.counts.history = s.past.length;

    // continuous fog machine sound (throttled)
    if (now - this.lastFogSound > 250) {
      this.lastFogSound = now;
      const fogs = objs.filter((o) => o.sfx?.kind === "fog");
      const active = fogs.filter((o) => this.particles.isActive(o));
      const key = active.map((o) => o.id).join();
      if (key !== this.fogKey || active.length) {
        this.fogKey = key;
        const pan = active.length ? active.reduce((a, o) => a + o.x, 0) / active.length / 12 : 0;
        sfxAudio.setFog(fogs.length ? active.length / fogs.length : 0, pan);
      }
    }

    // automatic show
    if (s.show) this.runShow(s.show);

    // frame budget: tell the renderers whether anything moves (see monitor.fpsCap)
    if (s.objects !== this.motionFor) {
      this.motionFor = s.objects;
      this.motion = sceneMotion(s.objects);
    }
    const fxMoves =
      !fx.blackout &&
      (fx.strobe || fx.rainbow || fx.chase || fx.movement !== "none" || (fx.dimmerFx ?? "none") !== "none" || (fx.colorFx ?? "none") !== "none");
    monitor.animating =
      fxMoves ||
      this.motion.lights ||
      !!s.show ||
      !!this.fade ||
      s.dmxMode !== "off" ||
      audio.playing ||
      yt ||
      s.flash.length > 0 ||
      this.particles.list.length > 0;
    monitor.ambient = this.motion.leds || fx.haze > 0.01;

    if (s.dmxMode === "out") {
      encodeUniverse(objs, this.live, (o) => this.particles.isActive(o), this.universe);
      if (this.dmxDevice.connected && now - this.lastSend > 25) {
        this.dmxDevice.send(this.universe);
        this.lastSend = now;
      }
    }
  }

  /** Advances the beat clock. In follow mode the beat waits for the next tap. */
  private advanceBeat(dt: number, bpm: number, speed: number, follow: boolean) {
    const c = this.clock;
    const rate = musicalRate(speed);
    let db = (dt * bpm) / 60;
    if (follow) db = Math.max(0, Math.min(db, this.beatLimit - c.beat));
    c.beat += db;
    c.t += db * 0.5 * rate;
    c.fxBeat = c.beat * rate;
    c.chase = c.fxBeat;
  }

  /**
   * Tap tempo + phase sync. Every tap lands on a beat: the tempo follows the tap
   * intervals and the beat phase snaps to the tap, so effects hit exactly when you tap.
   */
  tap(now = performance.now(), fromAudio = false) {
    const c = this.clock;
    const s = useStage.getState();
    if (!fromAudio) {
      this.taps = [...this.taps.filter((x) => now - x < 2200), now].slice(-8);
      if (this.taps.length >= 2) {
        const iv: number[] = [];
        for (let i = 1; i < this.taps.length; i++) iv.push(this.taps[i] - this.taps[i - 1]);
        iv.sort((a, b) => a - b);
        const med = iv[iv.length >> 1];
        const bpm = Math.round(Math.max(40, Math.min(240, 60000 / med)));
        if (bpm !== s.bpm) s.setBpm(bpm);
      }
    }
    // snap the phase: the nearest beat becomes "now"
    const target = Math.round(c.beat + 0.001);
    const delta = target - c.beat;
    const rate = musicalRate(s.fx.speed);
    c.beat = target;
    c.t += delta * 0.5 * rate;
    c.fxBeat = c.beat * rate;
    c.chase = c.fxBeat;
    this.beatLimit = target + 1 - 1e-3;
    for (const l of this.beatListeners) l();
  }

  /** Beat phase 0..1 (for UI lamps). */
  beatPhase() {
    return this.clock.beat - Math.floor(this.clock.beat);
  }

  /** Starts a light fade from the current state (the store already holds the target state). */
  startFade(from: StageObject[], dur: number) {
    if (dur <= 0) {
      this.fade = null;
      return;
    }
    const m = new Map<string, LightProps>();
    for (const o of from) if (o.light) m.set(o.id, { ...(this.byId.get(o.id)?.light ?? o.light) });
    this.fade = { from: m, t0: performance.now(), dur };
  }

  /** Fires one effect machine: particles + sound. */
  trigger(o: StageObject) {
    if (!o.sfx) return;
    this.particles.fire(o.id, o.sfx.duration);
    sfxAudio.play(o.sfx.kind, o.sfx.duration, o.sfx.power, o.x / 12);
  }

  fire(ids: string[]) {
    const s = useStage.getState();
    const set = new Set(ids);
    // at most 3 machines of the same kind make sound at once (stable mix)
    const voices: Record<string, number> = {};
    for (const o of s.objects) {
      if (!set.has(o.id) || !o.sfx) continue;
      this.particles.fire(o.id, o.sfx.duration);
      voices[o.sfx.kind] = (voices[o.sfx.kind] ?? 0) + 1;
      if (voices[o.sfx.kind] <= 3) sfxAudio.play(o.sfx.kind, o.sfx.duration, o.sfx.power, o.x / 12);
    }
  }

  fireKinds(kinds: string[]) {
    const ids = useStage
      .getState()
      .objects.filter((o) => o.sfx && kinds.includes(o.sfx.kind))
      .map((o) => o.id);
    if (ids.length) this.fire(ids);
  }

  // ---------------------------------------------------------------- show player

  startShow(id: string) {
    const show = SHOWS.find((x) => x.id === id);
    if (!show) return;
    useStage.setState({ show: { id, step: 0 }, activeCue: null });
    this.applyShowStep(id, 0);
  }

  stopShow() {
    const s = useStage.getState();
    if (!s.show) return;
    useStage.setState({ show: null });
    s.setFx({ ...FX_RESET });
    useStage.setState({ subs: {} });
  }

  /** Progress of the current show step 0..1. */
  showProgress(): number {
    const s = useStage.getState();
    if (!s.show) return 0;
    const show = SHOWS.find((x) => x.id === s.show!.id);
    const step = show?.steps[s.show.step];
    if (!step) return 0;
    return Math.max(0, Math.min(1, (this.clock.beat - this.showStepStart) / step.beats));
  }

  /** Show steps are counted in tempo beats, so they follow taps and follow mode too. */
  private runShow(cur: { id: string; step: number }) {
    const show = SHOWS.find((x) => x.id === cur.id);
    if (!show) return;
    const step = show.steps[cur.step];
    if (this.clock.beat - this.showStepStart >= step.beats - 1e-3) {
      const next = (cur.step + 1) % show.steps.length;
      useStage.setState({ show: { id: cur.id, step: next } });
      this.applyShowStep(cur.id, next);
    }
  }

  private applyShowStep(id: string, i: number) {
    const show = SHOWS.find((x) => x.id === id)!;
    const step = show.steps[i];
    // align the step start with the beat grid
    this.showStepStart = Math.round(this.clock.beat);
    const s = useStage.getState();
    s.setFx({ ...FX_RESET, ...step.fx });
    if (step.levels) useStage.setState({ subs: { ...s.subs, ...step.levels } });
    if (step.colors) {
      const c = step.colors;
      useStage.setState({
        objects: s.objects.map((o) => {
          if (!o.light) return o;
          const col = c[o.light.group] ?? c.all;
          return col && col !== o.light.color ? { ...o, light: { ...o.light, color: col, on: true } } : o;
        }),
      });
    }
    if (step.fire?.length) this.fireKinds(step.fire);
  }
}

export const engine = new Engine();
