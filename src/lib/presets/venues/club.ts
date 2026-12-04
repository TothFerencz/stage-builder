import { laserRow, aimAt, builder, type Venue } from "../builder";

export function club(): Venue {
  const { objs, add, row } = builder();
  const H = 0.8;
  add("stage", 0, 0, 0, { w: 8, d: 4, h: H });
  add("booth", 0, -0.3, H, { w: 2.4 });
  add("ledwall", 0, -1.8, 1.3, { w: 7, h: 3, led: { mode: "checker", color: "#d946ef" } });
  [-4.6, 4.6].forEach((x) => add("truss-tower", x, 0.6, 0, { h: 4.9 }));
  add("truss", 0, 0.6, 4.6, { w: 9.5 });
  row(6, -3.5, 3.5).forEach((x, i) => {
    const o = add("moving-head", x, 0.6, 4.05, { name: `MH ${i + 1}`, light: { color: i % 2 ? "#06b6d4" : "#d946ef", beam: 7, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 2.2, 6, 0));
  });
  [-4, -1.3, 1.3, 4].forEach((x, i) =>
    add("par", x, 0.6, 4.25, { name: `PAR ${i + 1}`, light: { color: "#7c3aed", beam: 26, group: "C", tilt: -12 } }),
  );
  row(4, -3, 3).forEach((x, i) =>
    add("ledbar", x, 1.9, H, { name: `Bar ${i + 1}`, w: 1.2, light: { color: "#22d3ee", pan: 180, group: "B", beam: 10 } }),
  );
  [-5, 5].forEach((x) => {
    add("sub", x, 1, 0, { w: 0.8, h: 0.6 });
    add("speaker", x, 1, 0.6, { w: 0.7, h: 1.2, name: "Top" });
  });
  [-1.6, 1.6].forEach((x) => add("co2", x, 0.5, H, { sfx: { group: "1" } }));
  add("confetti", 0, 1.8, H, { sfx: { group: "2" } });
  [-3.6, 3.6].forEach((x) => add("spark", x, 1.7, H, { sfx: { group: "3" } }));
  add("fog", 3, -1.2, H, { sfx: { power: 0.6 } });

  laserRow(add, 4, -3.6, 3.6, 1.9, H, "#22c55e", 78);
  return { objects: objs, fx: { haze: 0.7 } };
}
