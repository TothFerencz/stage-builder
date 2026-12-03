import { autoPatch } from "../dmx";
import { extraCues, type Preset, type PresetResult } from "./builder";
import { arena } from "./venues/arena";
import { basic } from "./venues/basic";
import { club } from "./venues/club";
import { festival } from "./venues/festival";
import { gala } from "./venues/gala";
import { hiphop } from "./venues/hiphop";
import { jazz } from "./venues/jazz";
import { rock } from "./venues/rock";
import { stadium } from "./venues/stadium";
import { synthwave } from "./venues/synthwave";
import { techno } from "./venues/techno";
import { theatre } from "./venues/theatre";

export type { Preset, PresetResult } from "./builder";

export const PRESETS: Preset[] = [
  {
    id: "festival",
    name: "Festival main stage",
    tagline: "20 m wide · 34 lights · CO2, confetti, flames",
    description: "Huge LED wall with side screens, three truss rows, beam and wash fixtures and the full SFX arsenal.",
    gradient: "from-fuchsia-600 via-violet-600 to-cyan-500",
    build: festival,
  },
  {
    id: "arena",
    name: "Arena pop show",
    tagline: "Runway + B-stage · confetti cannons",
    description: "Wide main stage, a long runway and a B-stage with its own truss, plenty of confetti and CO2.",
    gradient: "from-pink-500 via-rose-500 to-amber-400",
    build: arena,
  },
  {
    id: "rock",
    name: "Rock concert",
    tagline: "PAR rows, follow spots, flame projectors",
    description: "Classic rock stage with a drum riser, amp wall, red PARs and flame bursts.",
    gradient: "from-red-600 via-orange-600 to-amber-500",
    build: rock,
  },
  {
    id: "club",
    name: "Club / DJ",
    tagline: "DJ booth · CO2 · sparks",
    description: "Compact club stage with a DJ booth, LED wall, moving heads and CO2 jets.",
    gradient: "from-violet-600 via-purple-600 to-cyan-500",
    build: club,
  },
  {
    id: "theatre",
    name: "Theatre / acoustic",
    tagline: "Profile spots · cyclorama · warm light",
    description: "Wooden stage with FOH and rear bridges, profile spots, cyclorama lighting and light haze.",
    gradient: "from-amber-600 via-orange-700 to-blue-800",
    build: theatre,
  },
  {
    id: "stadium",
    name: "Stadium tour",
    tagline: "30 m · 40+ lights · IMAG screens",
    description: "Massive stadium stage with a giant LED wall, three truss rows, a flame line, CO2 and confetti.",
    gradient: "from-orange-500 via-fuchsia-600 to-indigo-700",
    build: stadium,
  },
  {
    id: "techno",
    name: "Techno warehouse",
    tagline: "Low truss grid · strobe bars · thick haze",
    description: "Underground warehouse rave: beam fixtures, strobe rows, red uplights and continuous fog.",
    gradient: "from-zinc-700 via-cyan-800 to-red-700",
    build: techno,
  },
  {
    id: "gala",
    name: "Gala / wedding",
    tagline: "Pinspots · warm wash · uplights",
    description: "Elegant event with a white stage, warm lighting, wall-washing uplights and cold sparks.",
    gradient: "from-amber-300 via-rose-400 to-purple-500",
    build: gala,
  },
  {
    id: "hiphop",
    name: "Hip-hop arena",
    tagline: "16 m · beam ring · flame line · 92 BPM",
    description: "Low wide stage with a DJ riser, a 14 m LED wall, a row of beam fixtures, floor LED bars and six flame units.",
    gradient: "from-amber-500 via-orange-600 to-zinc-900",
    build: hiphop,
  },
  {
    id: "synthwave",
    name: "Synthwave night",
    tagline: "Neon pink & cyan · tunnel LED wall",
    description: "Retro-futuristic stage: neon LED bars, crossing beams, a tunnel visual on the wall, CO2 and confetti.",
    gradient: "from-fuchsia-500 via-purple-700 to-cyan-400",
    build: synthwave,
  },
  {
    id: "jazz",
    name: "Jazz lounge",
    tagline: "Pinspots · amber uplights · low haze",
    description: "Intimate club stage with warm pinspots, wall-washing uplights, a soft LED backdrop and a single cold spark.",
    gradient: "from-amber-700 via-orange-900 to-blue-900",
    build: jazz,
  },
  {
    id: "basic",
    name: "Basic concert stage",
    tagline: "12 m · 14 lights · for beginners",
    description: "A simple, clear concert stage – a good starting point for your own build.",
    gradient: "from-sky-600 via-indigo-600 to-fuchsia-600",
    build: basic,
  },
];

/** Builds a preset including its DMX patch. */
export function buildPreset(p: Preset): PresetResult {
  const r = p.build();
  return { ...r, objects: autoPatch(r.objects), cues: [...r.cues, ...extraCues(r.objects, r.cues)] };
}
