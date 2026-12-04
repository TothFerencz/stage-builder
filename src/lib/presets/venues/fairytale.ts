import { aimAt, builder, type Venue } from "../builder";

/** Fantasy festival main stage: LED portal, castle towers, giant trees and a laser show. */
export function fairytale(): Venue {
  const { objs, add, row } = builder();
  const H = 2;
  [-8, 0, 8].forEach((x) => add("stage", x, 0, 0, { w: 8, d: 12, h: H, color: "#2a2622" }));
  [-14, 14].forEach((x) => add("stage", x, 1, 0, { w: 4, d: 8, h: H, name: "Wing", color: "#2a2622" }));
  add("riser", 0, 0.5, H, { w: 5, d: 3, h: 0.8, name: "DJ riser", color: "#3a332c" });
  add("booth", 0, 1, H + 0.8, { w: 3.2, name: "DJ booth" });

  add("led-arch", 0, -5.6, 0, { w: 18, h: 15, d: 0.8, name: "Main portal", led: { mode: "tunnel", color: "#f59e0b" } });
  add("led-arch", 0, -4.8, H, { w: 12, h: 10, d: 0.5, name: "Inner portal", led: { mode: "wave", color: "#38bdf8", brightness: 0.75 } });
  add("led-ring", 0, -5.2, 9, { w: 5, h: 5, d: 0.3, name: "Crown halo", led: { mode: "rainbow", brightness: 0.8 } });
  [-11.5, 11.5].forEach((x) => add("led-pillar", x, -4, 0, { w: 1.6, d: 1.6, h: 10, name: "LED pillar", led: { mode: "bars", color: "#fbbf24" } }));

  [-16, 16].forEach((x) => add("deco-tower", x, -4, 0, { w: 3.6, d: 3.6, h: 19, name: "Castle keep", color: "#9a8a76" }));
  [-21, 21].forEach((x) => add("deco-tower", x, -2, 0, { w: 2.6, d: 2.6, h: 13, name: "Castle turret", color: "#8c7d6c" }));
  [-26, 26].forEach((x) => add("deco-tree", x, 2, 0, { w: 7, d: 7, h: 11, name: "Giant tree" }));

  for (const x of [-13.5, 13.5]) add("truss-tower", x, 5, 0, { h: 16 });
  add("truss", 0, 5, 15.7, { w: 27, name: "Front truss" });

  row(12, -12, 12).forEach((x, i) => {
    const o = add("moving-head", x, 5, 15.15, { name: `Beam ${i + 1}`, light: { color: i % 2 ? "#fbbf24" : "#38bdf8", beam: 5, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.5, 0, 0));
  });
  row(8, -10, 10).forEach((x, i) =>
    add("wash", x, -3, H + 0.2, { name: `Uplight ${i + 1}`, light: { color: "#f97316", beam: 40, group: "B", tilt: -12, pan: 180, intensity: 0.8 } }),
  );
  row(8, -9, 9).forEach((x, i) => {
    const o = add("laser", x, 5.6, H, { name: `Laser ${i + 1}`, light: { color: "#22c55e", group: "C" } });
    Object.assign(o.light!, { pan: (x / 9) * 35, tilt: 78 });
  });
  [-16, 16, -21, 21].forEach((x, i) => {
    const o = add("laser", x, i < 2 ? -4 : -2, i < 2 ? 19 : 13, { name: `Tower laser ${i + 1}`, light: { color: "#22c55e", group: "C" } });
    Object.assign(o.light!, { pan: x < 0 ? 25 : -25, tilt: 75 });
  });
  row(10, -11, 11).forEach((x, i) =>
    add("ledbar", x, 5.95, H, { name: `Bar ${i + 1}`, w: 1.6, light: { color: "#fbbf24", pan: 180, tilt: -10, beam: 10, group: "D" } }),
  );
  [-17.5, 17.5].forEach((x) => add("line-array", x, 5.5, 6, { h: 5.6, name: "PA" }));
  row(10, -11, 11).forEach((x) => add("sub", x, 7.4, 0, { w: 1.2 }));

  row(8, -11, 11).forEach((x) => add("flame", x, 5.7, H, { sfx: { group: "1" } }));
  row(6, -10, 10).forEach((x) => add("co2", x, 5.2, H, { sfx: { group: "2" } }));
  [-6, -2, 2, 6].forEach((x) => add("confetti", x, 5, H, { sfx: { group: "3", angle: x > 0 ? -10 : 10, color: "multi" } }));
  row(6, -7, 7).forEach((x) => add("spark", x, -3.6, H, { sfx: { group: "4" } }));
  [-5, 5].forEach((x) => add("fog", x, -3, H, { sfx: { power: 0.8 } }));

  return { objects: objs, fx: { haze: 0.75 }, bpm: 128 };
}
