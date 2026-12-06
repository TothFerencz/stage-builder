import { uid } from "../catalog";
import type { ColorFx, Cue, DimmerFx, Effects, LedProps, LightLayers, LightProps, Movement, SfxKind, StageObject } from "../types";
import { aimAt, BASE_FX, CUE_KEYS } from "./builder";

/**
 * Pattern library: named light looks built from the rig itself. Every light gets a role (beam,
 * spot, wash, bar, laser) and a pattern gives every role its own look: colour, aim and its own
 * effect layers. Each venue picks ten patterns for its keys 1…0; any pattern can be added later
 * from the pattern picker (it lands on the next free key, ⇧1…⇧0).
 */

/** Colours of the show: the preset's main colours. */
export interface ShowPalette {
  a: string;
  b: string;
  c: string;
}

type Role = "beam" | "spot" | "wash" | "bar" | "laser" | "blind";
type Aim = "keep" | "stage" | "center" | "crowd" | "fan" | "cross" | "down" | "sky" | "back";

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
  /** Skip the pattern when the rig has none of these. */
  needs?: Role | SfxKind;
}

export type PatternTag = "Intro" | "Groove" | "Peak" | "Calm" | "Scene" | "Finale";
export const PATTERN_TAGS: PatternTag[] = ["Intro", "Groove", "Peak", "Calm", "Scene", "Finale"];

export interface Pattern {
  id: string;
  tag: PatternTag;
  make: (p: ShowPalette) => CueSpec;
}

const W = "#ffffff";
const WARM = "#ffb45a";
const AMBER = "#f59e0b";
const GOLD = "#ffd166";
const UV = "#6d28d9";
const RED = "#ef4444";
const OFF: Partial<LedProps> = { mode: "off", color: "#000000", brightness: 0 };

function roleOf(o: StageObject): Role | null {
  const L = o.light;
  if (!L) return null;
  if (o.type === "laser") return "laser";
  // audience blinders and strobes (group F) only fire in the looks that ask for them
  if (L.group === "F") return "blind";
  if (L.kind === "moving") return L.beam <= 8 ? "beam" : "spot";
  if (L.kind === "spot") return "spot";
  if (L.kind === "bar") return "bar";
  return "wash";
}

/** LED content of rings and pillars a little dimmer than the main walls, so they frame the picture. */
const led = (main: Partial<LedProps>, accent?: Partial<LedProps>) => (o: StageObject) =>
  accent && (o.type === "led-pillar" || o.type === "led-ring" || o.type === "led-arch") ? accent : main;

const lz = (c: string) => (c === W ? "#22c55e" : c);

// prettier-ignore
export const PATTERNS: Pattern[] = [
  // ---------------------------------------------------------------- Intro
  { id: "walkin", tag: "Intro", make: ({ a, b }) => ({ name: "Walk-in", color: a, fade: 3,
    looks: { wash: { color: a, intensity: 0.35, dim: ["breathe", 0.25] }, bar: { color: b, intensity: 0.3, dim: ["wave", 0.5] } },
    led: led({ mode: "plasma", color: a, brightness: 0.35 }, { mode: "wave", color: b, brightness: 0.3 }), fx: { haze: 0.85 } }) },
  { id: "pin", tag: "Intro", make: ({ a }) => ({ name: "Intro pin", color: W, fade: 2,
    looks: { movers: { color: W, beam: 3, aim: "center", move: ["spiral", 0.25, 0.25] }, wash: { color: UV, intensity: 0.25 } },
    led: led({ mode: "tunnel", color: a, brightness: 0.45 }, OFF), fx: { haze: 0.9 } }) },
  { id: "search", tag: "Intro", make: ({ b }) => ({ name: "Searchlights", color: "#bae6fd", fade: 2,
    looks: { beam: (x) => ({ color: "#e0f2fe", beam: 3, aim: "sky", move: ["sweep", 0.25, x.odd ? 0.6 : 0.4] }), spot: { color: W, beam: 8, aim: "sky", move: ["circle", 0.25, 0.4] }, wash: { color: b, intensity: 0.2 } },
    led: led({ mode: "stars", color: "#e0f2fe", brightness: 0.35 }, OFF), fx: { haze: 1 } }) },
  { id: "preshow", tag: "Intro", make: ({ a, b }) => ({ name: "Preshow", color: a, fade: 3,
    looks: { wash: { color: a, intensity: 0.3, dim: ["breathe", 0.25] }, bar: { color: b, intensity: 0.25 } },
    led: led({ mode: "plasma", color: a, brightness: 0.3 }, { mode: "wave", color: b, brightness: 0.25 }), fx: { haze: 0.5 } }) },
  { id: "opening", tag: "Intro", make: ({ a, b }) => ({ name: "Opening", color: W, fade: 2.5,
    looks: { spot: { color: W, beam: 12, aim: "stage" }, beam: { color: W, beam: 4, aim: "center", intensity: 0.7, move: ["spiral", 0.25, 0.2] }, wash: { color: b, intensity: 0.45 }, bar: { color: a, intensity: 0.4 } },
    led: led({ mode: "wave", color: a, brightness: 0.55 }, { mode: "scan", color: W, brightness: 0.4 }) }) },
  { id: "sunrise", tag: "Intro", make: () => ({ name: "Sunrise", color: "#fdba74", fade: 4,
    looks: { fill: { col: ["sunset", 0.25], dim: ["ramp", 0.25], intensity: 0.9 }, beam: { color: GOLD, beam: 6, aim: "sky", intensity: 0.6, move: ["fan", 0.25, 0.5] } },
    led: led({ mode: "wave", color: "#fb923c", brightness: 0.55 }, { mode: "solid", color: "#f472b6", brightness: 0.35 }), fx: { haze: 0.8 } }) },
  { id: "silhouette", tag: "Intro", make: ({ a }) => ({ name: "Silhouette", color: a, fade: 2,
    looks: { beam: { color: W, beam: 4, aim: "back", intensity: 0.9 }, bar: { color: a, intensity: 0.45 } },
    led: led({ mode: "solid", color: a, brightness: 0.9 }, { mode: "solid", color: W, brightness: 0.6 }), fx: { haze: 1 } }) },

  // ---------------------------------------------------------------- Groove
  { id: "verse", tag: "Groove", make: ({ a, b }) => ({ name: "Verse", color: b, fade: 1.5,
    looks: { beam: (x) => ({ color: x.odd ? a : b, beam: 5, aim: "fan", intensity: 0.85, move: ["sweep", 0.5, 0.5] }), wash: (x) => ({ color: x.side < 0 ? a : b, intensity: 0.7 }), bar: { col: ["gradient", 0.5, a, b], intensity: 0.7 } },
    led: led({ mode: "wave", color: a, brightness: 0.6 }, { mode: "scan", color: b, brightness: 0.5 }) }) },
  { id: "chorus", tag: "Groove", make: ({ a, b, c }) => ({ name: "Chorus", color: a, fade: 0.3,
    looks: { beam: (x) => ({ color: x.odd ? W : a, beam: 4, aim: "fan", move: ["fan", 0.5, 1] }), spot: { color: b, beam: 12, aim: "crowd", move: ["circle", 0.5, 0.6] }, wash: { col: ["gradient", 1, a, b] }, bar: { color: a, dim: ["wave", 1] }, laser: { color: lz(c) === "#22c55e" ? b : c, move: ["sweep", 0.5, 0.6] } },
    led: led({ mode: "rainbow", color: a, brightness: 0.8 }, { mode: "bars", color: a, brightness: 0.8 }) }) },
  { id: "halves", tag: "Groove", make: ({ a, b }) => ({ name: "Left / right", color: b, fade: 0,
    looks: { beam: (x) => ({ color: x.side < 0 ? a : b, beam: 4, aim: "cross", dim: ["halves", 1], move: ["pendulum", 0.5, 0.6] }), wash: (x) => ({ color: x.side < 0 ? a : b, dim: ["halves", 1] }), bar: (x) => ({ color: x.side < 0 ? a : b, dim: ["halves", 1] }) },
    led: led({ mode: "scan", color: a, brightness: 0.8 }, { mode: "beat", color: b, brightness: 0.8 }) }) },
  { id: "pingpong", tag: "Groove", make: ({ a }) => ({ name: "Ping-pong", color: "#e5e7eb", fade: 0,
    looks: { beam: { color: W, beam: 3, aim: "crowd", dim: ["pingpong", 1], move: ["cross", 1, 0.5] }, spot: { color: a, beam: 10, aim: "stage", dim: ["pingpong", 1] }, bar: { color: W, dim: ["pingpong", 2] } },
    led: led({ mode: "scan", color: W, brightness: 1 }, { mode: "scan", color: a, brightness: 0.8 }) }) },
  { id: "ocean", tag: "Groove", make: () => ({ name: "Deep ocean", color: "#0ea5e9", fade: 2,
    looks: { movers: { beam: 6, aim: "fan", col: ["ocean", 0.5], move: ["wave", 0.5, 0.7] }, fill: { col: ["ocean", 0.5], dim: ["wave", 0.5] } },
    led: led({ mode: "wave", color: "#0284c7", brightness: 0.7 }, { mode: "solid", color: "#164e63", brightness: 0.5 }), fx: { haze: 0.9 } }) },
  { id: "matrix", tag: "Groove", make: () => ({ name: "Matrix", color: "#22c55e", fade: 0.5,
    looks: { beam: { color: "#4ade80", beam: 3, aim: "down", dim: ["random", 2], move: ["nod", 0.5, 0.3] }, bar: { color: "#22c55e", dim: ["stack", 1] }, wash: { color: "#14532d", intensity: 0.5 }, laser: { color: "#22c55e", move: ["wave", 0.5, 0.5] } },
    led: led({ mode: "bars", color: "#22c55e", brightness: 0.8 }, { mode: "scan", color: "#16a34a", brightness: 0.7 }) }) },
  { id: "halftime", tag: "Groove", make: ({ a, b }) => ({ name: "Half-time", color: a, fade: 0.5,
    looks: { beam: (x) => ({ color: x.odd ? a : W, beam: 5, aim: "crowd", dim: ["beat", 0.5], move: ["nod", 0.5, 0.6] }), wash: { color: b, dim: ["pulse", 0.5] }, bar: { color: a, dim: ["oddeven", 0.5] } },
    led: led({ mode: "pulse", color: a, brightness: 0.8 }, { mode: "beat", color: b, brightness: 0.7 }) }) },
  { id: "kaleido", tag: "Groove", make: () => ({ name: "Kaleidoscope", color: "#a78bfa", fade: 1,
    looks: { beam: { beam: 4, aim: "fan", col: ["rainbow", 0.5], move: ["figure8", 0.5, 0.8] }, spot: { beam: 12, aim: "crowd", col: ["rainbow", 0.25], move: ["circle", 0.5, 0.7] }, fill: { col: ["colorchase", 1] }, laser: { col: ["rainbow", 1], move: ["circle", 0.5, 0.6] } },
    led: led({ mode: "tunnel", color: "#a78bfa", brightness: 0.85 }, { mode: "rainbow", brightness: 0.7 }) }) },
  { id: "acid", tag: "Groove", make: () => ({ name: "Acid", color: "#a3e635", fade: 0,
    looks: { beam: (x) => ({ color: x.odd ? "#a3e635" : "#facc15", beam: 3, aim: "fan", move: ["random", 1, 0.7] }), bar: { color: "#a3e635", dim: ["stack", 2] }, wash: { color: "#365314", dim: ["sparkle", 1] }, laser: { color: "#a3e635", move: ["random", 1, 0.8] } },
    led: led({ mode: "checker", color: "#a3e635", brightness: 0.9 }, { mode: "beat", color: "#facc15", brightness: 0.9 }) }) },
  { id: "tunnel", tag: "Groove", make: ({ a, b }) => ({ name: "Tunnel", color: a, fade: 0.5,
    looks: { beam: { color: W, beam: 2, aim: "center", move: ["converge", 0.5, 0.7], dim: ["chase", 1] }, wash: { color: b, intensity: 0.4 }, bar: { color: a, intensity: 0.5, dim: ["wave", 2] } },
    led: led({ mode: "tunnel", color: a, brightness: 1 }, { mode: "scan", color: b, brightness: 0.8 }), fx: { haze: 0.95 } }) },
  { id: "pastel", tag: "Groove", make: () => ({ name: "Pastel dream", color: "#f9a8d4", fade: 2,
    looks: { movers: (x) => ({ color: x.odd ? "#f9a8d4" : "#99f6e4", beam: 8, aim: "fan", intensity: 0.8, move: ["wave", 0.25, 0.5] }), fill: { col: ["gradient", 0.25, "#f9a8d4", "#a5f3fc"], intensity: 0.8 } },
    led: led({ mode: "plasma", color: "#f9a8d4", brightness: 0.55 }, { mode: "solid", color: "#a5f3fc", brightness: 0.4 }) }) },
  { id: "highlight", tag: "Groove", make: ({ a, b }) => ({ name: "Highlight", color: a, fade: 1,
    looks: { beam: (x) => ({ color: x.odd ? a : b, beam: 4, aim: "fan", move: ["fan", 0.5, 0.7] }), spot: { color: W, beam: 12, aim: "stage" }, wash: { col: ["gradient", 0.5, a, b] }, bar: { color: a, dim: ["wave", 0.5] } },
    led: led({ mode: "rainbow", color: a, brightness: 0.7 }, { mode: "bars", color: a, brightness: 0.6 }) }) },

  // ---------------------------------------------------------------- Peak
  { id: "buildup", tag: "Peak", make: ({ b }) => ({ name: "Build up", color: "#e5e7eb", fade: 0.5,
    looks: { movers: { color: W, beam: 3, aim: "center", move: ["converge", 1, 0.9], dim: ["ramp", 1] }, bar: { color: W, dim: ["stack", 1] }, wash: { color: b, intensity: 0.5, dim: ["ramp", 1] } },
    led: led({ mode: "bars", color: W, brightness: 0.85 }, { mode: "scan", color: W, brightness: 0.8 }) }) },
  { id: "drop", tag: "Peak", make: ({ a, b, c }) => ({ name: "DROP", color: "#facc15", fade: 0,
    looks: { beam: { color: a, beam: 3, aim: "fan", move: ["ballyhoo", 1], col: ["twotone", 1, a, b], dim: ["beat", 1] }, spot: { color: W, beam: 10, aim: "crowd", move: ["snap", 1, 0.8] }, wash: { col: ["colorchase", 2], dim: ["beat", 1] }, bar: { color: W, strobe: 12 }, blind: { color: W, strobe: 12 }, laser: { color: lz(c), move: ["fan", 1, 0.8] } },
    led: led({ mode: "beat", color: W, brightness: 1 }, { mode: "beat", color: a, brightness: 1 }), fire: ["co2", "confetti"], fx: { haze: 0.75 } }) },
  { id: "laserstorm", tag: "Peak", make: () => ({ name: "Laser storm", color: "#22c55e", fade: 0, needs: "laser",
    looks: { laser: { color: "#22c55e", col: ["neon", 1], move: ["random", 1, 0.7] }, beam: { color: W, beam: 2, aim: "crowd", intensity: 0.45, move: ["cross", 0.5, 0.5] } },
    led: OFF, fx: { haze: 1 } }) },
  { id: "strobewall", tag: "Peak", make: () => ({ name: "Strobe wall", color: "#f8fafc", fade: 0,
    looks: { bar: { color: W, strobe: 16 }, blind: { color: W, strobe: 16 }, wash: { color: W, strobe: 10 }, beam: { color: W, beam: 3, aim: "crowd", dim: ["oddeven", 2] } },
    led: led({ mode: "checker", color: W, brightness: 1 }, { mode: "solid", color: W, brightness: 1 }) }) },
  { id: "inferno", tag: "Peak", make: () => ({ name: "Inferno", color: "#f97316", fade: 0.2,
    looks: { movers: (x) => ({ color: x.odd ? RED : "#ff6a00", beam: 5, aim: "fan", move: ["pendulum", 0.5, 0.8] }), fill: { col: ["fire", 1] }, laser: { color: RED, move: ["fan", 0.5, 0.6] } },
    led: led({ mode: "pulse", color: "#ea580c", brightness: 1 }, { mode: "bars", color: RED, brightness: 0.9 }), fire: ["flame"] }) },
  { id: "neon", tag: "Peak", make: () => ({ name: "Neon snap", color: "#ff2bd6", fade: 0,
    looks: { movers: { beam: 4, aim: "fan", col: ["neon", 1], dim: ["beat", 1], move: ["snap", 1] }, wash: { col: ["neon", 1] }, bar: { col: ["neon", 2], dim: ["oddeven", 2] } },
    led: led({ mode: "tunnel", color: "#ff2bd6", brightness: 0.95 }, { mode: "beat", color: "#00f0ff", brightness: 1 }) }) },
  { id: "rainbow", tag: "Peak", make: () => ({ name: "Rainbow wave", color: "#8b5cf6", fade: 1,
    looks: { beam: { beam: 4, aim: "fan", col: ["rainbow", 1], move: ["wave", 1, 0.8] }, spot: { beam: 12, aim: "crowd", col: ["rainbow", 0.5], move: ["figure8", 0.5, 0.5] }, fill: { col: ["rainbow", 1], dim: ["wave", 1] }, laser: { col: ["rainbow", 1], move: ["wave", 1, 0.5] } },
    led: { mode: "rainbow", brightness: 0.9 } }) },
  { id: "heartbeat", tag: "Peak", make: () => ({ name: "Heartbeat", color: RED, fade: 0.3,
    looks: { beam: { color: RED, beam: 3, aim: "center", dim: ["heartbeat", 1] }, wash: { color: "#b91c1c", dim: ["heartbeat", 1] }, bar: { color: RED, dim: ["heartbeat", 1] } },
    led: { mode: "beat", color: "#dc2626", brightness: 0.9 } }) },
  { id: "siren", tag: "Peak", make: () => ({ name: "Siren", color: "#3b82f6", fade: 0,
    looks: { beam: (x) => ({ color: x.odd ? RED : "#2563eb", beam: 4, aim: "cross", move: ["sweep", 2, 0.6] }), wash: { col: ["twotone", 2, RED, "#2563eb"] }, bar: (x) => ({ color: x.odd ? RED : "#2563eb", dim: ["oddeven", 2] }) },
    led: led({ mode: "pulse", color: RED, brightness: 0.9 }, { mode: "pulse", color: "#2563eb", brightness: 0.9 }) }) },
  { id: "thunder", tag: "Peak", make: () => ({ name: "Thunder", color: "#cbd5e1", fade: 0,
    looks: { movers: { color: "#f1f5f9", beam: 5, aim: "crowd", dim: ["lightning", 2], move: ["random", 1, 0.6] }, fill: { color: W, dim: ["lightning", 2] }, laser: { color: "#e0f2fe", dim: ["lightning", 2] } },
    led: led({ mode: "stars", color: W, brightness: 0.8 }, OFF), fx: { haze: 1 } }) },
  { id: "icestorm", tag: "Peak", make: () => ({ name: "Ice shards", color: "#67e8f9", fade: 0,
    looks: { beam: { beam: 2, aim: "fan", col: ["ice", 1], move: ["snap", 1, 0.9] }, spot: { color: W, beam: 8, aim: "crowd", dim: ["sparkle", 2] }, fill: { col: ["ice", 1], dim: ["sparkle", 1] }, laser: { color: "#67e8f9", move: ["fan", 1, 0.9] } },
    led: led({ mode: "checker", color: "#67e8f9", brightness: 0.9 }, { mode: "scan", color: W, brightness: 0.8 }), fire: ["co2"] }) },
  { id: "blinder", tag: "Peak", make: ({ a }) => ({ name: "Crowd blinder", color: "#fef9c3", fade: 0,
    looks: { all: { color: "#fff7e0", aim: "crowd", beam: 14, dim: ["beat", 1] }, blind: { color: "#ffd9a0", dim: ["beat", 1] } },
    led: led({ mode: "solid", color: W, brightness: 1 }, { mode: "beat", color: a, brightness: 1 }), fire: ["co2"] }) },
  { id: "hyper", tag: "Peak", make: ({ a, b }) => ({ name: "Hyper", color: "#f0abfc", fade: 0,
    looks: { beam: { beam: 3, aim: "fan", col: ["twotone", 4, a, b], move: ["ballyhoo", 2, 1] }, spot: { color: W, beam: 10, aim: "crowd", dim: ["random", 4] }, wash: { col: ["colorchase", 4] }, bar: { color: W, dim: ["chase", 4] }, laser: { col: ["neon", 2], move: ["random", 2, 1] } },
    led: led({ mode: "beat", color: a, brightness: 1 }, { mode: "checker", color: b, brightness: 1 }), fire: ["spark"] }) },
  { id: "fireline", tag: "Peak", make: () => ({ name: "Fire line", color: "#ea580c", fade: 0, needs: "flame",
    looks: { beam: { color: "#ff6a00", beam: 3, aim: "sky", move: ["fan", 1, 1] }, fill: { color: RED, strobe: 8 }, laser: { color: RED, move: ["sweep", 1, 0.8] } },
    led: led({ mode: "pulse", color: "#dc2626", brightness: 1 }, { mode: "solid", color: "#ea580c", brightness: 1 }), fire: ["flame"] }) },
  { id: "goldrush", tag: "Peak", make: () => ({ name: "Gold rush", color: GOLD, fade: 0.2,
    looks: { beam: (x) => ({ color: x.odd ? GOLD : W, beam: 4, aim: "fan", move: ["circle", 1, 0.8] }), spot: { color: GOLD, beam: 10, aim: "crowd", move: ["figure8", 0.5, 0.6] }, wash: { color: AMBER, dim: ["wave", 1] }, bar: { color: GOLD, dim: ["chase", 2] }, laser: { color: "#facc15", move: ["fan", 1, 0.8] } },
    led: led({ mode: "bars", color: GOLD, brightness: 1 }, { mode: "scan", color: W, brightness: 0.9 }), fire: ["confetti", "spark"] }) },

  // ---------------------------------------------------------------- Calm
  { id: "breakdown", tag: "Calm", make: () => ({ name: "Breakdown", color: UV, fade: 1.5,
    looks: { beam: { color: W, beam: 2, aim: "down", move: ["nod", 0.25, 0.4], intensity: 0.8 }, wash: { color: UV, intensity: 0.35 } },
    led: led({ mode: "stars", color: "#a5b4fc", brightness: 0.45 }, OFF), fx: { haze: 1 } }) },
  { id: "aurora", tag: "Calm", make: () => ({ name: "Aurora", color: "#34d399", fade: 3,
    looks: { movers: { beam: 6, aim: "fan", col: ["aurora", 0.5], move: ["spiral", 0.25, 0.6], intensity: 0.85 }, fill: { col: ["aurora", 0.5], dim: ["wave", 0.5], intensity: 0.85 } },
    led: led({ mode: "plasma", color: "#22c55e", brightness: 0.6 }, { mode: "wave", color: "#06b6d4", brightness: 0.5 }), fx: { haze: 0.85 } }) },
  { id: "ballad", tag: "Calm", make: () => ({ name: "Ballad", color: AMBER, fade: 3,
    looks: { spot: (x) => (x.middle ? { color: "#fff2d6", beam: 8, aim: "stage", intensity: 0.9 } : { color: WARM, beam: 10, aim: "stage", intensity: 0.45 }), beam: { color: WARM, beam: 2, aim: "crowd", intensity: 0.35, move: ["sweep", 0.25, 0.25] }, wash: { color: AMBER, intensity: 0.55 }, bar: { color: WARM, intensity: 0.3, dim: ["breathe", 0.5] } },
    led: led({ mode: "solid", color: "#78350f", brightness: 0.45 }, OFF), fire: ["spark"], fx: { haze: 0.75 } }) },
  { id: "starfield", tag: "Calm", make: ({ a }) => ({ name: "Starfield", color: "#c7d2fe", fade: 2,
    looks: { beam: { color: W, beam: 2, aim: "crowd", dim: ["sparkle", 1], intensity: 0.7 }, fill: { color: "#1e1b4b", dim: ["sparkle", 0.5], intensity: 0.6 } },
    led: led({ mode: "stars", color: "#c7d2fe", brightness: 0.6 }, { mode: "solid", color: a, brightness: 0.2 }), fx: { haze: 0.9 } }) },
  { id: "blacklight", tag: "Calm", make: () => ({ name: "Blacklight", color: "#7c3aed", fade: 1.5,
    looks: { all: { color: UV, intensity: 0.7, beam: 10, aim: "stage" }, beam: { color: "#8b5cf6", beam: 3, aim: "fan", intensity: 0.6, move: ["wave", 0.25, 0.5] } },
    led: led({ mode: "plasma", color: "#5b21b6", brightness: 0.5 }, { mode: "solid", color: UV, brightness: 0.5 }), fx: { haze: 0.9 } }) },
  { id: "slowburn", tag: "Calm", make: () => ({ name: "Slow burn", color: "#b91c1c", fade: 3,
    looks: { movers: { color: RED, beam: 6, aim: "fan", intensity: 0.8, dim: ["breathe", 0.5], move: ["pendulum", 0.25, 0.4] }, fill: { color: "#7f1d1d", dim: ["breathe", 0.5] } },
    led: led({ mode: "pulse", color: "#991b1b", brightness: 0.5 }, { mode: "solid", color: "#7f1d1d", brightness: 0.4 }), fx: { haze: 0.9 } }) },
  { id: "moonlight", tag: "Calm", make: () => ({ name: "Moonlight", color: "#60a5fa", fade: 3,
    looks: { spot: { color: "#a5c8ff", beam: 10, aim: "stage", intensity: 0.8, move: ["sweep", 0.25, 0.25] }, beam: { color: "#bfdbfe", beam: 3, aim: "crowd", intensity: 0.4, move: ["wave", 0.25, 0.3] }, wash: { color: "#1e3a8a", intensity: 0.6 }, bar: { color: "#1d4ed8", intensity: 0.4, dim: ["wave", 0.25] } },
    led: led({ mode: "stars", color: "#93c5fd", brightness: 0.55 }, { mode: "solid", color: "#1e3a8a", brightness: 0.4 }), fx: { haze: 0.7 } }) },
  { id: "candle", tag: "Calm", make: () => ({ name: "Candlelight", color: "#fbbf24", fade: 3,
    looks: { spot: { color: "#ffe0a8", beam: 10, aim: "stage", intensity: 0.7 }, fill: { color: "#f59e0b", intensity: 0.5, dim: ["sparkle", 0.25] } },
    led: led({ mode: "solid", color: "#451a03", brightness: 0.4 }, { mode: "pulse", color: "#b45309", brightness: 0.3 }), fx: { haze: 0.5 } }) },
  { id: "bluenote", tag: "Calm", make: () => ({ name: "Blue note", color: "#1d4ed8", fade: 2.5,
    looks: { spot: (x) => (x.middle ? { color: "#ffe9c2", beam: 7, aim: "stage" } : { color: "#3b82f6", beam: 9, aim: "stage", intensity: 0.4 }), wash: { color: "#1e3a8a", intensity: 0.7 }, bar: { color: AMBER, intensity: 0.35 }, beam: { color: "#60a5fa", beam: 3, aim: "crowd", intensity: 0.3 } },
    led: led({ mode: "wave", color: "#1e40af", brightness: 0.45 }, { mode: "solid", color: "#92400e", brightness: 0.35 }) }) },

  // ---------------------------------------------------------------- Scene
  { id: "solo", tag: "Scene", make: () => ({ name: "Solo spot", color: "#fff7e6", fade: 2,
    looks: { spot: (x) => (x.middle ? { color: "#fff7e6", beam: 7, aim: "stage" } : null), beam: (x) => (x.middle ? { color: "#fff7e6", beam: 5, aim: "stage" } : null), wash: { color: "#1e1b4b", intensity: 0.15 } },
    led: OFF }) },
  { id: "warm", tag: "Scene", make: () => ({ name: "Warm general", color: WARM, fade: 2,
    looks: { spot: { color: "#fff2d6", beam: 14, aim: "stage", intensity: 0.85 }, beam: { color: WARM, beam: 6, aim: "stage", intensity: 0.5 }, wash: { color: "#ffc078", intensity: 0.85 }, bar: { color: WARM, intensity: 0.45 } },
    led: led({ mode: "solid", color: "#7c2d12", brightness: 0.4 }, { mode: "solid", color: WARM, brightness: 0.35 }) }) },
  { id: "sunset", tag: "Scene", make: () => ({ name: "Sunset", color: "#fb923c", fade: 3,
    looks: { movers: { beam: 8, aim: "fan", col: ["sunset", 0.25], move: ["pendulum", 0.25, 0.4], intensity: 0.8 }, fill: { col: ["sunset", 0.25], intensity: 0.85 } },
    led: led({ mode: "wave", color: "#f97316", brightness: 0.65 }, { mode: "solid", color: "#db2777", brightness: 0.45 }) }) },
  { id: "romance", tag: "Scene", make: () => ({ name: "Romance", color: "#f472b6", fade: 2.5,
    looks: { spot: { color: "#ffe4e6", beam: 10, aim: "stage", intensity: 0.8 }, beam: (x) => ({ color: x.odd ? "#f472b6" : "#a855f7", beam: 4, aim: "crowd", intensity: 0.5, move: ["circle", 0.25, 0.3] }), wash: (x) => ({ color: x.side < 0 ? "#db2777" : "#7c3aed", intensity: 0.6 }), bar: { color: "#f472b6", intensity: 0.4, dim: ["breathe", 0.5] } },
    led: led({ mode: "plasma", color: "#db2777", brightness: 0.4 }, { mode: "solid", color: "#a855f7", brightness: 0.35 }) }) },
  { id: "storm", tag: "Scene", make: () => ({ name: "Storm", color: "#94a3b8", fade: 0.5,
    looks: { movers: { color: "#e0f2fe", beam: 6, aim: "crowd", dim: ["lightning", 1], move: ["random", 0.5, 0.4] }, wash: { color: "#334155", intensity: 0.5 }, bar: { color: W, dim: ["lightning", 1] } },
    led: led({ mode: "stars", color: "#e0f2fe", brightness: 0.5 }, OFF), fx: { haze: 0.9 } }) },
  { id: "presenter", tag: "Scene", make: ({ a }) => ({ name: "Presenter", color: "#f8fafc", fade: 1.5,
    looks: { spot: { color: "#fffaf0", beam: 14, aim: "stage", intensity: 0.95 }, wash: { color: "#fff7ed", intensity: 0.7 }, bar: { color: a, intensity: 0.5 }, beam: { color: a, beam: 6, aim: "back", intensity: 0.4 } },
    led: led({ mode: "solid", color: a, brightness: 0.5 }, { mode: "solid", color: W, brightness: 0.3 }), fx: { haze: 0.3 } }) },
  { id: "duet", tag: "Scene", make: ({ a, b }) => ({ name: "Duet", color: "#fde68a", fade: 2,
    looks: { spot: (x) => ({ color: x.side < 0 ? "#fff1d6" : "#e0e7ff", beam: 8, aim: "stage" }), beam: (x) => ({ color: x.side < 0 ? a : b, beam: 3, aim: "cross", intensity: 0.45 }), wash: { color: "#1e1b4b", intensity: 0.3 } },
    led: led({ mode: "wave", color: b, brightness: 0.35 }, OFF) }) },
  { id: "winner", tag: "Scene", make: () => ({ name: "Winner", color: GOLD, fade: 0.5,
    looks: { spot: { color: W, beam: 9, aim: "stage" }, beam: { color: GOLD, beam: 3, aim: "center", move: ["converge", 0.5, 0.6] }, fill: { color: AMBER, dim: ["chase", 1] }, laser: { color: "#facc15", move: ["fan", 0.5, 0.6] } },
    led: led({ mode: "bars", color: GOLD, brightness: 1 }, { mode: "beat", color: GOLD, brightness: 1 }), fire: ["confetti", "spark"] }) },
  { id: "celebration", tag: "Scene", make: ({ a }) => ({ name: "Celebration", color: "#fde047", fade: 0.3,
    looks: { beam: { color: GOLD, beam: 4, aim: "fan", col: ["twotone", 1, GOLD, W], move: ["circle", 0.5, 0.7] }, spot: { color: W, beam: 12, aim: "crowd", move: ["figure8", 0.5, 0.5] }, wash: (x) => ({ color: x.odd ? GOLD : a, dim: ["wave", 1] }), bar: { color: W, dim: ["chase", 1] }, laser: { color: "#facc15", move: ["fan", 0.5, 0.6] } },
    led: led({ mode: "beat", color: GOLD, brightness: 0.9 }, { mode: "scan", color: W, brightness: 0.8 }), fire: ["confetti", "spark", "co2"] }) },

  // ---------------------------------------------------------------- Finale
  { id: "finale", tag: "Finale", make: () => ({ name: "Finale", color: "#fde047", fade: 0,
    looks: { beam: (x) => ({ color: x.odd ? W : GOLD, beam: 3, aim: "fan", move: ["ballyhoo", 1] }), spot: { color: W, beam: 12, aim: "crowd", move: ["circle", 1, 0.8] }, wash: (x) => ({ color: x.odd ? GOLD : W, dim: ["beat", 1] }), bar: { color: W, strobe: 14 }, blind: { color: "#ffd9a0", dim: ["beat", 1] }, laser: { color: "#facc15", move: ["fan", 1, 1] } },
    led: led({ mode: "beat", color: GOLD, brightness: 1 }, { mode: "solid", color: W, brightness: 1 }), fire: ["co2", "confetti", "flame", "spark"] }) },
  { id: "bow", tag: "Finale", make: ({ a }) => ({ name: "Bow", color: "#fef3c7", fade: 2,
    looks: { spot: { color: W, beam: 14, aim: "stage", intensity: 0.9 }, wash: { color: "#fff1d6", intensity: 0.85 }, beam: { color: W, beam: 6, aim: "crowd", intensity: 0.5 }, bar: { color: WARM, intensity: 0.5 } },
    led: led({ mode: "solid", color: a, brightness: 0.35 }, OFF), fx: { haze: 0.6 } }) },
  { id: "fadeout", tag: "Finale", make: () => ({ name: "Fade out", color: "#3f3f46", fade: 4, looks: {}, led: OFF }) },

  // ---------------------------------------------------------------- genre looks (all on the beat)
  { id: "roller", tag: "Groove", make: ({ a, b }) => ({ name: "Roller", color: "#a3e635", fade: 0,
    looks: { beam: { beam: 3, aim: "fan", col: ["twotone", 2, a, b], move: ["sweep", 2, 0.7] }, bar: { color: W, dim: ["chase", 4] }, wash: { color: b, dim: ["beat", 2] }, laser: { color: lz(a), move: ["sweep", 2, 0.8] } },
    led: led({ mode: "scan", color: a, brightness: 0.95 }, { mode: "beat", color: b, brightness: 0.9 }) }) },
  { id: "amen", tag: "Peak", make: ({ a }) => ({ name: "Amen break", color: "#facc15", fade: 0,
    looks: { beam: { color: W, beam: 3, aim: "crowd", dim: ["random", 4], move: ["snap", 2, 0.8] }, bar: { color: W, dim: ["random", 4] }, wash: { color: a, dim: ["sparkle", 4] }, laser: { color: "#facc15", move: ["random", 2, 0.9] } },
    led: led({ mode: "checker", color: a, brightness: 1 }, { mode: "beat", color: W, brightness: 1 }) }) },
  { id: "kickpulse", tag: "Groove", make: () => ({ name: "Kick pulse", color: "#e5e7eb", fade: 0,
    looks: { beam: { color: W, beam: 2, aim: "down", dim: ["beat", 1] }, bar: { color: W, dim: ["stack", 1] }, wash: { color: RED, intensity: 0.4, dim: ["pulse", 1] } },
    led: led({ mode: "pulse", color: W, brightness: 0.7 }, { mode: "beat", color: RED, brightness: 0.8 }), fx: { haze: 0.95 } }) },
  { id: "hardkick", tag: "Peak", make: () => ({ name: "Hard kick", color: RED, fade: 0,
    looks: { beam: { color: RED, beam: 3, aim: "crowd", dim: ["beat", 1], move: ["nod", 1, 0.5] }, fill: { color: RED, dim: ["beat", 1] }, laser: { color: RED, move: ["fan", 1, 0.9] } },
    led: led({ mode: "beat", color: "#dc2626", brightness: 1 }, { mode: "pulse", color: W, brightness: 0.9 }), fire: ["flame"] }) },
  { id: "reverse", tag: "Peak", make: ({ a }) => ({ name: "Reverse bass", color: "#f97316", fade: 0,
    looks: { beam: { color: "#ff6a00", beam: 3, aim: "fan", dim: ["ramp", 2], move: ["ballyhoo", 2, 0.9] }, bar: { color: W, strobe: 14 }, wash: { color: a, dim: ["ramp", 2] }, laser: { color: RED, move: ["random", 2, 0.9] } },
    led: led({ mode: "bars", color: "#f97316", brightness: 1 }, { mode: "beat", color: RED, brightness: 1 }), fire: ["co2"] }) },
  { id: "gate", tag: "Groove", make: () => ({ name: "Trance gate", color: "#818cf8", fade: 0,
    looks: { beam: (x) => ({ color: x.odd ? "#60a5fa" : "#a78bfa", beam: 3, aim: "fan", dim: ["oddeven", 4], move: ["wave", 0.5, 0.8] }), fill: { col: ["gradient", 1, "#3b82f6", "#a855f7"], dim: ["halves", 2] }, laser: { color: "#22d3ee", move: ["sweep", 0.5, 0.8] } },
    led: led({ mode: "wave", color: "#6366f1", brightness: 0.9 }, { mode: "scan", color: "#22d3ee", brightness: 0.8 }) }) },
  { id: "uplift", tag: "Peak", make: () => ({ name: "Uplift", color: "#e0e7ff", fade: 0.5,
    looks: { beam: { color: W, beam: 3, aim: "sky", move: ["fan", 0.5, 1] }, spot: { color: "#c7d2fe", beam: 10, aim: "crowd", move: ["circle", 0.5, 0.7] }, fill: { col: ["ice", 0.5] }, laser: { color: "#22d3ee", move: ["fan", 0.5, 1] } },
    led: led({ mode: "rainbow", brightness: 0.9 }, { mode: "solid", color: W, brightness: 0.9 }), fire: ["co2", "confetti"] }) },
  { id: "housegroove", tag: "Groove", make: () => ({ name: "House groove", color: "#f472b6", fade: 0.5,
    looks: { movers: { beam: 8, aim: "crowd", col: ["twotone", 0.5, "#f472b6", GOLD], move: ["circle", 0.5, 0.6] }, wash: { color: "#f59e0b", dim: ["wave", 1] }, bar: { color: "#f472b6", dim: ["chase", 1] } },
    led: led({ mode: "wave", color: "#f472b6", brightness: 0.8 }, { mode: "pulse", color: GOLD, brightness: 0.7 }) }) },
  { id: "wobble", tag: "Groove", make: () => ({ name: "Wobble", color: "#22c55e", fade: 0,
    looks: { beam: (x) => ({ color: x.odd ? "#22c55e" : "#a855f7", beam: 4, aim: "crowd", dim: ["pulse", 2], move: ["nod", 2, 0.6] }), wash: { col: ["twotone", 1, "#22c55e", "#7c3aed"] }, bar: { color: "#22c55e", dim: ["pulse", 2] } },
    led: led({ mode: "pulse", color: "#22c55e", brightness: 0.9 }, { mode: "checker", color: "#a855f7", brightness: 0.9 }) }) },
  { id: "bassdrop", tag: "Peak", make: () => ({ name: "Bass drop", color: "#a855f7", fade: 0,
    looks: { beam: { color: W, beam: 2, aim: "fan", dim: ["random", 4], move: ["random", 2, 1] }, bar: { color: W, strobe: 16 }, wash: { color: "#7c3aed", dim: ["beat", 2] }, laser: { color: "#22c55e", move: ["random", 2, 1] } },
    led: led({ mode: "checker", color: "#a855f7", brightness: 1 }, { mode: "beat", color: "#22c55e", brightness: 1 }), fire: ["co2", "flame"] }) },
  // ---------------------------------------------------------------- Tech house
  { id: "shuffle", tag: "Groove", make: ({ a }) => ({ name: "Shuffle", color: "#fb923c", fade: 0,
    looks: { beam: (x) => ({ color: x.odd ? "#fb923c" : W, beam: 4, aim: "crowd", dim: ["oddeven", 2], move: ["pendulum", 1, 0.5] }), wash: { color: a, intensity: 0.5, dim: ["pingpong", 1] }, bar: { color: "#fb923c", dim: ["chase", 2] } },
    led: led({ mode: "bars", color: "#fb923c", brightness: 0.8 }, { mode: "beat", color: W, brightness: 0.7 }) }) },
  { id: "jackin", tag: "Groove", make: ({ b }) => ({ name: "Jackin'", color: "#facc15", fade: 0,
    looks: { movers: { color: "#facc15", beam: 6, aim: "stage", dim: ["beat", 1], move: ["nod", 1, 0.4] }, wash: { col: ["twotone", 1, "#facc15", b] }, bar: { color: W, dim: ["beat", 1] } },
    led: led({ mode: "checker", color: "#facc15", brightness: 0.8 }, { mode: "pulse", color: b, brightness: 0.8 }) }) },
  { id: "bassline", tag: "Peak", make: () => ({ name: "Rolling bassline", color: "#22d3ee", fade: 0,
    looks: { beam: { color: "#22d3ee", beam: 3, aim: "fan", dim: ["wave", 2], move: ["wave", 1, 0.8] }, spot: { color: W, beam: 8, aim: "center" }, fill: { color: "#0e7490", dim: ["beat", 1] }, laser: { color: "#22d3ee", move: ["wave", 1, 0.8] } },
    led: led({ mode: "wave", color: "#22d3ee", brightness: 0.95 }, { mode: "scan", color: W, brightness: 0.8 }) }) },
  // ---------------------------------------------------------------- Melodic techno
  { id: "dreamscape", tag: "Groove", make: ({ a }) => ({ name: "Dreamscape", color: "#a78bfa", fade: 3,
    looks: { beam: { color: "#c4b5fd", beam: 2, aim: "sky", move: ["sweep", 0.25, 0.6] }, wash: { col: ["aurora", 0.25] }, bar: { color: a, intensity: 0.4, dim: ["breathe", 0.25] }, laser: { color: "#a78bfa", move: ["sweep", 0.25, 0.7] } },
    led: led({ mode: "plasma", color: "#7c3aed", brightness: 0.7 }, { mode: "wave", color: "#c4b5fd", brightness: 0.6 }), fx: { haze: 1 } }) },
  { id: "eclipse", tag: "Calm", make: () => ({ name: "Eclipse", color: "#f8fafc", fade: 2,
    looks: { beam: (x) => (x.middle ? { color: W, beam: 2, aim: "down" } : { color: "#1e1b4b", intensity: 0.3, beam: 2, aim: "back" }), wash: { color: "#1e1b4b", intensity: 0.3 } },
    led: led({ mode: "tunnel", color: "#e2e8f0", brightness: 0.5 }, { mode: "off", color: "#000000", brightness: 0 }), fx: { haze: 1 } }) },
  // ---------------------------------------------------------------- Psytrance
  { id: "fractal", tag: "Groove", make: () => ({ name: "Fractal", color: "#e879f9", fade: 0,
    looks: { beam: { beam: 3, aim: "fan", col: ["colorchase", 2], move: ["spiral", 1, 0.8] }, wash: { col: ["neon", 1] }, bar: { col: ["colorchase", 2] }, laser: { color: "#e879f9", move: ["spiral", 1, 0.9] } },
    led: led({ mode: "tunnel", color: "#e879f9", brightness: 1 }, { mode: "rainbow", color: "#e879f9", brightness: 0.9 }) }) },
  { id: "psyrush", tag: "Peak", make: () => ({ name: "Psy rush", color: "#84cc16", fade: 0,
    looks: { beam: (x) => ({ color: x.odd ? "#84cc16" : "#e879f9", beam: 2, aim: "crowd", dim: ["random", 4], move: ["figure8", 2, 0.9] }), fill: { col: ["neon", 2], dim: ["sparkle", 4] }, laser: { color: "#84cc16", move: ["random", 2, 1] } },
    led: led({ mode: "checker", color: "#84cc16", brightness: 1 }, { mode: "beat", color: "#e879f9", brightness: 1 }) }) },
  // ---------------------------------------------------------------- Hard techno
  { id: "industrial", tag: "Groove", make: () => ({ name: "Industrial", color: "#f87171", fade: 0,
    looks: { beam: { color: W, beam: 2, aim: "cross", dim: ["beat", 1], move: ["snap", 1, 0.6] }, wash: { color: "#7f1d1d", dim: ["heartbeat", 1] }, bar: { color: RED, dim: ["stack", 1] } },
    led: led({ mode: "scan", color: "#f87171", brightness: 0.8 }, { mode: "beat", color: W, brightness: 0.9 }), fx: { haze: 1 } }) },
  { id: "rave", tag: "Peak", make: () => ({ name: "Warehouse rave", color: W, fade: 0,
    looks: { beam: { color: W, beam: 2, aim: "crowd", strobe: 10, move: ["random", 2, 0.9] }, fill: { color: W, strobe: 12 }, blind: { color: W, intensity: 1, strobe: 8 }, laser: { color: RED, move: ["random", 2, 1] } },
    led: led({ mode: "beat", color: W, brightness: 1 }, { mode: "checker", color: RED, brightness: 1 }) }) },
  // ---------------------------------------------------------------- Afro house
  { id: "tribal", tag: "Groove", make: () => ({ name: "Tribal", color: "#f59e0b", fade: 1,
    looks: { movers: (x) => ({ color: x.odd ? "#f59e0b" : "#b45309", beam: 10, aim: "stage", move: ["circle", 0.5, 0.5], dim: ["pingpong", 1] }), wash: { col: ["sunset", 0.5] }, bar: { color: GOLD, dim: ["wave", 1] } },
    led: led({ mode: "plasma", color: "#f59e0b", brightness: 0.8 }, { mode: "pulse", color: GOLD, brightness: 0.8 }) }) },
  // ---------------------------------------------------------------- Liquid drum & bass
  { id: "liquidflow", tag: "Groove", make: () => ({ name: "Liquid flow", color: "#38bdf8", fade: 1.5,
    looks: { beam: { beam: 4, aim: "fan", col: ["ocean", 1], move: ["wave", 1, 0.7] }, wash: { col: ["ocean", 0.5] }, bar: { color: "#38bdf8", dim: ["wave", 2] }, laser: { color: "#38bdf8", move: ["wave", 1, 0.7] } },
    led: led({ mode: "wave", color: "#0ea5e9", brightness: 0.85 }, { mode: "stars", color: "#e0f2fe", brightness: 0.8 }) }) },
];

/** Genre packs: the tempo and ten patterns for keys 1…0. */
export interface Genre {
  id: string;
  name: string;
  bpm: number;
  show: string[];
}

// prettier-ignore
export const GENRES: Genre[] = [
  { id: "dnb", name: "Drum & bass", bpm: 174, show: ["walkin", "search", "roller", "amen", "buildup", "drop", "laserstorm", "strobewall", "matrix", "fadeout"] },
  { id: "techno", name: "Techno", bpm: 132, show: ["silhouette", "kickpulse", "tunnel", "matrix", "acid", "strobewall", "thunder", "heartbeat", "breakdown", "fadeout"] },
  { id: "house", name: "House", bpm: 124, show: ["sunset", "housegroove", "verse", "pastel", "halves", "buildup", "goldrush", "celebration", "aurora", "fadeout"] },
  { id: "trance", name: "Trance", bpm: 138, show: ["search", "gate", "ocean", "kaleido", "buildup", "uplift", "laserstorm", "starfield", "aurora", "finale"] },
  { id: "hardstyle", name: "Hardstyle", bpm: 150, show: ["slowburn", "hardkick", "reverse", "buildup", "fireline", "strobewall", "siren", "hyper", "inferno", "finale"] },
  { id: "dubstep", name: "Dubstep / bass", bpm: 140, show: ["walkin", "wobble", "matrix", "buildup", "bassdrop", "neon", "laserstorm", "thunder", "breakdown", "fadeout"] },
  { id: "edm", name: "EDM / big room", bpm: 128, show: ["walkin", "pin", "verse", "buildup", "drop", "chorus", "rainbow", "laserstorm", "finale", "bow"] },
  { id: "hiphop", name: "Hip-hop", bpm: 92, show: ["walkin", "halftime", "goldrush", "halves", "buildup", "siren", "slowburn", "drop", "fireline", "finale"] },
  { id: "rock", name: "Rock", bpm: 120, show: ["silhouette", "verse", "siren", "blinder", "inferno", "heartbeat", "ballad", "thunder", "fireline", "bow"] },
  { id: "pop", name: "Pop", bpm: 118, show: ["opening", "pastel", "chorus", "kaleido", "buildup", "romance", "rainbow", "goldrush", "finale", "bow"] },
  { id: "acoustic", name: "Acoustic / ballad", bpm: 80, show: ["preshow", "warm", "candle", "solo", "duet", "sunset", "romance", "moonlight", "bow", "fadeout"] },
  { id: "party", name: "Party / dance", bpm: 126, show: ["walkin", "warm", "halves", "chorus", "rainbow", "buildup", "celebration", "goldrush", "finale", "bow"] },
  { id: "folk", name: "Folk / village", bpm: 110, show: ["preshow", "sunset", "warm", "candle", "halves", "celebration", "duet", "romance", "bow", "fadeout"] },
  { id: "techhouse", name: "Tech house", bpm: 126, show: ["silhouette", "shuffle", "jackin", "housegroove", "halves", "buildup", "bassline", "drop", "goldrush", "fadeout"] },
  { id: "melodic", name: "Melodic techno", bpm: 122, show: ["search", "dreamscape", "ocean", "tunnel", "eclipse", "buildup", "uplift", "aurora", "starfield", "fadeout"] },
  { id: "psytrance", name: "Psytrance", bpm: 145, show: ["search", "fractal", "acid", "kaleido", "buildup", "psyrush", "laserstorm", "neon", "rainbow", "finale"] },
  { id: "hardtechno", name: "Hard techno", bpm: 155, show: ["silhouette", "kickpulse", "industrial", "strobewall", "matrix", "thunder", "rave", "hyper", "breakdown", "fadeout"] },
  { id: "afrohouse", name: "Afro house", bpm: 120, show: ["sunset", "tribal", "housegroove", "warm", "pastel", "buildup", "goldrush", "celebration", "aurora", "fadeout"] },
  { id: "liquid", name: "Liquid drum & bass", bpm: 174, show: ["walkin", "liquidflow", "ocean", "roller", "buildup", "uplift", "aurora", "starfield", "drop", "fadeout"] },
  { id: "theatre", name: "Theatre / gala", bpm: 100, show: ["preshow", "opening", "warm", "solo", "moonlight", "sunset", "storm", "duet", "bow", "fadeout"] },
];

const BY_ID = new Map(PATTERNS.map((p) => [p.id, p]));

/** Used to fill a show up to ten cues when a venue's pick needs gear the rig does not have. */

/** Turns patterns into cues for a rig: role of every light, then every role's look. */
function cueMaker(objs: StageObject[]) {
  const decks = objs.filter((o) => o.type === "stage");
  const front = decks.length ? Math.max(...decks.map((o) => o.y + o.d / 2)) : 3;
  const back = decks.length ? Math.min(...decks.map((o) => o.y - o.d / 2)) : -3;
  const top = decks.length ? Math.max(...decks.map((o) => o.z + o.h)) : 1;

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
      case "sky":
        return aimAt(o, o.x * 1.6, front + 6, 40);
      case "back":
        return aimAt(o, o.x * 0.8, back - 2, top + 2);
    }
  };

  const lookFor = (looks: Looks, o: StageObject, r: Role): Look | null => {
    const pick =
      r === "blind"
        ? looks.blind
        : looks[r] !== undefined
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

  const fits = (s: CueSpec) => !s.needs || has(s.needs);

  const make = (s: CueSpec, key: string | null): Cue => {
    const lights: Cue["lights"] = {};
    const leds: Cue["leds"] = {};
    for (const o of objs) {
      const r = roles.get(o.id);
      if (r && o.light) lights[o.id] = lightState(o, r, lookFor(s.looks, o, r));
      if (o.led) leds[o.id] = { ...o.led, ...(typeof s.led === "function" ? s.led(o) : (s.led ?? {})) };
    }
    return {
      id: uid(),
      name: s.name,
      key,
      color: s.color,
      fade: s.fade,
      lights,
      leds,
      fx: { ...BASE_FX, ...s.fx },
      fire: objs.filter((o) => o.sfx && s.fire?.includes(o.sfx.kind)).map((o) => o.id),
    };
  };
  return { fits, make };
}


/** One pattern as a cue for the current rig, or null when the rig lacks the gear it needs. */
export function patternCue(objs: StageObject[], id: string, pal: ShowPalette, key: string | null): Cue | null {
  const p = BY_ID.get(id);
  if (!p) return null;
  const { fits, make } = cueMaker(objs);
  const s = p.make(pal);
  return fits(s) ? make(s, key) : null;
}

/** Every ready-made look with its name and card colour in the rig's palette. */
export function lookList(pal: ShowPalette): { id: string; name: string; color: string; tag: PatternTag }[] {
  return PATTERNS.map((p) => {
    const s = p.make(pal);
    return { id: p.id, name: s.name, color: s.color, tag: p.tag };
  });
}

/** Display name of a pattern (palette independent). */
export function patternName(id: string): string {
  return BY_ID.get(id)?.make({ a: W, b: W, c: W }).name ?? id;
}

/** Small stable hash of a string to 0…1 (the same stage always gets the same pick). */
function hash01(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * The 30 cues a stage comes with. The genre's own ten (in show order) go on keys 1…0, the next
 * ten on ⇧1…⇧0 and the last ten wait in the cue library without a key (drag one onto a key).
 * The extra twenty follow the genre's taste (the moods of its own ten) with a per-stage twist,
 * so two stages of the same genre still get a different set.
 */
export function stageCues(objs: StageObject[], genre: string, pal: ShowPalette, stageId: string): Cue[] {
  const g = GENRES.find((x) => x.id === genre) ?? GENRES[0];
  const { fits, make } = cueMaker(objs);
  const picked: { spec: CueSpec; tag: PatternTag }[] = [];
  const take = (p: Pattern) => {
    if (picked.length >= 30) return;
    const spec = p.make(pal);
    if (fits(spec) && !picked.some((x) => x.spec.name === spec.name)) picked.push({ spec, tag: p.tag });
  };
  for (const id of g.show) {
    const p = BY_ID.get(id);
    if (p) take(p);
  }
  const taste = new Map<PatternTag, number>();
  for (const id of g.show) {
    const t = BY_ID.get(id)?.tag;
    if (t) taste.set(t, (taste.get(t) ?? 0) + 1);
  }
  const rest = PATTERNS.filter((p) => !g.show.includes(p.id))
    .map((p) => ({ p, score: (taste.get(p.tag) ?? 0) + 0.6 + hash01(`${stageId}:${p.id}`) * 2.4 }))
    .sort((x, y) => y.score - x.score);
  for (const { p } of rest) take(p);
  return picked.map(({ spec, tag }, i) => ({ ...make(spec, i < 20 ? CUE_KEYS[i] : null), tag }));
}
