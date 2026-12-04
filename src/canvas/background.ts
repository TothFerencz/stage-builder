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
  g.stroke({ width: lw, color: 0xffffff, alpha: v.view === "front" ? 0.035 : 0.06 });
  // axes
  g.moveTo(0, v.y0 * CM).lineTo(0, v.y1 * CM).stroke({ width: lw, color: 0x9ca3af, alpha: 0.15 });
  if (v.view === "front") {
    if (v.y1 > 0) g.rect(v.x0 * CM, 0, (v.x1 - v.x0) * CM, v.y1 * CM).fill({ color: 0x0c0c0d, alpha: 1 });
    g.moveTo(v.x0 * CM, 0).lineTo(v.x1 * CM, 0).stroke({ width: lw * 2, color: 0x71717a, alpha: 0.6 });
  } else {
    g.moveTo(v.x0 * CM, 0).lineTo(v.x1 * CM, 0).stroke({ width: lw, color: 0x9ca3af, alpha: 0.15 });
    // audience area: starts just past the stage front
    const y = v.audience * CM;
    if (v.y1 > v.audience) g.rect(v.x0 * CM, y, (v.x1 - v.x0) * CM, (v.y1 - v.audience) * CM).fill({ color: 0xf59e0b, alpha: 0.035 });
    g.moveTo(v.x0 * CM, y).lineTo(v.x1 * CM, y).stroke({ width: lw * 1.5, color: 0xf59e0b, alpha: 0.35 });
  }
}

interface Person {
  x: number; // m
  base: number; // m, screen-down offset of the feet line (closer rows sit lower)
  h: number; // m, body height
  k: number; // row scale (pseudo perspective)
  hair: number; // 0 short, 1 long, 2 ponytail, 3 cap, 4 bun
  arms: number; // 0 down, 1 both up, 2 one fist, 3 phone
  rider: boolean; // somebody on their shoulders
  lean: number; // rad
}

function crowdSpecs(): Person[][] {
  let seed = 3;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const rows: Person[][] = [];
  const rowDefs = [
    { base: 0.05, k: 0.9, gap: 0.4 },
    { base: 0.3, k: 1, gap: 0.46 },
    { base: 0.6, k: 1.1, gap: 0.52 },
  ];
  for (const r of rowDefs) {
    const row: Person[] = [];
    for (let x = -24 + rnd() * 0.4; x < 24; x += r.gap + rnd() * 0.22) {
      const a = rnd();
      row.push({
        x,
        base: r.base + rnd() * 0.06,
        h: 1.58 + rnd() * 0.28,
        k: r.k,
        hair: Math.floor(rnd() * 5),
        arms: a < 0.08 ? 1 : a < 0.16 ? 2 : a < 0.21 ? 3 : 0,
        rider: rnd() < 0.015,
        lean: (rnd() - 0.5) * 0.08,
      });
    }
    rows.push(row);
  }
  return rows;
}

/** Thick limb from (x, y) along `ang` (0 = straight up), as a polygon plus a rounded hand. */
function limb(g: Graphics, x: number, y: number, ang: number, len: number, wid: number) {
  const dx = Math.sin(ang);
  const dy = -Math.cos(ang);
  const nx = -dy * wid * 0.5;
  const ny = dx * wid * 0.5;
  const ex = x + dx * len;
  const ey = y + dy * len;
  g.poly([x + nx, y + ny, ex + nx * 0.8, ey + ny * 0.8, ex - nx * 0.8, ey - ny * 0.8, x - nx, y - ny]);
  g.circle(ex, ey, wid * 0.55);
  return { x: ex, y: ey };
}

/** One silhouette (all units px). Returns phone screens to light up afterwards. */
function person(g: Graphics, p: Person, grow: number, phones: { x: number; y: number; s: number }[]) {
  const s = p.k * CM;
  const feet = p.base * CM;
  const H = p.h * s;
  const cx = p.x * CM;
  const sw = 0.46 * s + grow * 2; // shoulder width
  const hip = 0.36 * s + grow * 2;
  const shoulderY = feet - H + 0.27 * s;
  // torso: rounded shoulders tapering to the hips
  const r = 0.1 * s;
  g.moveTo(cx - hip / 2, feet + grow)
    .lineTo(cx - sw / 2, shoulderY + r)
    .quadraticCurveTo(cx - sw / 2, shoulderY - grow, cx - sw / 2 + r, shoulderY - grow)
    .lineTo(cx + sw / 2 - r, shoulderY - grow)
    .quadraticCurveTo(cx + sw / 2, shoulderY - grow, cx + sw / 2, shoulderY + r)
    .lineTo(cx + hip / 2, feet + grow)
    .closePath();
  // neck + head
  const headR = 0.105 * s + grow;
  const hx = cx + Math.sin(p.lean) * 0.2 * s;
  const hy = shoulderY - 0.17 * s;
  g.rect(hx - 0.05 * s - grow, shoulderY - 0.09 * s, 0.1 * s + grow * 2, 0.12 * s);
  g.ellipse(hx, hy, headR * 0.9, headR * 1.08);
  switch (p.hair) {
    case 1: // long hair down to the shoulders
      g.roundRect(hx - headR, hy - headR * 0.4, headR * 2, headR * 2, headR * 0.6);
      break;
    case 2: // ponytail
      g.ellipse(hx + headR * 0.9, hy + headR * 0.3, headR * 0.35, headR * 0.7);
      break;
    case 3: // cap with a brim
      g.roundRect(hx - headR * 0.95, hy - headR * 1.1, headR * 1.9, headR * 0.7, headR * 0.3);
      g.rect(hx - headR * 0.2, hy - headR * 0.55, headR * 1.4, headR * 0.18);
      break;
    case 4: // bun
      g.circle(hx, hy - headR * 1.1, headR * 0.42);
      break;
  }
  const armW = 0.09 * s + grow * 2;
  const upper = 0.62 * s;
  const ls = { x: cx - sw / 2 + armW * 0.5, y: shoulderY + armW * 0.4 };
  const rs = { x: cx + sw / 2 - armW * 0.5, y: shoulderY + armW * 0.4 };
  if (p.arms === 1) {
    limb(g, ls.x, ls.y, -0.32, upper, armW);
    limb(g, rs.x, rs.y, 0.32, upper, armW);
  } else if (p.arms === 2) {
    limb(g, rs.x, rs.y, 0.12, upper * 1.02, armW);
  } else if (p.arms === 3) {
    const h = limb(g, rs.x, rs.y, 0.22, upper * 0.9, armW);
    g.roundRect(h.x - 0.04 * s - grow, h.y - 0.15 * s - grow, 0.08 * s + grow * 2, 0.14 * s + grow * 2, 2);
    phones.push({ x: h.x, y: h.y - 0.08 * s, s });
  }
  if (p.rider) {
    // a smaller person sitting on the shoulders, both arms up
    person(g, { ...p, base: (shoulderY - 0.02 * s) / CM, h: 1.05, k: p.k * 0.95, arms: 1, rider: false, hair: 1 }, grow, phones);
  }
}

/** Draws a silhouette crowd in front of the stage (front view only). Static: draw once. */
export function drawCrowd(g: Graphics) {
  g.clear();
  const rows = crowdSpecs();
  const fills = [
    { color: 0x0a0a10, alpha: 0.9 },
    { color: 0x050508, alpha: 0.95 },
    { color: 0x010102, alpha: 1 },
  ];
  rows.forEach((row, ri) => {
    const phones: { x: number; y: number; s: number }[] = [];
    // rim of stage light around every silhouette, then the dark body on top
    for (const p of row) person(g, p, 1.2, phones);
    g.fill({ color: 0x3a3a52, alpha: 0.35 - ri * 0.06 });
    phones.length = 0;
    for (const p of row) person(g, p, 0, phones);
    g.fill(fills[ri]);
    for (const ph of phones) g.roundRect(ph.x - 0.03 * ph.s, ph.y - 0.055 * ph.s, 0.06 * ph.s, 0.1 * ph.s, 2);
    if (phones.length) g.fill({ color: 0xdbeafe, alpha: 0.9 });
  });
}
