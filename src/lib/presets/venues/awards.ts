import { aimAt, builder, type Venue } from "../builder";

/** Awards night: a staircase entrance through an LED portal, side screens and follow spots. */
export function awards(): Venue {
  const { objs, add, row } = builder();
  const H = 1;
  [-6, 0, 6].forEach((x) => add("stage", x, 0, 0, { w: 6, d: 9, h: H, color: "#121218" }));
  for (let i = 0; i < 3; i++) add("riser", 0, -2 - i * 0.9, H, { w: 6 - i, d: 0.9, h: 0.3 * (i + 1), name: `Stair ${i + 1}`, color: "#e5e7eb" });
  add("led-arch", 0, -4, H, { w: 10, h: 7, d: 0.5, name: "Entrance portal", led: { mode: "wave", color: "#facc15", brightness: 0.85 } });
  add("ledwall", 0, -4.4, H, { w: 14, h: 8, name: "Backdrop", led: { mode: "stars", color: "#3b82f6", brightness: 0.6 } });
  [-1, 1].forEach((s) => add("ledwall", s * 11.5, -1, 3, { w: 5, h: 3, yaw: s * 15, name: "Side screen", led: { mode: "solid", color: "#1d4ed8", brightness: 0.6 } }));
  add("booth", 6, 2.8, H, { w: 1, d: 0.6, h: 1.15, name: "Lectern", color: "#d4af37" });

  for (const x of [-10, 10]) for (const y of [4, -2.5]) add("truss-tower", x, y, 0, { h: 11 });
  add("truss", 0, 4, 10.7, { w: 20.3, name: "Front truss" });
  add("truss", 0, -2.5, 10.7, { w: 20.3, name: "Rear truss" });
  row(6, -7.5, 7.5).forEach((x, i) => {
    const o = add("moving-head", x, 4, 10.15, { name: `Profile ${i + 1}`, light: { color: "#ffffff", beam: 12, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.4, 0, H));
  });
  row(10, -9, 9).forEach((x, i) => {
    const o = add("moving-head", x, -2.5, 10.15, { name: `Beam ${i + 1}`, light: { color: i % 2 ? "#facc15" : "#3b82f6", beam: 4, group: "B" } });
    Object.assign(o.light!, aimAt(o, x * 1.4, 12, 0));
  });
  row(8, -8, 8).forEach((x, i) => add("wash", x, 4, 10.2, { name: `Wash ${i + 1}`, light: { color: "#1d4ed8", beam: 38, intensity: 0.8, group: "C", tilt: -12 } }));
  for (let i = 0; i < 3; i++)
    [-1, 1].forEach((s) => add("ledbar", s * (2.6 - i * 0.5), -1.55 - i * 0.9, H + 0.3 * (i + 1), { name: `Stair bar ${i + 1}`, w: 0.9, light: { color: "#facc15", pan: 180, tilt: -25, beam: 12, group: "D" } }));
  [-11.5, 11.5].forEach((x) => add("line-array", x, 3.6, 3.5, { h: 4, name: "PA" }));
  [-4, 4].forEach((x) => add("confetti", x, 4, H, { sfx: { group: "1", color: "#facc15", angle: x > 0 ? -10 : 10 } }));
  row(6, -3, 3).forEach((x) => add("spark", x, -4.1, H, { sfx: { group: "2" } }));
  [-8, 8].forEach((x) => add("co2", x, 4, H, { sfx: { group: "3" } }));
  add("fog", 0, -3.8, H, { sfx: { power: 0.6 } });
  return { objects: objs, fx: { haze: 0.45 }, bpm: 112 };
}
