import { aimAt, builder, type Venue } from "../builder";

/** Concert hall orchestra: tiered risers, acoustic shell and soft profile lighting. */
export function symphony(): Venue {
  const { objs, add, row } = builder();
  const H = 1;
  add("stage", 0, 0, 0, { w: 20, d: 12, h: H, color: "#4a3426", name: "Orchestra stage" });
  [0.3, 0.6, 0.9].forEach((h, i) => add("riser", 0, -2 - i * 1.6, H, { w: 16 - i * 2, d: 1.6, h, color: "#5b4030", name: `Tier ${i + 1}` }));
  add("riser", 0, 3.5, H, { w: 1.4, d: 1.4, h: 0.25, color: "#5b4030", name: "Conductor podium" });
  add("ledwall", 0, -5.8, H, { w: 20, h: 8, name: "Acoustic shell", led: { mode: "solid", color: "#f5deb3", brightness: 0.25 } });
  add("truss", 0, 9, 9, { w: 20, name: "FOH bridge" });
  add("truss", 0, 1, 9, { w: 20, name: "Over-stage bridge" });
  row(8, -8, 8).forEach((x, i) => {
    const o = add("spot", x, 9, 8.4, { name: `Profile ${i + 1}`, light: { color: "#fff1d6", beam: 12, group: "A", intensity: 0.85 } });
    Object.assign(o.light!, aimAt(o, x * 0.7, -1, H));
  });
  row(8, -8.5, 8.5).forEach((x, i) => add("wash", x, 1, 8.55, { name: `Wash ${i + 1}`, light: { color: "#fde6b0", beam: 45, intensity: 0.7, group: "B", tilt: -6 } }));
  const solo = add("spot", 0, 9, 8.4, { name: "Solo special", light: { color: "#ffffff", beam: 6, group: "C" } });
  Object.assign(solo.light!, aimAt(solo, 0, 3.5, H));
  row(6, -9, 9).forEach((x, i) => add("par", x, -5.4, H, { name: `Shell PAR ${i + 1}`, light: { color: "#b45309", beam: 35, pan: 180, tilt: -8, group: "D" } }));
  [-11, 11].forEach((x) => add("line-array", x, 5, 5, { h: 3, name: "PA (reinforcement)" }));
  return { objects: objs, fx: { haze: 0.15 }, bpm: 72 };
}
