import { aimAt, builder, type Venue } from "../builder";

/** Big open-air main stage built around a giant LED ring with angled side screens. */
export function castleEye(): Venue {
  const { objs, add, row } = builder();
  const H = 1.8;
  [-8, 0, 8].forEach((x) => add("stage", x, 0, 0, { w: 8, d: 10, h: H }));
  add("riser", 0, -1, H, { w: 4, d: 2.5, h: 0.6, name: "DJ riser" });
  add("booth", 0, -0.6, H + 0.6, { w: 3 });

  add("led-ring", 0, -5, 1.5, { w: 15, h: 15, d: 0.8, name: "The eye", led: { mode: "tunnel", color: "#f97316" } });
  add("led-ring", 0, -4.8, 5.25, { w: 7.5, h: 7.5, d: 0.4, name: "Iris", led: { mode: "plasma", color: "#ef4444", brightness: 0.8 } });
  [-14, 14].forEach((x) => add("ledwall", x, -3, 1, { w: 9, h: 10, name: "Side wing screen", yaw: x < 0 ? -25 : 25, led: { mode: "bars", color: "#f97316", brightness: 0.75 } }));
  [-7, -4.5, 4.5, 7].forEach((x) => add("led-pillar", x, 4.4, H, { w: 0.8, d: 0.8, h: 3.5, name: "Front pillar", led: { mode: "scan", color: "#ffffff" } }));
  [-22, 22].forEach((x) => add("deco-tower", x, -2, 0, { w: 3, d: 3, h: 16, name: "Tower", color: "#3f3a36" }));

  for (const x of [-12, 12]) for (const y of [4, -1]) add("truss-tower", x, y, 0, { h: 17 });
  add("truss", 0, 4, 16.7, { w: 24.3, name: "Front truss" });
  add("truss", 0, -1, 16.7, { w: 24.3, name: "Mid truss" });

  row(10, -10.5, 10.5).forEach((x, i) => {
    const o = add("laser", x, 4, 16.3, { name: `Laser ${i + 1}`, light: { color: i % 3 === 0 ? "#ef4444" : "#22c55e", group: "A" } });
    Object.assign(o.light!, { pan: (x / 10.5) * 30, tilt: 55 });
  });
  row(12, -10.5, 10.5).forEach((x, i) => {
    const o = add("moving-head", x, -1, 16.15, { name: `Beam ${i + 1}`, light: { color: "#ffffff", beam: 4, group: "B" } });
    Object.assign(o.light!, aimAt(o, x * 1.4, 10, 0));
  });
  row(8, -9, 9).forEach((x, i) => add("wash", x, 4, 16.2, { name: `Wash ${i + 1}`, light: { color: "#f97316", beam: 36, group: "C", tilt: 15, intensity: 0.85 } }));
  row(8, -11, 11).forEach((x, i) => add("ledbar", x, 4.95, H, { name: `Bar ${i + 1}`, w: 1.4, light: { color: "#ef4444", pan: 180, tilt: -10, beam: 10, group: "D" } }));
  [-22, 22].forEach((x) => {
    const o = add("laser", x, -2, 16, { name: "Tower laser", light: { color: "#22c55e", group: "A" } });
    Object.assign(o.light!, { pan: x < 0 ? 30 : -30, tilt: 70 });
  });
  [-13.5, 13.5].forEach((x) => add("line-array", x, 5, 5, { h: 5.6, name: "PA" }));
  row(10, -11, 11).forEach((x) => add("sub", x, 6.6, 0, { w: 1.2 }));

  row(8, -11, 11).forEach((x) => add("co2", x, 4.6, H, { sfx: { group: "1" } }));
  row(6, -10, 10).forEach((x) => add("flame", x, 4.8, H, { sfx: { group: "2" } }));
  [-5, 5].forEach((x) => add("confetti", x, 4.2, H, { sfx: { group: "3", angle: x > 0 ? -12 : 12 } }));
  [-4, 4].forEach((x) => add("fog", x, -3.5, H, { sfx: { power: 0.9 } }));
  return { objects: objs, fx: { haze: 0.7 }, bpm: 126 };
}
