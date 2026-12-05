import type { ColorFx, DimmerFx, LedMode, Movement, SfxKind } from "./types";

/** Light groups available in the editor and on the console. */
export const GROUPS = ["A", "B", "C", "D", "E", "F"];
/** Effect machine groups. */
export const SFX_GROUPS = ["1", "2", "3", "4", "5"];

/** Cue keys in order: 1…9, 0 for the ten main cues, then ⇧1…⇧0 for extra ones. */
const DIGITS = "1234567890".split("").map((d) => `Digit${d}`);
export const CUE_KEYS = [...DIGITS, ...DIGITS.map((k) => `Shift+${k}`)];

/** First free cue key for a new cue: 1…0, then ⇧1…⇧0. */
export function freeCueKey(used: Iterable<string | null>): string | null {
  const taken = new Set(used);
  return CUE_KEYS.find((k) => !taken.has(k)) ?? null;
}

export const LED_MODES: { id: LedMode; label: string }[] = [
  { id: "wave", label: "Wave" },
  { id: "rainbow", label: "Rainbow" },
  { id: "pulse", label: "Pulse" },
  { id: "checker", label: "Checker" },
  { id: "plasma", label: "Plasma" },
  { id: "tunnel", label: "Tunnel" },
  { id: "scan", label: "Scan" },
  { id: "bars", label: "EQ bars" },
  { id: "beat", label: "Beat" },
  { id: "stars", label: "Stars" },
  { id: "solid", label: "Solid" },
  { id: "off", label: "Off" },
];

export const MOVEMENTS: { id: Movement; label: string }[] = [
  { id: "none", label: "None" },
  { id: "sweep", label: "Sweep" },
  { id: "circle", label: "Circle" },
  { id: "fan", label: "Fan" },
  { id: "ballyhoo", label: "Ballyhoo" },
  { id: "wave", label: "Wave" },
  { id: "figure8", label: "Figure 8" },
  { id: "cross", label: "Cross" },
  { id: "random", label: "Random" },
  { id: "nod", label: "Nod" },
  { id: "spiral", label: "Spiral" },
  { id: "snap", label: "Snap" },
  { id: "converge", label: "Converge" },
  { id: "pendulum", label: "Pendulum" },
];

export const DIMMER_FX: { id: DimmerFx; label: string }[] = [
  { id: "none", label: "None" },
  { id: "pulse", label: "Pulse" },
  { id: "wave", label: "Wave" },
  { id: "breathe", label: "Breathe" },
  { id: "sparkle", label: "Sparkle" },
  { id: "oddeven", label: "Odd/even" },
  { id: "lightning", label: "Lightning" },
  { id: "beat", label: "Beat hit" },
  { id: "ramp", label: "Ramp" },
  { id: "heartbeat", label: "Heartbeat" },
  { id: "random", label: "Random" },
  { id: "pingpong", label: "Ping-pong" },
  { id: "halves", label: "Halves" },
  { id: "stack", label: "Stack" },
];

export const COLOR_FX: { id: ColorFx; label: string }[] = [
  { id: "none", label: "None" },
  { id: "colorchase", label: "Color chase" },
  { id: "twotone", label: "Two-tone" },
  { id: "fire", label: "Fire" },
  { id: "ocean", label: "Ocean" },
  { id: "gradient", label: "Gradient" },
  { id: "beatcolor", label: "Beat color" },
  { id: "sunset", label: "Sunset" },
  { id: "ice", label: "Ice" },
  { id: "neon", label: "Neon" },
  { id: "aurora", label: "Aurora" },
];

/** Musical FX rates relative to the tempo. */
export const FX_RATES: { id: number; label: string }[] = [
  { id: 0.25, label: "¼×" },
  { id: 0.5, label: "½×" },
  { id: 1, label: "1×" },
  { id: 2, label: "2×" },
  { id: 4, label: "4×" },
];

/** Display metadata for effect machine kinds. */
export const SFX_META: { kind: SfxKind; label: string; color: string }[] = [
  { kind: "confetti", label: "Confetti", color: "#4ade80" },
  { kind: "co2", label: "CO2", color: "#7dd3fc" },
  { kind: "spark", label: "Sparks", color: "#fbbf24" },
  { kind: "flame", label: "Flame", color: "#f97316" },
  { kind: "waterfall", label: "Spark rain", color: "#fde68a" },
  { kind: "streamer", label: "Streamers", color: "#f472b6" },
  { kind: "pyro", label: "Pyro", color: "#fb923c" },
  { kind: "bubble", label: "Bubbles", color: "#bae6fd" },
  { kind: "snow", label: "Snow", color: "#e2e8f0" },
  { kind: "fog", label: "Fog", color: "#a5b4fc" },
];

