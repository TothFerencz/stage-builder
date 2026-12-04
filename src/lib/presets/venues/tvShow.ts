import { aimAt, builder, type Venue } from "../builder";

/** TV talent show: round LED halo, LED arch entrance, short runway and plenty of movers. */
export function tvShow(): Venue {
  const { objs, add, row } = builder();
  const H = 0.6;
  add("stage", 0, 0, 0, { w: 14, d: 8, h: H, color: "#101014" });
  add("stage", 0, 6, 0, { w: 3, d: 4, h: H, color: "#101014", name: "Runway" });
  add("led-ring", 0, -3.6, H + 0.5, { w: 7, h: 7, d: 0.4, name: "Halo", led: { mode: "rainbow", brightness: 0.8 } });
  add("led-arch", 0, -2.4, H, { w: 4, h: 4.2, d: 0.4, name: "Entrance arch", led: { mode: "scan", color: "#ffffff" } });
  [-6, 6].forEach((x) => add("ledwall", x, -3, H, { w: 4, h: 6, yaw: x < 0 ? -15 : 15, name: "Side screen", led: { mode: "bars", color: "#3b82f6" } }));
  add("truss", 0, 3, 8, { w: 16, name: "Front truss" });
  add("truss", 0, -1.5, 8.5, { w: 16, name: "Back truss" });
  row(8, -7, 7).forEach((x, i) => {
    const o = add("moving-head", x, -1.5, 7.95, { name: `Beam ${i + 1}`, light: { color: "#ffffff", beam: 6, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 1.5, 8, 0));
  });
  row(6, -6, 6).forEach((x, i) => {
    const o = add("spot", x, 3, 7.4, { name: `Spot ${i + 1}`, light: { color: "#fff7ed", beam: 14, group: "B" } });
    Object.assign(o.light!, aimAt(o, x * 0.2, 2, H));
  });
  row(8, -7, 7).forEach((x, i) => add("wash", x, 3, 7.45, { name: `Wash ${i + 1}`, light: { color: "#3b82f6", beam: 38, group: "C", tilt: -10 } }));
  [4.5, 6, 7.5].forEach((y, i) =>
    [-1.6, 1.6].forEach((x, j) => add("ledbar", x, y, 0, { name: `Runway bar ${i * 2 + j + 1}`, w: 1.2, yaw: 90, light: { color: "#ffffff", pan: 180, beam: 12, group: "D" } })),
  );
  [-8, 8].forEach((x) => add("speaker", x, 2.5, H, { w: 0.6, h: 1 }));
  [-1.2, 1.2].forEach((x) => add("spark", x, 7.6, H, { sfx: { group: "1" } }));
  [-5, 5].forEach((x) => add("confetti", x, 3.6, H, { sfx: { group: "2", angle: x > 0 ? -15 : 15 } }));
  [-6.5, 6.5].forEach((x) => add("co2", x, 3.6, H, { sfx: { group: "3" } }));
  return { objects: objs, fx: { haze: 0.35 }, bpm: 118 };
}
