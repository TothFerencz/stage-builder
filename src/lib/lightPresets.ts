import type { ColorLayer, DimLayer, LayerSlot, LightLayers, LightProps, MoveLayer } from "./types";

/**
 * Fixture preset library: ready-made animations (one per effect layer) and static looks.
 * Drag one onto a light in the stage view, or click it to apply it to the selected lights.
 * Each animation lives on its own layer, so a position, a dimmer and a color effect stack.
 */

export type PresetLayer = LayerSlot | "look" | "colour";

export interface LightPreset {
  id: string;
  name: string;
  layer: PresetLayer;
  /** One line shown under the name. */
  hint: string;
  /** Swatch colors (CSS) for the card; no images. */
  swatch: string[];
  move?: MoveLayer;
  dim?: DimLayer;
  color?: ColorLayer;
  /** Static fixture settings (looks / colors). */
  props?: Partial<LightProps>;
}

export const PRESET_LAYERS: { id: PresetLayer; label: string; hint: string }[] = [
  { id: "move", label: "Position", hint: "Pan / tilt animations for moving heads" },
  { id: "dim", label: "Dimmer", hint: "Intensity chases and pulses" },
  { id: "color", label: "Color FX", hint: "Moving color effects" },
  { id: "colour", label: "Colors", hint: "Static color palette" },
  { id: "look", label: "Beam & aim", hint: "Static focus, beam size, intensity" },
];

const mv = (effect: MoveLayer["effect"], speed = 1, size = 1): MoveLayer => ({ effect, speed, size });
const dm = (effect: DimLayer["effect"], speed = 1): DimLayer => ({ effect, speed });
const cl = (effect: ColorLayer["effect"], speed = 1, colorA?: string, colorB?: string): ColorLayer => ({ effect, speed, colorA, colorB });

const WARM = ["#f59e0b", "#fbbf24"];
const COOL = ["#22d3ee", "#60a5fa"];

export const LIGHT_PRESETS: LightPreset[] = [
  // position
  { id: "mv-sweep", name: "Sweep", layer: "move", hint: "Side to side, all together", swatch: COOL, move: mv("sweep") },
  { id: "mv-sweep-slow", name: "Slow sweep", layer: "move", hint: "Half speed, wide", swatch: COOL, move: mv("sweep", 0.5, 1.2) },
  { id: "mv-fan", name: "Fan", layer: "move", hint: "Opens and closes from the center", swatch: COOL, move: mv("fan") },
  { id: "mv-circle", name: "Circle", layer: "move", hint: "Round, phase-offset", swatch: COOL, move: mv("circle") },
  { id: "mv-ballyhoo", name: "Ballyhoo", layer: "move", hint: "Wild, energetic", swatch: COOL, move: mv("ballyhoo", 1, 1.1) },
  { id: "mv-wave", name: "Tilt wave", layer: "move", hint: "Rolling wave across the rig", swatch: COOL, move: mv("wave") },
  { id: "mv-figure8", name: "Figure 8", layer: "move", hint: "Smooth infinity shape", swatch: COOL, move: mv("figure8") },
  { id: "mv-cross", name: "Cross", layer: "move", hint: "Odd / even in opposite directions", swatch: COOL, move: mv("cross") },
  { id: "mv-nod", name: "Nod", layer: "move", hint: "Up and down on the beat", swatch: COOL, move: mv("nod", 1, 0.8) },
  { id: "mv-spiral", name: "Spiral", layer: "move", hint: "Growing and shrinking circles", swatch: COOL, move: mv("spiral") },
  { id: "mv-snap", name: "Beat snap", layer: "move", hint: "New position on every beat", swatch: COOL, move: mv("snap") },
  { id: "mv-converge", name: "Converge", layer: "move", hint: "Beams meet in the middle", swatch: COOL, move: mv("converge") },
  { id: "mv-pendulum", name: "Pendulum", layer: "move", hint: "Swinging, delayed across the rig", swatch: COOL, move: mv("pendulum", 0.5) },
  { id: "mv-random", name: "Random", layer: "move", hint: "Each head on its own path", swatch: COOL, move: mv("random", 0.5) },
  { id: "mv-orbit", name: "Orbit", layer: "move", hint: "Wide circles with a slow phase drift", swatch: ["#a78bfa", "#22d3ee"], move: mv("circle", 0.65, 1.35) },
  { id: "mv-surge", name: "Surge", layer: "move", hint: "Alternating fan sweep across the stage", swatch: ["#fb7185", "#fbbf24"], move: mv("wave", 1.35, 1.2) },
  { id: "mv-dance", name: "Dance floor", layer: "move", hint: "Quick figure-eight movement", swatch: ["#e879f9", "#22d3ee"], move: mv("figure8", 1.4, 1.1) },

  // dimmer
  { id: "dm-chase", name: "Chase", layer: "dim", hint: "Running light", swatch: WARM, dim: dm("chase") },
  { id: "dm-chase-fast", name: "Fast chase", layer: "dim", hint: "Double time", swatch: WARM, dim: dm("chase", 2) },
  { id: "dm-pulse", name: "Pulse", layer: "dim", hint: "Smooth in and out", swatch: WARM, dim: dm("pulse") },
  { id: "dm-wave", name: "Wave", layer: "dim", hint: "Rolling across the rig", swatch: WARM, dim: dm("wave") },
  { id: "dm-beat", name: "On the beat", layer: "dim", hint: "Hit and decay every beat", swatch: WARM, dim: dm("beat") },
  { id: "dm-breathe", name: "Breathe", layer: "dim", hint: "Slow, calm", swatch: WARM, dim: dm("breathe", 0.5) },
  { id: "dm-sparkle", name: "Sparkle", layer: "dim", hint: "Random twinkles", swatch: WARM, dim: dm("sparkle") },
  { id: "dm-oddeven", name: "Odd / even", layer: "dim", hint: "Alternating halves", swatch: WARM, dim: dm("oddeven") },
  { id: "dm-pingpong", name: "Ping-pong", layer: "dim", hint: "Bounces end to end", swatch: WARM, dim: dm("pingpong") },
  { id: "dm-heartbeat", name: "Heartbeat", layer: "dim", hint: "Double thump", swatch: WARM, dim: dm("heartbeat") },
  { id: "dm-stack", name: "Stack", layer: "dim", hint: "Builds from the outside in", swatch: WARM, dim: dm("stack") },
  { id: "dm-lightning", name: "Lightning", layer: "dim", hint: "Storm flashes", swatch: WARM, dim: dm("lightning") },
  { id: "dm-ramp", name: "Build", layer: "dim", hint: "Slow rising intensity", swatch: ["#fb7185", "#fde047"], dim: dm("ramp", 0.6) },
  { id: "dm-random", name: "Glitch", layer: "dim", hint: "Unpredictable sharp hits", swatch: ["#a78bfa", "#f472b6"], dim: dm("random", 1.4) },
  { id: "dm-halves", name: "Split halves", layer: "dim", hint: "Stage left and right alternate", swatch: ["#22d3ee", "#f472b6"], dim: dm("halves") },

  // color fx
  { id: "cl-rainbow", name: "Rainbow", layer: "color", hint: "Hue rolls across the rig", swatch: ["#ef4444", "#facc15", "#22c55e", "#3b82f6", "#a855f7"], color: cl("rainbow") },
  { id: "cl-chase", name: "Color chase", layer: "color", hint: "Palette steps along", swatch: ["#ff2d55", "#fff24a", "#22d3ee", "#b44bff"], color: cl("colorchase") },
  { id: "cl-beat", name: "Beat color", layer: "color", hint: "New color every beat", swatch: ["#ff2d55", "#2dff7a", "#3b6bff"], color: cl("beatcolor") },
  { id: "cl-twotone", name: "Two-tone", layer: "color", hint: "Magenta / cyan alternating", swatch: ["#e879f9", "#22d3ee"], color: cl("twotone", 1, "#e879f9", "#22d3ee") },
  { id: "cl-gradient", name: "Gradient", layer: "color", hint: "Blue to pink, flowing", swatch: ["#3b82f6", "#ec4899"], color: cl("gradient", 1, "#3b82f6", "#ec4899") },
  { id: "cl-fire", name: "Fire", layer: "color", hint: "Flickering reds and oranges", swatch: ["#ef4444", "#f97316", "#facc15"], color: cl("fire") },
  { id: "cl-ocean", name: "Ocean", layer: "color", hint: "Cyan and teal", swatch: ["#06b6d4", "#14b8a6"], color: cl("ocean") },
  { id: "cl-sunset", name: "Sunset", layer: "color", hint: "Pink to orange", swatch: ["#ec4899", "#f97316"], color: cl("sunset") },
  { id: "cl-ice", name: "Ice", layer: "color", hint: "Cold blue with white glints", swatch: ["#67e8f9", "#ffffff"], color: cl("ice") },
  { id: "cl-neon", name: "Neon", layer: "color", hint: "Club neon on the beat", swatch: ["#ff2bd6", "#00f0ff", "#b6ff00"], color: cl("neon") },
  { id: "cl-aurora", name: "Aurora", layer: "color", hint: "Green to violet drift", swatch: ["#22c55e", "#8b5cf6"], color: cl("aurora", 0.5) },
  { id: "cl-candy", name: "Candy", layer: "color", hint: "Fast pink and cyan color chase", swatch: ["#fb4fc4", "#38e8ff", "#fff176"], color: cl("colorchase", 1.5, "#fb4fc4", "#38e8ff") },
  { id: "cl-arctic", name: "Arctic", layer: "color", hint: "Glacial blue and white sweep", swatch: ["#38bdf8", "#e0f2fe"], color: cl("ice", 0.65) },
  { id: "cl-embers", name: "Embers", layer: "color", hint: "Deep red into hot amber", swatch: ["#991b1b", "#f97316", "#fde047"], color: cl("fire", 0.7) },

  // static colors
  ...(
    [
      ["Open white", "#ffffff"],
      ["Warm white", "#ffd9a0"],
      ["Red", "#ef4444"],
      ["Amber", "#f59e0b"],
      ["Yellow", "#facc15"],
      ["Green", "#22c55e"],
      ["Cyan", "#22d3ee"],
      ["Blue", "#2563eb"],
      ["Congo", "#4f2bd8"],
      ["UV", "#7c3aed"],
      ["Magenta", "#e879f9"],
      ["Pink", "#ff4f9a"],
    ] as const
  ).map(([name, c]): LightPreset => ({ id: `co-${name.toLowerCase().replace(/ /g, "-")}`, name, layer: "colour", hint: c, swatch: [c], props: { color: c, on: true } })),

  // looks
  { id: "lk-down", name: "Straight down", layer: "look", hint: "Pan 0°, tilt 0°", swatch: ["#e4e4e7"], props: { pan: 0, tilt: 0 } },
  { id: "lk-audience", name: "Into the crowd", layer: "look", hint: "Tilted towards the audience", swatch: ["#e4e4e7"], props: { pan: 0, tilt: 55 } },
  { id: "lk-upstage", name: "Upstage", layer: "look", hint: "Back towards the set", swatch: ["#e4e4e7"], props: { pan: 0, tilt: -35 } },
  { id: "lk-narrow", name: "Pencil beam", layer: "look", hint: "4° beam", swatch: ["#e4e4e7"], props: { beam: 4 } },
  { id: "lk-medium", name: "Spot beam", layer: "look", hint: "14° beam", swatch: ["#e4e4e7"], props: { beam: 14 } },
  { id: "lk-wide", name: "Wide wash", layer: "look", hint: "40° beam", swatch: ["#e4e4e7"], props: { beam: 40 } },
  { id: "lk-full", name: "Full", layer: "look", hint: "100% intensity", swatch: ["#fde68a"], props: { on: true, intensity: 1 } },
  { id: "lk-half", name: "Half", layer: "look", hint: "50% intensity", swatch: ["#a16207"], props: { on: true, intensity: 0.5 } },
  { id: "lk-off", name: "Off", layer: "look", hint: "Fixture off", swatch: ["#27272a"], props: { on: false } },
];

export const LIGHT_PRESET_BY_ID = new Map(LIGHT_PRESETS.map((p) => [p.id, p]));

/** Drag-and-drop payload type for a fixture preset. */
export const PRESET_DND_MIME = "application/x-stage-light-preset";

/** Light settings after applying a preset (layers are merged, other attributes kept). */
export function applyPreset(light: LightProps, p: LightPreset): Partial<LightProps> {
  if (p.props) return p.props;
  const layers: LightLayers = { ...light.layers };
  if (p.move) layers.move = p.move;
  if (p.dim) layers.dim = p.dim;
  if (p.color) layers.color = p.color;
  return { layers, on: true, intensity: light.intensity > 0.05 ? light.intensity : 1 };
}

/** Removes one layer (or all of them). */
export function clearLayer(light: LightProps, slot: LayerSlot | "all"): Partial<LightProps> {
  if (slot === "all" || !light.layers) return { layers: undefined };
  const layers = { ...light.layers };
  delete layers[slot];
  return { layers: Object.keys(layers).length ? layers : undefined };
}

/** Drops malformed layers (imported files). */
export function sanitizeLayers(l: unknown): LightLayers | undefined {
  if (!l || typeof l !== "object") return undefined;
  const src = l as Record<string, { effect?: unknown; speed?: unknown; size?: unknown }>;
  const out: LightLayers = {};
  for (const slot of ["move", "dim", "color"] as const) {
    const v = src[slot];
    if (!v || typeof v.effect !== "string" || typeof v.speed !== "number" || !Number.isFinite(v.speed)) continue;
    if (slot === "move" && (typeof v.size !== "number" || !Number.isFinite(v.size))) continue;
    (out as Record<string, unknown>)[slot] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

export const LAYER_LABEL: Record<LayerSlot, string> = { move: "Position", dim: "Dimmer", color: "Color" };

/** Effect name for a layer chip. */
export function layerName(slot: LayerSlot, layers: LightLayers): string {
  const l = layers[slot];
  if (!l) return "";
  const hit = LIGHT_PRESETS.find((p) => JSON.stringify(p[slot]) === JSON.stringify(l));
  return hit?.name ?? l.effect;
}
