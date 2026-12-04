import { uid } from "../catalog";
import type { ColorFx, Cue, DimmerFx, Effects, LedProps, LightLayers, LightProps, Movement, SfxKind, StageObject } from "../types";
import { aimAt, BASE_FX, CUE_KEYS } from "./builder";

/**
 * Cue library built from the rig itself. Every light gets a role (beam, spot, wash, bar, laser)
 * and each cue gives every role its own look: colour, aim and its own effect layers. Layered
 * groups (beams snapping while washes chase colours and bars strobe) are what makes a look read
 * as a show instead of one effect on everything.
 */

export type ShowStyle = "energy" | "soft";

/** Colours of the show: the preset's main colours. */
export interface ShowPalette {
  a: string;
  b: string;
  c: string;
}

type Role = "beam" | "spot" | "wash" | "bar" | "laser";
type Aim = "keep" | "stage" | "center" | "crowd" | "fan" | "cross" | "down";

interface Ctx {
  /** -1 stage left, 1 stage right. */
  side: number;
  /** Position across the rig, 0 (left) … 1 (right). */
  u: number;
  /** Alternating index (0 / 1) within the role. */
  odd: number;
  /** Is this the fixture closest to the centre of its role? */
  middle: boolean;
}

interface Look {
  color?: string;
  intensity?: number;
  beam?: number;
  aim?: Aim;
  /** Per-fixture strobe (Hz). */
  strobe?: number;
  move?: [Exclude<Movement, "none">, number, number?];
  dim?: [Exclude<DimmerFx, "none"> | "chase", number];
  col?: [Exclude<ColorFx, "none"> | "rainbow", number, string?, string?];
}

type LookFn = Look | null | ((c: Ctx) => Look | null);
/** Looks by role; `movers` = beam + spot, `fill` = wash + bar, `all` = every light. Missing: off. */
type Looks = Partial<Record<Role | "movers" | "fill" | "all", LookFn>>;

interface CueSpec {
  name: string;
  color: string;
  fade: number;
  looks: Looks;
  led?: Partial<LedProps> | ((o: StageObject) => Partial<LedProps>);
  fx?: Partial<Effects>;
  fire?: SfxKind[];
  /** Skip the cue when the rig has none of these. */
  needs?: Role | SfxKind;
}

const W = "#ffffff";
const WARM = "#ffb45a";
const AMBER = "#f59e0b";
const UV = "#6d28d9";
const RED = "#ef4444";

function roleOf(o: StageObject): Role | null {
  const L = o.light;
  if (!L) return null;
  if (o.type === "laser") return "laser";
  if (L.kind === "moving") return L.beam <= 8 ? "beam" : "spot";
  if (L.kind === "spot") return "spot";
  if (L.kind === "bar") return "bar";
  return "wash";
}

export function showCues(objs: StageObject[], style: ShowStyle, pal: ShowPalette): Cue[] {
  // stage geometry for aiming
  const decks = objs.filter((o) => o.type === "stage");
  const front = decks.length ? Math.max(...decks.map((o) => o.y + o.d / 2)) : 3;
  const top = decks.length ? Math.max(...decks.map((o) => o.z + o.h)) : 1;

  // role, side and spread of every light
  const roles = new Map<string, Role>();
  const ctx = new Map<string, Ctx>();
  const byRole = new Map<Role, StageObject[]>();
  for (const o of objs) {
    const r = roleOf(o);
    if (!r) continue;
    roles.set(o.id, r);
    byRole.set(r, [...(byRole.get(r) ?? []), o]);
  }
  for (const list of byRole.values()) {
    list.sort((a, b) => a.x - b.x || a.y - b.y);
    const x0 = list[0].x;
    const x1 = list[list.length - 1].x;
    const mid = list.reduce((best, o) => (Math.abs(o.x) < Math.abs(best.x) ? o : best), list[0]);
    list.forEach((o, i) =>
      ctx.set(o.id, { side: o.x < 0 ? -1 : 1, u: x1 > x0 ? (o.x - x0) / (x1 - x0) : 0.5, odd: i % 2, middle: o === mid }),
    );
  }
  const has = (k: Role | SfxKind) => (byRole.get(k as Role)?.length ?? 0) > 0 || objs.some((o) => o.sfx?.kind === k);

  const aim = (o: StageObject, a: Aim): { pan: number; tilt: number } | null => {
    switch (a) {
      case "keep":
        return null;
      case "down":
        return { pan: 0, tilt: 0 };
      case "stage":
        return aimAt(o, o.x * 0.45, front - 2.5, top);
      case "center":
        return aimAt(o, 0, front - 1.5, top + 1);
      case "crowd":
        return aimAt(o, o.x * 1.3, front + 12, 1.5);
      case "fan":
        return aimAt(o, o.x * 3 + Math.sign(o.x || 1) * 4, front + 18, 6);
      case "cross":
        return aimAt(o, -o.x * 1.4, front + 9, 0);
    }
  };

  const lookFor = (looks: Looks, o: StageObject, r: Role): Look | null => {
    const pick =
      looks[r] !== undefined
        ? looks[r]
        : (r === "beam" || r === "spot") && looks.movers !== undefined
          ? looks.movers
          : (r === "wash" || r === "bar") && looks.fill !== undefined
            ? looks.fill
            : looks.all;
    if (pick === undefined || pick === null) return null;
    return typeof pick === "function" ? pick(ctx.get(o.id)!) : pick;
  };

  const lightState = (o: StageObject, r: Role, look: Look | null): LightProps => {
    const L = o.light!;
    if (!look) return { ...L, on: false, strobe: 0, layers: undefined };
    const layers: LightLayers = {};
    if (look.move) layers.move = { effect: look.move[0], speed: look.move[1], size: look.move[2] ?? 1 };
    if (look.dim) layers.dim = { effect: look.dim[0], speed: look.dim[1] };
    if (look.col) layers.color = { effect: look.col[0], speed: look.col[1], colorA: look.col[2], colorB: look.col[3] };
    const p = L.kind === "moving" && r !== "laser" ? aim(o, look.aim ?? "keep") : null;
    return {
      ...L,
      on: true,
      color: look.color ?? L.color,
      intensity: look.intensity ?? 1,
      beam: look.beam ?? L.beam,
      strobe: look.strobe ?? 0,
      pan: p?.pan ?? L.pan,
      tilt: p?.tilt ?? L.tilt,
      layers: Object.keys(layers).length ? layers : undefined,
    };
  };

  const specs = style === "energy" ? energyCues(pal) : softCues(pal);
  const keys = [...CUE_KEYS];
  const out: Cue[] = [];
  for (const s of specs) {
    if (s.needs && !has(s.needs)) continue;
    const key = keys.shift();
    if (!key) break;
    const lights: Cue["lights"] = {};
    const leds: Cue["leds"] = {};
    for (const o of objs) {
      const r = roles.get(o.id);
      if (r && o.light) lights[o.id] = lightState(o, r, lookFor(s.looks, o, r));
      if (o.led) leds[o.id] = { ...o.led, ...(typeof s.led === "function" ? s.led(o) : (s.led ?? {})) };
    }
    out.push({
      id: uid(),
      name: s.name,
      key,
      color: s.color,
      fade: s.fade,
      lights,
      leds,
      fx: { ...BASE_FX, ...s.fx },
      fire: objs.filter((o) => o.sfx && s.fire?.includes(o.sfx.kind)).map((o) => o.id),
    });
  }
  return out;
}

/** LED content of rings and pillars a little dimmer than the main walls, so they frame the picture. */
const led = (main: Partial<LedProps>, accent?: Partial<LedProps>) => (o: StageObject) =>
  accent && (o.type === "led-pillar" || o.type === "led-ring" || o.type === "led-arch") ? accent : main;

/** Concert / festival / club show: from the walk-in to the finale. */
function energyCues({ a, b, c }: ShowPalette): CueSpec[] {
  return [
    {
      name: "Walk-in",
      color: a,
      fade: 3,
      looks: {
        wash: { color: a, intensity: 0.35, dim: ["breathe", 0.25] },
        bar: { color: b, intensity: 0.3, dim: ["wave", 0.5] },
      },
      led: led({ mode: "plasma", color: a, brightness: 0.35 }, { mode: "wave", color: b, brightness: 0.3 }),
      fx: { haze: 0.85 },
    },
    {
      name: "Intro pin",
      color: W,
      fade: 2,
      looks: {
        movers: { color: W, beam: 3, aim: "center", move: ["spiral", 0.25, 0.25] },
        wash: { color: UV, intensity: 0.25 },
      },
      led: led({ mode: "tunnel", color: a, brightness: 0.45 }, { mode: "off", brightness: 0 }),
      fx: { haze: 0.9 },
    },
    {
      name: "Verse",
      color: b,
      fade: 1.5,
      looks: {
        beam: (x) => ({ color: x.odd ? a : b, beam: 5, aim: "fan", intensity: 0.85, move: ["sweep", 0.5, 0.5] }),
        spot: null,
        wash: (x) => ({ color: x.side < 0 ? a : b, intensity: 0.7 }),
        bar: { col: ["gradient", 0.5, a, b], intensity: 0.7 },
      },
      led: led({ mode: "wave", color: a, brightness: 0.6 }, { mode: "scan", color: b, brightness: 0.5 }),
    },
    {
      name: "Build up",
      color: "#e5e7eb",
      fade: 0.5,
      looks: {
        movers: { color: W, beam: 3, aim: "center", move: ["converge", 1, 0.9], dim: ["ramp", 1] },
        bar: { color: W, dim: ["stack", 1] },
        wash: { color: b, intensity: 0.5, dim: ["ramp", 1] },
      },
      led: led({ mode: "bars", color: W, brightness: 0.85 }, { mode: "scan", color: W, brightness: 0.8 }),
    },
    {
      name: "DROP",
      color: "#facc15",
      fade: 0,
      looks: {
        beam: { color: a, beam: 3, aim: "fan", move: ["ballyhoo", 1], col: ["twotone", 1, a, b], dim: ["beat", 1] },
        spot: { color: W, beam: 10, aim: "crowd", move: ["snap", 1, 0.8] },
        wash: { col: ["colorchase", 2], dim: ["beat", 1] },
        bar: { color: W, strobe: 12 },
        laser: { color: c === W ? "#22c55e" : c, move: ["fan", 1, 0.8] },
      },
      led: led({ mode: "beat", color: W, brightness: 1 }, { mode: "beat", color: a, brightness: 1 }),
      fire: ["co2", "confetti"],
      fx: { haze: 0.75 },
    },
    {
      name: "Chorus",
      color: a,
      fade: 0.3,
      looks: {
        beam: (x) => ({ color: x.odd ? W : a, beam: 4, aim: "fan", move: ["fan", 0.5, 1] }),
        spot: { color: b, beam: 12, aim: "crowd", move: ["circle", 0.5, 0.6] },
        wash: { col: ["gradient", 1, a, b] },
        bar: { color: a, dim: ["wave", 1] },
        laser: { color: c === W ? b : c, move: ["sweep", 0.5, 0.6] },
      },
      led: led({ mode: "rainbow", color: a, brightness: 0.8 }, { mode: "bars", color: a, brightness: 0.8 }),
    },
    {
      name: "Breakdown",
      color: UV,
      fade: 1.5,
      looks: {
        beam: { color: W, beam: 2, aim: "down", move: ["nod", 0.25, 0.4], intensity: 0.8 },
        wash: { color: UV, intensity: 0.35 },
      },
      led: led({ mode: "stars", color: "#a5b4fc", brightness: 0.45 }, { mode: "off", brightness: 0 }),
      fx: { haze: 1 },
    },
    {
      name: "Laser storm",
      color: "#22c55e",
      fade: 0,
      needs: "laser",
      looks: {
        laser: { color: "#22c55e", col: ["neon", 1], move: ["random", 1, 0.7] },
        beam: { color: W, beam: 2, aim: "crowd", intensity: 0.45, move: ["cross", 0.5, 0.5] },
      },
      led: { mode: "off", color: "#000000", brightness: 0 },
      fx: { haze: 1 },
    },
    {
      name: "Strobe wall",
      color: "#f8fafc",
      fade: 0,
      looks: {
        bar: { color: W, strobe: 16 },
        wash: { color: W, strobe: 10 },
        beam: { color: W, beam: 3, aim: "crowd", dim: ["oddeven", 2] },
      },
      led: led({ mode: "checker", color: W, brightness: 1 }, { mode: "solid", color: W, brightness: 1 }),
    },
    {
      name: "Inferno",
      color: "#f97316",
      fade: 0.2,
      looks: {
        movers: (x) => ({ color: x.odd ? RED : "#ff6a00", beam: 5, aim: "fan", move: ["pendulum", 0.5, 0.8] }),
        fill: { col: ["fire", 1] },
        laser: { color: RED, move: ["fan", 0.5, 0.6] },
      },
      led: led({ mode: "pulse", color: "#ea580c", brightness: 1 }, { mode: "bars", color: RED, brightness: 0.9 }),
      fire: ["flame"],
    },
    {
      name: "Ping-pong",
      color: "#e5e7eb",
      fade: 0,
      looks: {
        beam: { color: W, beam: 3, aim: "crowd", dim: ["pingpong", 1], move: ["cross", 1, 0.5] },
        spot: { color: a, beam: 10, aim: "stage", dim: ["pingpong", 1] },
        bar: { color: W, dim: ["pingpong", 2] },
      },
      led: led({ mode: "scan", color: W, brightness: 1 }, { mode: "scan", color: a, brightness: 0.8 }),
    },
    {
      name: "Rainbow wave",
      color: "#8b5cf6",
      fade: 1,
      looks: {
        beam: { beam: 4, aim: "fan", col: ["rainbow", 1], move: ["wave", 1, 0.8] },
        spot: { beam: 12, aim: "crowd", col: ["rainbow", 0.5], move: ["figure8", 0.5, 0.5] },
        fill: { col: ["rainbow", 1], dim: ["wave", 1] },
        laser: { col: ["rainbow", 1], move: ["wave", 1, 0.5] },
      },
      led: { mode: "rainbow", brightness: 0.9 },
    },
    {
      name: "Neon snap",
      color: "#ff2bd6",
      fade: 0,
      looks: {
        movers: { beam: 4, aim: "fan", col: ["neon", 1], dim: ["beat", 1], move: ["snap", 1] },
        wash: { col: ["neon", 1] },
        bar: { col: ["neon", 2], dim: ["oddeven", 2] },
      },
      led: led({ mode: "tunnel", color: "#ff2bd6", brightness: 0.95 }, { mode: "beat", color: "#00f0ff", brightness: 1 }),
    },
    {
      name: "Heartbeat",
      color: RED,
      fade: 0.3,
      looks: {
        beam: { color: RED, beam: 3, aim: "center", dim: ["heartbeat", 1] },
        wash: { color: "#b91c1c", dim: ["heartbeat", 1] },
        bar: { color: RED, dim: ["heartbeat", 1] },
      },
      led: { mode: "beat", color: "#dc2626", brightness: 0.9 },
    },
    {
      name: "Aurora",
      color: "#34d399",
      fade: 3,
      looks: {
        movers: { beam: 6, aim: "fan", col: ["aurora", 0.5], move: ["spiral", 0.25, 0.6], intensity: 0.85 },
        fill: { col: ["aurora", 0.5], dim: ["wave", 0.5], intensity: 0.85 },
      },
      led: led({ mode: "plasma", color: "#22c55e", brightness: 0.6 }, { mode: "wave", color: "#06b6d4", brightness: 0.5 }),
      fx: { haze: 0.85 },
    },
    {
      name: "Ballad",
      color: AMBER,
      fade: 3,
      looks: {
        spot: (x) => (x.middle ? { color: "#fff2d6", beam: 8, aim: "stage", intensity: 0.9 } : { color: WARM, beam: 10, aim: "stage", intensity: 0.45 }),
        beam: { color: WARM, beam: 2, aim: "crowd", intensity: 0.35, move: ["sweep", 0.25, 0.25] },
        wash: { color: AMBER, intensity: 0.55 },
        bar: { color: WARM, intensity: 0.3, dim: ["breathe", 0.5] },
      },
      led: led({ mode: "solid", color: "#78350f", brightness: 0.45 }, { mode: "off", brightness: 0 }),
      fire: ["spark"],
      fx: { haze: 0.75 },
    },
    {
      name: "Finale",
      color: "#fde047",
      fade: 0,
      looks: {
        beam: (x) => ({ color: x.odd ? W : "#ffd166", beam: 3, aim: "fan", move: ["ballyhoo", 1] }),
        spot: { color: W, beam: 12, aim: "crowd", move: ["circle", 1, 0.8] },
        wash: (x) => ({ color: x.odd ? "#ffd166" : W, dim: ["beat", 1] }),
        bar: { color: W, strobe: 14 },
        laser: { color: "#facc15", move: ["fan", 1, 1] },
      },
      led: led({ mode: "beat", color: "#ffd166", brightness: 1 }, { mode: "solid", color: W, brightness: 1 }),
      fire: ["co2", "confetti", "flame", "spark"],
    },
    {
      name: "Bow",
      color: "#fef3c7",
      fade: 2,
      looks: {
        spot: { color: W, beam: 14, aim: "stage", intensity: 0.9 },
        wash: { color: "#fff1d6", intensity: 0.85 },
        beam: { color: W, beam: 6, aim: "crowd", intensity: 0.5 },
      },
      led: led({ mode: "solid", color: a, brightness: 0.35 }, { mode: "off", brightness: 0 }),
      fx: { haze: 0.6 },
    },
    { name: "Fade out", color: "#3f3f46", fade: 4, looks: {}, led: { mode: "off", color: "#000000", brightness: 0 } },
  ];
}

/** Theatre, hall, gala and talk show: scene states rather than beat effects. */
function softCues({ a, b }: ShowPalette): CueSpec[] {
  return [
    {
      name: "Preshow",
      color: a,
      fade: 3,
      looks: {
        wash: { color: a, intensity: 0.3, dim: ["breathe", 0.25] },
        bar: { color: b, intensity: 0.25 },
      },
      led: led({ mode: "plasma", color: a, brightness: 0.3 }, { mode: "wave", color: b, brightness: 0.25 }),
      fx: { haze: 0.5 },
    },
    {
      name: "Opening",
      color: W,
      fade: 2.5,
      looks: {
        spot: { color: W, beam: 12, aim: "stage" },
        beam: { color: W, beam: 4, aim: "center", intensity: 0.7, move: ["spiral", 0.25, 0.2] },
        wash: { color: b, intensity: 0.45 },
        bar: { color: a, intensity: 0.4 },
      },
      led: led({ mode: "wave", color: a, brightness: 0.55 }, { mode: "scan", color: W, brightness: 0.4 }),
    },
    {
      name: "Solo spot",
      color: "#fff7e6",
      fade: 2,
      looks: {
        spot: (x) => (x.middle ? { color: "#fff7e6", beam: 7, aim: "stage" } : null),
        beam: (x) => (x.middle ? { color: "#fff7e6", beam: 5, aim: "stage" } : null),
        wash: { color: "#1e1b4b", intensity: 0.15 },
      },
      led: { mode: "off", color: "#000000", brightness: 0 },
    },
    {
      name: "Warm general",
      color: WARM,
      fade: 2,
      looks: {
        spot: { color: "#fff2d6", beam: 14, aim: "stage", intensity: 0.85 },
        beam: { color: WARM, beam: 6, aim: "stage", intensity: 0.5 },
        wash: { color: "#ffc078", intensity: 0.85 },
        bar: { color: WARM, intensity: 0.45 },
      },
      led: led({ mode: "solid", color: "#7c2d12", brightness: 0.4 }, { mode: "solid", color: WARM, brightness: 0.35 }),
    },
    {
      name: "Moonlight",
      color: "#60a5fa",
      fade: 3,
      looks: {
        spot: { color: "#a5c8ff", beam: 10, aim: "stage", intensity: 0.8, move: ["sweep", 0.25, 0.25] },
        beam: { color: "#bfdbfe", beam: 3, aim: "crowd", intensity: 0.4, move: ["wave", 0.25, 0.3] },
        wash: { color: "#1e3a8a", intensity: 0.6 },
        bar: { color: "#1d4ed8", intensity: 0.4, dim: ["wave", 0.25] },
      },
      led: led({ mode: "stars", color: "#93c5fd", brightness: 0.55 }, { mode: "solid", color: "#1e3a8a", brightness: 0.4 }),
      fx: { haze: 0.7 },
    },
    {
      name: "Sunset",
      color: "#fb923c",
      fade: 3,
      looks: {
        movers: { beam: 8, aim: "fan", col: ["sunset", 0.25], move: ["pendulum", 0.25, 0.4], intensity: 0.8 },
        fill: { col: ["sunset", 0.25], intensity: 0.85 },
      },
      led: led({ mode: "wave", color: "#f97316", brightness: 0.65 }, { mode: "solid", color: "#db2777", brightness: 0.45 }),
    },
    {
      name: "Romance",
      color: "#f472b6",
      fade: 2.5,
      looks: {
        spot: { color: "#ffe4e6", beam: 10, aim: "stage", intensity: 0.8 },
        beam: (x) => ({ color: x.odd ? "#f472b6" : "#a855f7", beam: 4, aim: "crowd", intensity: 0.5, move: ["circle", 0.25, 0.3] }),
        wash: (x) => ({ color: x.side < 0 ? "#db2777" : "#7c3aed", intensity: 0.6 }),
        bar: { color: "#f472b6", intensity: 0.4, dim: ["breathe", 0.5] },
      },
      led: led({ mode: "plasma", color: "#db2777", brightness: 0.4 }, { mode: "solid", color: "#a855f7", brightness: 0.35 }),
    },
    {
      name: "Storm",
      color: "#94a3b8",
      fade: 0.5,
      looks: {
        movers: { color: "#e0f2fe", beam: 6, aim: "crowd", dim: ["lightning", 1], move: ["random", 0.5, 0.4] },
        wash: { color: "#334155", intensity: 0.5 },
        bar: { color: W, dim: ["lightning", 1] },
      },
      led: led({ mode: "stars", color: "#e0f2fe", brightness: 0.5 }, { mode: "off", brightness: 0 }),
      fx: { haze: 0.9 },
    },
    {
      name: "Highlight",
      color: a,
      fade: 1,
      looks: {
        beam: (x) => ({ color: x.odd ? a : b, beam: 4, aim: "fan", move: ["fan", 0.5, 0.7] }),
        spot: { color: W, beam: 12, aim: "stage" },
        wash: { col: ["gradient", 0.5, a, b] },
        bar: { color: a, dim: ["wave", 0.5] },
      },
      led: led({ mode: "rainbow", color: a, brightness: 0.7 }, { mode: "bars", color: a, brightness: 0.6 }),
    },
    {
      name: "Celebration",
      color: "#fde047",
      fade: 0.3,
      looks: {
        beam: { color: "#ffd166", beam: 4, aim: "fan", col: ["twotone", 1, "#ffd166", W], move: ["circle", 0.5, 0.7] },
        spot: { color: W, beam: 12, aim: "crowd", move: ["figure8", 0.5, 0.5] },
        wash: (x) => ({ color: x.odd ? "#ffd166" : a, dim: ["wave", 1] }),
        bar: { color: W, dim: ["chase", 1] },
        laser: { color: "#facc15", move: ["fan", 0.5, 0.6] },
      },
      led: led({ mode: "beat", color: "#ffd166", brightness: 0.9 }, { mode: "scan", color: W, brightness: 0.8 }),
      fire: ["confetti", "spark", "co2"],
    },
    {
      name: "Bow",
      color: "#fef3c7",
      fade: 2,
      looks: {
        spot: { color: W, beam: 14, aim: "stage" },
        beam: { color: W, beam: 6, aim: "crowd", intensity: 0.45 },
        wash: { color: "#fff1d6", intensity: 0.9 },
        bar: { color: WARM, intensity: 0.5 },
      },
      led: led({ mode: "solid", color: a, brightness: 0.3 }, { mode: "off", brightness: 0 }),
    },
    { name: "Fade out", color: "#3f3f46", fade: 4, looks: {}, led: { mode: "off", color: "#000000", brightness: 0 } },
  ];
}
