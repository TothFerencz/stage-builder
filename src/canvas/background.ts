import type { Graphics } from "pixi.js";
import { CM } from "@/lib/geometry";
import type { View2D } from "@/lib/types";

/** Visible world rectangle (m) and the current zoom, used to draw the grid. */
export interface GridView {
  view: View2D;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  zoom: number;
  pxPerM: number;
}

/** Draws the metric grid, axes, floor and audience line for the visible area. */
export function drawGrid(g: Graphics, v: GridView) {
  g.clear();
  const step = v.pxPerM < 12 ? 5 : v.pxPerM < 30 ? 2 : 1;
  const sx = Math.floor(v.x0 / step) * step;
  const sy = Math.floor(v.y0 / step) * step;
  const lw = 1 / v.zoom;
  for (let x = sx; x <= v.x1; x += step) g.moveTo(x * CM, v.y0 * CM).lineTo(x * CM, v.y1 * CM);
  for (let y = sy; y <= v.y1; y += step) g.moveTo(v.x0 * CM, y * CM).lineTo(v.x1 * CM, y * CM);
  g.stroke({ width: lw, color: 0xffffff, alpha: v.view === "front" ? 0.035 : 0.06 });
  // axes
  g.moveTo(0, v.y0 * CM).lineTo(0, v.y1 * CM).stroke({ width: lw, color: 0x8b8bff, alpha: 0.15 });
  if (v.view === "front") {
    if (v.y1 > 0) g.rect(v.x0 * CM, 0, (v.x1 - v.x0) * CM, v.y1 * CM).fill({ color: 0x0b0b10, alpha: 1 });
    g.moveTo(v.x0 * CM, 0).lineTo(v.x1 * CM, 0).stroke({ width: lw * 2, color: 0x6c6c88, alpha: 0.6 });
  } else {
    g.moveTo(v.x0 * CM, 0).lineTo(v.x1 * CM, 0).stroke({ width: lw, color: 0x8b8bff, alpha: 0.15 });
    // audience direction
    const y = 9 * CM;
    g.moveTo(v.x0 * CM, y).lineTo(v.x1 * CM, y).stroke({ width: lw * 1.5, color: 0xf59e0b, alpha: 0.18 });
  }
}

/** Draws a silhouette crowd in front of the stage (front view only). Static: draw once. */
export function drawCrowd(g: Graphics) {
  g.clear();
  let seed = 3;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let row = 0; row < 2; row++) {
    for (let x = -22; x < 22; x += 0.42 + rnd() * 0.2) {
      const hgt = (row ? 1.2 : 1.3) + rnd() * 0.22;
      const cx = (x + row * 0.2) * CM;
      const sh = 0.22 * CM;
      g.roundRect(cx - sh, -hgt * CM + 0.28 * CM, sh * 2, hgt * CM, 18);
      g.circle(cx, -hgt * CM + 0.12 * CM, 0.12 * CM);
      if (rnd() < 0.12) {
        // raised hand
        g.roundRect(cx + sh * 0.5, -hgt * CM - 0.45 * CM, 0.07 * CM, 0.7 * CM, 4);
      }
    }
  }
  g.fill({ color: 0x020203, alpha: 0.92 });
}
