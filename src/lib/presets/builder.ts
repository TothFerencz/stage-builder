import { createObject } from "../catalog";
import type { Cable, Cue, Effects, ItemType, LedProps, LightProps, SfxProps, StageObject } from "../types";

/** Partial object where the nested light/sfx/led props may also be partial. */
export type Patch = Partial<Omit<StageObject, "light" | "sfx" | "led">> & {
  light?: Partial<LightProps>;
  sfx?: Partial<SfxProps>;
  led?: Partial<LedProps>;
};

export interface PresetResult {
  objects: StageObject[];
  fx: Partial<Effects>;
  cues: Cue[];
  /** Tempo of the preset (default 120). */
  bpm?: number;
  /** Cable plan (built presets come fully wired). */
  cables?: Cable[];
}

/** What a venue file builds: the rig. Cues are generated from it (see showCues). */
export type Venue = Omit<PresetResult, "cues" | "cables">;

export type PresetCategory = "small" | "medium" | "large" | "festival" | "mainstage" | "village";

const RAD_TO_DEG = 180 / Math.PI;

/** Pan/tilt pointing a fixture at a target point (m). */
export function aimAt(o: StageObject, tx: number, ty: number, tz: number) {
  const dx = tx - o.x;
  const dy = ty - o.y;
  const dz = tz - (o.z + o.h / 2);
  const len = Math.hypot(dx, dy, dz) || 1;
  const tilt = Math.asin(dy / len) * RAD_TO_DEG;
  const pan = Math.atan2(dx / len, -dz / len) * RAD_TO_DEG;
  return { pan: Math.round(pan * 10) / 10, tilt: Math.round(tilt * 10) / 10 };
}

/** Collects objects for a preset; `row` spreads n positions evenly between x0 and x1. */
export function builder() {
  const objs: StageObject[] = [];
  const add = (type: ItemType, x: number, y: number, z: number, patch: Patch = {}) => {
    const base = createObject(type, x, y, z);
    const { light, sfx, led, ...rest } = patch;
    const o: StageObject = { ...base, ...rest };
    if (base.light) o.light = { ...base.light, ...light };
    if (base.sfx) o.sfx = { ...base.sfx, ...sfx };
    if (base.led) o.led = { ...base.led, ...led };
    objs.push(o);
    return o;
  };
  const row = (n: number, x0: number, x1: number) =>
    Array.from({ length: n }, (_, i) => (n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1)));
  return { objs, add, row };
}

export const BASE_FX: Effects = {
  master: 1,
  blackout: false,
  haze: 0.6,
  strobe: false,
  strobeRate: 8,
  rainbow: false,
  chase: false,
  movement: "none",
  dimmerFx: "none",
  colorFx: "none",
  colorA: "#ef4444",
  colorB: "#3b82f6",
  speed: 1,
  target: "all",
  audio: false,
};

/**
 * Adds a fanned row of lasers (light group "E"). `tilt` 90 = horizontal over the crowd.
 */
export function laserRow(
  add: ReturnType<typeof builder>["add"],
  n: number,
  x0: number,
  x1: number,
  y: number,
  z: number,
  color = "#22c55e",
  tilt = 72,
) {
  const half = Math.max(Math.abs(x0), Math.abs(x1)) || 1;
  const xs = Array.from({ length: n }, (_, i) => (n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1)));
  return xs.map((x, i) =>
    add("laser", x, y, z, { name: `Laser ${i + 1}`, light: { color, group: "E", pan: Math.round((x / half) * 28), tilt } }),
  );
}


export { CUE_KEYS } from "../constants";
