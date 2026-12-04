import { aimAt, builder, type Venue } from "../builder";

/** Corporate keynote: wide low stage, panoramic LED wall, IMAG screens and clean front light. */
export function keynote(): Venue {
  const { objs, add, row } = builder();
  const H = 0.6;
  add("stage", 0, 0, 0, { w: 16, d: 6, h: H, color: "#1c1c1f" });
  add("ledwall", 0, -2.8, H, { w: 14, h: 4.5, name: "Main screen", led: { mode: "solid", color: "#0f172a", brightness: 0.8 } });
  [-11, 11].forEach((x) => add("ledwall", x, -1, 1.5, { w: 4.5, h: 2.6, name: "IMAG screen", led: { mode: "solid", color: "#1e293b", brightness: 0.8 } }));
  add("booth", 5, 0.5, H, { w: 0.8, d: 0.6, h: 1.15, name: "Lectern" });
  row(10, -7, 7).forEach((x, i) => add("ledbar", x, 2.95, 0, { name: `Front edge ${i + 1}`, w: 1.3, light: { color: "#ffffff", pan: 180, tilt: -20, beam: 10, group: "D", intensity: 0.4 } }));
  add("truss", 0, 8, 6, { w: 18, name: "FOH truss" });
  add("truss", 0, -1.5, 6.5, { w: 18, name: "Back truss" });
  row(8, -7, 7).forEach((x, i) => {
    const o = add("spot", x, 8, 5.4, { name: `Front light ${i + 1}`, light: { color: "#f8fafc", beam: 16, group: "A", intensity: 0.85 } });
    Object.assign(o.light!, aimAt(o, x * 0.8, 0.5, H));
  });
  row(6, -7, 7).forEach((x, i) => add("wash", x, -1.5, 5.95, { name: `Back light ${i + 1}`, light: { color: "#60a5fa", beam: 36, group: "B", tilt: 15, intensity: 0.6 } }));
  const key = add("spot", 5, 8, 5.4, { name: "Lectern special", light: { color: "#ffffff", beam: 7, group: "C" } });
  Object.assign(key.light!, aimAt(key, 5, 0.5, H + 1));
  [-9, 9].forEach((x) => add("line-array", x, 3, 3, { h: 2.8, name: "PA" }));
  return { objects: objs, fx: { haze: 0.15 }, bpm: 100 };
}
