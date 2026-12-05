import type { LedMode, SfxKind } from "../types";
import { aimAt, builder, laserRow, type PresetCategory, type Venue } from "./builder";
import { type Add, band, barrier, dancers, dj, hang, hOf, ledGround, paTowers, r2, roof, stairs, subLine, trussLine } from "./rigs";

/**
 * The 25 built-in stages: five each of small, medium, large, festival and village-fest stages.
 * Every stage is described by a short spec and built by one generator, so all of them follow the
 * same rules: truss towers and roof columns stand on the floor outside the deck, LED walls hang
 * on their own rigs (never on a light truss), light trusses hang in front of and above the LED,
 * and the act (a band of 1–8 or a DJ set of 1–4) is placed to fit the deck.
 */

export type ActKind = "band" | "dj";
export interface Act {
  kind: ActKind;
  /** People on stage: band 1–8, DJ set 1–4 (DJ, MCs, dancers). */
  size: number;
}

/** Largest band that fits a stage of this size. */
const MAX_BAND: Record<PresetCategory, number> = { small: 4, medium: 6, large: 8, festival: 8, mainstage: 8, village: 6 };

/** Most people of an act that fit the deck: shallow decks have no room for a drum kit and a singer. */
export function actMax(s: Pick<StageSpec, "category" | "w" | "d">, kind: ActKind) {
  if (kind === "dj") return s.w < 8 ? 3 : 4;
  return s.d < 4.2 ? 2 : MAX_BAND[s.category];
}

export const ACT_LABELS: Record<ActKind, string[]> = {
  band: ["Solo singer", "Duo", "Trio", "4-piece band", "5-piece band", "6-piece band", "7-piece band", "8-piece band"],
  dj: ["DJ", "DJ + MC", "DJ + 2 MCs", "DJ, MCs + dancers"],
};

type Fixture = "par" | "wash" | "spot" | "moving-head";

export interface StageSpec {
  id: string;
  name: string;
  tagline: string;
  description: string;
  category: PresetCategory;
  /** Main colours: a (key), b (second), c (accent). */
  colors: [string, string, string];
  /** Show style: picks the cues and the tempo (see showCues GENRES). */
  genre: string;
  act: Act;
  /** Deck width, depth, height (m). */
  w: number;
  d: number;
  H: number;
  deck?: string;
  /** Rig: ground trusses at this height, a roof of this height, or flown from an arena ceiling. */
  rig: { kind: "ground"; top: number } | { kind: "roof"; top: number } | { kind: "ceiling"; top: number };
  /** Light lines front to back (1–3) and their fixtures. */
  lines: { type: Fixture; n: number; beam?: number }[];
  /** LED wall behind the act (w × h), its content and colour. */
  led?: { w: number; h: number; mode: LedMode; color?: string };
  /** Side screens (IMAG) left and right of the stage. */
  imag?: boolean;
  /** LED pillars at the back corners of the deck. */
  pillars?: boolean;
  /** Back row on the deck: floor beams, uplights, lasers, fog. */
  floorBeams?: number;
  uplights?: number;
  lasers?: number;
  fog?: number;
  /** LED bars along the front edge. */
  lipBars?: number;
  /** Effects along the front edge, alternating. */
  sfx?: SfxKind[];
  pa: "poles" | "stacks" | "towers";
  barrier?: boolean;
  // ---- signature set pieces
  /** Round LED ring on its own header instead of the flat wall. */
  ledShape?: "wall" | "ring";
  /** Giant LED arch standing behind the stage, framing everything. */
  arch?: boolean;
  /** Catwalk from the deck into the crowd (length, m). */
  runway?: number;
  haze: number;
}

const ROLES = ["lead", "guitar", "drums", "bass", "keys", "guitar2", "bvox", "bvox2"] as const;

/** The band on the deck: lead singer in front, drums on a riser at the back, the rest around. */
function placeBand(add: Add, s: StageSpec, n: number) {
  const { w, d, H } = s;
  const half = w / 2 - 1;
  const roles = new Set(ROLES.slice(0, Math.max(1, n)));
  const drums = roles.has("drums");
  const riser = drums && w >= 10 ? (H >= 1.4 ? 0.6 : 0.4) : 0;
  // players stand clear of the drum kit / riser in the middle
  const side = Math.min(half * 0.95, Math.max(half * 0.55, drums ? (riser ? 2.1 : 1.6) : 0.9));
  const front = d / 2;
  const back = -d / 2 + 1.35;
  const vocals = [0];
  if (roles.has("bvox")) vocals.push(r2(half * 0.42));
  if (roles.has("bvox2")) vocals.unshift(r2(-half * 0.42));
  band(add, {
    H,
    front,
    back,
    vocals,
    drums: drums ? 0 : undefined,
    riser,
    guitars: [roles.has("guitar") ? r2(-side) : null, roles.has("guitar2") ? r2(half * 0.95) : null].filter((x): x is number => x !== null),
    bass: roles.has("bass") ? r2(side) : undefined,
    keys: roles.has("keys") ? [r2(-half * 0.95)] : undefined,
  });
}

/** DJ set: booth (on a riser on bigger decks), MCs at the front, dancers on the sides. */
function placeDj(add: Add, s: StageSpec, n: number) {
  const { w, d, H } = s;
  const half = w / 2 - 1;
  const riser = w >= 10 ? (H >= 1.4 ? 0.8 : 0.5) : 0;
  dj(add, 0, -d / 2 + 1.9, H, riser);
  // MCs stand in front, clear of the booth / riser; dancers further out
  const mc = r2(Math.max(half * 0.45, riser ? 2.5 : 1.5));
  if (n >= 2) band(add, { H, front: d / 2, back: -d / 2 + 1.35, vocals: n >= 3 ? [-mc, mc] : [mc] });
  if (n >= 4) dancers(add, [r2(-Math.max(half * 0.92, mc + 1.1)), r2(Math.max(half * 0.92, mc + 1.1))], r2(-d / 2 + 2.2), H);
}

/** Positions across the back of the deck, kept clear of the drum / DJ riser in the middle. */
function backXs(n: number, w: number, keepClear: number) {
  const xs: number[] = [];
  const half = w / 2 - 0.45;
  const pool = Array.from({ length: 41 }, (_, i) => -half + (2 * half * i) / 40).filter((x) => Math.abs(x) > keepClear);
  for (let i = 0; i < n; i++) xs.push(r2(pool[Math.round(((pool.length - 1) * (i + 0.5)) / n)] ?? 0));
  return xs;
}

/** Make and model of a fixture by its job (made-up brands, see catalog BRAND). */
function model(type: Fixture, beam: number) {
  if (type === "moving-head") return beam <= 4 ? "Lumivox Beam 7R" : beam <= 9 ? "Lumivox Spot 450" : "Lumivox Hybrid 380";
  if (type === "wash") return "Halcyra Wash 19";
  if (type === "spot") return "Prismatek Profile 750";
  return "Ferrolux PAR 18";
}

export function buildStage(s: StageSpec, act: Act): Venue {
  const { objs, add, row } = builder();
  const { w, d, H } = s;
  const [a, b, c] = s.colors;
  add("stage", 0, 0, 0, { w, d, h: H, name: "Stage", ...(s.deck ? { color: s.deck } : {}) });

  // ---- the act
  if (act.kind === "dj") placeDj(add, s, act.size);
  else placeBand(add, s, act.size);
  const riserClear = act.kind === "dj" ? (w >= 10 ? 2.2 : 1.3) : act.size >= 3 ? 1.8 : 0;

  // ---- structure: light lines (front → back) and where they hang from
  const n = s.lines.length;
  const lineYs = n === 1 ? [r2(d / 2 - 0.5)] : n === 2 ? [r2(d / 2 - 0.5), r2(-d / 2 + 1.6)] : [r2(d / 2 - 0.5), r2(d * 0.05), r2(-d / 2 + 1.6)];
  // everything stands on towers that reach the floor: nothing hangs on chains (that reads as
  // floating). Under a roof the towers stand inside the roof columns.
  const roofTop = s.rig.kind === "roof" ? roof(add, r2(w + 4), r2(d + 3), s.rig.top, -0.4) : 0;
  const top = s.rig.kind === "ground" ? s.rig.top : s.rig.kind === "roof" ? r2(roofTop - 0.5) : r2(Math.min(s.rig.top - 1, 12));
  const half = r2(w / 2 + 0.7);
  const lineZ = lineYs.map((y, i) => trussLine(add, half, y, top, i === 0 ? "Front truss" : i === n - 1 ? "Rear truss" : "Mid truss"));
  if (s.led) {
    // ground-supported wall just behind the deck, its bottom at deck height
    const lw = Math.min(s.led.w, w - 0.4);
    const lh = Math.min(s.led.h, top - H - 1.4);
    if (s.ledShape === "ring") {
      const rs = r2(Math.min(lh, lw));
      ledGround(add, 0, r2(-d / 2 - 0.55), H, rs, rs, { name: "Ring screen", led: { mode: s.led.mode, color: s.led.color ?? b } }, "led-ring");
    } else ledGround(add, 0, r2(-d / 2 - 0.55), H, lw, r2(lh), { led: { mode: s.led.mode, color: s.led.color ?? b } });
  }
  if (s.arch) {
    // stands on the floor behind everything (behind the roof under a roof), taller than the rig
    const ay = r2(-d / 2 - (s.rig.kind === "roof" ? 4 : 3.2));
    add("led-arch", 0, ay, 0, { w: r2(w + 4), d: 0.6, h: r2((roofTop || top) + 2.5), name: "LED arch", led: { mode: "tunnel", color: a, brightness: 0.85 } });
  }

  // ---- fixtures on the lines. Each line mixes fixtures for different jobs, like a real rig:
  // front = key light on the act (+ profiles at the ends, audience blinders on big stages),
  // middle = spot movers between washes, rear = beams with strobes between them.
  const span = w / 2 - 0.5;
  const between = (xs: number[], every: number) => xs.slice(0, -1).map((x, i) => r2((x + xs[i + 1]) / 2)).filter((_, i) => i % every === 0);
  s.lines.forEach((l, i) => {
    const y = lineYs[i];
    const z = lineZ[i];
    const pos = i === 0 ? "front" : i === n - 1 ? "rear" : "mid";
    const col = i === 0 ? a : pos === "rear" ? c : b;
    const xs = row(l.n, -span, span).map(r2);
    const beam = l.beam ?? (l.type === "par" ? 26 : l.type === "wash" ? 32 : l.type === "spot" ? 8 : 7);
    const main = hang(add, l.type, xs, y, z, `${model(l.type, beam)} · ${pos}`, {
      color: l.type === "spot" ? "#fff4d6" : col,
      beam,
      ...(l.type === "moving-head" ? {} : { tilt: i === 0 ? -20 : 0 }),
      group: l.type === "moving-head" ? "A" : l.type === "spot" ? "C" : i === 0 ? "B" : "D",
    });
    if (l.type === "moving-head" && pos === "mid") for (const o of main) Object.assign(o.light!, aimAt(o, o.x * 1.5, d + 6, 0));
    const gaps = xs.length > 1 ? xs[1] - xs[0] : 0;
    if (gaps < 0.9) return;
    if (pos === "front") {
      // audience blinders between the front lights on bigger stages (group F, warm white)
      if (w >= 10) hang(add, "par", between(xs, 3), y, z, "Ferrolux Blinder 2 · front", { color: "#ffd9a0", beam: 60, tilt: 60, group: "F", intensity: 0 });
    } else if (pos === "mid") {
      hang(add, l.type === "moving-head" ? "wash" : "moving-head", between(xs, 2), y, z, `${l.type === "moving-head" ? model("wash", 32) : model("moving-head", 12)} · mid`, { color: a, beam: l.type === "moving-head" ? 32 : 12, group: "B" });
    } else {
      hang(add, "par", between(xs, 2), y, z, "Stratalite Strobe · rear", { color: "#ffffff", beam: 40, tilt: -10, group: "F", intensity: 0 });
    }
  });
  // profile spots at the ends of the front truss: the key light for the singer
  if (s.lines[0].type !== "spot" && w >= 6) {
    const ends = [-1, 1].map((k) => r2(k * (w / 2 + 0.2)));
    hang(add, "spot", ends, lineYs[0], lineZ[0], `${model("spot", 9)} · key`, { color: "#fff4d6", beam: 9, tilt: -32, group: "C" }).forEach((o) => Object.assign(o.light!, aimAt(o, 0, d / 2 - 1.75, H + 1.5)));
  }

  // ---- back row on the deck: only fixtures that have a floor version (PAR uplights; the
  // "floor beams" of a spec are narrow white PARs firing up). Movers never stand on the deck.
  const by = r2(-d / 2 + 0.25);
  const kinds: ("narrow" | "up")[] = [];
  for (let nb = s.floorBeams ?? 0, up = s.uplights ?? 0; nb + up > 0; ) {
    if (nb-- > 0) kinds.push("narrow");
    if (up-- > 0) kinds.push("up");
  }
  const xs = backXs(kinds.length, w, riserClear);
  kinds.forEach((k, i) =>
    add("par", xs[i], by, H,
      k === "narrow"
        ? { name: `Ferrolux PAR 18 narrow ${i + 1}`, light: { color: "#ffffff", pan: 180, tilt: 8, beam: 10, group: "A" } }
        : { name: `Ferrolux PAR 18 uplight ${i + 1}`, light: { color: b, pan: 180, tilt: -14, beam: 36, group: "D" } }),
  );
  // lasers hang from the rear truss and fire over the crowd
  if (s.lasers) laserRow(add, s.lasers, -(w / 2 - 0.8), w / 2 - 0.8, lineYs[n - 1], r2(lineZ[n - 1] - hOf("laser")), c === "#ffffff" ? "#22c55e" : c, 72);
  (s.fog === 1 ? [0.3] : s.fog ? [-0.3, 0.3] : []).forEach((k) => add("fog", r2(k * w), r2(-d / 2 + 1.25), H));
  if (s.pillars) [-1, 1].forEach((k) => add("led-pillar", r2(k * (w / 2 - 0.45)), r2(-d / 2 + 1.1), H, { w: 0.5, d: 0.5, h: r2(Math.min(4.4, lineZ[n - 1] - H - 1)), led: { mode: "scan", color: a } }));

  // ---- front edge: effects, or a row of lip bars
  const fy = r2(d / 2 - 0.2);
  if (s.sfx?.length) {
    const k = Math.max(2, Math.round(w / 3.2)) & ~1;
    row(k, -(w / 2 - 0.35), w / 2 - 0.35)
      .filter((x) => Math.abs(x) > 1)
      .forEach((x, i) => {
        const kind = s.sfx![i % s.sfx!.length];
        add(kind, r2(x), fy, H, { sfx: { group: kind === "flame" ? "4" : kind === "co2" ? "1" : kind === "confetti" ? "2" : "3" } });
      });
  } else {
    // footlights: LED battens on the deck lip, washing up the band
    const k = s.lipBars ?? (w >= 6 ? Math.max(2, Math.round(w / 3.5)) : 0);
    row(k, -(w / 2 - 0.9), w / 2 - 0.9).forEach((x, i) =>
      add("ledbar", r2(x), r2(d / 2 - 0.08), H, { name: `Pixelon Batten 10 · lip ${i + 1}`, light: { color: a, pan: 180, tilt: -25, group: "D" } }),
    );
  }
  // floor strobes on the downstage corners, punching at the audience
  if (w >= 10)
    [-1, 1].forEach((k, i) =>
      add("par", r2(k * (w / 2 - 0.35)), r2(d / 2 - (s.sfx?.length ? 0.95 : 0.4)), H, { name: `Stratalite Strobe floor ${i + 1}`, light: { color: "#ffffff", pan: 180, tilt: 55, beam: 50, group: "F", intensity: 0 } }),
    );

  // ---- stairs at the side, where no truss tower stands
  const mids = lineYs.slice(1).map((y, i) => (y + lineYs[i]) / 2);
  const cand = [-d / 2 + 0.9, -d / 4, 0, d / 4, ...mids].filter((y) => y < d / 2 - 1.3 && y > -d / 2 + 0.6);
  const sy = cand.reduce((best, y) => (Math.min(...lineYs.map((l) => Math.abs(l - y))) > Math.min(...lineYs.map((l) => Math.abs(l - best))) ? y : best), cand[0] ?? 0);
  stairs(add, 1, w / 2, r2(sy), H);
  if (w >= 12) stairs(add, -1, w / 2, r2(sy), H);

  // ---- sound
  if (s.pa === "poles" || s.pa === "stacks") {
    [-1, 1].forEach((k) => {
      const x = r2(k * (w / 2 + 1.5));
      if (s.pa === "stacks") add("sub", x, r2(d / 2 - 0.6), 0, { name: k < 0 ? "Sub left" : "Sub right" });
      add("speaker", x, r2(d / 2 - 0.6), s.pa === "stacks" ? 0.6 : 0, { name: k < 0 ? "PA left" : "PA right", h: s.pa === "stacks" ? 1.3 : 1, w: 0.7 });
    });
  } else {
    // line arrays on their own PA towers beside the stage
    const pt = r2(Math.min(top, 14));
    paTowers(add, r2(w / 2 + 3.4), r2(d / 2 - 1.4), pt, r2(Math.min(6.4, pt * 0.38)));
    subLine(add, Math.max(4, Math.round(w / 2.4)), r2(w / 2 - 1.2), r2(d / 2 + 0.75), s.runway ? 2 : 0);
  }
  if (s.imag) {
    const zz = w >= 16 ? 4.5 : 3;
    [-1, 1].forEach((k) => ledGround(add, r2(k * (w / 2 + 4.6)), r2(-d / 2 + 0.6), zz, 5, 3, { name: k < 0 ? "Screen left" : "Screen right", led: { mode: "solid", color: "#0ea5e9", brightness: 0.6 } }));
  }
  if (s.runway) add("stage", 0, r2(d / 2 + s.runway / 2), 0, { w: 2.4, d: s.runway, h: H, name: "Runway", ...(s.deck ? { color: s.deck } : {}) });
  if (s.barrier) barrier(add, r2(w + 2), r2(d / 2 + (s.runway ?? 0) + 2.3));
  return { objects: objs, fx: { haze: s.haze } };
}
