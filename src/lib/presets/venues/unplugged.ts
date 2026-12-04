import { builder, type Venue } from "../builder";

/** Acoustic session: low wooden stage, warm pinspots, lamp-like LED columns and greenery. */
export function unplugged(): Venue {
  const { objs, add, row } = builder();
  const H = 0.4;
  add("stage", 0, 0, 0, { w: 9, d: 5, h: H, color: "#4a3526", name: "Wooden stage" });
  add("riser", -2.2, -1.2, H, { w: 2, d: 1.6, h: 0.3, name: "Cajon riser", color: "#5a4230" });
  row(5, -3.6, 3.6).forEach((x) =>
    add("led-pillar", x, -2.2, H, { w: 0.35, d: 0.35, h: 2 + Math.abs(x) * 0.15, name: "Lamp column", led: { mode: "solid", color: "#f59e0b", brightness: 0.35 } }),
  );
  [-4.8, 4.8].forEach((x) => add("deco-tree", x, -1.5, 0, { w: 2.2, d: 2.2, h: 4, name: "Tree" }));
  add("ledwall", 0, -2.5, H + 0.4, { w: 7, h: 2.8, name: "Backdrop", led: { mode: "plasma", color: "#7c2d12", brightness: 0.3 } });

  [-5, 5].forEach((x) => add("truss-tower", x, 1.2, 0, { h: 5 }));
  add("truss", 0, 1.2, 4.7, { w: 10.3, name: "Lighting bar" });
  row(5, -3.2, 3.2).forEach((x, i) => add("spot", x, 1.2, 4.15, { name: `Pinspot ${i + 1}`, light: { color: "#ffe3b0", beam: 9, intensity: 0.85, tilt: -10, group: "A" } }));
  [-3, -1, 1, 3].forEach((x, i) => add("wash", x, 1.2, 4.2, { name: `Wash ${i + 1}`, light: { color: "#f59e0b", beam: 36, intensity: 0.6, group: "B" } }));
  [-2, 2].forEach((x, i) => add("moving-head", x, 1.2, 4.15, { name: `MH ${i + 1}`, light: { color: "#fb7185", beam: 12, intensity: 0.6, group: "C" } }));
  row(6, -3.8, 3.8).forEach((x, i) => add("par", x, -1.8, H, { name: `Uplight ${i + 1}`, light: { color: i % 2 ? "#be123c" : "#9a3412", beam: 30, pan: 180, tilt: 0, group: "D" } }));
  [-4.4, 4.4].forEach((x) => add("speaker", x, 2, 0, { w: 0.6, h: 1.3, name: "Speaker" }));
  add("fog", 3.5, -2, H, { sfx: { power: 0.3 } });
  return { objects: objs, fx: { haze: 0.5 }, bpm: 88 };
}
