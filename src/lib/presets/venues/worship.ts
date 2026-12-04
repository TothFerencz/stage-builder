import { aimAt, builder, type Venue } from "../builder";

/** Worship stage: center LED wall, LED pillars, warm key light and soft haze. */
export function worship(): Venue {
  const { objs, add, row } = builder();
  const H = 0.9;
  add("stage", 0, 0, 0, { w: 14, d: 8, h: H, color: "#232326" });
  add("riser", 0, -2.2, H, { w: 3, d: 2.4, h: 0.4, name: "Drum riser" });
  add("ledwall", 0, -3.7, H + 1, { w: 8, h: 4.5, name: "Lyrics wall", led: { mode: "wave", color: "#f59e0b", brightness: 0.6 } });
  [-6, -4.8, 4.8, 6].forEach((x) => add("led-pillar", x, -3.4, H, { w: 0.6, d: 0.6, h: 5, led: { mode: "scan", color: "#fde68a", brightness: 0.7 } }));
  add("truss", 0, 5, 7, { w: 15, name: "Front truss" });
  add("truss", 0, -1, 7.5, { w: 15, name: "Back truss" });
  row(6, -5, 5).forEach((x, i) => {
    const o = add("spot", x, 5, 6.4, { name: `Key ${i + 1}`, light: { color: "#fff1d6", beam: 18, group: "A", intensity: 0.85 } });
    Object.assign(o.light!, aimAt(o, x * 0.7, 0.5, H));
  });
  row(6, -6, 6).forEach((x, i) => {
    const o = add("moving-head", x, -1, 6.95, { name: `Beam ${i + 1}`, light: { color: "#fbbf24", beam: 8, group: "B" } });
    Object.assign(o.light!, aimAt(o, x * 1.8, 10, 0));
  });
  row(6, -6.5, 6.5).forEach((x, i) => add("wash", x, -1, 7.05, { name: `Wash ${i + 1}`, light: { color: "#2563eb", beam: 40, group: "C", tilt: 10, intensity: 0.7 } }));
  [-7.5, 7.5].forEach((x) => add("speaker", x, 2.5, H, { w: 0.7, h: 1.2 }));
  [-2, 2].forEach((x) => add("spark", x, 3.6, H, { sfx: { group: "1" } }));
  add("fog", 4, -2.5, H, { sfx: { power: 0.6 } });
  return { objects: objs, fx: { haze: 0.55 }, bpm: 76 };
}
