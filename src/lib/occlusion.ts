import { bandOf } from "./shapes";
import type { ItemType, StageObject } from "./types";

/**
 * Light beams stop at solid gear: a beam aimed up ends under the roof canvas, one aimed at a
 * speaker, an LED wall or a deck ends on its face instead of shining through it.
 * Boxes are axis aligned in stage coordinates (x sideways, y depth, z up).
 */
interface Occ {
  id: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  /** Open middle of an LED ring / arch: beams pass through it. */
  hole?: { kind: "ring" | "arch"; cx: number; cy: number; zb: number; w: number; h: number; band: number; cos: number; sin: number };
}

/** Gear a beam cannot pass through (trusses are open lattices, people and mics are too thin). */
const SOLID = new Set<ItemType>([
  "roof",
  "stage",
  "riser",
  "booth",
  "speaker",
  "sub",
  "line-array",
  "ledwall",
  "led-pillar",
  "led-ring",
  "led-arch",
  "deco-tower",
  "deco-pyramid",
  "guitar-amp",
  "bass-amp",
]);

/** Grid depth of a roof (same rule as the 3D model). */
const gridOf = (w: number) => Math.min(0.76, Math.max(0.5, w / 24));

const cache = new WeakMap<StageObject[], Occ[]>();

/** Occluder boxes of a scene (cached per objects array). */
export function occluders(objects: StageObject[]): Occ[] {
  let list = cache.get(objects);
  if (list) return list;
  list = [];
  for (const o of objects) {
    if (!SOLID.has(o.type)) continue;
    const a = (o.yaw * Math.PI) / 180;
    const c = Math.abs(Math.cos(a));
    const s = Math.abs(Math.sin(a));
    const hw = (o.w * c + o.d * s) / 2;
    const hd = (o.w * s + o.d * c) / 2;
    // a roof blocks from the grid up (canvas and grid), not between its columns
    const z0 = o.type === "roof" ? o.z + o.h - gridOf(o.w) : o.z;
    const z1 = o.type === "roof" ? o.z + o.h + 3 : o.z + o.h;
    const hole =
      o.type === "led-ring" || o.type === "led-arch"
        ? { kind: o.type === "led-ring" ? ("ring" as const) : ("arch" as const), cx: o.x, cy: o.y, zb: o.z, w: o.w, h: o.h, band: bandOf(o.w, o.h), cos: Math.cos(a), sin: Math.sin(a) }
        : undefined;
    list.push({ id: o.id, x0: o.x - hw, x1: o.x + hw, y0: o.y - hd, y1: o.y + hd, z0, z1, hole });
  }
  cache.set(objects, list);
  return list;
}

/**
 * Distance along a unit ray (stage coordinates) to the first solid box, or `max` when none.
 * Boxes holding the origin (the fixture's own body, the deck it stands in) are skipped.
 */
export function beamStop(objects: StageObject[], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, selfId?: string): number {
  let best = max;
  for (const b of occluders(objects)) {
    if (b.id === selfId) continue;
    if (ox > b.x0 && ox < b.x1 && oy > b.y0 && oy < b.y1 && oz > b.z0 && oz < b.z1) continue;
    let t0 = 0;
    let t1 = best;
    // slab test per axis
    const axes: [number, number, number, number][] = [
      [ox, dx, b.x0, b.x1],
      [oy, dy, b.y0, b.y1],
      [oz, dz, b.z0, b.z1],
    ];
    let hit = true;
    for (const [o, d, lo, hi] of axes) {
      if (Math.abs(d) < 1e-6) {
        if (o < lo || o > hi) {
          hit = false;
          break;
        }
        continue;
      }
      let ta = (lo - o) / d;
      let tb = (hi - o) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
      if (t0 > t1) {
        hit = false;
        break;
      }
    }
    if (!hit || t0 <= 0.05 || t0 >= best) continue;
    if (b.hole && throughHole(b.hole, ox + dx * t0, oy + dy * t0, oz + dz * t0)) continue;
    best = t0;
  }
  return best;
}

/** Does a point on an LED ring / arch fall in its open middle (or outside its band)? */
function throughHole(hl: NonNullable<Occ["hole"]>, px: number, py: number, pz: number): boolean {
  const lx = (px - hl.cx) * hl.cos + (py - hl.cy) * hl.sin;
  if (hl.kind === "ring") {
    const rx = hl.w / 2;
    const rz = hl.h / 2;
    const u = lx / rx;
    const v = (pz - hl.zb - rz) / rz;
    if (u * u + v * v > 1) return true;
    const ix = rx - hl.band;
    const iz = rz - hl.band;
    return (lx / ix) ** 2 + ((pz - hl.zb - rz) / iz) ** 2 < 1;
  }
  // arch: two legs joined by a half ellipse (see shapes.archPoints)
  const R = hl.w / 2;
  const yR = Math.min(R, hl.h);
  const L = hl.h - yR;
  const z = pz - hl.zb;
  const outside = z > L && (lx / R) ** 2 + ((z - L) / yR) ** 2 > 1;
  if (outside) return true;
  const ri = Math.max(0.05, R - hl.band);
  const yi = Math.max(0.05, yR - hl.band);
  if (Math.abs(lx) >= ri) return false;
  return z <= L || (lx / ri) ** 2 + ((z - L) / yi) ** 2 < 1;
}
