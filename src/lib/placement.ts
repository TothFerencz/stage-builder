import { CATALOG_BY_TYPE, createObject } from "./catalog";
import { fromLocal, snapTo, toLocal, viewRect } from "./geometry";
import type { ItemType, StageObject, View2D } from "./types";

/**
 * Smart placement helpers shared by the 2D and 3D editors:
 * - nothing floats: gear sits on top of whatever deck is under it, or on the floor ("gravity"),
 * - fixtures, LED walls and line arrays hang from the truss they are dragged under,
 *   and stand on the deck / floor when there is no truss,
 * - a truss rests on the towers under it,
 * - moving a deck or a truss carries the gear standing on it / hanging from it,
 * - edges and centers magnet onto nearby objects (with guide lines).
 */

/** Objects other gear can stand on. */
const SURFACE = new Set<ItemType>(["stage", "riser", "sub"]);
/** Gear that always rests on the highest surface under it (or the floor). */
const RESTS = new Set<ItemType>([
  "riser",
  "booth",
  "speaker",
  "sub",
  "ledbar",
  "confetti",
  "co2",
  "fog",
  "spark",
  "flame",
  "streamer",
  "bubble",
  "pyro",
  "truss-tower",
  "stairs",
  "barrier",
  "led-pillar",
  "led-arch",
  "deco-tower",
  "deco-pyramid",
  "deco-tree",
  "stage",
  "power-distro",
  "light-console",
  "dmx-node",
  "stagebox",
  "audio-console",
  "amp-rack",
  "media-server",
  "led-processor",
]);
/** Fixtures and flown gear: hang under a truss when there is one, otherwise stand on the deck / floor. */
const HANGS = new Set<ItemType>(["moving-head", "spot", "wash", "par", "laser", "ledwall", "led-ring", "line-array", "waterfall", "snow"]);

/**
 * Where each kind of gear may go: the placement rule book. The editor enforces it while you drag
 * (truss-only fixtures clip onto the nearest truss, floor-only gear stays on the floor), and the
 * stage generator and `mountProblems` check every built-in stage against it.
 * - truss: hangs under a truss only (moving heads, profiles, washes, line arrays …)
 * - truss-or-deck: hangs, or stands on a deck in its floor version (PAR uplight, floor laser)
 * - deck: stands on a stage deck or riser (performers, instruments, wedges, effects)
 * - floor: stands on the ground (towers, roof, barrier, stairs, decks, subs, FOH, power)
 */
export type Mount = "truss" | "truss-or-deck" | "deck" | "floor" | "any";
export const MOUNT: Partial<Record<ItemType, Mount>> = {
  "moving-head": "truss",
  spot: "truss",
  wash: "truss",
  "led-ring": "truss",
  "line-array": "truss",
  waterfall: "truss",
  snow: "truss",
  par: "truss-or-deck",
  laser: "truss-or-deck",
  ledbar: "truss-or-deck",
  "person-singer": "deck",
  "person-guitar": "deck",
  "person-bass": "deck",
  "person-drums": "deck",
  "person-keys": "deck",
  "person-dj": "deck",
  "person-dancer": "deck",
  mic: "deck",
  "drum-kit": "deck",
  "guitar-amp": "deck",
  "bass-amp": "deck",
  keyboard: "deck",
  "monitor-wedge": "deck",
  booth: "deck",
  riser: "deck",
  "led-pillar": "deck",
  stage: "floor",
  "truss-tower": "floor",
  roof: "floor",
  barrier: "floor",
  stairs: "floor",
  sub: "floor",
  "deco-tower": "floor",
  "deco-pyramid": "floor",
  "led-arch": "floor",
  "deco-tree": "floor",
  "power-distro": "floor",
  "light-console": "floor",
  "audio-console": "floor",
  "amp-rack": "floor",
  "media-server": "floor",
  "led-processor": "floor",
};

/** Rule-book violations of a layout: "<name>: <what is wrong>". */
export function mountProblems(objects: StageObject[]): string[] {
  const out: string[] = [];
  for (const o of objects) {
    const m = MOUNT[o.type];
    if (!m || m === "any") continue;
    const under = supportTop(o.x, o.y, objects, new Set([o.id]));
    const t = trussAt(o.x, o.y, objects, new Set([o.id]));
    const hung = !!t && Math.abs(t.t.z - (o.z + o.h)) < 0.5;
    if (m === "truss" && !hung && !(o.type === "line-array" && objects.some((x) => x.type === "truss" && Math.abs(x.z - (o.z + o.h)) < 0.5 && Math.abs(x.x - o.x) < 0.6)))
      out.push(`${o.name}: must hang from a truss`);
    if (m === "truss-or-deck" && !hung && (Math.abs(o.z - under) > 0.03 || under === 0)) out.push(`${o.name}: hang it from a truss or stand it on a deck`);
    if (m === "deck" && (under === 0 || Math.abs(o.z - under) > 0.03)) out.push(`${o.name}: belongs on a stage deck`);
    if (m === "floor" && o.z > 0.01) out.push(`${o.name}: must stand on the floor`);
  }
  return out;
}

/** Nearest horizontal truss to a top-view point at any distance, with the point projected onto it. */
function nearestTruss(x: number, y: number, objects: StageObject[], ignore: Set<string>) {
  let best: { t: StageObject; x: number; y: number; dist: number } | null = null;
  for (const t of objects) {
    if (!isHorizontalTruss(t) || ignore.has(t.id)) continue;
    const r = viewRect(t, "top");
    const alongX = r.w >= r.h;
    const l = toLocal(r, x, y);
    const len = (alongX ? r.w : r.h) / 2 - 0.2;
    const along = Math.max(-len, Math.min(len, alongX ? l.x : l.y));
    const p = alongX ? fromLocal(r, along, 0) : fromLocal(r, 0, along);
    const dist = Math.hypot(p.x - x, p.y - y);
    if (!best || dist < best.dist) best = { t, x: p.x, y: p.y, dist };
  }
  return best;
}

/** How far (m) beside a truss a fixture still clips onto it. */
const TRUSS_TOL = 0.45;

export interface Guide {
  /** "x": vertical line at x = at; "v": horizontal line at the view's second axis. */
  axis: "x" | "v";
  /** View coordinate (m): x, or the view's y (front: -z, top: depth). */
  at: number;
}

const isHorizontalTruss = (o: StageObject) => o.type === "truss" && Math.max(o.w, o.d) >= o.h;

/** Top (m) of the highest surface whose footprint contains (x, y); 0 = floor. */
export function supportTop(x: number, y: number, objects: StageObject[], ignore: Set<string>): number {
  let top = 0;
  for (const s of objects) {
    if (!SURFACE.has(s.type) || ignore.has(s.id)) continue;
    const r = viewRect(s, "top");
    const l = toLocal(r, x, y);
    if (Math.abs(l.x) > r.w / 2 || Math.abs(l.y) > r.h / 2) continue;
    top = Math.max(top, s.z + s.h);
  }
  return top;
}

/** Horizontal truss under a top-view point, plus the point projected onto its center line. */
function trussAt(x: number, y: number, objects: StageObject[], ignore: Set<string>) {
  let best: { t: StageObject; x: number; y: number; dist: number } | null = null;
  for (const t of objects) {
    if (!isHorizontalTruss(t) || ignore.has(t.id)) continue;
    const r = viewRect(t, "top");
    const alongX = r.w >= r.h;
    const l = toLocal(r, x, y);
    const len = (alongX ? r.w : r.h) / 2;
    const off = alongX ? l.y : l.x;
    const along = alongX ? l.x : l.y;
    if (Math.abs(along) > len + 0.1 || Math.abs(off) > TRUSS_TOL + (alongX ? r.h : r.w) / 2) continue;
    const p = alongX ? fromLocal(r, l.x, 0) : fromLocal(r, 0, l.y);
    const dist = Math.abs(off);
    if (!best || dist < best.dist) best = { t, x: p.x, y: p.y, dist };
  }
  return best;
}

/**
 * Where an object comes to rest after a horizontal move (top view / 3D):
 * fixtures over a truss hang from it, gear sits on the highest deck under it.
 * `lockY` keeps the depth (group moves) instead of centering on the truss.
 */
function settle(o: StageObject, objects: StageObject[], ignore: Set<string>, lockY = false): Partial<StageObject> | null {
  const skip = new Set(ignore).add(o.id);
  if (MOUNT[o.type] === "floor") return { z: 0 };
  if (MOUNT[o.type] === "truss") {
    // a truss-only fixture never stands on the deck: it clips onto the nearest truss
    const t = trussAt(o.x, o.y, objects, skip) ?? nearestTruss(o.x, o.y, objects, skip);
    if (t) return { x: round(t.x), y: round(t.y), z: round(t.t.z - o.h) };
  }
  if (HANGS.has(o.type)) {
    const t = trussAt(o.x, o.y, objects, skip);
    if (!t) return { z: round(supportTop(o.x, o.y, objects, skip)), ...faceUp(o, true) };
    const z = round(t.t.z - o.h);
    return { ...(lockY ? { z } : { x: round(t.x), y: round(t.y), z }), ...faceUp(o, false) };
  }
  if (isHorizontalTruss(o)) {
    const top = towerTop(o, objects, skip);
    return top === null ? null : { z: round(top) };
  }
  if (RESTS.has(o.type)) return { z: round(supportTop(o.x, o.y, objects, skip)) };
  return null;
}

/**
 * A fixture moved from a truss onto the deck turns its beam upwards (and back down when it is
 * hung again): pan 0 points down, 180 up, so the beam is mirrored with pan → 180 − pan.
 */
function faceUp(o: StageObject, standing: boolean): Partial<StageObject> {
  const L = o.light;
  if (!L || o.type === "laser") return {};
  const down = Math.cos(L.pan * (Math.PI / 180)) > 0;
  return down === standing ? { light: { ...L, pan: 180 - L.pan } } : {};
}

/** Highest top of the truss towers under a horizontal truss, null when it has none. */
function towerTop(t: StageObject, objects: StageObject[], ignore: Set<string>): number | null {
  const r = viewRect(t, "top");
  let top: number | null = null;
  for (const o of objects) {
    if (o.type !== "truss-tower" || ignore.has(o.id)) continue;
    const l = toLocal(r, o.x, o.y);
    if (Math.abs(l.x) > r.w / 2 + 0.25 || Math.abs(l.y) > r.h / 2 + 0.25) continue;
    top = Math.max(top ?? 0, o.z + o.h);
  }
  return top;
}

/**
 * Objects that move with the given ones: gear standing on a moved deck, gear hanging from a
 * moved truss and (for floor moves) the towers holding that truss. Locked items stay put.
 */
export function withAttached(objects: StageObject[], ids: string[], carryTowers: boolean, movable: (o: StageObject) => boolean): string[] {
  const out = new Set(ids);
  const queue = objects.filter((o) => out.has(o.id));
  while (queue.length) {
    const s = queue.pop()!;
    const sup = SURFACE.has(s.type);
    const truss = isHorizontalTruss(s);
    if (!sup && !truss) continue;
    const r = viewRect(s, "top");
    for (const o of objects) {
      if (out.has(o.id) || !movable(o)) continue;
      const l = toLocal(r, o.x, o.y);
      let on = false;
      if (sup) on = Math.abs(o.z - (s.z + s.h)) < 0.06 && Math.abs(l.x) <= r.w / 2 && Math.abs(l.y) <= r.h / 2;
      else if (HANGS.has(o.type)) on = Math.abs(o.z + o.h - s.z) < 0.1 && Math.abs(l.x) <= r.w / 2 + 0.1 && Math.abs(l.y) <= TRUSS_TOL + r.h / 2;
      else if (carryTowers && o.type === "truss-tower")
        on = Math.abs(o.z + o.h - s.z) < 0.1 && Math.abs(l.x) <= r.w / 2 + 0.25 && Math.abs(l.y) <= r.h / 2 + 0.25;
      if (!on) continue;
      out.add(o.id);
      queue.push(o);
    }
  }
  return [...out];
}

/**
 * Front view. Hung gear lifted clearly off the deck clips onto the truss above it whose height is
 * closest (height + depth); otherwise it, like all standing gear, comes down onto the deck / floor.
 */
export function settleFront(o: StageObject, objects: StageObject[], ignore: Set<string>): Partial<StageObject> | null {
  const skip = new Set(ignore).add(o.id);
  if (MOUNT[o.type] === "floor") return { z: 0 };
  if (HANGS.has(o.type)) {
    const floor = supportTop(o.x, o.y, objects, skip);
    if (o.z > floor + 0.8) {
      let best: { z: number; y: number; dist: number } | null = null;
      for (const t of objects) {
        if (!isHorizontalTruss(t) || skip.has(t.id)) continue;
        const half = Math.max(t.w, t.d) / 2;
        if (Math.abs(o.x - t.x) > half + 0.1) continue;
        const z = t.z - o.h;
        if (z < floor) continue;
        const dist = Math.abs(o.z - z);
        if (!best || dist < best.dist) best = { z, y: t.y, dist };
      }
      if (best) return { z: round(best.z), y: best.y };
    }
    if (MOUNT[o.type] === "truss") {
      const t = nearestTruss(o.x, o.y, objects, skip);
      if (t) return { x: round(t.x), y: round(t.y), z: round(t.t.z - o.h) };
    }
    return { z: round(floor) };
  }
  if (RESTS.has(o.type)) return { z: round(supportTop(o.x, o.y, objects, skip)) };
  return null;
}

/**
 * Applies auto height to a set of moved objects (patches are updated in place).
 * Supports settle first, so gear moved together with its deck stays on it.
 */
export function settlePatches(objects: StageObject[], patches: Record<string, Partial<StageObject>>, view: View2D) {
  const placed = objects.map((o) => (patches[o.id] ? { ...o, ...patches[o.id] } : o));
  const index = new Map(placed.map((o, i) => [o.id, i]));
  const ids = Object.keys(patches).sort((a, b) => placed[index.get(a)!].z - placed[index.get(b)!].z);
  const single = ids.length === 1;
  const none = new Set<string>();
  for (const id of ids) {
    const i = index.get(id);
    if (i === undefined) continue;
    const o = placed[i];
    const fix = view === "front" ? settleFront(o, placed, none) : settle(o, placed, none, !single);
    if (!fix) continue;
    Object.assign(patches[id], fix);
    placed[i] = { ...o, ...fix };
  }
}

/** Height (and possibly position) for a freshly dropped item at a top-view point. */
export function dropPlacement(type: ItemType, x: number, y: number, objects: StageObject[]) {
  const c = CATALOG_BY_TYPE[type];
  const probe = { ...c.defaults, id: "__probe", x, y, z: c.defaultZ } as StageObject;
  const s = settle(probe, objects, new Set());
  return { x: s?.x ?? x, y: s?.y ?? y, z: s?.z ?? c.defaultZ };
}

// ---------------------------------------------------------------- magnet snapping

/** Axis-aligned bounds of an object in a 2D view (meters, view coordinates). */
function bounds(o: StageObject, view: View2D) {
  const r = viewRect(o, view);
  const c = Math.abs(Math.cos(r.rot));
  const s = Math.abs(Math.sin(r.rot));
  const hw = (r.w * c + r.h * s) / 2;
  const hh = (r.w * s + r.h * c) / 2;
  return { x0: r.cx - hw, x1: r.cx + hw, cx: r.cx, v0: r.cy - hh, v1: r.cy + hh, cv: r.cy };
}

/** Best offset that moves one of [a0, ac, a1] onto one of the targets, within `thr`. */
function magnet1D(a: number[], targets: number[], thr: number): { off: number; at: number } | null {
  let best: { off: number; at: number } | null = null;
  for (const t of targets) {
    for (const v of a) {
      const off = t - v;
      if (Math.abs(off) <= thr && (!best || Math.abs(off) < Math.abs(best.off))) best = { off, at: t };
    }
  }
  return best;
}

/**
 * Snaps a moving object in a 2D view (or the 3D ground plane = top view).
 * `x`/`v` are the proposed view-space center. Magnets win over the grid.
 */
export function snapMove(
  o: StageObject,
  x: number,
  v: number,
  view: View2D,
  others: StageObject[],
  opts: { thr: number; grid: number | null },
): { x: number; v: number; guides: Guide[] } {
  const b = bounds(o, view);
  const hw = (b.x1 - b.x0) / 2;
  const hv = (b.v1 - b.v0) / 2;
  const xs: number[] = [];
  const vs: number[] = [];
  // only consider neighbours that are reasonably close: keeps the guides meaningful
  const reach = Math.max(6, hw * 3, hv * 3);
  for (const t of others) {
    const tb = bounds(t, view);
    if (tb.x0 > x + hw + reach || tb.x1 < x - hw - reach || tb.v0 > v + hv + reach || tb.v1 < v - hv - reach) continue;
    xs.push(tb.x0, tb.cx, tb.x1);
    vs.push(tb.v0, tb.cv, tb.v1);
  }
  if (view === "front") vs.push(0); // the floor
  const guides: Guide[] = [];
  const mx = magnet1D([x - hw, x, x + hw], xs, opts.thr);
  const mv = magnet1D([v - hv, v, v + hv], vs, opts.thr);
  if (mx) {
    x += mx.off;
    guides.push({ axis: "x", at: mx.at });
  } else if (opts.grid) x = snapTo(x, opts.grid);
  if (mv) {
    v += mv.off;
    guides.push({ axis: "v", at: mv.at });
  } else if (opts.grid) v = view === "front" ? snapTo(v + hv, opts.grid) - hv : snapTo(v, opts.grid);
  return { x, v, guides };
}

/** Object center in view coordinates. */
export function viewCenter(o: StageObject, view: View2D) {
  const r = viewRect(o, view);
  return { x: r.cx, v: r.cy };
}

/** Converts a view-space center back into object fields. */
export function fromViewCenter(o: StageObject, view: View2D, x: number, v: number): Partial<StageObject> {
  return view === "front" ? { x: round(x), z: round(Math.max(-5, -v - o.h / 2)) } : { x: round(x), y: round(v) };
}

const round = (v: number, digits = 3) => {
  const k = 10 ** digits;
  return Math.round(v * k) / k;
};


// ---------------------------------------------------------------- real rigging

/** Truss with towers under both ends; the towers stand on `base`, the truss bottom is at `z`. */
export function trussFrame(x0: number, x1: number, y: number, z: number, base = 0): StageObject[] {
  const len = Math.max(1, x1 - x0);
  const truss = createObject("truss", round((x0 + x1) / 2), round(y), round(z));
  truss.w = round(len);
  const towerH = Math.max(0.5, z - base);
  const towers = [x0 + 0.15, x1 - 0.15].map((x) => {
    const t = createObject("truss-tower", round(x), round(y), round(base));
    t.h = round(towerH);
    return t;
  });
  return [...towers, truss];
}

/**
 * Makes a layout physically plausible (used when a project or stage design is loaded):
 * scenery is removed, standing gear comes down onto its deck or the floor, a truss without
 * towers gets towers, and gear hanging in mid-air with no truss gets a truss frame above it.
 */
const isScenery = (t: ItemType) => t === "deco-tower" || t === "deco-pyramid" || t === "deco-tree";

export function rigLayout(input: StageObject[]): StageObject[] {
  let objs = input.filter((o) => !isScenery(o.type));
  const none = new Set<string>();
  const byZ = [...objs].sort((a, b) => a.z - b.z);
  const out = new Map(objs.map((o) => [o.id, o]));
  const current = () => [...out.values()];

  // 1. standing gear rests on decks / the floor (lowest first, so stacks settle in order)
  for (const o of byZ) {
    if (!RESTS.has(o.type) || o.locked) continue;
    const z = round(supportTop(o.x, o.y, current(), new Set([o.id])));
    if (Math.abs(z - o.z) > 0.01) out.set(o.id, { ...o, z });
  }

  // 2. a horizontal truss without towers gets a pair
  const added: StageObject[] = [];
  for (const t of current()) {
    if (!isHorizontalTruss(t) || t.z < 0.5) continue;
    if (towerTop(t, current(), none) !== null) continue;
    const r = viewRect(t, "top");
    const alongX = r.w >= r.h;
    const half = (alongX ? r.w : r.h) / 2 - 0.15;
    const base = supportTop(t.x, t.y, current(), none);
    for (const s of [-1, 1]) {
      const p = alongX ? fromLocal(r, s * half, 0) : fromLocal(r, 0, s * half);
      const tw = createObject("truss-tower", round(p.x), round(p.y), round(base));
      tw.h = round(Math.max(0.5, t.z - base));
      added.push(tw);
    }
  }
  for (const a of added) out.set(a.id, a);

  // 3. hung gear: onto a truss above it, down onto the deck when it barely floats, else a new frame
  const floating = new Map<string, StageObject[]>();
  for (const o of current()) {
    if (!HANGS.has(o.type)) continue;
    const others = current();
    const t = trussAt(o.x, o.y, others, new Set([o.id]));
    if (t && t.t.z >= o.z + o.h - 0.6) {
      out.set(o.id, { ...o, y: round(t.y), z: round(t.t.z - o.h) });
      continue;
    }
    const floor = supportTop(o.x, o.y, others, new Set([o.id]));
    if (o.z - floor < 1) {
      if (Math.abs(o.z - floor) > 0.01) out.set(o.id, { ...o, z: round(floor) });
      continue;
    }
    // group fixtures of one row (same depth and hanging height) under one truss
    const key = `${Math.round(o.y * 2)}|${Math.round((o.z + o.h) * 2)}`;
    floating.set(key, [...(floating.get(key) ?? []), o]);
  }
  for (const row of floating.values()) {
    const x0 = Math.min(...row.map((o) => o.x - o.w / 2)) - 0.4;
    const x1 = Math.max(...row.map((o) => o.x + o.w / 2)) + 0.4;
    const y = row.reduce((a, o) => a + o.y, 0) / row.length;
    const z = Math.max(...row.map((o) => o.z + o.h));
    const base = supportTop((x0 + x1) / 2, y, current(), none);
    for (const f of trussFrame(x0, x1, y, z, base)) out.set(f.id, f);
    for (const o of row) out.set(o.id, { ...o, y: round(y), z: round(z - o.h) });
  }
  objs = current();
  return objs;
}

// ---------------------------------------------------------------- collisions

/** Never collide: the roof spans everything, barriers are thin fences in front of the deck. */
const GHOST = new Set<ItemType>(["roof", "barrier"]);

function box3(o: StageObject) {
  const turned = Math.abs((o.yaw ?? 0) % 180) === 90;
  const w = turned ? o.d : o.w;
  const d = turned ? o.w : o.d;
  return { x0: o.x - w / 2, x1: o.x + w / 2, y0: o.y - d / 2, y1: o.y + d / 2, z0: o.z, z1: o.z + o.h };
}

/** Pairs that really are inside each other: a truss seated into its tower, a drummer at the kit. */
function nests(a: StageObject, b: StageObject) {
  const pair = (p: ItemType, q: ItemType) => (a.type === p && b.type === q) || (a.type === q && b.type === p);
  return pair("truss", "truss-tower") || pair("truss", "truss") || pair("person-drums", "drum-kit");
}

/** True when two items share volume (more than 2 cm each way); resting on top is not a collision. */
export function overlaps(a: StageObject, b: StageObject, e = 0.02): boolean {
  if (GHOST.has(a.type) || GHOST.has(b.type) || nests(a, b)) return false;
  const p = box3(a);
  const q = box3(b);
  return p.x0 < q.x1 - e && q.x0 < p.x1 - e && p.y0 < q.y1 - e && q.y0 < p.y1 - e && p.z0 < q.z1 - e && q.z0 < p.z1 - e;
}

/**
 * Keeps moved items from melting into others: if the patched layout makes a moved item overlap
 * one that was not overlapping it before, the move slides along the blocking edge (only one
 * axis applied) or, failing that, is refused. Returns the patches to apply (or null = stay).
 */
export function solidMove(
  objects: StageObject[],
  patches: Record<string, Partial<StageObject>>,
  fallback: (axis: "x" | "y") => Record<string, Partial<StageObject>> | null,
): Record<string, Partial<StageObject>> | null {
  const bad = (p: Record<string, Partial<StageObject>>) => {
    const ids = Object.keys(p);
    const moving = new Set(ids);
    for (const id of ids) {
      const before = objects.find((o) => o.id === id);
      if (!before) continue;
      const after = { ...before, ...p[id] };
      for (const o of objects) {
        if (moving.has(o.id)) continue;
        // something that already overlapped (a legacy layout) does not lock the item in place
        if (overlaps(after, o) && !overlaps(before, o)) return true;
      }
    }
    return false;
  };
  if (!bad(patches)) return patches;
  for (const axis of ["x", "y"] as const) {
    const p = fallback(axis);
    if (p && !bad(p)) return p;
  }
  return null;
}

/**
 * After a drop: if a moved item now sits inside another one (it did not before the drag), the
 * moved group shifts to the nearest free spot (10 cm steps, up to 3 m, along `axes`). Returns
 * the patches for that shift, {} when the drop is already free, null when nothing near is free.
 */
export function freeSpot(before: StageObject[], now: StageObject[], ids: string[], axes: "xy" | "x"): Record<string, Partial<StageObject>> | null {
  const moving = new Set(ids);
  const prev = new Map(before.map((o) => [o.id, o]));
  const movers = now.filter((o) => moving.has(o.id));
  if (!movers.length) return {};
  const MAX = 3;
  const STEP = 0.1;
  // only items near the group can block it
  const g = movers.map(box3).reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1), z0: 0, z1: 0 }));
  const others = now.filter((o) => {
    if (moving.has(o.id)) return false;
    const b = box3(o);
    return b.x1 > g.x0 - MAX && b.x0 < g.x1 + MAX && b.y1 > g.y0 - MAX && b.y0 < g.y1 + MAX;
  });
  const blocked = (dx: number, dy: number) =>
    movers.some((m) => {
      const a = { ...m, x: m.x + dx, y: m.y + dy };
      const was = prev.get(m.id);
      return others.some((o) => overlaps(a, o) && !(was && overlaps(was, o)));
    });
  if (!blocked(0, 0)) return {};
  const n = Math.round(MAX / STEP);
  const cand: [number, number][] = [];
  for (let i = -n; i <= n; i++) for (let j = axes === "xy" ? -n : 0; j <= (axes === "xy" ? n : 0); j++) if (i || j) cand.push([i * STEP, j * STEP]);
  cand.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  for (const [dx, dy] of cand) {
    if (blocked(dx, dy)) continue;
    const out: Record<string, Partial<StageObject>> = {};
    for (const m of movers) out[m.id] = { x: round(m.x + dx), y: round(m.y + dy) };
    return out;
  }
  return null;
}
