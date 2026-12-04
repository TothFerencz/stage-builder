import { aimAt, builder, type Venue } from "../builder";

/** Small rooftop DJ set: a halo LED ring behind the decks, plants, a single lighting bar and lasers. */
export function rooftop(): Venue {
  const { objs, add, row } = builder();
  const H = 0.6;
  add("stage", 0, 0, 0, { w: 9, d: 5, h: H, color: "#26221f", name: "Rooftop deck" });
  add("booth", 0, -0.4, H, { w: 2.6 });
  add("led-ring", 0, -2.1, H + 0.3, { w: 5.5, h: 5.5, d: 0.3, name: "Halo", led: { mode: "tunnel", color: "#22d3ee" } });
  [-4, 4].forEach((x) => add("deco-tree", x, -1.3, H, { w: 1.8, d: 1.8, h: 3.2, name: "Planter tree" }));
  [-3, 3].forEach((x) => add("led-pillar", x, -2, H, { w: 0.5, d: 0.5, h: 3, name: "LED column", led: { mode: "scan", color: "#f472b6", brightness: 0.8 } }));

  [-5.5, 5.5].forEach((x) => add("truss-tower", x, 2.4, 0, { h: 5.2 }));
  add("truss", 0, 2.4, 4.9, { w: 11.3, name: "Lighting bar" });
  row(6, -4.5, 4.5).forEach((x, i) => {
    const o = add("moving-head", x, 2.4, 4.35, { name: `Beam ${i + 1}`, light: { color: i % 2 ? "#f472b6" : "#22d3ee", beam: 4, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 1.5, 9, 0));
  });
  [-3, -1, 1, 3].forEach((x, i) => add("wash", x, 2.4, 4.4, { name: `Wash ${i + 1}`, light: { color: "#7c3aed", beam: 36, group: "B", tilt: -10 } }));
  row(6, -3.8, 3.8).forEach((x, i) => add("ledbar", x, 2.4, H, { name: `Bar ${i + 1}`, w: 1.1, light: { color: "#22d3ee", pan: 180, tilt: -10, beam: 12, group: "C" } }));
  [-2.5, 2.5].forEach((x, i) => {
    const o = add("laser", x, 2.2, H, { name: `Laser ${i + 1}`, light: { color: "#22c55e", group: "D" } });
    Object.assign(o.light!, { pan: x > 0 ? -20 : 20, tilt: 84 });
  });
  [-5.3, 5.3].forEach((x) => {
    add("sub", x, 1.8, 0, { w: 1, h: 0.8 });
    add("speaker", x, 1.8, 0.8, { w: 0.7, h: 1.2, name: "Top" });
  });
  [-1.5, 1.5].forEach((x) => add("spark", x, 2.2, H, { sfx: { group: "1", power: 0.6 } }));
  add("co2", 0, 2.3, H, { sfx: { group: "2", power: 0.6 } });
  add("fog", 2, -2, H, { sfx: { power: 0.5 } });
  return { objects: objs, fx: { haze: 0.55 }, bpm: 122 };
}
