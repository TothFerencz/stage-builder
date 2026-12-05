import type { Effects, StageObject } from "./types";

export interface LiveLight {
  on: boolean;
  color: number;
  intensity: number; // 0..1, already includes master/strobe/chase
  pan: number;
  tilt: number;
  beam: number;
  /** LED bar pixels: color and intensity. */
  pixels?: { color: number; intensity: number }[];
}

const hexCache = new Map<string, number>();

/** Parses #rrggbb. Cached: this runs for every light every frame. */
export function hexToNum(hex: string): number {
  let v = hexCache.get(hex);
  if (v === undefined) {
    v = parseInt(hex.replace("#", ""), 16) || 0;
    if (hexCache.size > 1024) hexCache.clear();
    hexCache.set(hex, v);
  }
  return v;
}

export function numToHex(n: number): string {
  return "#" + n.toString(16).padStart(6, "0");
}

export function hsl(h: number, s: number, l: number): number {
  h = ((h % 1) + 1) % 1;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255);
}

export function scaleColor(c: number, k: number): number {
  const r = Math.min(255, ((c >> 16) & 255) * k);
  const g = Math.min(255, ((c >> 8) & 255) * k);
  const b = Math.min(255, (c & 255) * k);
  return (r << 16) | (g << 8) | b;
}

/** Linear blend of two packed RGB colors. */
export function mixColor(a: number, b: number, k: number): number {
  const m = (sh: number) => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * k);
  return (m(16) << 16) | (m(8) << 8) | m(0);
}

export function barPixelCount(o: StageObject) {
  return Math.max(4, Math.min(16, Math.round(o.w / 0.12)));
}

export interface FxClock {
  /** Smooth effect time (s at 120 BPM, scaled by tempo and rate). */
  t: number;
  /** Real time (s). */
  real: number;
  /** Tempo beats since start (phase-locked to taps / audio beats). */
  beat: number;
  /** Effect beats: beat × rate. Integer steps land exactly on (multiples of) the beat. */
  fxBeat: number;
  /** Chase phase (step). */
  chase: number;
  audioLevel: number;
  audioActive: boolean;
}

/** Snaps an FX speed to a musical rate: ¼, ½, 1, 2 or 4 × the tempo. */
export function musicalRate(speed: number): number {
  const e = Math.round(Math.log2(Math.max(0.01, speed)));
  return Math.pow(2, Math.max(-2, Math.min(2, e)));
}

export function rateLabel(speed: number): string {
  const r = musicalRate(speed);
  return r === 0.25 ? "¼×" : r === 0.5 ? "½×" : `${r}×`;
}

/** Deterministic pseudo-random 0..1. */
export function hash2(a: number, b: number) {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export const CHASE_PALETTE = [0xff2d55, 0xffb020, 0xfff24a, 0x2dff7a, 0x22d3ee, 0x3b6bff, 0xb44bff, 0xff4fd8];
const NEON = [0xff2bd6, 0x00f0ff, 0xb6ff00, 0x8b5cff, 0xff6a00];

const smooth = (k: number) => k * k * (3 - 2 * k);

const ONE = { i: 0, n: 1, u: 0.5 };

/** Scratch output of the effect helpers (no per-call allocation). */
const fxOut = { k: 1, pan: 0, tilt: 0 };

/** Fixture order per effect layer: fixtures running the same layer settings form one spread (sorted by x). */
const layerCache: { objects: StageObject[] | null; map: Map<string, { i: number; n: number; u: number }> } = { objects: null, map: new Map() };

function layerIndex(objects: StageObject[]) {
  if (layerCache.objects === objects) return layerCache.map;
  const buckets = new Map<string, StageObject[]>();
  for (const o of objects) {
    const ly = o.light?.layers;
    if (!ly) continue;
    for (const slot of ["move", "dim", "color"] as const) {
      const l = ly[slot];
      if (!l) continue;
      const key = `${slot}|${JSON.stringify(l)}`;
      const b = buckets.get(key);
      if (b) b.push(o);
      else buckets.set(key, [o]);
    }
  }
  const map = new Map<string, { i: number; n: number; u: number }>();
  for (const [key, list] of buckets) {
    const slot = key.slice(0, key.indexOf("|"));
    list.sort((a, b) => a.x - b.x || a.y - b.y);
    list.forEach((o, i) => map.set(`${slot}|${o.id}`, { i, n: list.length, u: list.length > 1 ? i / (list.length - 1) : 0.5 }));
  }
  layerCache.objects = objects;
  layerCache.map = map;
  return map;
}

/** Running-light chase: a bright head moving across `n` fixtures. */
function chaseK(phase: number, i: number, n: number) {
  if (n < 2) return 1;
  const k = (((phase - i) % n) + n) % n;
  return Math.max(0.04, 1 - k / Math.max(1.5, n / 5));
}

/** Dimmer effect multiplier for fixture `i` of `n` (`u` = position 0..1). */
export function dimmerK(kind: string, i: number, n: number, u: number, t: number, B: number, real: number): number {
  const bi = Math.floor(B);
  const fr = B - bi;
  switch (kind) {
    case "pulse":
      return 0.12 + 0.88 * (0.5 + 0.5 * Math.sin(t * 4));
    case "wave":
      return 0.08 + 0.92 * Math.pow(0.5 + 0.5 * Math.sin(t * 4 - u * Math.PI * 2), 2);
    case "sparkle":
      return hash2(i, Math.floor(t * 12)) > 0.72 ? 1 : 0.06;
    case "oddeven":
      return (Math.floor(t * 2) + i) % 2 ? 1 : 0.04;
    case "lightning": {
      const slot = Math.floor(real * 9);
      return hash2(slot, 3.1) > 0.9 && hash2(slot, i) > 0.3 ? 1 : 0.02;
    }
    case "breathe":
      return 0.05 + 0.95 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.3), 2);
    case "beat":
      return 0.05 + 0.95 * Math.exp(-fr * 5);
    case "ramp":
      return 0.04 + 0.96 * fr * fr;
    case "heartbeat": {
      const p = ((B % 2) + 2) % 2;
      const k = Math.exp(-p * 9) + (p > 0.3 ? 0.75 * Math.exp(-(p - 0.3) * 9) : 0);
      return 0.04 + 0.96 * Math.min(1, k);
    }
    case "random":
      return hash2(i, bi) > 0.7 ? 0.08 + 0.92 * Math.exp(-fr * 3) : 0.04;
    case "pingpong": {
      const span = Math.max(1, n - 1);
      const p = (((B * 2) % (span * 2)) + span * 2) % (span * 2);
      const at = p < span ? p : span * 2 - p;
      return Math.max(0.04, 1 - Math.abs(i - at) / 1.3);
    }
    case "halves":
      return (bi % 2 === 0) === u < 0.5 ? 0.1 + 0.9 * Math.exp(-fr * 2) : 0.04;
    case "stack": {
      const k = ((((bi % 4) + 4) % 4) + 1) / 4;
      return Math.abs(u - 0.5) * 2 >= 1 - k - 0.001 ? 1 : 0.04;
    }
  }
  return 1;
}

/** Color effect: returns the color; `out.k` gets an intensity factor (fire flickers). */
export function colorFx(kind: string, base: number, i: number, u: number, t: number, B: number, colA: number, colB: number, out: { k: number }): number {
  const bi = Math.floor(B);
  out.k = 1;
  switch (kind) {
    case "colorchase":
      return CHASE_PALETTE[(Math.floor(t * 2) + i) % CHASE_PALETTE.length];
    case "twotone":
      return (Math.floor(t * 1.5) + i) % 2 ? colA : colB;
    case "fire":
      out.k = 0.55 + 0.45 * hash2(i + 7, Math.floor(t * 10));
      return hsl(0.01 + hash2(i, Math.floor(t * 8)) * 0.07, 1, 0.5);
    case "ocean":
      return hsl(0.52 + 0.08 * Math.sin(t * 1.5 - u * 4), 0.9, 0.5);
    case "gradient":
      return mixColor(colA, colB, 0.5 + 0.5 * Math.sin(t * 1.5 - u * Math.PI * 2));
    case "beatcolor":
      return CHASE_PALETTE[((bi % CHASE_PALETTE.length) + CHASE_PALETTE.length) % CHASE_PALETTE.length];
    case "sunset":
      return hsl(0.9 + u * 0.18 + 0.03 * Math.sin(t * 0.8), 1, 0.52);
    case "ice":
      return hash2(i, Math.floor(t * 10)) > 0.82 ? 0xffffff : hsl(0.53 + 0.04 * Math.sin(t + u * 3), 0.85, 0.62);
    case "neon":
      return NEON[Math.floor(hash2(i + 0.5, bi) * NEON.length)];
    case "aurora":
      return hsl(0.33 + 0.4 * (0.5 + 0.5 * Math.sin(t * 0.6 + u * 3.2)), 0.9, 0.5);
  }
  return base;
}

/** Pan/tilt offset (deg) of a movement effect, scaled by `size`; written to `out.pan` / `out.tilt`. */
export function moveFx(kind: string, i: number, u: number, t: number, B: number, size: number, out: { pan: number; tilt: number }) {
  const w = t * 1.3;
  const bi = Math.floor(B);
  const fr = B - bi;
  let pan = 0;
  let tilt = 0;
  switch (kind) {
    case "sweep":
      pan = 35 * Math.sin(w);
      break;
    case "circle":
      pan = 24 * Math.sin(w + i * 0.7);
      tilt = 24 * Math.cos(w + i * 0.7);
      break;
    case "fan":
      pan = 45 * Math.sin(w) * (u * 2 - 1);
      break;
    case "ballyhoo":
      pan = 40 * Math.sin(w * 1.3 + i * 1.7) * Math.cos(w * 0.6 + i);
      tilt = 22 * Math.sin(w * 0.9 + i * 2.3);
      break;
    case "wave":
      tilt = 26 * Math.sin(w * 1.6 - u * Math.PI * 2);
      break;
    case "figure8":
      pan = 30 * Math.sin(w);
      tilt = 16 * Math.sin(w * 2);
      break;
    case "cross":
      pan = 40 * Math.sin(w) * (i % 2 ? 1 : -1);
      break;
    case "random":
      pan = 35 * Math.sin(w * (0.7 + hash2(i, 1)) + hash2(i, 2) * 6);
      tilt = 20 * Math.sin(w * (0.5 + hash2(i, 3)) + hash2(i, 4) * 6);
      break;
    case "nod":
      tilt = 24 * Math.sin(w * 2 + i * 0.4);
      break;
    case "spiral": {
      const r = 6 + 24 * (0.5 + 0.5 * Math.sin(w * 0.3));
      pan = r * Math.sin(w * 1.6 + i * 0.6);
      tilt = r * 0.7 * Math.cos(w * 1.6 + i * 0.6);
      break;
    }
    case "snap": {
      // jumps to a new position on every beat with a short ease
      const e = smooth(Math.min(1, fr * 4));
      const p0 = (hash2(i, bi - 1) - 0.5) * 80;
      const p1 = (hash2(i, bi) - 0.5) * 80;
      const t0 = (hash2(i + 9, bi - 1) - 0.5) * 40;
      const t1 = (hash2(i + 9, bi) - 0.5) * 40;
      pan = p0 + (p1 - p0) * e;
      tilt = t0 + (t1 - t0) * e;
      break;
    }
    case "converge":
      pan = (0.5 - u) * 2 * 38 * (0.5 + 0.5 * Math.sin(w));
      break;
    case "pendulum":
      pan = 38 * Math.sin(w - u * 1.8);
      tilt = 8 * Math.cos(2 * (w - u * 1.8));
      break;
  }
  out.pan = pan * size;
  out.tilt = tilt * size;
}

/** Target list cache: filtering and sorting every frame is wasted work while nothing changes. */
const targetCache: {
  objects: StageObject[] | null;
  target: string;
  index: Map<string, number>;
  n: number;
} = { objects: null, target: "", index: new Map(), n: 0 };

function targetsFor(objects: StageObject[], target: string) {
  const c = targetCache;
  if (c.objects === objects && c.target === target) return c;
  const targets = objects.filter((o) => o.light && (target === "all" || o.light.group === target)).sort((a, b) => a.x - b.x || a.y - b.y);
  c.objects = objects;
  c.target = target;
  c.index = new Map(targets.map((o, i) => [o.id, i]));
  c.n = targets.length;
  return c;
}

const seen = new Set<string>();

/** Console-side mixing: group submasters and flash buttons. */
export interface ConsoleMix {
  subs: Record<string, number>;
  flash: string[];
}

/**
 * Computes the live (effect-applied) state of every light.
 * Pass the previous result as `out` to reuse its objects: this runs every frame,
 * so avoiding fresh allocations keeps garbage collection pressure low.
 */
export function computeLights(
  objects: StageObject[],
  fx: Effects,
  clock: FxClock,
  mix?: ConsoleMix,
  out: Map<string, LiveLight> = new Map(),
  /** Object list that defines the layout (ids, positions, groups); defaults to `objects`. */
  layout: StageObject[] = objects,
): Map<string, LiveLight> {
  seen.clear();
  const { index: tIndex, n } = targetsFor(layout, fx.target);
  const { t } = clock;
  const B = clock.fxBeat;
  const flash = mix?.flash ?? [];

  const strobeOn = (clock.real * fx.strobeRate) % 1 < 0.3;
  const audioK = fx.audio && clock.audioActive ? 0.15 + 0.85 * clock.audioLevel : 1;
  const colA = hexToNum(fx.colorA ?? "#ef4444");
  const colB = hexToNum(fx.colorB ?? "#3b82f6");

  for (const o of objects) {
    if (!o.light) continue;
    const L = o.light;
    const i = tIndex.get(o.id);
    const targeted = i !== undefined;
    let color = hexToNum(L.color);
    let intensity = L.on ? L.intensity : 0;
    let pan = L.pan;
    let tilt = L.tilt;

    if (targeted) {
      const u = n > 1 ? i / (n - 1) : 0.5;
      // the effect layer sits on top of the base look; its fader blends it in (0 = base only)
      const size = fx.fxSize ?? 1;
      const baseColor = color;
      let k = 1;
      if (fx.rainbow && !L.layers?.color) color = hsl(t * 0.12 + i / Math.max(n, 1), 1, 0.55);
      if (fx.chase && n > 1 && !L.layers?.dim) k *= chaseK(clock.chase, i, n);
      if (fx.dimmerFx && fx.dimmerFx !== "none" && !L.layers?.dim) k *= dimmerK(fx.dimmerFx, i, n, u, t, B, clock.real);
      if (fx.colorFx && fx.colorFx !== "none" && !L.layers?.color) {
        color = colorFx(fx.colorFx, color, i, u, t, B, colA, colB, fxOut);
        k *= fxOut.k;
      }
      if (size < 1) {
        color = mixColor(baseColor, color, size);
        k = 1 + (k - 1) * size;
      }
      intensity *= k;
      if (fx.strobe && !strobeOn) intensity = 0;
      intensity *= audioK;
      if (L.kind === "moving" && fx.movement !== "none" && !L.layers?.move) {
        moveFx(fx.movement, i, u, t, B, size, fxOut);
        pan += fxOut.pan;
        tilt += fxOut.tilt;
      }
    }

    // per-fixture effect layers: each one owns its attribute, spread over the fixtures sharing it
    const layers = L.layers;
    if (layers) {
      const lx = layerIndex(layout);
      if (layers.dim) {
        const p = lx.get(`dim|${o.id}`) ?? ONE;
        const r = musicalRate(layers.dim.speed);
        const lt = clock.beat * 0.5 * r;
        const lb = clock.beat * r;
        intensity *= layers.dim.effect === "chase" ? chaseK(lb, p.i, p.n) : dimmerK(layers.dim.effect, p.i, p.n, p.u, lt, lb, clock.real);
      }
      if (layers.color) {
        const p = lx.get(`color|${o.id}`) ?? ONE;
        const c = layers.color;
        const r = musicalRate(c.speed);
        const lt = clock.beat * 0.5 * r;
        if (c.effect === "rainbow") color = hsl(lt * 0.12 + p.i / Math.max(p.n, 1), 1, 0.55);
        else {
          color = colorFx(c.effect, color, p.i, p.u, lt, clock.beat * r, hexToNum(c.colorA ?? "#ef4444"), hexToNum(c.colorB ?? "#3b82f6"), fxOut);
          intensity *= fxOut.k;
        }
      }
      if (layers.move && L.kind === "moving") {
        const p = lx.get(`move|${o.id}`) ?? ONE;
        const r = musicalRate(layers.move.speed);
        moveFx(layers.move.effect, p.i, p.u, clock.beat * 0.5 * r, clock.beat * r, layers.move.size, fxOut);
        pan = L.pan + fxOut.pan;
        tilt = L.tilt + fxOut.tilt;
      }
    }

    if (L.strobe && L.strobe > 0 && (clock.real * L.strobe) % 1 >= 0.3) intensity = 0;
    const flashed = flash.length > 0 && flash.includes(L.group);
    if (flashed) intensity = 1;
    else intensity *= mix?.subs[L.group] ?? 1;
    intensity *= fx.blackout ? 0 : fx.master;

    let live = out.get(o.id);
    if (!live) {
      live = { on: false, color: 0, intensity: 0, pan: 0, tilt: 0, beam: 0 };
      out.set(o.id, live);
    }
    live.on = (L.on || flashed) && intensity > 0.001;
    live.color = color;
    live.intensity = intensity;
    live.pan = pan;
    live.tilt = tilt;
    live.beam = L.beam;
    seen.add(o.id);

    if (L.kind === "bar") {
      const pc = barPixelCount(o);
      const px = live.pixels ?? [];
      px.length = pc;
      for (let p = 0; p < pc; p++) {
        let c = color;
        let k = 1;
        if (targeted && fx.rainbow) c = hsl(t * 0.12 + (i! + p / pc) / Math.max(n, 1), 1, 0.55);
        if (targeted && fx.chase) {
          const kk = (((clock.chase * 3 - p) % pc) + pc) % pc;
          k = Math.max(0.1, 1 - kk * 0.3);
        }
        const slot = px[p] ?? (px[p] = { color: 0, intensity: 0 });
        slot.color = c;
        slot.intensity = intensity * k;
      }
      live.pixels = px;
    } else if (live.pixels) live.pixels = undefined;
  }
  // drop lights that no longer exist
  if (out.size !== seen.size) for (const id of out.keys()) if (!seen.has(id)) out.delete(id);
  return out;
}

/** Color of a single LED wall cell. */
export function ledCell(
  mode: string,
  base: number,
  col: number,
  row: number,
  cols: number,
  rows: number,
  t: number,
  audioLevel: number,
  beatFrac = 0,
): number {
  switch (mode) {
    case "off":
      return 0x050507;
    case "solid":
      return base;
    case "rainbow":
      return hsl(t * 0.1 + col / cols * 0.6 + row / rows * 0.2, 1, 0.5);
    case "pulse": {
      const k = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3)) * (0.6 + audioLevel);
      return scaleColor(base, k);
    }
    case "checker": {
      // the squares swap with a soft crossfade: a hard swap of half the wall read as flicker
      const ph = Math.PI * (t * 1.2 + ((col + row) % 2));
      return scaleColor(base, 0.15 + 0.85 * (0.5 + 0.5 * Math.cos(ph)));
    }
    case "wave": {
      // soft diagonal swell in the chosen colour, a lighter crest riding on it
      const v = Math.sin(col / cols * 6 + t * 2) * 0.5 + Math.sin(row / rows * 4 - t * 1.4) * 0.5;
      const k = 0.5 + 0.5 * v;
      return mixColor(scaleColor(base, 0.12 + 0.75 * k + audioLevel * 0.2), 0xffffff, Math.max(0, k - 0.82) * 2.2);
    }
    case "plasma": {
      const x = col / cols;
      const y = row / rows;
      const v = Math.sin(x * 9 + t) + Math.sin(y * 7 - t * 1.3) + Math.sin((x + y) * 6 + t * 0.7);
      return hsl(v * 0.12 + t * 0.03, 1, 0.42 + audioLevel * 0.15);
    }
    case "tunnel": {
      const dx = col / cols - 0.5;
      const dy = ((row / rows - 0.5) * rows) / cols;
      const d = Math.sqrt(dx * dx + dy * dy);
      const v = 0.5 + 0.5 * Math.sin(d * 34 - t * 7);
      // rings fade towards the edge: depth
      return scaleColor(base, 0.04 + v * v * (1.1 - d) + audioLevel * 0.2);
    }
    case "scan": {
      // a bright bar with a fading trail behind it
      const p = (t * 0.6) % 1;
      const x = col / cols;
      const behind = (p - x + 1) % 1;
      const k = Math.max(Math.max(0, 1 - Math.abs(x - p) * 14), behind < 0.35 ? (1 - behind / 0.35) * 0.45 : 0);
      return k > 0.01 ? mixColor(scaleColor(base, k), 0xffffff, Math.max(0, k - 0.85) * 3) : 0x050507;
    }
    case "bars": {
      const h = 0.15 + 0.85 * Math.abs(Math.sin(t * 2.4 + hash2(col, 5) * 6)) * (0.55 + audioLevel * 0.6);
      const y = 1 - row / rows;
      return y <= h ? hsl(0.36 - y * 0.36, 1, 0.5) : 0x050507;
    }
    case "beat":
      return scaleColor(base, 0.06 + 0.94 * Math.exp(-beatFrac * 4));
    case "stars": {
      // each star twinkles smoothly at its own pace over a dim gradient sky
      const h = hash2(col * 131 + row, 7);
      const sky = scaleColor(base, 0.05 + 0.12 * (row / rows));
      if (h < 0.9) return sky;
      const tw = Math.max(0, Math.sin(t * (1.5 + h * 6) + h * 40));
      return mixColor(sky, 0xffffff, tw * tw);
    }
  }
  return base;
}
