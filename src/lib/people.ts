import type { ItemType } from "./types";

/**
 * Performers on stage, drawn from SVG. Each figure is authored in a 60 × 180 unit box (1 unit =
 * 1 cm, feet at the bottom) from circles, polygons and polylines, so the same description can
 * be written out at any scale: Pixi draws the scaled SVG in 2D (it has no SVG transforms), the
 * 3D view uses the raw SVG as a cut-out texture.
 */
export type PersonType = "person-singer" | "person-guitar" | "person-bass" | "person-drums" | "person-keys" | "person-dj" | "person-dancer";

export const isPerson = (t: ItemType): t is PersonType => t.startsWith("person-");

export const VB_W = 60;
export const VB_H = 180;

export type Pt = [number, number];
export type Part =
  | { t: "circle"; c: Pt; r: number; fill: string }
  | { t: "ellipse"; c: Pt; rx: number; ry: number; fill: string }
  | { t: "poly"; pts: Pt[]; fill: string }
  | { t: "line"; pts: Pt[]; stroke: string; w: number };

const SKIN = "#d6a47e";
const HAIR = "#2b1d15";
const PANTS = "#23232b";
const SHOE = "#0e0e11";

const SHIRT: Record<PersonType, string> = {
  "person-singer": "#e11d48",
  "person-guitar": "#334155",
  "person-bass": "#1e3a5f",
  "person-drums": "#3f3f46",
  "person-keys": "#4c1d95",
  "person-dj": "#0f172a",
  "person-dancer": "#f472b6",
};

/** Head, torso and legs; `seated` folds the legs (drummer). */
function body(type: PersonType, seated = false): Part[] {
  const shirt = SHIRT[type];
  const legs: Part[] = seated
    ? [
        { t: "line", pts: [[25, 96], [12, 104], [14, 140]], stroke: PANTS, w: 10 },
        { t: "line", pts: [[35, 96], [48, 104], [46, 140]], stroke: PANTS, w: 10 },
        { t: "ellipse", c: [13, 142], rx: 6, ry: 3, fill: SHOE },
        { t: "ellipse", c: [47, 142], rx: 6, ry: 3, fill: SHOE },
      ]
    : [
        { t: "line", pts: [[25, 96], [23, 174]], stroke: PANTS, w: 10 },
        { t: "line", pts: [[35, 96], [38, 174]], stroke: PANTS, w: 10 },
        { t: "ellipse", c: [21, 177], rx: 7, ry: 3.5, fill: SHOE },
        { t: "ellipse", c: [40, 177], rx: 7, ry: 3.5, fill: SHOE },
      ];
  return [
    ...legs,
    { t: "poly", pts: [[17, 32], [43, 32], [40, 62], [39, 98], [21, 98], [20, 62]], fill: shirt },
    { t: "line", pts: [[30, 22], [30, 31]], stroke: SKIN, w: 7 },
    { t: "circle", c: [30, 14], r: 10, fill: SKIN },
    { t: "poly", pts: [[19, 13], [21, 5], [30, 2], [39, 5], [41, 13], [37, 8], [23, 8]], fill: HAIR },
  ];
}

const arm = (pts: Pt[], color = SKIN): Part => ({ t: "line", pts, stroke: color, w: 6 });

/** The parts of a figure, back to front. */
export function personParts(type: PersonType): Part[] {
  const shirt = SHIRT[type];
  switch (type) {
    case "person-singer":
      return [
        ...body(type),
        arm([[19, 36], [12, 64], [13, 92]], shirt),
        arm([[41, 36], [49, 58], [37, 30]], shirt),
        { t: "poly", pts: [[33, 22], [37, 21], [40, 33], [36, 34]], fill: "#52525b" },
        { t: "circle", c: [35, 21], r: 3, fill: "#a1a1aa" },
      ];
    case "person-guitar":
    case "person-bass": {
      const bass = type === "person-bass";
      const wood = bass ? "#111827" : "#b45309";
      return [
        ...body(type),
        { t: "line", pts: [[18, 36], [42, 90]], stroke: "#0a0a0a", w: 2 },
        { t: "line", pts: [[36, 86], bass ? [60, 44] : [58, 56]], stroke: "#3f2a1c", w: 3.5 },
        { t: "ellipse", c: [31, 90], rx: 14, ry: 10, fill: wood },
        { t: "ellipse", c: [24, 96], rx: 9, ry: 7, fill: wood },
        { t: "circle", c: [31, 90], r: 3, fill: "#0a0a0a" },
        arm([[41, 36], [46, 64], [33, 88]], shirt),
        arm([[19, 36], [26, 60], bass ? [52, 56] : [50, 64]], shirt),
      ];
    }
    case "person-drums":
      return [
        ...body(type, true),
        arm([[19, 36], [8, 60], [16, 74]]),
        arm([[41, 36], [52, 60], [44, 74]]),
        { t: "line", pts: [[16, 74], [2, 58]], stroke: "#e7d3a8", w: 2 },
        { t: "line", pts: [[44, 74], [58, 58]], stroke: "#e7d3a8", w: 2 },
      ];
    case "person-keys":
      return [...body(type), arm([[19, 36], [15, 64], [24, 74]], shirt), arm([[41, 36], [45, 64], [36, 74]], shirt)];
    case "person-dj":
      return [
        ...body(type),
        { t: "line", pts: [[19, 14], [20, 4], [30, 0], [40, 4], [41, 14]], stroke: "#18181b", w: 3 },
        { t: "ellipse", c: [19, 15], rx: 3.5, ry: 5, fill: "#18181b" },
        { t: "ellipse", c: [41, 15], rx: 3.5, ry: 5, fill: "#18181b" },
        arm([[19, 36], [15, 64], [26, 74]], shirt),
        arm([[41, 36], [52, 16], [49, 0]], shirt),
      ];
    case "person-dancer":
      return [...body(type), arm([[19, 36], [8, 16], [4, 0]]), arm([[41, 36], [52, 16], [56, 0]])];
  }
}

const n = (v: number) => Math.round(v * 100) / 100;

/**
 * The figure as an SVG document. With a scale and an offset the coordinates are written out
 * already transformed (for Pixi, which ignores SVG transforms); without, in the 60 × 180 box.
 */
export function personSvg(type: PersonType, s = 1, ox = 0, oy = 0): string {
  const P = ([x, y]: Pt) => `${n(ox + x * s)},${n(oy + y * s)}`;
  const out = personParts(type).map((p) => {
    switch (p.t) {
      case "circle":
        return `<circle cx="${n(ox + p.c[0] * s)}" cy="${n(oy + p.c[1] * s)}" r="${n(p.r * s)}" fill="${p.fill}"/>`;
      case "ellipse":
        return `<ellipse cx="${n(ox + p.c[0] * s)}" cy="${n(oy + p.c[1] * s)}" rx="${n(p.rx * s)}" ry="${n(p.ry * s)}" fill="${p.fill}"/>`;
      case "poly":
        return `<polygon points="${p.pts.map(P).join(" ")}" fill="${p.fill}"/>`;
      case "line":
        return `<polyline points="${p.pts.map(P).join(" ")}" fill="none" stroke="${p.stroke}" stroke-width="${n(p.w * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
  });
  const size = s === 1 && !ox && !oy ? ` viewBox="0 0 ${VB_W} ${VB_H}" width="${VB_W * 4}" height="${VB_H * 4}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg"${size}>${out.join("")}</svg>`;
}
