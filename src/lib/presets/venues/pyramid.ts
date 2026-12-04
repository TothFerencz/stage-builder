import { aimAt, builder, type Venue } from "../builder";

/** EDM stage with a lit pyramid behind the DJ, angled LED wings and lasers. */
export function pyramid(): Venue {
  const { objs, add, row } = builder();
  const H = 1.5;
  [-6, 0, 6].forEach((x) => add("stage", x, 0, 0, { w: 6, d: 10, h: H }));
  add("deco-pyramid", 0, -2.8, H, { w: 11, d: 4.4, h: 8, name: "Pyramid" });
  add("riser", 0, 1.2, H, { w: 4, d: 2, h: 0.5, name: "DJ riser" });
  add("booth", 0, 1.4, H + 0.5, { w: 2.8 });
  [-11.5, 11.5].forEach((x) => add("ledwall", x, -2, H, { w: 6, h: 6, yaw: x < 0 ? -30 : 30, name: "Wing screen", led: { mode: "checker", color: "#22d3ee" } }));
  add("ledwall", 0, -4.8, H + 7.6, { w: 4, h: 1.4, name: "Apex screen", led: { mode: "solid", color: "#ffffff", brightness: 0.9 } });

  for (const x of [-9.5, 9.5]) add("truss-tower", x, 4, 0, { h: 12 });
  add("truss", 0, 4, 11.7, { w: 19.3 });
  row(10, -8, 8).forEach((x, i) => {
    const o = add("moving-head", x, 4, 11.15, { name: `Beam ${i + 1}`, light: { color: i % 2 ? "#22d3ee" : "#ffffff", beam: 5, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.4, -2, H));
  });
  // pyramid edge uplights
  row(6, -5, 5).forEach((x, i) => add("par", x, -0.5, H, { name: `Pyramid PAR ${i + 1}`, light: { color: "#3b82f6", beam: 20, pan: 180, tilt: -35, group: "B" } }));
  row(6, -8, 8).forEach((x, i) => {
    const o = add("laser", x, 4.8, H, { name: `Laser ${i + 1}`, light: { color: "#22c55e", group: "C" } });
    Object.assign(o.light!, { pan: (x / 8) * 30, tilt: 72 });
  });
  const apex = add("laser", 0, -2.8, H + 8, { name: "Apex laser", light: { color: "#ef4444", group: "C" } });
  Object.assign(apex.light!, { pan: 0, tilt: 80 });
  row(8, -8, 8).forEach((x, i) => add("ledbar", x, 4.95, H, { name: `Bar ${i + 1}`, w: 1.4, light: { color: "#22d3ee", pan: 180, tilt: -10, group: "D" } }));
  [-10.5, 10.5].forEach((x) => add("line-array", x, 4.6, 3.5, { h: 4.2, name: "PA" }));
  row(6, -7, 7).forEach((x) => add("sub", x, 6, 0, { w: 1.2 }));
  row(4, -7, 7).forEach((x) => add("co2", x, 4.5, H, { sfx: { group: "1" } }));
  [-3, 3].forEach((x) => add("confetti", x, 4.3, H, { sfx: { group: "2" } }));
  [-9, -7, 7, 9].forEach((x) => add("flame", x, 3, H, { sfx: { group: "3" } }));
  add("fog", 0, -0.2, H, { sfx: { power: 0.8 } });
  return { objects: objs, fx: { haze: 0.7 }, bpm: 128 };
}
