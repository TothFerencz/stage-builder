import type { ItemType, LightKind, SfxKind, StageObject } from "./types";

export type Category = "stage" | "truss" | "audio" | "video" | "lighting" | "effects" | "decor" | "control";

export const CATEGORIES: { id: Category; label: string; color: string }[] = [
  { id: "stage", label: "Stage", color: "#94a3b8" },
  { id: "truss", label: "Truss", color: "#d4d4d8" },
  { id: "audio", label: "Audio", color: "#34d399" },
  { id: "video", label: "Video", color: "#60a5fa" },
  { id: "lighting", label: "Lighting", color: "#facc15" },
  { id: "effects", label: "Effects", color: "#fb923c" },
  { id: "decor", label: "Festival decor", color: "#a3e635" },
  { id: "control", label: "Power & control", color: "#f472b6" },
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
  {
    type: "led-arch",
    label: "LED arch",
    category: "video",
    hint: "Curved LED portal, festival style",
    defaultZ: 0,
    defaults: { ...box("led-arch", "LED arch", 12, 0.5, 8, "#0c0c10"), led: { mode: "tunnel", color: "#3b82f6", brightness: 0.85 } },
  },
  {
    type: "led-ring",
    label: "LED ring",
    category: "video",
    hint: "Circular LED screen / halo",
    defaultZ: 2,
    defaults: { ...box("led-ring", "LED ring", 6, 0.3, 6, "#0c0c10"), led: { mode: "tunnel", color: "#f97316", brightness: 0.85 } },
  },
  {
    type: "led-pillar",
    label: "LED pillar",
    category: "video",
    hint: "Free-standing LED column",
    defaultZ: 0,
    defaults: { ...box("led-pillar", "LED pillar", 1, 1, 5, "#0c0c10"), led: { mode: "bars", color: "#ffffff", brightness: 0.8 } },
  },
  {
    type: "laser",
    label: "Laser",
    category: "lighting",
    hint: "Thin, far-reaching laser beam",
    defaultZ: 6.5,
    defaults: { ...box("laser", "Laser", 0.35, 0.35, 0.3, "#1d1d24"), light: { ...light("moving", "#22c55e", 1), tilt: 65 } },
  },
  {
    type: "deco-tower",
    label: "Castle tower",
    category: "decor",
    hint: "Fairytale turret with a pointed roof",
    defaultZ: 0,
    defaults: box("deco-tower", "Castle tower", 2.4, 2.4, 10, "#8c7d6c"),
  },
  {
    type: "deco-pyramid",
    label: "Pyramid",
    category: "decor",
    hint: "Lit pyramid structure",
    defaultZ: 0,
    defaults: box("deco-pyramid", "Pyramid", 8, 8, 6, "#18181b"),
  },
  {
    type: "deco-tree",
    label: "Giant tree",
    category: "decor",
    hint: "Fantasy tree prop",
    defaultZ: 0,
    defaults: box("deco-tree", "Giant tree", 4, 4, 7, "#2f6b3f"),
  },
  {
    type: "power-distro",
    label: "Power distro",
    category: "control",
    hint: "63 A three-phase distro, 6 × 16 A outlets",
    defaultZ: 0,
    defaults: box("power-distro", "Power distro", 0.6, 0.4, 0.5, "#2a1f24"),
  },
  {
    type: "light-console",
    label: "Lighting console",
    category: "control",
    hint: "FOH desk: 4 DMX lines + network out",
    defaultZ: 0,
    defaults: box("light-console", "Lighting console", 1.3, 0.7, 1.0, "#1b1b22"),
  },
  {
    type: "dmx-node",
    label: "DMX node / splitter",
    category: "control",
    hint: "Network in, 8 isolated DMX lines out",
    defaultZ: 0,
    defaults: box("dmx-node", "DMX node", 0.48, 0.3, 0.18, "#1e2230"),
  },
  {
    type: "stagebox",
    label: "Stagebox",
    category: "control",
    hint: "32 in / 16 out digital stagebox on stage",
    defaultZ: 1.2,
    defaults: box("stagebox", "Stagebox", 0.6, 0.5, 0.45, "#1a2420"),
  },
  {
    type: "audio-console",
    label: "Audio console",
    category: "control",
    hint: "FOH mixer, network link to the stagebox",
    defaultZ: 0,
    defaults: box("audio-console", "Audio console", 1.5, 0.8, 1.0, "#1a1f1c"),
  },
  {
    type: "amp-rack",
    label: "Amp rack",
    category: "control",
    hint: "Powers passive speakers, 8 outputs",
    defaultZ: 0,
    defaults: box("amp-rack", "Amp rack", 0.6, 0.8, 1.2, "#16191a"),
  },
  {
    type: "media-server",
    label: "Media server",
    category: "control",
    hint: "Plays video content to the LED processors",
    defaultZ: 0,
    defaults: box("media-server", "Media server", 0.6, 0.7, 0.5, "#1a1c2a"),
  },
  {
    type: "led-processor",
    label: "LED processor",
    category: "control",
    hint: "Drives LED walls: video in, 8 data ports",
    defaultZ: 0,
    defaults: box("led-processor", "LED processor", 0.48, 0.4, 0.1, "#141a2a"),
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
