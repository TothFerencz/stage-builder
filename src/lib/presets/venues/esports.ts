import { builder, type Venue } from "../builder";

export function esports(): Venue {
  const { objs, add, row } = builder();
  add("stage", 0, 0, 0, { w: 18, d: 6, h: 1, color: "#11121d", name: "Championship stage" });
  add("ledwall", 0, -3, 1.3, { w: 15, h: 5, led: { mode: "beat", color: "#8b5cf6", brightness: 0.85 } });
  [-8, 8].forEach((x) => add("ledwall", x, -2.6, 1.5, { w: 3, h: 4, led: { mode: "scan", color: "#22d3ee", brightness: 0.8 } }));
  [-8, 8].forEach((x) => add("truss-tower", x, 0, 0, { h: 7 }));
  add("truss", 0, 0, 6.8, { w: 16 });
  row(10, -7, 7).forEach((x, i) => add("moving-head", x, 0, 6.2, { name: `Arena beam ${i + 1}`, light: { color: i % 2 ? "#22d3ee" : "#a855f7", beam: 8, group: "A" } }));
  row(8, -6, 6).forEach((x, i) => add("ledbar", x, 2.8, 1, { name: `Pixel bar ${i + 1}`, light: { color: i % 2 ? "#22d3ee" : "#8b5cf6", pan: 180, beam: 12, group: "B" } }));
  [-8, 8].forEach((x) => add("line-array", x, 1, 3.5));
  return { objects: objs, fx: { haze: 0.35 }, bpm: 128 };
}
