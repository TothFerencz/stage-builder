import { builder, type Venue } from "../builder";
export function desertSunset(): Venue {
  const { objs, add, row } = builder();
  add("stage", 0, 0, 0, { w: 14, d: 6, h: 1, color: "#291713", name: "Desert stage" });
  add("ledwall", 0, -3, 1.2, { w: 12, h: 4.5, led: { mode: "rainbow", color: "#f97316", brightness: 0.9 } });
  [-7, 7].forEach((x) => add("truss-tower", x, 0, 0, { h: 7 })); add("truss", 0, 0, 6.7, { w: 14 });
  row(8, -6, 6).forEach((x, i) => add("moving-head", x, 0, 6.1, { name: `Sunset beam ${i + 1}`, light: { color: i % 2 ? "#fbbf24" : "#fb7185", beam: 10, group: "A" } }));
  row(6, -5, 5).forEach((x, i) => add("par", x, 2.5, 1, { name: `Amber uplight ${i + 1}`, light: { color: "#f97316", pan: 180, beam: 28, group: "B" } }));
  [-6, 6].forEach((x) => add("line-array", x, 1, 3.5)); add("fog", 0, -2.5, 1);
  return { objects: objs, fx: { haze: 0.45 }, bpm: 118 };
}
