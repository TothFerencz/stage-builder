import { builder, type Venue } from "../builder";
export function skyline(): Venue {
  const { objs, add, row } = builder();
  add("stage", 0, 0, 0, { w: 12, d: 6, h: 1, color: "#101827", name: "Skyline rooftop" });
  add("led-ring", 0, -2.8, 3, { w: 5, h: 5, led: { mode: "stars", color: "#38bdf8", brightness: 0.8 } });
  [-6, 6].forEach((x) => add("truss-tower", x, 0, 0, { h: 6 })); add("truss", 0, 0, 5.7, { w: 12 });
  row(6, -4.5, 4.5).forEach((x, i) => add("moving-head", x, 0, 5.2, { name: `Sky beam ${i + 1}`, light: { color: i % 2 ? "#38bdf8" : "#e879f9", beam: 8, group: "A" } }));
  row(4, -4, 4).forEach((x, i) => add("wash", x, -2.3, 5.1, { name: `Horizon wash ${i + 1}`, light: { color: "#6366f1", beam: 35, group: "B" } }));
  [-5.5, 5.5].forEach((x) => add("spark", x, 2.4, 1, { sfx: { group: "1" } }));
  return { objects: objs, fx: { haze: 0.35 }, bpm: 112 };
}
