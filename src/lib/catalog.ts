import type { ItemType, LightKind, SfxKind, StageObject } from "./types";

export type Category = "stage" | "truss" | "audio" | "video" | "lighting" | "effects";

export const CATEGORIES: { id: Category; label: string; color: string }[] = [
  { id: "stage", label: "Stage", color: "#38bdf8" },
  { id: "truss", label: "Truss", color: "#d4d4d8" },
  { id: "audio", label: "Audio", color: "#34d399" },
  { id: "video", label: "Video", color: "#a78bfa" },
  { id: "lighting", label: "Lighting", color: "#e879f9" },
  { id: "effects", label: "Effects", color: "#fbbf24" },
];

export interface CatalogItem {
  type: ItemType;
  label: string;
  category: Category;
  hint: string;
  defaults: Omit<StageObject, "id" | "x" | "y" | "z">;
  defaultZ: number;
}

function light(kind: LightKind, color: string, beam: number) {
  return { kind, on: true, color, intensity: 1, pan: 0, tilt: 0, beam, group: "A", strobe: 0 };
}

function sfx(kind: SfxKind, color: string, duration: number, power = 0.8) {
  return { kind, on: false, color, duration, power, angle: 0, group: "1" };
}

const box = (type: ItemType, name: string, w: number, d: number, h: number, color: string) => ({ type, name, w, d, h, rot: 0, yaw: 0, color });

export const CATALOG: CatalogItem[] = [
  { type: "stage", label: "Stage deck", category: "stage", hint: "Modular stage platform", defaultZ: 0, defaults: box("stage", "Stage", 4, 4, 1.2, "#2b2b35") },
  { type: "riser", label: "Riser", category: "stage", hint: "Platform for drums or band", defaultZ: 1.2, defaults: box("riser", "Riser", 2, 2, 0.4, "#3a3a46") },
  { type: "booth", label: "DJ booth", category: "stage", hint: "DJ / mixing desk table", defaultZ: 1.2, defaults: box("booth", "DJ booth", 2.2, 0.8, 1.05, "#17171d") },
  { type: "truss", label: "Truss (horizontal)", category: "truss", hint: "Lighting bridge for fixtures", defaultZ: 7, defaults: box("truss", "Truss", 6, 0.3, 0.3, "#c3c8d2") },
  { type: "truss-tower", label: "Truss tower", category: "truss", hint: "Vertical support tower", defaultZ: 0, defaults: box("truss-tower", "Tower", 0.3, 0.3, 7, "#c3c8d2") },
  { type: "speaker", label: "Speaker", category: "audio", hint: "Cabinet / stage monitor", defaultZ: 1.2, defaults: box("speaker", "Speaker", 0.6, 0.5, 0.9, "#18181c") },
  { type: "line-array", label: "Line array", category: "audio", hint: "Flown PA system", defaultZ: 4, defaults: box("line-array", "Line array", 1.2, 0.6, 2.8, "#18181c") },
  { type: "sub", label: "Subwoofer", category: "audio", hint: "Ground-stacked sub", defaultZ: 0, defaults: box("sub", "Subwoofer", 1.2, 0.9, 0.6, "#141417") },
  {
    type: "ledwall",
    label: "LED wall",
    category: "video",
    hint: "Animated video wall",
    defaultZ: 1.5,
    defaults: { ...box("ledwall", "LED wall", 6, 0.2, 3.5, "#0c0c10"), led: { mode: "wave", color: "#3b82f6", brightness: 0.85 } },
  },
  {
    type: "moving-head",
    label: "Moving head",
    category: "lighting",
    hint: "Pan/tilt moving fixture",
    defaultZ: 6.4,
    defaults: { ...box("moving-head", "Moving head", 0.4, 0.4, 0.55, "#22222a"), light: light("moving", "#7dd3fc", 10) },
  },
  {
    type: "spot",
    label: "Profile spot",
    category: "lighting",
    hint: "Narrow profile fixture",
    defaultZ: 6.5,
    defaults: { ...box("spot", "Spot", 0.3, 0.6, 0.6, "#26262e"), light: light("spot", "#fff4d6", 7) },
  },
  {
    type: "wash",
    label: "Wash",
    category: "lighting",
    hint: "Wide, soft light",
    defaultZ: 6.5,
    defaults: { ...box("wash", "Wash", 0.45, 0.4, 0.45, "#22222a"), light: light("wash", "#a855f7", 34) },
  },
  {
    type: "par",
    label: "LED PAR",
    category: "lighting",
    hint: "Colored LED PAR can",
    defaultZ: 6.6,
    defaults: { ...box("par", "LED PAR", 0.3, 0.3, 0.32, "#1d1d24"), light: light("par", "#f43f5e", 24) },
  },
  {
    type: "ledbar",
    label: "LED bar",
    category: "lighting",
    hint: "Pixel-mapped LED batten",
    defaultZ: 1.25,
    defaults: { ...box("ledbar", "LED bar", 1, 0.12, 0.1, "#1d1d24"), light: { ...light("bar", "#22d3ee", 14), tilt: 0, pan: 180 } },
  },
  {
    type: "confetti",
    label: "Confetti cannon",
    category: "effects",
    hint: "Fires a burst of confetti",
    defaultZ: 1.2,
    defaults: { ...box("confetti", "Confetti cannon", 0.3, 0.3, 0.5, "#2a2a33"), sfx: sfx("confetti", "multi", 1.2, 0.85) },
  },
  {
    type: "co2",
    label: "CO2 jet",
    category: "effects",
    hint: "Cold CO2 blast upwards",
    defaultZ: 1.2,
    defaults: { ...box("co2", "CO2 jet", 0.3, 0.3, 0.35, "#30303a"), sfx: sfx("co2", "#e5f3ff", 1.6, 0.9) },
  },
  {
    type: "fog",
    label: "Fog machine",
    category: "effects",
    hint: "Low fog / smoke",
    defaultZ: 1.2,
    defaults: { ...box("fog", "Fog machine", 0.5, 0.35, 0.3, "#24242c"), sfx: sfx("fog", "#c8cbe0", 4, 0.7) },
  },
  {
    type: "spark",
    label: "Spark machine",
    category: "effects",
    hint: "Cold spark fountain",
    defaultZ: 1.2,
    defaults: { ...box("spark", "Spark machine", 0.35, 0.35, 0.3, "#2a2a30"), sfx: sfx("spark", "#ffc46b", 3, 0.75) },
  },
  {
    type: "flame",
    label: "Flame projector",
    category: "effects",
    hint: "Flame burst",
    defaultZ: 1.2,
    defaults: { ...box("flame", "Flame projector", 0.35, 0.35, 0.3, "#2c2622"), sfx: sfx("flame", "#ff8a1f", 0.9, 0.85) },
  },
];

export const CATALOG_BY_TYPE = Object.fromEntries(CATALOG.map((c) => [c.type, c])) as Record<ItemType, CatalogItem>;

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function createObject(type: ItemType, x: number, y: number, z?: number): StageObject {
  const c = CATALOG_BY_TYPE[type];
  const d = structuredClone(c.defaults);
  return { ...d, id: uid(), x, y, z: z ?? c.defaultZ };
}
