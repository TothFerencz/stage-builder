import { CATALOG_BY_TYPE } from "../catalog";
import type { ItemType } from "../types";
import type { builder } from "./builder";

/** Building blocks of the built-in stages (see stages.ts): band, DJ, trusses, roof, PA. */

export type Add = ReturnType<typeof builder>["add"];

/** Height of an item type (to hang fixtures under a truss). */
export const hOf = (t: ItemType) => CATALOG_BY_TYPE[t].defaults.h;

/** Two towers and a truss across at depth y; returns the height fixtures hang from. */
export function trussLine(add: Add, half: number, y: number, top: number, name: string) {
  add("truss-tower", -half, y, 0, { h: top });
  add("truss-tower", half, y, 0, { h: top });
  add("truss", 0, y, top - 0.3, { w: half * 2 + 0.3, name });
  return top - 0.3;
}

/**
 * An LED wall on its own ground-support rig: two towers standing on the floor beside it and a
 * header truss above it, at the wall's own depth. The towers always reach the floor, so nothing
 * floats even when the wall itself starts at deck height. Light trusses never share this rig.
 */
export function ledGround(add: Add, x: number, y: number, z: number, w: number, h: number, extra: Record<string, unknown> = {}, type: "ledwall" | "led-ring" = "ledwall") {
  const top = r2(z + h + 0.45);
  add("truss-tower", x - w / 2 - 0.35, y, 0, { h: top, name: "LED tower" });
  add("truss-tower", x + w / 2 + 0.35, y, 0, { h: top, name: "LED tower" });
  add("truss", x, y, top - 0.3, { w: w + 1, name: "LED header" });
  return add(type, x, y, z, { w, h, ...extra });
}

/** Hangs fixtures of one type under a truss at height `z`. */
export function hang(add: Add, type: ItemType, xs: number[], y: number, z: number, name: string, light: Record<string, unknown>) {
  return xs.map((x, i) => add(type, x, y, z - hOf(type), { name: `${name} ${i + 1}`, light }));
}

export interface BandOpts {
  /** Deck top height. */
  H: number;
  /** Front edge y of the deck. */
  front: number;
  /** Back line y (drums, amps). */
  back: number;
  vocals: number[];
  drums?: number;
  guitars?: number[];
  bass?: number;
  keys?: number[];
  /** Drum riser height (0: none). */
  riser?: number;
  wedges?: number[];
  /** Add the musicians (default on). */
  people?: boolean;
}

/** A band: vocal mics at the front, drums on a riser, amps and keys on the back line, wedges. */
export function band(add: Add, o: BandOpts) {
  const { H, front, back } = o;
  if (o.drums !== undefined) {
    const r = o.riser ?? 0;
    if (r > 0) add("riser", o.drums, back, H, { w: 3, d: 2.4, h: r, name: "Drum riser" });
    add("drum-kit", o.drums, back, H + r);
  }
  o.vocals.forEach((x, i) => add("mic", x, front - 1.3, H, { name: o.vocals.length > 1 ? `Vox ${i + 1}` : "Lead vox" }));
  (o.guitars ?? []).forEach((x, i) => add("guitar-amp", x, back + 0.2, H, { name: `Guitar amp ${i + 1}` }));
  if (o.bass !== undefined) add("bass-amp", o.bass, back + 0.2, H);
  (o.keys ?? []).forEach((x, i) => add("keyboard", x, back + 1.6, H, { name: o.keys!.length > 1 ? `Keys ${i + 1}` : "Keyboard" }));
  // wedges low in front of the singers, one row behind the deck-edge effects
  (o.wedges ?? o.vocals).forEach((x) => add("monitor-wedge", x, front - 0.6, H));
  // the people: singers behind the mics, players at their amps, the drummer behind the kit
  if (o.people !== false) {
    o.vocals.forEach((x, i) => add("person-singer", x, front - 1.75, H, { name: o.vocals.length > 1 ? `Singer ${i + 1}` : "Lead singer" }));
    (o.guitars ?? []).forEach((x, i) => add("person-guitar", x, back + 1.1, H, { name: `Guitarist ${i + 1}` }));
    if (o.bass !== undefined) add("person-bass", o.bass, back + 1.1, H);
    (o.keys ?? []).forEach((x, i) => add("person-keys", x, back + 1.15, H, { name: o.keys!.length > 1 ? `Keyboardist ${i + 1}` : "Keyboardist" }));
    if (o.drums !== undefined) add("person-drums", o.drums, back - 0.55, H + (o.riser ?? 0));
  }
}

/** DJ booth (optionally on a riser) with the DJ behind it. */
export function dj(add: Add, x: number, y: number, H: number, riser = 0) {
  if (riser > 0) add("riser", x, y, H, { w: 4, d: 2.6, h: riser, name: "DJ riser" });
  add("booth", x, y + 0.3, H + riser);
  add("person-dj", x, y - 0.45, H + riser);
}

/** Dancers spread along a line. */
export function dancers(add: Add, xs: number[], y: number, H: number) {
  xs.forEach((x, i) => add("person-dancer", x, y, H, { name: `Dancer ${i + 1}` }));
}


export const r2 = (v: number) => Math.round(v * 100) / 100;

/** Grid depth of a roof of width w (the same rule ModelBuilder draws with). */
const gridOf = (w: number) => Math.min(0.76, Math.max(0.5, w / 24));

/**
 * Ground-support roof over the deck, as on open-air stages: four columns outside the deck
 * corners, a truss grid and a canopy. Returns the height lighting is flown from (grid bottom).
 */
export function roof(add: Add, w: number, d: number, h: number, y: number) {
  add("roof", 0, y, 0, { w, d, h, name: "Stage roof" });
  return h - gridOf(w);
}



/** Stage stairs on one side of the deck, climbing towards it; ~18 cm steps, 28 cm treads. */
export function stairs(add: Add, side: -1 | 1, edgeX: number, y: number, H: number) {
  const steps = Math.max(1, Math.round(H / 0.18));
  const run = r2(steps * 0.28);
  add("stairs", r2(side * (edgeX + run / 2)), y, 0, { w: 1.2, d: run, h: H, yaw: side < 0 ? 90 : -90, name: side < 0 ? "Stairs left" : "Stairs right" });
}

/** PA tower: a ground-support tower beside the stage with an outrigger the line array hangs from. */
export function paTowers(add: Add, x: number, y: number, top: number, arrH: number) {
  [-1, 1].forEach((s) => {
    add("truss-tower", s * x, y, 0, { w: 0.6, d: 0.6, h: top, name: "PA tower" });
    add("truss", s * x, y + 0.7, top - 0.4, { w: 0.4, d: 2, h: 0.4, name: "PA outrigger" });
    add("line-array", s * x, y + 1.3, r2(top - 0.4 - arrH), { h: arrH, name: s < 0 ? "PA left" : "PA right" });
  });
}


/** Ground-stacked sub line in front of the deck. */
export function subLine(add: Add, n: number, half: number, y: number, gap = 0) {
  for (let i = 0; i < n; i++) {
    const x = r2(-half + (2 * half * i) / Math.max(1, n - 1));
    if (Math.abs(x) > gap) add("sub", x, y, 0, { name: `Sub ${i + 1}` });
  }
}

/** Crowd barrier in front of the stage, leaving a photo / security pit. */
export function barrier(add: Add, w: number, y: number) {
  add("barrier", 0, y, 0, { w, name: "Crowd barrier" });
}

