import { builder, type Venue } from "../builder";
export function latinFiesta(): Venue {
  const { objs, add, row } = builder();
  add("stage", 0, 0, 0, { w: 14, d: 7, h: 1, color: "#25120b", name: "Fiesta stage" });
  add("ledwall", 0, -3.5, 1.3, { w: 11, h: 4.5, led: { mode: "rainbow", color: "#f43f5e", brightness: 0.9 } });
  [-7, 7].forEach((x) => add("truss-tower", x, 0, 0, { h: 7.5 })); add("truss", 0, 0, 7.2, { w: 14 });
  row(8, -6, 6).forEach((x, i) => add("moving-head", x, 0, 6.6, { name: `Fiesta beam ${i + 1}`, light: { color: ["#f43f5e", "#facc15", "#22c55e", "#3b82f6"][i % 4], beam: 9, group: "A" } }));
  row(6, -5, 5).forEach((x, i) => add("ledbar", x, 2.7, 1, { name: `Dance bar ${i + 1}`, light: { color: i % 2 ? "#facc15" : "#22c55e", pan: 180, beam: 14, group: "B" } }));
  [-6, 6].forEach((x) => add("line-array", x, 1, 3.5));
  [-4, 4].forEach((x) => add("confetti", x, 2.5, 1, { sfx: { group: "1" } }));
  return { objects: objs, fx: { haze: 0.5 }, bpm: 128 };
}
