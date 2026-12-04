import { aimAt, builder, type Venue } from "../builder";

/** Techno stage: a tunnel of LED arches pulling the eye towards the DJ. */
export function archTunnel(): Venue {
  const { objs, add, row } = builder();
  const H = 1.2;
  add("stage", 0, -1, 0, { w: 16, d: 14, h: H, color: "#1a1a1d" });
  add("booth", 0, -5, H, { w: 2.6 });
  const arches = 6;
  for (let i = 0; i < arches; i++) {
    const k = i / (arches - 1);
    add("led-arch", 0, -7 + i * 2.2, H, { w: 7 + k * 8, h: 5 + k * 5, d: 0.35, name: `Arch ${i + 1}`, led: { mode: "scan", color: "#ffffff", brightness: 0.85 } });
  }
  for (const x of [-9, 9]) add("truss-tower", x, 6, 0, { h: 10 });
  add("truss", 0, 6, 9.7, { w: 18.3 });
  row(8, -7.5, 7.5).forEach((x, i) => {
    const o = add("moving-head", x, 6, 9.15, { name: `Beam ${i + 1}`, light: { color: "#ffffff", beam: 4, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.3, -6, H));
  });
  row(8, -7.5, 7.5).forEach((x, i) => add("ledbar", x, 6, 9.4, { name: `Strobe bar ${i + 1}`, w: 1.4, light: { color: "#ffffff", beam: 30, group: "B", tilt: 20 } }));
  row(6, -6, 6).forEach((x, i) => {
    const o = add("laser", x, 5.6, H, { name: `Laser ${i + 1}`, light: { color: "#ef4444", group: "C" } });
    Object.assign(o.light!, { pan: (x / 6) * 25, tilt: 80 });
  });
  row(6, -6, 6).forEach((x, i) => add("par", x, -6.5, H, { name: `Red uplight ${i + 1}`, light: { color: "#dc2626", beam: 30, pan: 180, tilt: -5, group: "D" } }));
  [-9.5, 9.5].forEach((x) => {
    add("sub", x, 6.6, 0, { w: 1.2, h: 1.2 });
    add("speaker", x, 6.6, 1.2, { w: 1, h: 1.6, name: "Top" });
  });
  [-3, 3].forEach((x) => add("co2", x, 5, H, { sfx: { group: "1" } }));
  [-5, 0, 5].forEach((x) => add("fog", x, -6, H, { sfx: { power: 0.9 } }));
  return { objects: objs, fx: { haze: 0.9 }, bpm: 134 };
}
