import type { Effects, SfxKind } from "./types";

/**
 * Automatic light show programs – common concert lighting looks.
 * Steps are measured in tempo beats, so they follow the BPM, tap tempo and follow mode.
 */
export interface ShowStep {
  beats: number;
  fx: Partial<Effects>;
  /** Group colors ("all" = every light). */
  colors?: Record<string, string>;
  /** Group levels (0..1); missing groups stay unchanged. */
  levels?: Record<string, number>;
  fire?: SfxKind[];
  label?: string;
}

export interface Show {
  id: string;
  name: string;
  desc: string;
  color: string;
  steps: ShowStep[];
}

/** Every step starts from this, so effects of the previous step do not linger. */
export const FX_RESET: Partial<Effects> = {
  strobe: false,
  rainbow: false,
  chase: false,
  movement: "none",
  dimmerFx: "none",
  colorFx: "none",
  target: "all",
  speed: 1,
};

const all = (c: string) => ({ all: c });
const ALL_ON = { A: 1, B: 1, C: 1, D: 1, E: 1, F: 1 };

export const SHOWS: Show[] = [
  {
    id: "edm",
    name: "EDM Build & Drop",
    desc: "Build-up with an accelerating chase and strobe, then the drop: rainbow, ballyhoo, CO2.",
    color: "#22d3ee",
    steps: [
      { beats: 8, label: "Intro", fx: { movement: "sweep", dimmerFx: "breathe" }, colors: all("#1e40af"), levels: ALL_ON },
      { beats: 8, label: "Build 1", fx: { chase: true, movement: "fan" }, colors: all("#ffffff") },
      { beats: 4, label: "Build 2", fx: { chase: true, dimmerFx: "pulse", movement: "fan" }, colors: all("#e0f2fe") },
      { beats: 4, label: "Riser", fx: { strobe: true, strobeRate: 14 }, colors: all("#ffffff") },
      { beats: 1, label: "Silence", fx: { dimmerFx: "none" }, levels: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 } },
      { beats: 16, label: "DROP", fx: { rainbow: true, chase: true, movement: "ballyhoo" }, levels: ALL_ON, fire: ["co2", "confetti"] },
      { beats: 8, label: "Drop 2", fx: { colorFx: "colorchase", movement: "circle", dimmerFx: "oddeven" } },
      { beats: 8, label: "Drop 3", fx: { rainbow: true, movement: "cross", dimmerFx: "wave" }, fire: ["co2"] },
    ],
  },
  {
    id: "rock",
    name: "Rock Anthem",
    desc: "Red-amber flashes on the beat, fan movement, flames in the chorus.",
    color: "#ef4444",
    steps: [
      { beats: 8, label: "Verse", fx: { dimmerFx: "oddeven", movement: "fan" }, colors: { all: "#dc2626", A: "#f59e0b" }, levels: ALL_ON },
      { beats: 8, label: "Pre-chorus", fx: { chase: true, movement: "sweep" }, colors: { all: "#f59e0b" } },
      { beats: 8, label: "Chorus", fx: { movement: "fan", dimmerFx: "pulse" }, colors: { all: "#ffffff", B: "#dc2626" }, fire: ["flame"] },
      { beats: 4, label: "Break", fx: { strobe: true, strobeRate: 10 }, colors: all("#ffffff") },
      { beats: 8, label: "Chorus 2", fx: { colorFx: "fire", movement: "ballyhoo" }, fire: ["flame", "spark"] },
    ],
  },
  {
    id: "disco",
    name: "Disco Fever",
    desc: "Color chase, sparkle and circles – classic disco vibe.",
    color: "#e879f9",
    steps: [
      { beats: 8, label: "Groove", fx: { colorFx: "colorchase", movement: "circle" }, levels: ALL_ON },
      { beats: 8, label: "Sparkle", fx: { rainbow: true, dimmerFx: "sparkle", movement: "figure8" } },
      { beats: 8, label: "Wave", fx: { colorFx: "colorchase", dimmerFx: "wave", movement: "wave" } },
      { beats: 8, label: "Party", fx: { rainbow: true, chase: true, movement: "random" }, fire: ["confetti"] },
    ],
  },
  {
    id: "chill",
    name: "Chill Ocean Wash",
    desc: "Slow breathing blue-teal waves with a gentle sweep. Lounge, ambient.",
    color: "#38bdf8",
    steps: [
      { beats: 16, label: "Ocean", fx: { colorFx: "ocean", dimmerFx: "breathe", movement: "sweep" }, levels: ALL_ON },
      { beats: 16, label: "Deep", fx: { colorFx: "ocean", dimmerFx: "wave", movement: "wave" } },
      { beats: 16, label: "Purple", fx: { dimmerFx: "breathe", movement: "figure8" }, colors: all("#7c3aed") },
    ],
  },
  {
    id: "strobe",
    name: "Strobe Madness",
    desc: "White strobe, lightning and a fast chase – hard techno.",
    color: "#f8fafc",
    steps: [
      { beats: 4, label: "Strobe", fx: { strobe: true, strobeRate: 16 }, colors: all("#ffffff"), levels: ALL_ON },
      { beats: 4, label: "Lightning", fx: { dimmerFx: "lightning" }, colors: all("#e0f2fe") },
      { beats: 4, label: "Chase", fx: { chase: true, movement: "cross" }, colors: all("#ffffff") },
      { beats: 4, label: "Sparkle", fx: { dimmerFx: "sparkle", movement: "random" }, colors: all("#ffffff") },
    ],
  },
  {
    id: "police",
    name: "Police / Alarm",
    desc: "Alternating red and blue, fast odd/even flashing.",
    color: "#3b82f6",
    steps: [
      { beats: 8, label: "Siren", fx: { colorFx: "twotone", colorA: "#ef4444", colorB: "#2563eb", dimmerFx: "oddeven", movement: "sweep" }, levels: ALL_ON },
      { beats: 4, label: "Flasher", fx: { colorFx: "twotone", colorA: "#ef4444", colorB: "#2563eb", strobe: true, strobeRate: 8 } },
    ],
  },
  {
    id: "sunrise",
    name: "Sunrise",
    desc: "From deep blue through amber to white – a slow, ceremonial opener.",
    color: "#fbbf24",
    steps: [
      { beats: 8, label: "Night", fx: { dimmerFx: "breathe" }, colors: all("#1e1b4b"), levels: { A: 0.3, B: 0.5, C: 0.3, D: 0.2, E: 0.3, F: 0.3 } },
      { beats: 8, label: "Dawn", fx: {}, colors: all("#9d174d"), levels: { A: 0.5, B: 0.7, C: 0.5, D: 0.4, E: 0.5, F: 0.5 } },
      { beats: 8, label: "Sunrise", fx: { movement: "sweep" }, colors: all("#f59e0b"), levels: { A: 0.8, B: 0.9, C: 0.8, D: 0.6, E: 0.8, F: 0.8 } },
      { beats: 8, label: "Daylight", fx: { movement: "fan" }, colors: all("#fff7e0"), levels: ALL_ON, fire: ["spark"] },
    ],
  },
  {
    id: "storm",
    name: "Thunderstorm",
    desc: "Dark blue base, random lightning strikes and thick haze.",
    color: "#a5b4fc",
    steps: [
      { beats: 8, label: "Storm", fx: { dimmerFx: "lightning", movement: "random" }, colors: all("#c7d2fe"), levels: ALL_ON },
      { beats: 8, label: "Calm", fx: { dimmerFx: "breathe" }, colors: all("#1e3a8a") },
      { beats: 4, label: "Strike", fx: { strobe: true, strobeRate: 18 }, colors: all("#ffffff"), fire: ["co2"] },
    ],
  },
  {
    id: "tunnel",
    name: "Techno Tunnel",
    desc: "Cyan-white waves and crossing beams with short strobe hits.",
    color: "#06b6d4",
    steps: [
      { beats: 8, label: "Tunnel", fx: { dimmerFx: "wave", movement: "cross" }, colors: { all: "#06b6d4", A: "#ffffff" }, levels: ALL_ON },
      { beats: 8, label: "Pump", fx: { dimmerFx: "pulse", movement: "wave" }, colors: all("#22d3ee") },
      { beats: 2, label: "Hit", fx: { strobe: true, strobeRate: 15 }, colors: all("#ffffff") },
      { beats: 8, label: "Spiral", fx: { chase: true, movement: "circle" }, colors: { all: "#0e7490", A: "#ffffff" }, fire: ["co2"] },
    ],
  },
  {
    id: "pop",
    name: "Pop Party",
    desc: "Rainbow, figure-8 movement, confetti finale.",
    color: "#f472b6",
    steps: [
      { beats: 8, label: "Verse", fx: { colorFx: "twotone", colorA: "#f472b6", colorB: "#38bdf8", movement: "figure8" }, levels: ALL_ON },
      { beats: 8, label: "Chorus", fx: { rainbow: true, chase: true, movement: "circle" } },
      { beats: 8, label: "Bridge", fx: { dimmerFx: "sparkle", movement: "wave" }, colors: all("#f9a8d4") },
      { beats: 8, label: "Finale", fx: { rainbow: true, movement: "ballyhoo", dimmerFx: "pulse" }, fire: ["confetti", "co2", "spark"] },
    ],
  },
  {
    id: "hiphop",
    name: "Hip-Hop Bounce",
    desc: "Beat-locked hits and nods, gold and white, flames on the hook. Tap along for the groove.",
    color: "#f59e0b",
    steps: [
      { beats: 8, label: "Verse", fx: { dimmerFx: "beat", movement: "nod" }, colors: { all: "#f59e0b", A: "#ffffff" }, levels: ALL_ON },
      { beats: 8, label: "Bounce", fx: { dimmerFx: "halves", movement: "snap" }, colors: all("#ffffff") },
      { beats: 8, label: "Hook", fx: { colorFx: "beatcolor", dimmerFx: "beat", movement: "fan" }, fire: ["flame"] },
      { beats: 4, label: "Stop", fx: { dimmerFx: "stack", movement: "converge" }, colors: all("#fbbf24") },
    ],
  },
  {
    id: "trance",
    name: "Trance Euphoria",
    desc: "Long gradient builds, a ramping riser into a blinding white drop with spiral beams.",
    color: "#8b5cf6",
    steps: [
      { beats: 16, label: "Breakdown", fx: { colorFx: "gradient", colorA: "#8b5cf6", colorB: "#06b6d4", dimmerFx: "breathe", movement: "pendulum" }, levels: ALL_ON },
      { beats: 8, label: "Riser", fx: { dimmerFx: "ramp", movement: "spiral", speed: 2 }, colors: all("#e0e7ff") },
      { beats: 4, label: "Snare roll", fx: { dimmerFx: "beat", speed: 4 }, colors: all("#ffffff") },
      { beats: 16, label: "Drop", fx: { colorFx: "aurora", dimmerFx: "pulse", movement: "spiral" }, fire: ["co2", "confetti"] },
      { beats: 8, label: "Anthem", fx: { rainbow: true, dimmerFx: "pingpong", movement: "converge" } },
    ],
  },
  {
    id: "heartbeat",
    name: "Heartbeat",
    desc: "Red double-pulse on every two beats with nodding beams – tense intros, countdowns.",
    color: "#ef4444",
    steps: [
      { beats: 8, label: "Pulse", fx: { dimmerFx: "heartbeat", movement: "nod" }, colors: all("#dc2626"), levels: ALL_ON },
      { beats: 8, label: "Faster", fx: { dimmerFx: "heartbeat", movement: "nod", speed: 2 }, colors: all("#ef4444") },
      { beats: 4, label: "Flatline", fx: { dimmerFx: "pingpong", speed: 2 }, colors: all("#ffffff") },
    ],
  },
  {
    id: "neon",
    name: "Neon City",
    desc: "Neon palette per fixture, jumping beam positions on every beat, ping-pong runs.",
    color: "#ff2bd6",
    steps: [
      { beats: 8, label: "Neon", fx: { colorFx: "neon", dimmerFx: "beat", movement: "snap" }, levels: ALL_ON },
      { beats: 8, label: "Runner", fx: { colorFx: "neon", dimmerFx: "pingpong", movement: "cross" } },
      { beats: 8, label: "Grid", fx: { colorFx: "gradient", colorA: "#ff2bd6", colorB: "#00f0ff", dimmerFx: "oddeven", movement: "circle" }, fire: ["co2"] },
    ],
  },
  {
    id: "metal",
    name: "Metal Inferno",
    desc: "Fire colors, double-time hits, halves and flame bursts – heavy riffs.",
    color: "#f97316",
    steps: [
      { beats: 8, label: "Riff", fx: { colorFx: "fire", dimmerFx: "beat", movement: "nod", speed: 2 }, levels: ALL_ON },
      { beats: 8, label: "Gallop", fx: { colorFx: "fire", dimmerFx: "halves", movement: "fan" }, fire: ["flame"] },
      { beats: 4, label: "Breakdown", fx: { strobe: true, strobeRate: 12 }, colors: all("#ffffff"), fire: ["flame", "spark"] },
      { beats: 8, label: "Solo", fx: { dimmerFx: "stack", movement: "ballyhoo" }, colors: { all: "#f97316", A: "#ffffff" } },
    ],
  },
  {
    id: "aurora",
    name: "Aurora Ambient",
    desc: "Northern lights: slow aurora colors, spiral drifts, ice sparkle. Ambient, cinematic.",
    color: "#34d399",
    steps: [
      { beats: 16, label: "Aurora", fx: { colorFx: "aurora", dimmerFx: "wave", movement: "spiral", speed: 0.5 }, levels: ALL_ON },
      { beats: 16, label: "Ice", fx: { colorFx: "ice", dimmerFx: "breathe", movement: "pendulum", speed: 0.5 } },
      { beats: 16, label: "Dusk", fx: { colorFx: "sunset", dimmerFx: "breathe", movement: "sweep", speed: 0.25 } },
    ],
  },
  {
    id: "finale",
    name: "Grand Finale",
    desc: "Stack build to a blinder, then everything: rainbow, ballyhoo and every SFX machine.",
    color: "#facc15",
    steps: [
      { beats: 8, label: "Stack", fx: { dimmerFx: "stack", movement: "converge" }, colors: all("#fbbf24"), levels: ALL_ON },
      { beats: 4, label: "Ramp", fx: { dimmerFx: "ramp", movement: "spiral", speed: 2 }, colors: all("#ffffff") },
      { beats: 2, label: "Blinder", fx: {}, colors: all("#ffffff") },
      { beats: 16, label: "Everything", fx: { rainbow: true, chase: true, movement: "ballyhoo", dimmerFx: "beat" }, fire: ["co2", "confetti", "spark", "flame"] },
    ],
  },
];
