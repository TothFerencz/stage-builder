"use client";

/**
 * Performance and memory monitor + automatic quality governor.
 * Goal: keep the page stable during long sessions (FPS, heap, GPU resources).
 */

export type QualityLevel = "ultra" | "high" | "medium" | "low" | "minimal";
export type QualitySetting = "auto" | QualityLevel;

export interface QualityProfile {
  maxParticles: number;
  bloom: boolean;
  pixelRatio: number;
  spotLights: number;
  /** Multisample anti-aliasing samples in 3D: thin truss and grid lines stop crawling / flickering. */
  msaa: number;
  ledEvery: number; // update LED walls every n-th frame
  haze2d: boolean;
}

// Every real spotlight is evaluated for every lit pixel, so the pool is the main GPU cost of the
// 3D view; the visible beams are separate cheap meshes and do not depend on it.
export const PROFILES: Record<QualityLevel, QualityProfile> = {
  ultra: { maxParticles: 6000, bloom: true, pixelRatio: 2, spotLights: 10, ledEvery: 1, haze2d: true, msaa: 8 },
  high: { maxParticles: 4000, bloom: true, pixelRatio: 1.5, spotLights: 6, ledEvery: 2, haze2d: true, msaa: 4 },
  medium: { maxParticles: 1500, bloom: true, pixelRatio: 1, spotLights: 3, ledEvery: 3, haze2d: true, msaa: 2 },
  low: { maxParticles: 600, bloom: false, pixelRatio: 1, spotLights: 1, ledEvery: 4, haze2d: false, msaa: 0 },
  minimal: { maxParticles: 300, bloom: false, pixelRatio: 0.75, spotLights: 0, ledEvery: 6, haze2d: false, msaa: 0 },
};

const ECO_PROFILES = Object.fromEntries(
  (Object.keys(PROFILES) as QualityLevel[]).map((k) => [k, { ...PROFILES[k], bloom: false, pixelRatio: 1 }]),
) as Record<QualityLevel, QualityProfile>;

const LEVELS: QualityLevel[] = ["minimal", "low", "medium", "high", "ultra"];
/** Auto never climbs above this: ultra is opt-in. */
const AUTO_MAX: QualityLevel = "high";
const QUALITY_KEY = "stage-builder:quality";
const ECO_KEY = "stage-builder:eco";
/** Eco mode: frame cap, 1× resolution, no bloom – for laptops on battery. */
const ECO_FPS = 30;
/**
 * Frame budget: at most 120 fps, never above the display's own refresh rate (measured at
 * start, see probeDisplay). A stage that does not move does not need full-rate redraws: the
 * renderers drop to a low rate while nothing animates and nobody touches the page, and wake
 * up on the next input.
 */
const MAX_FPS = 120;
let FULL_FPS = 60;
/** Stage rate while a console desk is open: the desk's DOM needs the frame time. */
const CONSOLE_FPS = 60;
/** Only slow ambient motion (LED wall content, haze drift). */
const AMBIENT_FPS = 30;
/** Nothing moves. */
const IDLE_FPS = 12;
/** Input keeps the full rate for this long (camera damping, fades started from the UI). */
const INPUT_HOLD_MS = 2500;
const HISTORY = 120; // samples (1 / s)

export interface MonitorSnapshot {
  fps: number;
  frameMs: number;
  worstMs: number;
  heapMB: number | null;
  heapLimitMB: number | null;
  heapPct: number | null;
  fpsHistory: number[];
  heapHistory: number[];
  particles: number;
  objects: number;
  history: number;
  gpu: { geometries: number; textures: number; drawCalls: number } | null;
  longTasks: number;
  errors: { time: number; msg: string }[];
  setting: QualitySetting;
  level: QualityLevel;
  cleanups: number;
  uptimeS: number;
}

type Listener = (s: MonitorSnapshot) => void;
type Notice = (msg: string, kind: "info" | "warn") => void;

interface PerfMemory {
  usedJSHeapSize: number;
  jsHeapSizeLimit: number;
}

/** Few CPU cores, little memory or a touch device: likely a low-end GPU as well. */
function weakDevice(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 8;
  return cores <= 4 || mem <= 4 || matchMedia("(pointer: coarse)").matches;
}

class Monitor {
  setting: QualitySetting = "auto";
  /** Eco mode (see ECO_FPS). */
  eco = false;
  level: QualityLevel = "medium";
  private frames: number[] = [];
  private lastSample = 0;
  private lowSince = 0;
  private highSince = 0;
  private lastChange = 0;
  private fpsHistory: number[] = [];
  private heapHistory: number[] = [];
  private listeners = new Set<Listener>();
  private notices = new Set<Notice>();
  private started = performance.now();
  longTasks = 0;
  errors: { time: number; msg: string }[] = [];
  cleanups = 0;
  gpu: MonitorSnapshot["gpu"] = null;
  /** External counters (filled by the engine and the store). */
  counts = { particles: 0, objects: 0, history: 0 };
  /** Emergency cleanup handlers – registered by the engine/store. */
  cleanupHandlers = new Set<(level: "soft" | "hard") => void>();
  private snap: MonitorSnapshot | null = null;
  private installed = false;
  /** Set by the engine every frame: something on stage moves (effects, show, fades, particles). */
  animating = true;
  /** Only slow ambient motion runs (animated LED content). */
  ambient = false;
  /** A console desk is open (see CONSOLE_FPS). */
  consoleOpen = false;
  private lastInput = 0;
  /** The frame rate was reduced at some point during the current one-second sample. */
  private throttled = false;
  private markInput = () => {
    this.lastInput = performance.now();
  };

  /** Measures the display refresh rate from a short burst of animation frames. */
  private probeDisplay() {
    const dts: number[] = [];
    let last = 0;
    const step = (t: number) => {
      if (last) dts.push(t - last);
      last = t;
      if (dts.length < 40) return void requestAnimationFrame(step);
      // a fast quantile: busy frames during start-up only make intervals longer
      dts.sort((a, b) => a - b);
      const hz = 1000 / dts[Math.floor(dts.length * 0.2)];
      FULL_FPS = Math.max(30, Math.min(MAX_FPS, Math.round(hz / 10) * 10));
    };
    requestAnimationFrame(step);
  }

  install() {
    if (this.installed || typeof window === "undefined") return;
    this.installed = true;
    this.probeDisplay();
    try {
      const saved = localStorage.getItem(QUALITY_KEY) as QualitySetting | null;
      if (saved && ["auto", ...LEVELS].includes(saved)) this.setSetting(saved, false);
      this.eco = localStorage.getItem(ECO_KEY) === "1";
      // a weak machine (few cores, little memory, phone/tablet) starts low instead of finding out by stuttering
      if (this.setting === "auto") this.level = weakDevice() ? "low" : "medium";
    } catch {
      /* localStorage unavailable */
    }
    for (const ev of ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"]) window.addEventListener(ev, this.markInput, { passive: true, capture: true });
    this.lastInput = performance.now();
    window.addEventListener("error", (e) => this.error(e.message || String(e.error)));
    window.addEventListener("unhandledrejection", (e) => this.error(`Promise: ${e.reason instanceof Error ? e.reason.message : String(e.reason)}`));
    try {
      const po = new PerformanceObserver((list) => (this.longTasks += list.getEntries().length));
      po.observe({ type: "longtask", buffered: false });
    } catch {
      /* not supported */
    }
  }

  /** The rate a fast machine reaches right now (eco and console caps included). */
  private get target(): number {
    return this.eco ? ECO_FPS : this.consoleOpen ? Math.min(FULL_FPS, CONSOLE_FPS) : FULL_FPS;
  }

  get profile(): QualityProfile {
    const p = PROFILES[this.level];
    return this.eco ? ECO_PROFILES[this.level] : p;
  }

  /** Frame-rate cap for the renderers (see FULL_FPS). */
  get fpsCap(): number {
    const active = this.animating || performance.now() - this.lastInput < INPUT_HOLD_MS;
    let cap = active ? FULL_FPS : this.ambient ? AMBIENT_FPS : IDLE_FPS;
    if (this.consoleOpen) cap = Math.min(cap, CONSOLE_FPS);
    if (this.eco) cap = Math.min(cap, active ? ECO_FPS : IDLE_FPS);
    if (cap < this.target) this.throttled = true;
    return cap;
  }

  setEco(on: boolean) {
    this.eco = on;
    this.lowSince = 0;
    this.highSince = 0;
    try {
      localStorage.setItem(ECO_KEY, on ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
    this.emit();
  }

  setSetting(s: QualitySetting, persist = true) {
    this.setting = s;
    if (s !== "auto") this.level = s;
    if (persist) {
      try {
        localStorage.setItem(QUALITY_KEY, s);
      } catch {
        /* storage unavailable */
      }
    }
    this.emit();
  }

  error(msg: string) {
    this.errors = [...this.errors.slice(-19), { time: Date.now(), msg: msg.slice(0, 300) }];
    this.emit();
  }

  onNotice(fn: Notice) {
    this.notices.add(fn);
    return () => {
      this.notices.delete(fn);
    };
  }

  private notify(msg: string, kind: "info" | "warn") {
    for (const n of this.notices) n(msg, kind);
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    if (this.snap) fn(this.snap);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /** Call once per frame (with the frame time in ms). */
  frame(now: number, dtMs: number) {
    this.frames.push(dtMs);
    if (this.frames.length > 240) this.frames.splice(0, this.frames.length - 240);
    if (now - this.lastSample >= 1000) {
      this.lastSample = now;
      this.sample(now);
    }
  }

  private heap(): PerfMemory | null {
    const m = (performance as unknown as { memory?: PerfMemory }).memory;
    return m && m.jsHeapSizeLimit ? m : null;
  }

  private sample(now: number) {
    const recent = this.frames.slice(-60);
    const avg = recent.reduce((a, b) => a + b, 0) / Math.max(1, recent.length);
    const fps = avg > 0 ? Math.min(MAX_FPS, 1000 / avg) : 0;
    this.fpsHistory = [...this.fpsHistory.slice(-HISTORY + 1), fps];
    const mem = this.heap();
    const heapMB = mem ? mem.usedJSHeapSize / 1048576 : null;
    if (heapMB !== null) this.heapHistory = [...this.heapHistory.slice(-HISTORY + 1), heapMB];

    // --- automatic quality ---
    // a second with a reduced frame rate says nothing about how fast the machine is
    const throttled = this.throttled;
    this.throttled = false;
    if (this.setting === "auto" && document.visibilityState === "visible" && !throttled) {
      // measured against the cap in eco mode (30 fps there is the target, not a problem)
      const target = this.target;
      if (fps < target * 0.63) {
        this.highSince = 0;
        if (!this.lowSince) this.lowSince = now;
        if (now - this.lowSince > 3000 && now - this.lastChange > 5000) this.step(-1, `Low FPS (${Math.round(fps)}) – quality reduced`);
      } else if (fps > target * 0.93) {
        this.lowSince = 0;
        if (!this.highSince) this.highSince = now;
        if (now - this.highSince > 60000 && now - this.lastChange > 60000 && this.level !== AUTO_MAX) this.step(1);
      } else {
        this.lowSince = 0;
        this.highSince = 0;
      }
    }

    // --- memory protection ---
    if (mem) {
      const pct = mem.usedJSHeapSize / mem.jsHeapSizeLimit;
      if (pct > 0.85 || heapMB! > 1800) {
        this.cleanup("hard");
        this.notify("Critical memory usage – emergency cleanup ran", "warn");
      } else if (pct > 0.65) {
        this.cleanup("soft");
      }
    }

    const worst = recent.length ? Math.max(...recent) : 0;
    this.snap = {
      fps,
      frameMs: avg,
      worstMs: worst,
      heapMB,
      heapLimitMB: mem ? mem.jsHeapSizeLimit / 1048576 : null,
      heapPct: mem ? mem.usedJSHeapSize / mem.jsHeapSizeLimit : null,
      fpsHistory: this.fpsHistory,
      heapHistory: this.heapHistory,
      particles: this.counts.particles,
      objects: this.counts.objects,
      history: this.counts.history,
      gpu: this.gpu,
      longTasks: this.longTasks,
      errors: this.errors,
      setting: this.setting,
      level: this.level,
      cleanups: this.cleanups,
      uptimeS: (now - this.started) / 1000,
    };
    for (const l of this.listeners) l(this.snap);
  }

  private step(dir: 1 | -1, msg?: string) {
    const i = LEVELS.indexOf(this.level) + dir;
    if (i < 0 || i >= LEVELS.length) return;
    this.level = LEVELS[i];
    this.lastChange = performance.now();
    this.lowSince = 0;
    this.highSince = 0;
    if (msg) this.notify(msg, "warn");
  }

  /** soft: trim history; hard: + clear particles, low quality. */
  /**
   * The GPU dropped the WebGL context (memory pressure, driver reset, a long frame). The view
   * restarts itself; one level lower (at most Low) so it does not fall over again.
   */
  gpuLost() {
    const i = LEVELS.indexOf(this.level);
    this.cleanup("hard");
    const target = LEVELS[Math.max(0, Math.min(i - 1, LEVELS.indexOf("low")))];
    if (this.setting === "auto") {
      this.level = target;
      this.lastChange = performance.now();
    } else this.setSetting(target);
    this.notify("The graphics restarted with lower quality to stay stable", "warn");
  }

  cleanup(level: "soft" | "hard") {
    this.cleanups++;
    for (const h of this.cleanupHandlers) {
      try {
        h(level);
      } catch (e) {
        this.error(`Cleanup error: ${e instanceof Error ? e.message : e}`);
      }
    }
    if (level === "hard" && this.setting === "auto") {
      this.level = "low";
      this.lastChange = performance.now();
    }
  }

  private emit() {
    if (!this.snap) return;
    this.snap = { ...this.snap, setting: this.setting, level: this.level, errors: this.errors, cleanups: this.cleanups };
    for (const l of this.listeners) l(this.snap);
  }
}

export const monitor = new Monitor();
