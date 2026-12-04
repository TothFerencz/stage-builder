import { aimAt, builder, laserRow, type Venue } from "../builder";

/** Hard-dance main stage: three angled video walls, a wall of LED columns and flames everywhere. */
export function inferno(): Venue {
  const { objs, add, row } = builder();
  const H = 2;
  [-9, -3, 3, 9].forEach((x) => add("stage", x, 0, 0, { w: 6, d: 10, h: H, color: "#18161a" }));
  add("riser", 0, -1, H, { w: 5, d: 3, h: 0.8, name: "DJ riser" });
  add("booth", 0, -0.6, H + 0.8, { w: 3 });
  add("ledwall", 0, -4.8, H + 1, { w: 11, h: 8, name: "Center screen", led: { mode: "tunnel", color: "#ef4444" } });
  [-1, 1].forEach((s) =>
    add("ledwall", s * 10, -3.6, H + 1, { w: 7, h: 8, yaw: s * 22, name: "Wing screen", led: { mode: "bars", color: "#f97316", brightness: 0.85 } }),
  );
  row(10, -16, 16).forEach((x) => add("led-pillar", x, -5.6, 0, { w: 1.2, d: 1.2, h: 14, name: "LED column", led: { mode: "scan", color: "#ef4444", brightness: 0.75 } }));

  for (const x of [-14, 14]) for (const y of [4.6, -1]) add("truss-tower", x, y, 0, { h: 16 });
  add("truss", 0, 4.6, 15.7, { w: 28.3, name: "Front truss" });
  add("truss", 0, -1, 15.7, { w: 28.3, name: "Mid truss" });
  row(14, -13, 13).forEach((x, i) => {
    const o = add("moving-head", x, 4.6, 15.15, { name: `Beam ${i + 1}`, light: { color: i % 2 ? "#ef4444" : "#ffffff", beam: 3, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 1.6, 12, 0));
  });
  row(10, -12, 12).forEach((x, i) => add("wash", x, -1, 15.2, { name: `Wash ${i + 1}`, light: { color: "#b91c1c", beam: 40, group: "B", tilt: 12 } }));
  row(10, -12, 12).forEach((x, i) => add("ledbar", x, 4.95, H, { name: `Bar ${i + 1}`, w: 1.6, light: { color: "#f97316", pan: 180, tilt: -12, beam: 10, group: "C" } }));
  laserRow(add, 8, -12, 12, 4.6, 15.3, "#ef4444", 62);
  laserRow(add, 6, -8, 8, 4.9, H, "#22c55e", 80);
  [-16.5, 16.5].forEach((x) => add("line-array", x, 4.6, 5, { h: 6.5, name: "PA" }));
  row(12, -14, 14).forEach((x) => add("sub", x, 6.6, 0, { w: 1.2 }));

  row(12, -13, 13).forEach((x) => add("flame", x, 4.8, H, { sfx: { group: "1", power: 1 } }));
  [-14, 14].forEach((x) => add("flame", x, -1, 16, { sfx: { group: "2", power: 1 } }));
  row(6, -10, 10).forEach((x) => add("co2", x, 4.4, H, { sfx: { group: "3" } }));
  row(8, -5, 5).forEach((x) => add("spark", x, -3.8, H, { sfx: { group: "4" } }));
  [-6, 0, 6].forEach((x) => add("fog", x, -4, H, { sfx: { power: 0.9 } }));
  return { objects: objs, fx: { haze: 0.85 }, bpm: 150 };
}
