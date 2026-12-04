"use client";

/**
 * Performance and memory monitor + automatic quality governor.
 * Goal: keep the page stable during long sessions (FPS, heap, GPU resources).
 */

export type QualityLevel = "high" | "medium" | "low";
export type QualitySetting = "auto" | QualityLevel;

export interface QualityProfile {
  maxParticles: number;
  bloom: boolean;
  pixelRatio: number;
  spotLights: number;
  ledEvery: number; // update LED walls every n-th frame
  crowd: number; // max 3D audience members
  crowdEvery: number; // animate the crowd every n-th frame
  haze2d: boolean;
}

export const PROFILES: Record<QualityLevel, QualityProfile> = {
  high: { maxParticles: 5000, bloom: true, pixelRatio: 1.5, spotLights: 14, ledEvery: 2, haze2d: true, crowd: 1600, crowdEvery: 1 },
  medium: { maxParticles: 2500, bloom: true, pixelRatio: 1.25, spotLights: 8, ledEvery: 3, haze2d: true, crowd: 900, crowdEvery: 2 },
  low: { maxParticles: 1000, bloom: false, pixelRatio: 1, spotLights: 4, ledEvery: 4, haze2d: false, crowd: 400, crowdEvery: 3 },
};

const ECO_PROFILES = Object.fromEntries(
  (Object.keys(PROFILES) as QualityLevel[]).map((k) => [k, { ...PROFILES[k], bloom: false, pixelRatio: 1 }]),
) as Record<QualityLevel, QualityProfile>;

const LEVELS: QualityLevel[] = ["low", "medium", "high"];
const QUALITY_KEY = "stage-builder:quality";
const ECO_KEY = "stage-builder:eco";
/** Eco mode: frame cap, 1× resolution, no bloom – for laptops on battery. */
const ECO_FPS = 30;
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

class Monitor {
  setting: QualitySetting = "auto";
  /** Eco mode (see ECO_FPS). */
  eco = false;
  level: QualityLevel = "high";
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

  install() {
    if (this.installed || typeof window === "undefined") return;
    this.installed = true;
    try {
      const saved = localStorage.getItem(QUALITY_KEY) as QualitySetting | null;
      if (saved && ["auto", "high", "medium", "low"].includes(saved)) this.setSetting(saved, false);
      this.eco = localStorage.getItem(ECO_KEY) === "1";
    } catch {
      /* localStorage unavailable */
    }
    window.addEventListener("error", (e) => this.error(e.message || String(e.error)));
    window.addEventListener("unhandledrejection", (e) => this.error(`Promise: ${e.reason instanceof Error ? e.reason.message : String(e.reason)}`));
    try {
      const po = new PerformanceObserver((list) => (this.longTasks += list.getEntries().length));
      po.observe({ type: "longtask", buffered: false });
    } catch {
      /* not supported */
    }
  }

  get profile(): QualityProfile {
    const p = PROFILES[this.level];
    return this.eco ? ECO_PROFILES[this.level] : p;
  }

  /** Frame-rate cap for the renderers; 0 = none. */
  get fpsCap(): number {
    return this.eco ? ECO_FPS : 0;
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
    const fps = avg > 0 ? Math.min(240, 1000 / avg) : 0;
    this.fpsHistory = [...this.fpsHistory.slice(-HISTORY + 1), fps];
    const mem = this.heap();
    const heapMB = mem ? mem.usedJSHeapSize / 1048576 : null;
    if (heapMB !== null) this.heapHistory = [...this.heapHistory.slice(-HISTORY + 1), heapMB];

    // --- automatic quality ---
    if (this.setting === "auto" && document.visibilityState === "visible") {
      // measured against the cap in eco mode (30 fps there is the target, not a problem)
      const target = this.fpsCap || 60;
      if (fps < target * 0.63) {
        this.highSince = 0;
        if (!this.lowSince) this.lowSince = now;
        if (now - this.lowSince > 3000 && now - this.lastChange > 5000) this.step(-1, `Low FPS (${Math.round(fps)}) – quality reduced`);
      } else if (fps > target * 0.93) {
        this.lowSince = 0;
        if (!this.highSince) this.highSince = now;
        if (now - this.highSince > 15000 && now - this.lastChange > 15000) this.step(1);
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
