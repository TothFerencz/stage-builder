export { CUE_KEYS } from "../constants";
import { autoWire } from "../cabling";
import { autoPatch } from "../dmx";
import type { ItemType, StageObject } from "../types";
import type { PresetCategory, PresetResult, Venue } from "./builder";
import { GENRES, stageCues } from "./showCues";
import { type Act, buildStage, type StageSpec } from "./stages";

export type { PresetCategory, PresetResult } from "./builder";
export { ACT_LABELS, actMax, type Act, type ActKind } from "./stages";

/** A built-in stage: its spec, plus how to build it for an act. */
export type Preset = StageSpec & { build: (act?: Act) => Venue };

export const PRESET_CATEGORIES: { id: PresetCategory; label: string }[] = [
  { id: "small", label: "Small" },
  { id: "medium", label: "Medium" },
  { id: "large", label: "Large" },
  { id: "festival", label: "Festival" },
  { id: "mainstage", label: "Mainstages" },
  { id: "village", label: "Village fest" },
];

const G = (top: number) => ({ kind: "ground" as const, top });
const R = (top: number) => ({ kind: "roof" as const, top });
const C = (top: number) => ({ kind: "ceiling" as const, top });
const band = (size: number): Act => ({ kind: "band", size });
const djSet = (size: number): Act => ({ kind: "dj", size });

export const PRESETS: Preset[] = ([
  // ------------------------------------------------------------------ mainstages
  // Big signature stages, each in the style of a kind of festival and its music.
  { id: "fairytale-valley", name: "Fairytale Valley", category: "mainstage", genre: "edm", act: djSet(4), colors: ["#a855f7", "#facc15", "#22d3ee"],
    tagline: "32 × 14 m · LED arch, confetti", description: "A storybook main stage: a giant LED arch framing a 26 m wall, twelve lasers, sparks, CO2, streamers and confetti for the big-room peak.",
    w: 32, d: 14, H: 2.4, rig: G(16), lines: [{ type: "wash", n: 14 }, { type: "moving-head", n: 18 }, { type: "moving-head", n: 18, beam: 3 }], led: { w: 26, h: 10, mode: "plasma" }, arch: true, imag: true, lasers: 12, floorBeams: 6, fog: 2, sfx: ["co2", "spark", "confetti", "streamer"], pa: "towers", barrier: true, haze: 0.75 },
  { id: "citadel", name: "Citadel mainstage", category: "mainstage", genre: "edm", act: djSet(2), colors: ["#ef4444", "#f59e0b", "#ffffff"],
    tagline: "30 × 14 m · roof, catwalk, fire", description: "A headline main stage under a big roof: a catwalk into the crowd, a 24 m LED wall, side screens, flames, pyro and CO2, ten lasers.",
    w: 30, d: 14, H: 2.2, rig: R(19), lines: [{ type: "wash", n: 14 }, { type: "moving-head", n: 16 }, { type: "moving-head", n: 16, beam: 3 }], led: { w: 24, h: 10, mode: "tunnel" }, runway: 7, imag: true, lasers: 10, floorBeams: 6, fog: 2, sfx: ["flame", "co2", "pyro", "flame"], pa: "towers", barrier: true, haze: 0.7 },
  { id: "riverside-park", name: "Riverside park arena", category: "mainstage", genre: "pop", act: band(7), colors: ["#22d3ee", "#f472b6", "#ffffff"],
    tagline: "22 × 13 m · roof, catwalk", description: "The open-air summer arena by the river: a roofed stage with a catwalk into the crowd, side screens and a warm pop and rock light show.",
    w: 22, d: 13, H: 1.8, rig: R(15), lines: [{ type: "wash", n: 10 }, { type: "spot", n: 8 }, { type: "moving-head", n: 12, beam: 4 }], led: { w: 18, h: 7, mode: "wave" }, runway: 6, imag: true, lasers: 2, fog: 2, sfx: ["confetti", "co2"], pa: "towers", barrier: true, haze: 0.5 },
  { id: "urban-vibe", name: "Urban vibe stage", category: "mainstage", genre: "techhouse", act: djSet(3), colors: ["#fb923c", "#22d3ee", "#ffffff"],
    tagline: "24 × 12 m · LED ring, tech house", description: "A city festival main stage for tech house and hip-hop: a round LED ring over the DJ, LED pillars, warm movers and CO2 on the drops.",
    w: 24, d: 12, H: 1.8, rig: G(14), lines: [{ type: "wash", n: 10 }, { type: "moving-head", n: 12 }, { type: "moving-head", n: 12, beam: 3 }], led: { w: 9, h: 9, mode: "tunnel" }, ledShape: "ring", pillars: true, imag: true, lasers: 6, floorBeams: 4, fog: 2, sfx: ["co2", "spark"], pa: "towers", barrier: true, haze: 0.75 },
  { id: "jungle-bass", name: "Jungle bass arena", category: "mainstage", genre: "dnb", act: djSet(2), colors: ["#a3e635", "#22c55e", "#facc15"],
    tagline: "22 × 12 m · drum & bass, lasers, flames", description: "A drum & bass arena: DJ and MC, a checker LED wall, ten green lasers, strobes and flames on the drop at 174 BPM.",
    w: 22, d: 12, H: 1.8, rig: G(13), lines: [{ type: "par", n: 10 }, { type: "moving-head", n: 12, beam: 3 }, { type: "moving-head", n: 12 }], led: { w: 18, h: 7, mode: "checker" }, pillars: true, lasers: 10, floorBeams: 6, fog: 2, sfx: ["flame", "co2"], pa: "towers", barrier: true, haze: 0.9 },
  { id: "liquid-lagoon", name: "Liquid lagoon", category: "mainstage", genre: "liquid", act: djSet(2), colors: ["#38bdf8", "#818cf8", "#e0f2fe"],
    tagline: "20 × 12 m · liquid drum & bass, bubbles", description: "A blue lakeside stage for liquid drum & bass: a wave LED wall, soft beams, bubbles and white sparks.",
    w: 20, d: 12, H: 1.6, rig: G(12), lines: [{ type: "wash", n: 10 }, { type: "moving-head", n: 10 }, { type: "moving-head", n: 10, beam: 4 }], led: { w: 16, h: 7, mode: "wave" }, lasers: 4, uplights: 6, fog: 2, sfx: ["bubble", "spark"], pa: "towers", barrier: true, haze: 0.6 },
  { id: "desert-temple", name: "Desert psy temple", category: "mainstage", genre: "psytrance", act: djSet(1), colors: ["#e879f9", "#84cc16", "#f59e0b"],
    tagline: "24 × 12 m · LED ring, psytrance", description: "A psytrance stage in the dunes: a big LED ring, LED pillars, fractal colours, eight lasers and CO2 at 145 BPM.",
    w: 24, d: 12, H: 1.6, rig: G(14), lines: [{ type: "wash", n: 10 }, { type: "moving-head", n: 12, beam: 3 }, { type: "moving-head", n: 12 }], led: { w: 10, h: 10, mode: "plasma" }, ledShape: "ring", pillars: true, lasers: 8, floorBeams: 4, fog: 2, sfx: ["co2", "spark"], pa: "towers", barrier: true, haze: 0.85 },
  { id: "warehouse-hard", name: "Warehouse hard techno", category: "mainstage", genre: "hardtechno", act: djSet(1), colors: ["#ef4444", "#ffffff", "#ef4444"],
    tagline: "20 × 10 m · strobes, 155 BPM", description: "An industrial warehouse for hard techno: rig flown off the ceiling beams on towers, a wall of strobes and beams, red lasers and thick haze.",
    w: 20, d: 10, H: 1.4, rig: C(15), lines: [{ type: "par", n: 10 }, { type: "moving-head", n: 14, beam: 2 }, { type: "moving-head", n: 12, beam: 3 }], led: { w: 16, h: 6, mode: "scan" }, lasers: 8, floorBeams: 6, fog: 2, pa: "towers", barrier: true, haze: 1 },
  { id: "sunset-melodic", name: "Sunset melodic stage", category: "mainstage", genre: "melodic", act: djSet(1), colors: ["#a78bfa", "#f472b6", "#fef3c7"],
    tagline: "22 × 12 m · LED arch, melodic techno", description: "An open-air sunset stage for melodic techno and afro house: a giant LED arch behind the DJ, soft beams sweeping the sky and thick haze.",
    w: 22, d: 12, H: 1.6, rig: G(13), lines: [{ type: "wash", n: 10 }, { type: "spot", n: 8 }, { type: "moving-head", n: 12, beam: 2 }], led: { w: 16, h: 7, mode: "plasma" }, arch: true, lasers: 6, uplights: 6, fog: 2, pa: "towers", barrier: true, haze: 0.9 },
  // ------------------------------------------------------------------ small
  { id: "corner-cafe", name: "Corner café", category: "small", genre: "acoustic", act: band(2), colors: ["#fbbf24", "#f97316", "#fff4d6"],
    tagline: "5 × 3 m · warm and close", description: "A low café corner: one light bar with warm washes, two uplights on the back wall, speakers on poles.",
    w: 5, d: 3.2, H: 0.3, deck: "#3b2f2a", rig: G(3.4), lines: [{ type: "wash", n: 4 }], uplights: 3, pa: "poles", haze: 0.15 },
  { id: "pub-backroom", name: "Pub back room", category: "small", genre: "rock", act: band(4), colors: ["#f59e0b", "#ef4444", "#ffffff"],
    tagline: "6.5 × 4.5 m · loud and red", description: "The pub's gig room: a truss of PARs over the band, red uplights, a fog machine and a small PA.",
    w: 6.6, d: 4.4, H: 0.5, rig: G(3.8), lines: [{ type: "par", n: 6 }, { type: "moving-head", n: 4 }], uplights: 2, fog: 1, pa: "poles", haze: 0.35 },
  { id: "basement-club", name: "Basement club", category: "small", genre: "techno", act: djSet(1), colors: ["#a855f7", "#22d3ee", "#22c55e"],
    tagline: "6 × 3.5 m · DJ, beams, laser", description: "A low-ceiling club: beam movers on one truss, an LED wall behind the DJ, a laser and heavy haze.",
    w: 6.2, d: 3.6, H: 0.6, rig: G(4.2), lines: [{ type: "moving-head", n: 5, beam: 5 }], uplights: 3, led: { w: 5, h: 2.2, mode: "plasma" }, lasers: 1, fog: 1, pa: "stacks", haze: 0.8 },
  { id: "rooftop-bar", name: "Rooftop bar", category: "small", genre: "house", act: djSet(2), colors: ["#f472b6", "#2dd4bf", "#fde68a"],
    tagline: "6 × 3.5 m · sunset house", description: "A rooftop DJ corner for sunset sets: pink PARs, a small LED wall and teal uplights.",
    w: 6, d: 3.6, H: 0.4, rig: G(3.8), lines: [{ type: "par", n: 5 }], led: { w: 4.4, h: 2, mode: "wave" }, uplights: 4, pa: "poles", haze: 0.25 },
  { id: "jazz-lounge", name: "Jazz lounge", category: "small", genre: "acoustic", act: band(3), colors: ["#1d4ed8", "#f59e0b", "#fff4d6"],
    tagline: "6 × 4 m · blue and amber", description: "Two bars: soft spots in front, blue washes behind. Smoky, low and quiet.",
    w: 6.6, d: 4.4, H: 0.4, deck: "#231c18", rig: G(4), lines: [{ type: "spot", n: 3 }, { type: "wash", n: 4 }], uplights: 2, fog: 1, pa: "poles", haze: 0.3 },
  // ------------------------------------------------------------------ medium
  { id: "rock-club", name: "Rock club", category: "medium", genre: "rock", act: band(5), colors: ["#f59e0b", "#b91c1c", "#ffffff"],
    tagline: "10 × 6 m · full band, sparks", description: "A rock club stage: PARs in front, movers behind, an LED wall on its own rig, spark fountains on the edge.",
    w: 10, d: 6, H: 1, rig: G(6.6), lines: [{ type: "par", n: 8 }, { type: "moving-head", n: 6 }], led: { w: 8, h: 3.4, mode: "solid", color: "#7f1d1d" }, uplights: 4, fog: 1, sfx: ["spark"], pa: "stacks", haze: 0.55 },
  { id: "club-main-room", name: "Club main room", category: "medium", genre: "edm", act: djSet(2), colors: ["#8b5cf6", "#22d3ee", "#22c55e"],
    tagline: "10 × 5 m · DJ, lasers, CO2", description: "The big room of a club: washes and beam movers, floor beams, four lasers, CO2 jets and a tunnel on the LED wall.",
    w: 10, d: 5, H: 1, rig: G(6.4), lines: [{ type: "wash", n: 6 }, { type: "moving-head", n: 8, beam: 4 }], led: { w: 9, h: 3.4, mode: "tunnel" }, floorBeams: 4, lasers: 4, fog: 2, sfx: ["co2"], pa: "stacks", haze: 0.8 },
  { id: "theatre-stage", name: "Theatre stage", category: "medium", genre: "theatre", act: band(4), colors: ["#fbbf24", "#3b82f6", "#fff4d6"],
    tagline: "12 × 8 m · three bars, cyclorama", description: "A theatre: profile spots, washes and movers on three truss bars, a blue cyclorama and footlights.",
    w: 12, d: 8, H: 1, deck: "#1f1b19", rig: C(11), lines: [{ type: "spot", n: 6 }, { type: "wash", n: 6 }, { type: "moving-head", n: 4 }], led: { w: 10.6, h: 4.4, mode: "wave", color: "#1e3a8a" }, uplights: 6, pa: "poles", haze: 0.3 },
  { id: "pop-showcase", name: "Pop showcase", category: "medium", genre: "pop", act: band(6), colors: ["#ec4899", "#a855f7", "#ffffff"],
    tagline: "12 × 7 m · pink, pillars, confetti", description: "A label showcase: LED wall and LED pillars, washes and movers, CO2 and confetti on the edge, PA towers.",
    w: 12, d: 7, H: 1.2, rig: G(8), lines: [{ type: "wash", n: 6 }, { type: "moving-head", n: 8 }], led: { w: 9.6, h: 4.4, mode: "bars" }, pillars: true, sfx: ["co2", "confetti"], pa: "towers", haze: 0.5 },
  { id: "block-party", name: "Block party", category: "medium", genre: "hiphop", act: djSet(3), colors: ["#facc15", "#7c3aed", "#ffffff"],
    tagline: "10 × 6 m · DJ + MCs, flames", description: "A street block party: DJ and two MCs, gold PARs, purple movers, an LED wall on the beat and flames.",
    w: 10, d: 6, H: 1, rig: G(6.6), lines: [{ type: "par", n: 6 }, { type: "moving-head", n: 6 }], led: { w: 8, h: 3.6, mode: "beat" }, floorBeams: 2, sfx: ["flame"], pa: "stacks", haze: 0.5 },
  // ------------------------------------------------------------------ large
  { id: "arena-tour", name: "Arena tour", category: "large", genre: "rock", act: band(7), colors: ["#a855f7", "#38bdf8", "#ffffff"],
    tagline: "18 × 12 m · three truss lines, PA towers", description: "An arena show: three truss lines on towers, a 16 m LED wall, line arrays on PA towers, side screens, flames and CO2.",
    w: 18, d: 12, H: 1.6, rig: C(20), lines: [{ type: "wash", n: 10 }, { type: "moving-head", n: 12 }, { type: "moving-head", n: 10, beam: 4 }], led: { w: 16, h: 7, mode: "plasma" }, imag: true, fog: 2, sfx: ["flame", "co2"], pa: "towers", barrier: true, haze: 0.6 },
  { id: "city-park", name: "City park stage", category: "large", genre: "pop", act: band(5), colors: ["#f59e0b", "#ef4444", "#ffffff"],
    tagline: "14 × 10 m · roof, PA towers", description: "A summer park stage under a roof: three truss lines on towers, PA towers, CO2 and confetti.",
    w: 14, d: 10, H: 1.6, rig: R(11), lines: [{ type: "wash", n: 8 }, { type: "moving-head", n: 8 }, { type: "par", n: 6 }], led: { w: 10, h: 5, mode: "wave" }, fog: 2, sfx: ["co2", "confetti"], pa: "towers", barrier: true, haze: 0.5 },
  { id: "concert-hall", name: "Concert hall", category: "large", genre: "theatre", act: band(8), colors: ["#fde68a", "#60a5fa", "#fff4d6"],
    tagline: "16 × 10 m · big band, starry wall", description: "A concert hall for a big band: profile spots, warm washes, a starfield on the LED wall and gentle uplights.",
    w: 16, d: 10, H: 1.2, deck: "#211a16", rig: C(14), lines: [{ type: "spot", n: 6 }, { type: "wash", n: 8 }, { type: "moving-head", n: 6 }], led: { w: 12, h: 5, mode: "stars" }, uplights: 6, pa: "towers", haze: 0.35 },
  { id: "techno-hangar", name: "Techno hangar", category: "large", genre: "techno", act: djSet(1), colors: ["#ef4444", "#ffffff", "#ef4444"],
    tagline: "16 × 8 m · strobes, floor beams, lasers", description: "An aircraft hangar rave: strobing PARs, beam movers, six floor beams, six red lasers and a scanning LED wall.",
    w: 16, d: 8, H: 1.4, deck: "#1a1a1c", rig: C(14), lines: [{ type: "par", n: 8 }, { type: "moving-head", n: 10, beam: 3 }], led: { w: 14, h: 5, mode: "scan" }, floorBeams: 6, lasers: 6, fog: 2, pa: "towers", barrier: true, haze: 0.95 },
  { id: "tv-gala", name: "TV gala", category: "large", genre: "theatre", act: band(6), colors: ["#facc15", "#2563eb", "#ffffff"],
    tagline: "18 × 10 m · gold, pillars, confetti", description: "A televised gala: spots, washes and movers, a gold LED wall, LED pillars and confetti for the winner.",
    w: 18, d: 10, H: 1.2, rig: C(16), lines: [{ type: "spot", n: 8 }, { type: "wash", n: 10 }, { type: "moving-head", n: 12 }], led: { w: 14, h: 6, mode: "wave" }, pillars: true, sfx: ["confetti", "co2"], pa: "towers", haze: 0.4 },
  // ------------------------------------------------------------------ festival
  { id: "rock-festival", name: "Rock festival", category: "festival", genre: "rock", act: band(6), colors: ["#06b6d4", "#e879f9", "#ffffff"],
    tagline: "24 × 14 m · roof, flames, lasers", description: "A festival main stage for a headline band: big roof, 20 m LED wall, side screens, PA towers, flames, CO2 and lasers.",
    w: 24, d: 14, H: 2, rig: R(16), lines: [{ type: "wash", n: 12 }, { type: "moving-head", n: 14 }, { type: "moving-head", n: 14, beam: 3 }], led: { w: 20, h: 9, mode: "wave" }, imag: true, lasers: 4, fog: 2, sfx: ["flame", "co2", "flame", "confetti"], pa: "towers", barrier: true, haze: 0.7 },
  { id: "edm-festival", name: "EDM festival", category: "festival", genre: "edm", act: djSet(2), colors: ["#a855f7", "#22d3ee", "#22c55e"],
    tagline: "28 × 14 m · 24 m LED, 12 lasers", description: "The big EDM main stage: a 24 m LED wall, twelve lasers, floor beams, CO2, flames, sparks and confetti.",
    w: 28, d: 14, H: 2.2, rig: R(20), lines: [{ type: "wash", n: 14 }, { type: "moving-head", n: 16 }, { type: "moving-head", n: 16, beam: 3 }], led: { w: 24, h: 11, mode: "tunnel" }, imag: true, lasers: 12, floorBeams: 8, fog: 2, sfx: ["co2", "flame", "confetti", "spark"], pa: "towers", barrier: true, haze: 0.75 },
  { id: "urban-festival", name: "Urban festival", category: "festival", genre: "hiphop", act: djSet(3), colors: ["#a855f7", "#f43f5e", "#22d3ee"],
    tagline: "22 × 12 m · DJ + MCs, pyro", description: "A rap festival: DJ on a riser, two MCs, bars on the LED wall, side screens, lasers and flames.",
    w: 22, d: 12, H: 1.8, rig: R(14), lines: [{ type: "wash", n: 10 }, { type: "moving-head", n: 12 }, { type: "par", n: 8 }], led: { w: 14, h: 7, mode: "bars" }, imag: true, lasers: 8, fog: 2, sfx: ["flame", "co2"], pa: "towers", barrier: true, haze: 0.75 },
  { id: "summer-pop", name: "Summer pop festival", category: "festival", genre: "pop", act: band(8), colors: ["#f472b6", "#facc15", "#ffffff"],
    tagline: "24 × 14 m · rainbow wall, confetti", description: "A sunny pop festival: rainbow LED wall and pillars, spots and movers, confetti and CO2 on every chorus.",
    w: 24, d: 14, H: 2, rig: R(16), lines: [{ type: "wash", n: 12 }, { type: "spot", n: 8 }, { type: "moving-head", n: 14 }], led: { w: 18, h: 8, mode: "rainbow" }, imag: true, pillars: true, fog: 2, sfx: ["confetti", "co2"], pa: "towers", barrier: true, haze: 0.5 },
  { id: "trance-festival", name: "Trance festival", category: "festival", genre: "trance", act: djSet(1), colors: ["#38bdf8", "#818cf8", "#ffffff"],
    tagline: "26 × 14 m · lasers and beams", description: "A trance main stage: blue washes, beam fans, ten lasers, floor beams, CO2 and sparks on the drops.",
    w: 26, d: 14, H: 2, rig: R(18), lines: [{ type: "wash", n: 12 }, { type: "moving-head", n: 14, beam: 3 }, { type: "moving-head", n: 14 }], led: { w: 22, h: 10, mode: "wave" }, lasers: 10, floorBeams: 6, fog: 2, sfx: ["co2", "spark"], pa: "towers", barrier: true, haze: 0.8 },
  // ------------------------------------------------------------------ village fest
  { id: "village-green", name: "Village green", category: "village", genre: "party", act: band(5), colors: ["#ef4444", "#facc15", "#ffffff"],
    tagline: "8 × 6 m · mobile stage, party band", description: "The mobile stage on the village green: a small roof, PARs and a few movers and speaker stacks.",
    w: 8, d: 6, H: 1.2, rig: R(7.5), lines: [{ type: "par", n: 6 }, { type: "moving-head", n: 4 }], uplights: 2, fog: 1, pa: "stacks", haze: 0.2 },
  { id: "harvest-fest", name: "Harvest festival", category: "village", genre: "folk", act: band(6), colors: ["#f59e0b", "#84cc16", "#fff4d6"],
    tagline: "10 × 6 m · folk band, warm light", description: "A harvest fest stage for a folk band: amber PARs, green washes behind and uplights.",
    w: 10, d: 6, H: 1.2, deck: "#4a3424", rig: R(7.5), lines: [{ type: "par", n: 8 }, { type: "wash", n: 4 }], uplights: 4, pa: "stacks", haze: 0.15 },
  { id: "town-square", name: "Town square", category: "village", genre: "pop", act: band(4), colors: ["#3b82f6", "#f472b6", "#ffffff"],
    tagline: "10 × 7 m · LED wall, confetti", description: "The town day concert on the main square: roofed mobile stage, a small LED wall, movers and a confetti finale.",
    w: 10, d: 7, H: 1.4, rig: R(8.5), lines: [{ type: "wash", n: 6 }, { type: "moving-head", n: 6 }], led: { w: 6, h: 3, mode: "wave" }, sfx: ["confetti"], pa: "stacks", haze: 0.3 },
  { id: "summer-night", name: "Summer night party", category: "village", genre: "party", act: djSet(2), colors: ["#a855f7", "#f59e0b", "#22c55e"],
    tagline: "8 × 5 m · DJ, lasers, rainbow", description: "The village summer night: a DJ and an MC, a rainbow LED wall, two lasers, movers and fog.",
    w: 8, d: 5, H: 1, rig: R(7.5), lines: [{ type: "par", n: 6 }, { type: "moving-head", n: 4 }], led: { w: 5, h: 2.6, mode: "rainbow" }, lasers: 2, fog: 1, pa: "stacks", haze: 0.5 },
  { id: "lakeside-fest", name: "Lakeside fest", category: "village", genre: "rock", act: band(5), colors: ["#0ea5e9", "#f59e0b", "#ffffff"],
    tagline: "12 × 8 m · rock by the lake", description: "A lakeside rock evening: three light lines under the roof, an LED wall, sparks on the edge and stacks.",
    w: 12, d: 8, H: 1.4, rig: R(9.5), lines: [{ type: "par", n: 8 }, { type: "moving-head", n: 6 }, { type: "wash", n: 6 }], led: { w: 8, h: 3.4, mode: "solid" }, sfx: ["spark"], pa: "stacks", haze: 0.4 },
] satisfies StageSpec[]).map((s) => ({ ...s, build: (act: Act = s.act) => buildStage(s, act) }));

const isWhite = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return Math.min(n >> 16, (n >> 8) & 255, n & 255) > 200;
};

/** The show colours of a preset: its first two real colours, then an accent. */
export function palette(p: Preset) {
  const col = p.colors.filter((c) => !isWhite(c));
  return { a: col[0] ?? "#3b82f6", b: col[1] ?? col[0] ?? "#8b5cf6", c: col[2] ?? "#ffffff" };
}

/** Builds a preset including its DMX patch and its cue list. */
/** Never moved by settle(): the frame of the stage and what is meant to touch (performers). */
const FIXED = new Set<ItemType>(["stage", "riser", "truss", "truss-tower", "roof", "barrier", "stairs", "ledwall", "led-ring", "led-arch", "line-array"]);

/**
 * Pushes gear that overlaps other gear sideways (x) until it stands free: a fixture hung where
 * another one already hangs, a lip bar under a flame unit, a distro placed on the stairs.
 * Performers may stand close to their instrument, and items resting on a deck are not overlaps.
 */
function settle(objects: StageObject[]): StageObject[] {
  const out = objects.map((o) => ({ ...o }));
  const box = (o: StageObject) => {
    const turned = Math.abs(o.yaw ?? 0) % 180 === 90;
    const w = turned ? o.d : o.w;
    const d = turned ? o.w : o.d;
    return { x0: o.x - w / 2, x1: o.x + w / 2, y0: o.y - d / 2, y1: o.y + d / 2, z0: o.z, z1: o.z + o.h };
  };
  // 5 cm air between neighbours; resting on top of something (equal heights) is not a hit
  const hit = (a: StageObject, b: StageObject, gap = 0.05, e = 0.03) => {
    const p = box(a);
    const q = box(b);
    return p.x0 < q.x1 + gap && q.x0 < p.x1 + gap && p.y0 < q.y1 + gap && q.y0 < p.y1 + gap && p.z0 < q.z1 - e && q.z0 < p.z1 - e;
  };
  const person = (o: StageObject) => o.type.startsWith("person-");
  for (let i = 0; i < out.length; i++) {
    const o = out[i];
    if (FIXED.has(o.type) || person(o)) continue;
    const others = out.filter((x, j) => j !== i && x.type !== "roof" && !(person(x) && (o.type === "drum-kit" || o.type === "mic" || o.type === "booth" || o.type === "keyboard")));
    if (!others.some((x) => hit(o, x))) continue;
    const x0 = o.x;
    for (let k = 1; k <= 40; k++) {
      const dx = Math.ceil(k / 2) * 0.1 * (k % 2 ? 1 : -1);
      o.x = Math.round((x0 + dx) * 100) / 100;
      if (!others.some((x) => hit(o, x))) break;
      if (k === 40) o.x = x0;
    }
  }
  return out;
}

export function buildPreset(p: Preset, act: Act = p.act, genre = p.genre): PresetResult {
  const r0 = p.build(act);
  const r = { ...r0, objects: settle(r0.objects) };
  // the full cable plan comes with the stage: power, DMX, audio (stagebox, consoles), video
  const wired = autoWire(r.objects, [], ["power", "dmx", "audio", "video", "network"]);
  const objects = autoPatch(settle(wired.objects));
  const g = GENRES.find((x) => x.id === genre);
  return { ...r, objects, bpm: g?.bpm ?? 120, cables: wired.cables, cues: stageCues(objects, genre, palette(p), p.id) };
}
