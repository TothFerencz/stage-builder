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
  /** Top view: depth (m) where the audience area starts. */
  audience: number;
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
  g.stroke({ width: lw, color: 0xffffff, alpha: v.view === "front" ? 0.06 : 0.09 });
  // axes
  g.moveTo(0, v.y0 * CM).lineTo(0, v.y1 * CM).stroke({ width: lw, color: 0x9ca3af, alpha: 0.15 });
  if (v.view === "front") {
    if (v.y1 > 0) g.rect(v.x0 * CM, 0, (v.x1 - v.x0) * CM, v.y1 * CM).fill({ color: 0x17181b, alpha: 1 });
    g.moveTo(v.x0 * CM, 0).lineTo(v.x1 * CM, 0).stroke({ width: lw * 2, color: 0x71717a, alpha: 0.6 });
  } else {
    g.moveTo(v.x0 * CM, 0).lineTo(v.x1 * CM, 0).stroke({ width: lw, color: 0x9ca3af, alpha: 0.15 });
    // audience area: starts just past the stage front
    const y = v.audience * CM;
    if (v.y1 > v.audience) g.rect(v.x0 * CM, y, (v.x1 - v.x0) * CM, (v.y1 - v.audience) * CM).fill({ color: 0xf59e0b, alpha: 0.035 });
    g.moveTo(v.x0 * CM, y).lineTo(v.x1 * CM, y).stroke({ width: lw * 1.5, color: 0xf59e0b, alpha: 0.35 });
  }
}
