import type { Effects } from "@/lib/types";

/** Looks, colors and the order the landing rig plays them in (shared by the hero and the demo). */
export type Look = { id: string; name: string; key: string; fx: Partial<Effects> };

export const LOOKS: Look[] = [
  { id: "twin", name: "Twin wash", key: "1", fx: { colorFx: "twotone", movement: "pendulum" } },
  { id: "gradient", name: "Gradient sweep", key: "2", fx: { colorFx: "gradient", dimmerFx: "wave", movement: "fan" } },
  { id: "hit", name: "Beat hit", key: "3", fx: { dimmerFx: "beat", movement: "nod" } },
  { id: "pingpong", name: "Ping-pong", key: "4", fx: { dimmerFx: "pingpong", movement: "converge" } },
  { id: "neon", name: "Neon snap", key: "5", fx: { colorFx: "neon", dimmerFx: "beat", movement: "snap" } },
  { id: "aurora", name: "Aurora", key: "6", fx: { colorFx: "aurora", dimmerFx: "breathe", movement: "spiral" } },
];

export const SWATCHES: { c: string; name: string }[] = [
  { c: "#e879f9", name: "Magenta" },
  { c: "#22d3ee", name: "Cyan" },
  { c: "#a78bfa", name: "Violet" },
  { c: "#eef2ff", name: "Open white" },
  { c: "#3b82f6", name: "Blue" },
];

/** Automatic show: one look and color per 8 beats, CO2 on every other change. */
export const PROGRAM: { look: number; color: number; co2?: boolean }[] = [
  { look: 0, color: 0 },
  { look: 1, color: 2 },
  { look: 2, color: 3, co2: true },
  { look: 3, color: 1 },
  { look: 4, color: 0, co2: true },
  { look: 5, color: 4 },
];
