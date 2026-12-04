import { CATALOG_BY_TYPE } from "./catalog";
import { fromLocal, snapTo, toLocal, viewRect } from "./geometry";
import type { ItemType, StageObject, View2D } from "./types";

/**
 * Smart placement helpers shared by the 2D and 3D editors:
 * - gear sits on top of whatever deck is under it ("gravity"),
 * - fixtures clip onto the truss they are dragged over,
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
  "truss-tower",
  "led-pillar",
  "led-arch",
  "deco-tower",
  "deco-pyramid",
  "deco-tree",
  "power-distro",
  "light-console",
  "dmx-node",
  "stagebox",
  "audio-console",
  "amp-rack",
  "media-server",
  "led-processor",
]);
/** Fixtures that hang under a truss. */
const HANGS = new Set<ItemType>(["moving-head", "spot", "wash", "par", "laser"]);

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
  if (HANGS.has(o.type)) {
    const t = trussAt(o.x, o.y, objects, skip);
    if (!t) return null;
    const z = round(t.t.z - o.h);
    return lockY ? { z } : { x: round(t.x), y: round(t.y), z };
  }
  if (RESTS.has(o.type)) return { z: round(supportTop(o.x, o.y, objects, skip)) };
  return null;
}

/** Front view: a fixture dragged close under a truss clips onto it (height + depth). */
export function settleFront(o: StageObject, objects: StageObject[], ignore: Set<string>): Partial<StageObject> | null {
  if (!HANGS.has(o.type)) return null;
  let best: { z: number; y: number; dist: number } | null = null;
  for (const t of objects) {
    if (!isHorizontalTruss(t) || ignore.has(t.id) || t.id === o.id) continue;
    const half = Math.max(t.w, t.d) / 2;
    if (Math.abs(o.x - t.x) > half + 0.1) continue;
    const z = t.z - o.h;
    const dist = Math.abs(o.z - z);
    if (dist < 0.6 && (!best || dist < best.dist)) best = { z, y: t.y, dist };
  }
  return best ? { z: round(best.z), y: best.y } : null;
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

