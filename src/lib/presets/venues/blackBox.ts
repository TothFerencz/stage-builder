import { builder, type Venue } from "../builder";
export function blackBox(): Venue {
  const { objs, add, row } = builder();
  add("stage", 0, 0, 0, { w: 10, d: 7, h: 0.6, color: "#18181b", name: "Black box" });
  add("ledwall", 0, -3.4, 1, { w: 8, h: 3.4, led: { mode: "solid", color: "#312e81", brightness: 0.45 } });
  [-5.5, 5.5].forEach((x) => add("truss-tower", x, 0, 0, { h: 5.8 })); add("truss", 0, 0, 5.5, { w: 11 });
  row(5, -4, 4).forEach((x, i) => add("spot", x, 0, 5, { name: `Profile ${i + 1}`, light: { color: "#fff1d6", beam: 8, intensity: 0.8, group: "A" } }));
  [-3, 3].forEach((x, i) => add("wash", x, 1, 4.9, { name: `Side wash ${i + 1}`, light: { color: "#60a5fa", beam: 32, group: "B" } }));
  return { objects: objs, fx: { haze: 0.15 } };
}
