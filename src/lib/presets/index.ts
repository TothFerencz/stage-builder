import { autoPatch } from "../dmx";
import type { Preset, PresetCategory, PresetResult } from "./builder";
import { showCues } from "./showCues";
import { archTunnel } from "./venues/archTunnel";
import { arena } from "./venues/arena";
import { awards } from "./venues/awards";
import { basic } from "./venues/basic";
import { castleEye } from "./venues/castleEye";
import { club } from "./venues/club";
import { fairytale } from "./venues/fairytale";
import { festival } from "./venues/festival";
import { gala } from "./venues/gala";
import { hiphop } from "./venues/hiphop";
import { inferno } from "./venues/inferno";
import { iceDome } from "./venues/iceDome";
import { esports } from "./venues/esports";
import { desertSunset } from "./venues/desertSunset";
import { blackBox } from "./venues/blackBox";
import { latinFiesta } from "./venues/latinFiesta";
import { skyline } from "./venues/skyline";
import { jazz } from "./venues/jazz";
import { keynote } from "./venues/keynote";
import { popStairs } from "./venues/popStairs";
import { pyramid } from "./venues/pyramid";
import { rock } from "./venues/rock";
import { rooftop } from "./venues/rooftop";
import { stadium } from "./venues/stadium";
import { symphony } from "./venues/symphony";
import { synthwave } from "./venues/synthwave";
import { techno } from "./venues/techno";
import { theatre } from "./venues/theatre";
import { tvShow } from "./venues/tvShow";
import { unplugged } from "./venues/unplugged";
import { worship } from "./venues/worship";

export type { Preset, PresetCategory, PresetResult } from "./builder";

export const PRESET_CATEGORIES: { id: PresetCategory; label: string }[] = [
  { id: "festival", label: "Festival" },
  { id: "concert", label: "Concert" },
  { id: "club", label: "Club" },
  { id: "theatre", label: "Theatre & hall" },
  { id: "event", label: "Event & TV" },
];

export const PRESETS: Preset[] = [
  {
    id: "festival",
    name: "Festival main stage",
    tagline: "20 m wide · 34 lights · CO2, confetti, flames",
    description: "Huge LED wall with side screens, three truss rows, beam and wash fixtures and the full SFX arsenal.",
    category: "festival",
    colors: ["#22d3ee", "#e879f9", "#ffffff"],
    build: festival,
  },
  {
    id: "fairytale",
    name: "Fairytale mainstage",
    tagline: "30 m · LED portal · castle towers · lasers",
    description: "Fantasy festival main stage: a layered LED portal with a crown halo, castle keeps and turrets, giant trees, tower lasers and a flame line.",
    category: "festival",
    colors: ["#fbbf24", "#38bdf8", "#22c55e"],
    inspiredBy: "Tomorrowland-style",
    build: fairytale,
  },
  {
    id: "ice-dome",
    name: "Ice dome",
    tagline: "Glacial blue · wide beams · CO2",
    description: "A cold blue festival stage with a broad LED wall, crisp beam fixtures and icy washes.",
    category: "festival",
    colors: ["#67e8f9", "#3b82f6", "#ffffff"],
    build: iceDome,
  },
  {
    id: "desert-sunset",
    name: "Desert sunset",
    tagline: "Amber uplights · warm beams · open air",
    description: "A warm open-air stage with sunset colors, amber footlights and a wide video backdrop.",
    category: "festival",
    colors: ["#f97316", "#fb7185", "#fbbf24"],
    build: desertSunset,
  },
  {
    id: "latin-fiesta",
    name: "Latin fiesta",
    tagline: "Colorful dance floor · rainbow wall · confetti",
    description: "A bright dance stage with vibrant colors, pixel bars and confetti for big moments.",
    category: "concert",
    colors: ["#f43f5e", "#facc15", "#22c55e"],
    build: latinFiesta,
  },
  {
    id: "skyline",
    name: "Skyline rooftop",
    tagline: "LED halo · city beams · cold sparks",
    description: "A compact rooftop stage framed by a starry LED ring and cool beams against the night sky.",
    category: "club",
    colors: ["#38bdf8", "#e879f9", "#6366f1"],
    build: skyline,
  },
  {
    id: "black-box",
    name: "Black box theatre",
    tagline: "Profile spots · side wash · intimate stage",
    description: "A minimal theatre setup with clean profile spots and restrained blue side light.",
    category: "theatre",
    colors: ["#fff1d6", "#60a5fa", "#312e81"],
    show: "soft",
    build: blackBox,
  },
  {
    id: "castle-eye",
    name: "Castle of light",
    tagline: "Giant LED ring · angled wing screens · laser storm",
    description: "Open-air main stage built around a 15 m LED ring with an iris inside, angled wing screens, towers with lasers and CO2 / flame lines.",
    category: "festival",
    colors: ["#f97316", "#ef4444", "#22c55e"],
    inspiredBy: "Untold-style",
    build: castleEye,
  },
  {
    id: "inferno",
    name: "Inferno main stage",
    tagline: "32 m · 3 angled screens · 14 flames · lasers",
    description: "Hard-dance main stage: a centre screen with angled wings, a wall of 14 m LED columns, a flame line across the front and lasers from the truss and the deck.",
    category: "festival",
    colors: ["#ef4444", "#f97316", "#facc15"],
    build: inferno,
  },
  {
    id: "pyramid",
    name: "EDM pyramid",
    tagline: "Lit pyramid · wing screens · apex laser",
    description: "DJ stage in front of an edge-lit pyramid with angled LED wings, a beam truss, lasers and flames.",
    category: "festival",
    colors: ["#22d3ee", "#3b82f6", "#ffffff"],
    build: pyramid,
  },
  {
    id: "arch-tunnel",
    name: "Arch tunnel",
    tagline: "Six LED arches · strobes · red lasers",
    description: "Techno stage: a tunnel of LED arches pulling the eye to the DJ, strobe bars, red lasers and continuous fog.",
    category: "club",
    colors: ["#ffffff", "#ef4444", "#dc2626"],
    build: archTunnel,
  },
  {
    id: "stadium",
    name: "Stadium tour",
    tagline: "30 m · 40+ lights · IMAG screens",
    description: "Massive stadium stage with a giant LED wall, three truss rows, a flame line, CO2 and confetti.",
    category: "concert",
    colors: ["#f97316", "#ffffff", "#3b82f6"],
    build: stadium,
  },
  {
    id: "arena",
    name: "Arena pop show",
    tagline: "Runway + B-stage · confetti cannons",
    description: "Wide main stage, a long runway and a B-stage with its own truss, plenty of confetti and CO2.",
    category: "concert",
    colors: ["#f43f5e", "#fbbf24", "#ffffff"],
    build: arena,
  },
  {
    id: "pop-stairs",
    name: "Pop arena staircase",
    tagline: "LED staircase · 18 m video wall · spark curtain",
    description: "Pop show set: a four-step staircase lined with pixel bars in front of a giant video wall, LED columns on both sides and a spark curtain on the top step.",
    category: "concert",
    colors: ["#ec4899", "#8b5cf6", "#ffffff"],
    build: popStairs,
  },
  {
    id: "rock",
    name: "Rock concert",
    tagline: "PAR rows, follow spots, flame projectors",
    description: "Classic rock stage with a drum riser, amp wall, red PARs and flame bursts.",
    category: "concert",
    colors: ["#ef4444", "#f97316", "#fbbf24"],
    build: rock,
  },
  {
    id: "hiphop",
    name: "Hip-hop arena",
    tagline: "16 m · beam ring · flame line · 92 BPM",
    description: "Low wide stage with a DJ riser, a 14 m LED wall, a row of beam fixtures, floor LED bars and six flame units.",
    category: "concert",
    colors: ["#f59e0b", "#f97316", "#ffffff"],
    build: hiphop,
  },
  {
    id: "unplugged",
    name: "Acoustic unplugged",
    tagline: "Wooden stage · warm pinspots · lamp columns",
    description: "Intimate acoustic session: a low wooden stage with trees, glowing lamp columns, warm pinspots and soft coloured uplights.",
    category: "concert",
    colors: ["#f59e0b", "#fb7185", "#fff1d6"],
    show: "soft",
    build: unplugged,
  },
  {
    id: "synthwave",
    name: "Synthwave night",
    tagline: "Neon pink & cyan · tunnel LED wall",
    description: "Retro-futuristic stage: neon LED bars, crossing beams, a tunnel visual on the wall, CO2 and confetti.",
    category: "concert",
    colors: ["#ff2bd6", "#22d3ee", "#8b5cf6"],
    build: synthwave,
  },
  {
    id: "club",
    name: "Club / DJ",
    tagline: "DJ booth · CO2 · sparks",
    description: "Compact club stage with a DJ booth, LED wall, moving heads and CO2 jets.",
    category: "club",
    colors: ["#d946ef", "#06b6d4", "#ffffff"],
    build: club,
  },
  {
    id: "techno",
    name: "Techno warehouse",
    tagline: "Low truss grid · strobe bars · thick haze",
    description: "Underground warehouse rave: beam fixtures, strobe rows, red uplights and continuous fog.",
    category: "club",
    colors: ["#ffffff", "#ef4444", "#22d3ee"],
    build: techno,
  },
  {
    id: "rooftop",
    name: "Rooftop DJ session",
    tagline: "LED halo · planters · one lighting bar",
    description: "Compact rooftop set: the DJ framed by a halo LED ring and planter trees, a single lighting bar with beams and washes, deck lasers and sparks.",
    category: "club",
    colors: ["#22d3ee", "#f472b6", "#ffffff"],
    build: rooftop,
  },
  {
    id: "jazz",
    name: "Jazz lounge",
    tagline: "Pinspots · amber uplights · low haze",
    description: "Intimate club stage with warm pinspots, wall-washing uplights, a soft LED backdrop and a single cold spark.",
    category: "club",
    colors: ["#f59e0b", "#b45309", "#1d4ed8"],
    show: "soft",
    build: jazz,
  },
  {
    id: "theatre",
    name: "Theatre / acoustic",
    tagline: "Profile spots · cyclorama · warm light",
    description: "Wooden stage with FOH and rear bridges, profile spots, cyclorama lighting and light haze.",
    category: "theatre",
    colors: ["#fff1d6", "#f59e0b", "#2563eb"],
    show: "soft",
    build: theatre,
  },
  {
    id: "symphony",
    name: "Symphony orchestra",
    tagline: "Tiered risers · acoustic shell · soloist special",
    description: "Concert hall stage with three orchestra tiers, a conductor podium, warm profile light and a soloist special.",
    category: "theatre",
    colors: ["#fde6b0", "#fff1d6", "#b45309"],
    show: "soft",
    build: symphony,
  },
  {
    id: "worship",
    name: "Worship stage",
    tagline: "Lyrics wall · LED pillars · warm key light",
    description: "Church / worship stage with a central lyrics wall, LED pillars, warm key light, soft beams and haze.",
    category: "theatre",
    colors: ["#fbbf24", "#2563eb", "#fff1d6"],
    show: "soft",
    build: worship,
  },
  {
    id: "tv-show",
    name: "TV talent show",
    tagline: "LED halo · entrance arch · runway",
    description: "Studio stage with a round LED halo, an LED entrance arch, side screens, a lit runway and confetti for the winner.",
    category: "event",
    colors: ["#3b82f6", "#ffffff", "#facc15"],
    build: tvShow,
  },
  {
    id: "esports",
    name: "Esports championship",
    tagline: "Panoramic screens · pixel bars · arena beams",
    description: "A high energy competition stage with a central video wall, side screens and cyan-violet lighting.",
    category: "event",
    colors: ["#22d3ee", "#8b5cf6", "#ffffff"],
    build: esports,
  },
  {
    id: "awards",
    name: "Awards night",
    tagline: "Stair entrance · LED portal · follow spots",
    description: "Award ceremony: winners walk down a lit staircase through an LED portal, with side screens, profile spots on the lectern and gold confetti.",
    category: "event",
    colors: ["#facc15", "#3b82f6", "#ffffff"],
    show: "soft",
    build: awards,
  },
  {
    id: "keynote",
    name: "Corporate keynote",
    tagline: "Panoramic screen · IMAG · clean front light",
    description: "Wide low stage with a 14 m screen, two IMAG screens, a lectern special and soft blue back light.",
    category: "event",
    colors: ["#f8fafc", "#60a5fa", "#ffffff"],
    show: "soft",
    build: keynote,
  },
  {
    id: "gala",
    name: "Gala / wedding",
    tagline: "Pinspots · warm wash · uplights",
    description: "Elegant event with a white stage, warm lighting, wall-washing uplights and cold sparks.",
    category: "event",
    colors: ["#fbbf24", "#fda4af", "#fff1d6"],
    show: "soft",
    build: gala,
  },
  {
    id: "basic",
    name: "Basic concert stage",
    tagline: "12 m · 14 lights · for beginners",
    description: "A simple, clear concert stage – a good starting point for your own build.",
    category: "concert",
    colors: ["#3b82f6", "#ffffff", "#f97316"],
    build: basic,
  },
];

const isWhite = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return Math.min(n >> 16, (n >> 8) & 255, n & 255) > 200;
};

/** The show colours of a preset: its first two real colours, then an accent. */
function palette(p: Preset) {
  const col = p.colors.filter((c) => !isWhite(c));
  return { a: col[0] ?? "#3b82f6", b: col[1] ?? col[0] ?? "#8b5cf6", c: col[2] ?? "#ffffff" };
}

/** Builds a preset including its DMX patch and its cue list. */
export function buildPreset(p: Preset): PresetResult {
  const r = p.build();
  const objects = autoPatch(r.objects);
  return { ...r, objects, cues: showCues(objects, p.show ?? "energy", palette(p)) };
}
