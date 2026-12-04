import { laserRow, aimAt, builder, type Venue } from "../builder";

export function stadium(): Venue {
  const { objs, add, row } = builder();
  const H = 2;
  row(6, -12.5, 12.5).forEach((x) => add("stage", x, 0, 0, { w: 5, d: 12, h: H }));
  add("riser", 0, -3, H, { w: 4, d: 3, h: 0.8, name: "Drum riser" });
  add("ledwall", 0, -5.8, 3.5, { w: 18, h: 8, name: "Main LED wall" });
  [-17, 17].forEach((x) => add("ledwall", x, 2, 9, { w: 7, h: 4, name: "IMAG screen", led: { mode: "pulse", color: "#7c3aed" } }));
  for (const x of [-14, 14]) for (const y of [5, -5.5]) add("truss-tower", x, y, 0, { h: 19.5 });
  for (const y of [5, 0, -5.5]) add("truss", 0, y, 19.2, { w: 28.3 });
  row(16, -13, 13).forEach((x, i) => {
    const o = add("moving-head", x, 5, 18.6, { name: `Spot ${i + 1}`, light: { color: i % 2 ? "#fde68a" : "#ffffff", beam: 6, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.5, 0, H));
  });
  row(12, -12, 12).forEach((x, i) => {
    const o = add("moving-head", x, 0, 18.6, { name: `Beam ${i + 1}`, light: { color: "#38bdf8", beam: 4, group: "B" } });
    Object.assign(o.light!, aimAt(o, x * 2, 25, 0));
  });
  row(12, -12, 12).forEach((x, i) =>
    add("wash", x, -5.5, 18.7, { name: `Wash ${i + 1}`, light: { color: "#7c3aed", beam: 40, group: "C", tilt: 12 } }),
  );
  row(10, -11, 11).forEach((x, i) =>
    add("ledbar", x, 5.8, H, { name: `Front bar ${i + 1}`, w: 1.6, light: { color: "#f97316", pan: 180, tilt: -12, group: "D" } }),
  );
  [-19, 19].forEach((x) => [8, 4].forEach((z) => add("line-array", x, 4, z, { h: 3.8, z })));
  row(12, -12, 12).forEach((x) => add("sub", x, 7.5, 0));
  row(8, -12, 12).forEach((x) => add("flame", x, 5.6, H, { sfx: { group: "4" } }));
  row(6, -10, 10).forEach((x) => add("co2", x, 5.4, H, { sfx: { group: "1" } }));
  [-6, 6].forEach((x) => add("confetti", x, 5.2, H, { sfx: { group: "2" } }));
  row(8, -9, 9).forEach((x) => add("spark", x, -5.2, H, { sfx: { group: "3" } }));
  [-5, 5].forEach((x) => add("fog", x, -4.8, H));
  laserRow(add, 8, -12, 12, 5.6, H);
  laserRow(add, 6, -12, 12, 5, 18.9, "#22c55e", 60);
  return { objects: objs, fx: { haze: 0.6 } };
}
