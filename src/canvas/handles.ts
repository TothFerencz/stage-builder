import { beamDir, fromLocal, viewRect } from "@/lib/geometry";
import type { StageObject, View2D } from "@/lib/types";

export type Point = { x: number; y: number };
export type ToScreen = (mx: number, my: number) => Point;

export const HANDLE = 8; // px
export const AIM_R = 80; // px

/** Object rectangle corners in screen space. */
export function screenRect(o: StageObject, view: View2D, toScreen: ToScreen) {
  const r = viewRect(o, view);
  const corners = [
    [-r.w / 2, -r.h / 2],
    [r.w / 2, -r.h / 2],
    [r.w / 2, r.h / 2],
    [-r.w / 2, r.h / 2],
  ].map(([lx, ly]) => {
    const p = fromLocal(r, lx, ly);
    return toScreen(p.x, p.y);
  });
  return { r, corners };
}

/** Screen positions of the rotate / resize / aim handles of a selected object. */
export function handles(o: StageObject, view: View2D, toScreen: ToScreen) {
  const { r, corners } = screenRect(o, view, toScreen);
  const c = toScreen(r.cx, r.cy);
  const topMid = { x: (corners[0].x + corners[1].x) / 2, y: (corners[0].y + corners[1].y) / 2 };
  const up = { x: Math.sin(r.rot), y: -Math.cos(r.rot) };
  const rotate = { x: topMid.x + up.x * 26, y: topMid.y + up.y * 26 };
  const resize = corners[2];
  let aim: Point | null = null;
  if (o.light) {
    const d = beamDir(o.light.pan, o.light.tilt);
    if (view === "front") {
      const len = Math.hypot(d.x, d.z) || 1;
      aim = { x: c.x + (d.x / len) * AIM_R, y: c.y + (-d.z / len) * AIM_R };
    } else {
      aim = { x: c.x + d.x * AIM_R, y: c.y + d.y * AIM_R };
    }
  }
  return { c, corners, topMid, rotate, resize, aim };
}

export function near(a: Point | null, p: Point, r = HANDLE + 3) {
  return !!a && Math.hypot(a.x - p.x, a.y - p.y) <= r;
}

export function round(v: number, digits = 3) {
  const k = 10 ** digits;
  return Math.round(v * k) / k;
}
