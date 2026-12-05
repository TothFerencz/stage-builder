import type { Camera, StageObject, View2D } from "./types";

/** World unit: 1 m = 100 units (cm). */
export const CM = 100;
export const DEG = Math.PI / 180;

export interface ViewRect {
  cx: number; // m, view coordinate (y grows downwards)
  cy: number;
  w: number;
  h: number;
  rot: number; // radians
}

/** Object rectangle in the given view (meters, y down). */
export function viewRect(o: StageObject, view: View2D): ViewRect {
  if (view === "front") return { cx: o.x, cy: -(o.z + o.h / 2), w: o.w, h: o.h, rot: o.rot * DEG };
  return { cx: o.x, cy: o.y, w: o.w, h: o.d, rot: o.yaw * DEG };
}

export function worldToScreen(cam: Camera, W: number, H: number, mx: number, my: number) {
  const s = cam.zoom * CM;
  return { x: W / 2 + (mx - cam.x) * s, y: H / 2 + (my - cam.y) * s };
}

export function screenToWorld(cam: Camera, W: number, H: number, sx: number, sy: number) {
  const s = cam.zoom * CM;
  return { x: (sx - W / 2) / s + cam.x, y: (sy - H / 2) / s + cam.y };
}

/** Converts a point into the rectangle's local coordinate system. */
export function toLocal(r: ViewRect, px: number, py: number) {
  const dx = px - r.cx;
  const dy = py - r.cy;
  const c = Math.cos(-r.rot);
  const s = Math.sin(-r.rot);
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

export function fromLocal(r: ViewRect, lx: number, ly: number) {
  const c = Math.cos(r.rot);
  const s = Math.sin(r.rot);
  return { x: r.cx + lx * c - ly * s, y: r.cy + lx * s + ly * c };
}

export function hitRect(r: ViewRect, px: number, py: number, pad = 0) {
  const l = toLocal(r, px, py);
  return Math.abs(l.x) <= r.w / 2 + pad && Math.abs(l.y) <= r.h / 2 + pad;
}

/** Draw order: back to front in front view, bottom to top in top view. */
export function drawOrder(objects: StageObject[], view: View2D): StageObject[] {
  const idx = new Map(objects.map((o, i) => [o.id, i]));
  const sorted = [...objects];
  // a roof is a frame around everything: always drawn first, under the gear
  const back = (o: StageObject) => (o.type === "roof" ? 0 : 1);
  if (view === "front") {
    sorted.sort((a, b) => back(a) - back(b) || a.y - b.y || idx.get(a.id)! - idx.get(b.id)!);
  } else {
    sorted.sort((a, b) => back(a) - back(b) || a.z + a.h - (b.z + b.h) || idx.get(a.id)! - idx.get(b.id)!);
  }
  return sorted;
}

/**
 * 3D beam direction (x sideways, y towards the audience, z up).
 * pan: sideways lean from vertical, tilt: forward lean.
 */
export function beamDir(panDeg: number, tiltDeg: number) {
  const a = panDeg * DEG;
  const b = tiltDeg * DEG;
  return { x: Math.sin(a) * Math.cos(b), y: Math.sin(b), z: -Math.cos(a) * Math.cos(b) };
}

export const snapTo = (v: number, step: number) => Math.round(v / step) * step;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
