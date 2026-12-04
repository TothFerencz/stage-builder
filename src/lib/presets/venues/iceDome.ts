import { builder, type Venue } from "../builder";

export function iceDome(): Venue {
  const { objs, add, row } = builder();
  add("stage", 0, 0, 0, { w: 16, d: 7, h: 1, color: "#101b2c", name: "Ice dome stage" });
  add("ledwall", 0, -3.4, 1.4, { w: 13, h: 5, led: { mode: "plasma", color: "#67e8f9", brightness: 0.9 } });
  [-8, 8].forEach((x) => add("truss-tower", x, 0, 0, { h: 8 }));
  add("truss", 0, 0, 7.7, { w: 16 });
  row(8, -6.5, 6.5).forEach((x, i) => add("moving-head", x, 0, 7.1, { name: `Ice beam ${i + 1}`, light: { color: i % 2 ? "#ffffff" : "#67e8f9", beam: 7, group: "A" } }));
  row(6, -6, 6).forEach((x, i) => add("wash", x, -2.8, 6.7, { name: `Glacier wash ${i + 1}`, light: { color: "#3b82f6", beam: 36, group: "B" } }));
  [-7.5, 7.5].forEach((x) => add("line-array", x, 1, 4));
  [-4, 4].forEach((x) => add("co2", x, 2.8, 1));
  add("fog", 0, -2.6, 1);
  return { objects: objs, fx: { haze: 0.7 }, bpm: 124 };
}
