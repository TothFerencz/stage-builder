import { createObject, uid } from "../catalog";
import type { Cue, Effects, ItemType, LedProps, LightProps, SfxProps, StageObject } from "../types";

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
}

export interface Preset {
  id: string;
  name: string;
  tagline: string;
  description: string;
  gradient: string;
  build: () => PresetResult;
}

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
 * Builds a cue from callbacks.
 * `light` returns the patch for a light, or null to switch it off.
 */
export function cue(
  objs: StageObject[],
  name: string,
  key: string,
  color: string,
  fade: number,
  light: (o: StageObject, L: LightProps) => Partial<LightProps> | null,
  fx: Partial<Effects>,
  fire: (o: StageObject) => boolean = () => false,
  led?: (o: StageObject, L: LedProps) => Partial<LedProps>,
): Cue {
  const lights: Cue["lights"] = {};
  const leds: Cue["leds"] = {};
  for (const o of objs) {
    if (o.light) {
      const p = light(o, o.light);
      lights[o.id] = p === null ? { ...o.light, on: false } : { ...o.light, on: true, ...p };
    }
    if (o.led) leds[o.id] = { ...o.led, ...(led?.(o, o.led) ?? {}) };
  }
  return {
    id: uid(),
    name,
    key,
    color,
    fade,
    lights,
    leds,
    fx: { ...BASE_FX, ...fx },
    fire: objs.filter((o) => o.sfx && fire(o)).map((o) => o.id),
  };
}

/** Is the object a light in the given group? */
export const inGroup = (o: StageObject, grp: string) => o.light?.group === grp;
/** Is the object an effect machine of the given kind? */
export const sfxIs = (o: StageObject, kind: string) => o.sfx?.kind === kind;

/** Keys for preset cues, in order. Letters skip the editor shortcuts (A B C F P R S T). */
export const CUE_KEYS = [
  ..."1234567890".split("").map((d) => `Digit${d}`),
  ..."QWEYUIOGHJKL".split("").map((k) => `Key${k}`),
];

const isMover = (o: StageObject) => o.light?.kind === "moving";

/**
 * Shared cue library appended to every preset: beat-synced looks that work with any rig.
 * Cues whose name already exists in the preset are skipped; keys continue after the preset's own.
 */
export function extraCues(objs: StageObject[], existing: Cue[]): Cue[] {
  const used = new Set(existing.map((c) => c.key));
  const names = new Set(existing.map((c) => c.name.toLowerCase()));
  const free = CUE_KEYS.filter((k) => !used.has(k));
  const out: Cue[] = [];
  const add = (
    name: string,
    color: string,
    fade: number,
    light: (o: StageObject, L: LightProps) => Partial<LightProps> | null,
    fx: Partial<Effects>,
    led?: Partial<LedProps>,
    fire?: (o: StageObject) => boolean,
  ) => {
    if (names.has(name.toLowerCase()) || !free.length) return;
    out.push(cue(objs, name, free.shift()!, color, fade, light, fx, fire, led ? () => led : undefined));
  };

  add("Blinder", "#ffffff", 0, () => ({ color: "#ffffff", intensity: 1 }), {}, { mode: "solid", color: "#ffffff", brightness: 1 });
  add("Beat hit", "#facc15", 0, () => ({ intensity: 1 }), { dimmerFx: "beat", colorFx: "beatcolor", movement: "fan" }, { mode: "beat", color: "#ffffff", brightness: 1 });
  add("Heartbeat", "#ef4444", 0.5, () => ({ color: "#ef4444", intensity: 1 }), { dimmerFx: "heartbeat", movement: "nod" }, { mode: "beat", color: "#dc2626", brightness: 0.9 });
  add("Neon snap", "#ff2bd6", 0, () => ({ intensity: 1 }), { colorFx: "neon", dimmerFx: "beat", movement: "snap" }, { mode: "tunnel", color: "#ff2bd6", brightness: 0.9 });
  add("Sunset", "#fb923c", 2, (o) => (isMover(o) || o.light?.kind === "wash" || o.light?.kind === "bar" ? { intensity: 0.9 } : { intensity: 0.6 }), { colorFx: "sunset", dimmerFx: "breathe", movement: "pendulum", speed: 0.5 }, { mode: "wave", color: "#f97316", brightness: 0.7 });
  add("Aurora", "#34d399", 3, () => ({ intensity: 0.85 }), { colorFx: "aurora", dimmerFx: "wave", movement: "spiral", speed: 0.5, haze: 0.8 }, { mode: "plasma", color: "#22c55e", brightness: 0.6 });
  add("Ice storm", "#a5f3fc", 0.3, () => ({ intensity: 1 }), { colorFx: "ice", dimmerFx: "sparkle", movement: "random" }, { mode: "stars", color: "#67e8f9", brightness: 0.8 });
  add("Ping-pong", "#e5e7eb", 0, () => ({ color: "#ffffff", intensity: 1 }), { dimmerFx: "pingpong", movement: "converge" }, { mode: "scan", color: "#ffffff", brightness: 1 });
  add("Stack build", "#fbbf24", 0, () => ({ color: "#fbbf24", intensity: 1 }), { dimmerFx: "stack", movement: "fan" }, { mode: "bars", color: "#fbbf24", brightness: 0.9 });
  add("Gradient flow", "#8b5cf6", 1, () => ({ intensity: 0.95 }), { colorFx: "gradient", colorA: "#8b5cf6", colorB: "#06b6d4", dimmerFx: "wave", movement: "circle" }, { mode: "rainbow", color: "#8b5cf6", brightness: 0.7 });
  add("Halves", "#3b82f6", 0, () => ({ intensity: 1 }), { colorFx: "twotone", colorA: "#ef4444", colorB: "#3b82f6", dimmerFx: "halves", movement: "cross" }, { mode: "checker", color: "#3b82f6", brightness: 0.9 });
  add("Fade out", "#3f3f46", 4, () => null, {}, { mode: "off", color: "#000000", brightness: 0 });
  return out;
}
