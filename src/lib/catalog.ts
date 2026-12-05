import type { ItemType, LightKind, SfxKind, StageObject } from "./types";

export type Category = "stage" | "truss" | "people" | "band" | "audio" | "video" | "lighting" | "effects" | "decor" | "control";

export const CATEGORIES: { id: Category; label: string; color: string }[] = [
  { id: "stage", label: "Stage", color: "#94a3b8" },
  { id: "truss", label: "Truss", color: "#d4d4d8" },
  { id: "people", label: "People", color: "#fda4af" },
  { id: "band", label: "Band & mics", color: "#fb7185" },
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
  { type: "roof", label: "Stage roof", category: "truss", hint: "Ground-support roof: 4 columns, truss grid and canopy; lighting trusses hang from it on chain hoists", defaultZ: 0, defaults: box("roof", "Stage roof", 14, 10, 9, "#8d939e") },
  { type: "stairs", label: "Stage stairs", category: "stage", hint: "Steps with handrails up to the deck: set its height to the deck height", defaultZ: 0, defaults: box("stairs", "Stairs", 1.2, 2.2, 1.2, "#2b2b35") },
  { type: "barrier", label: "Crowd barrier", category: "stage", hint: "Front-of-stage barricade with a foot plate towards the crowd", defaultZ: 0, defaults: box("barrier", "Crowd barrier", 6, 1.1, 1.2, "#9ca3af") },
  { type: "person-singer", label: "Singer", category: "people", hint: "Lead singer with a mic", defaultZ: 1.2, defaults: box("person-singer", "Singer", 0.6, 0.4, 1.8, "#e11d48") },
  { type: "person-guitar", label: "Guitarist", category: "people", hint: "Guitar player", defaultZ: 1.2, defaults: box("person-guitar", "Guitarist", 0.6, 0.4, 1.8, "#334155") },
  { type: "person-bass", label: "Bassist", category: "people", hint: "Bass player", defaultZ: 1.2, defaults: box("person-bass", "Bassist", 0.6, 0.4, 1.8, "#1e3a5f") },
  { type: "person-drums", label: "Drummer", category: "people", hint: "Seated drummer: put behind the kit", defaultZ: 1.2, defaults: box("person-drums", "Drummer", 0.6, 0.4, 1.8, "#3f3f46") },
  { type: "person-keys", label: "Keyboardist", category: "people", hint: "Stands behind a keyboard", defaultZ: 1.2, defaults: box("person-keys", "Keyboardist", 0.6, 0.4, 1.8, "#4c1d95") },
  { type: "person-dj", label: "DJ", category: "people", hint: "DJ with headphones: put behind the booth", defaultZ: 1.2, defaults: box("person-dj", "DJ", 0.6, 0.4, 1.8, "#0f172a") },
  { type: "person-dancer", label: "Dancer", category: "people", hint: "Dancer / hype person", defaultZ: 1.2, defaults: box("person-dancer", "Dancer", 0.6, 0.4, 1.8, "#f472b6") },
  { type: "mic", label: "Vocal mic", category: "band", hint: "Microphone on a stand: 1 input on the desk", defaultZ: 1.2, defaults: box("mic", "Vocal mic", 0.4, 0.4, 1.6, "#2a2a30") },
  { type: "drum-kit", label: "Drum kit", category: "band", hint: "Miked kit: kick, snare, toms, overheads (4 inputs)", defaultZ: 1.2, defaults: box("drum-kit", "Drum kit", 2, 1.6, 1.3, "#7f1d1d") },
  { type: "guitar-amp", label: "Guitar amp", category: "band", hint: "Miked guitar amp: 1 input", defaultZ: 1.2, defaults: box("guitar-amp", "Guitar amp", 0.75, 0.3, 0.62, "#1a1a1d") },
  { type: "bass-amp", label: "Bass amp", category: "band", hint: "Bass rig with DI out: 1 input", defaultZ: 1.2, defaults: box("bass-amp", "Bass amp", 0.6, 0.45, 1.1, "#17171a") },
  { type: "keyboard", label: "Keyboard", category: "band", hint: "Stage piano / synth on a stand: 2 inputs (stereo)", defaultZ: 1.2, defaults: box("keyboard", "Keyboard", 1.3, 0.45, 1, "#1c1c22") },
  { type: "monitor-wedge", label: "Monitor wedge", category: "band", hint: "Active stage monitor fed from the stagebox", defaultZ: 1.2, defaults: box("monitor-wedge", "Monitor", 0.6, 0.45, 0.35, "#18181c") },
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
    type: "waterfall",
    label: "Spark waterfall",
    category: "effects",
    hint: "Cold-spark curtain hung under a truss: golden rain falls the whole width",
    defaultZ: 6,
    defaults: { ...box("waterfall", "Spark waterfall", 4, 0.2, 0.15, "#2a2a30"), sfx: sfx("waterfall", "#ffd27a", 4, 0.8) },
  },
  {
    type: "streamer",
    label: "Streamer cannon",
    category: "effects",
    hint: "Shoots long paper streamers over the crowd",
    defaultZ: 1.2,
    defaults: { ...box("streamer", "Streamer cannon", 0.35, 0.35, 0.6, "#2a2a33"), sfx: { ...sfx("streamer", "multi", 1, 0.9), angle: 0 } },
  },
  {
    type: "bubble",
    label: "Bubble machine",
    category: "effects",
    hint: "Soap bubbles drifting out over the front rows",
    defaultZ: 1.2,
    defaults: { ...box("bubble", "Bubble machine", 0.45, 0.35, 0.35, "#26262e"), sfx: sfx("bubble", "#e0f2fe", 6, 0.7) },
  },
  {
    type: "snow",
    label: "Snow machine",
    category: "effects",
    hint: "Hung under a truss: artificial snow falls slowly",
    defaultZ: 6,
    defaults: { ...box("snow", "Snow machine", 0.7, 0.4, 0.35, "#26262e"), sfx: sfx("snow", "#ffffff", 8, 0.7) },
  },
  {
    type: "pyro",
    label: "Pyro airburst",
    category: "effects",
    hint: "Firework mine: a comet shoots up and bursts high above the stage (outdoor stages)",
    defaultZ: 1.2,
    defaults: { ...box("pyro", "Pyro airburst", 0.3, 0.3, 0.4, "#2c2622"), sfx: sfx("pyro", "#ffcf5a", 0.4, 0.9) },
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

/**
 * Made-up makes and models for every piece of gear (people have none). They become the gear's
 * default name and show in the library, so a rig reads like a real equipment list.
 */
export const BRAND: Partial<Record<ItemType, string>> = {
  stage: "Deckline SD-2",
  riser: "Deckline Riser 40",
  booth: "Decka Booth Pro",
  truss: "Trusstek QX30",
  "truss-tower": "Trusstek Tower T30",
  roof: "Rigmaster Roof R-14",
  stairs: "Deckline Steps",
  barrier: "Holdline Barrier",
  mic: "Vocalis V58",
  "drum-kit": "Drumforge Session 5",
  "guitar-amp": "Ampleton 2x12",
  "bass-amp": "Ampleton Bass 410",
  keyboard: "Keyra Stage 88",
  "monitor-wedge": "Sonaris Wedge 12",
  speaker: "Sonaris Point 12",
  "line-array": "Arcline AL-10",
  sub: "Basswerk SB-218",
  ledwall: "Pixelon P3.9",
  "moving-head": "Lumivox Spot 450",
  spot: "Prismatek Profile 750",
  wash: "Halcyra Wash 19",
  par: "Ferrolux PAR 18",
  ledbar: "Stratalite Batten 1m",
  confetti: "Confetto Cannon",
  co2: "Cryojet CO2",
  fog: "Fumara Haze 1500",
  spark: "Pyrion Cold Spark",
  flame: "Pyrion Flame F1",
  waterfall: "Pyrion Spark Rail",
  streamer: "Confetto Streamer",
  bubble: "Fumara Bubble 2",
  snow: "Fumara Snow 3",
  pyro: "Pyrion Mortar",
  "led-arch": "Pixelon Arch",
  "led-ring": "Pixelon Ring",
  "led-pillar": "Pixelon Pillar",
  laser: "Novabeam RGB 5W",
  "power-distro": "Volta Distro 63A",
  "light-console": "Luxor Command",
  "dmx-node": "Netra Node 4",
  stagebox: "Mixon Stagebox 32",
  "audio-console": "Mixon M48",
  "amp-rack": "Basswerk Amp Rack",
  "media-server": "Pixelon Media 4K",
  "led-processor": "Pixelon Core",
};
for (const c of CATALOG) {
  const b = BRAND[c.type];
  if (!b) continue;
  c.defaults.name = b;
  c.hint = `${b} · ${c.hint}`;
}

export const CATALOG_BY_TYPE = Object.fromEntries(CATALOG.map((c) => [c.type, c])) as Record<ItemType, CatalogItem>;

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function createObject(type: ItemType, x: number, y: number, z?: number): StageObject {
  const c = CATALOG_BY_TYPE[type];
  const d = structuredClone(c.defaults);
  return { ...d, id: uid(), x, y, z: z ?? c.defaultZ };
}
