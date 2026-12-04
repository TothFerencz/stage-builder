import { aimAt, builder, type Venue } from "../builder";

/** Pop arena show: a lit LED staircase in front of a huge video wall, framed by LED columns. */
export function popStairs(): Venue {
  const { objs, add, row } = builder();
  const H = 1.5;
  [-7, 0, 7].forEach((x) => add("stage", x, 0, 0, { w: 7, d: 10, h: H }));
  // staircase rising towards the back
  for (let i = 0; i < 4; i++) add("riser", 0, -1.2 - i, H, { w: 11 - i * 1.5, d: 1, h: 0.4 * (i + 1), name: `Step ${i + 1}`, color: "#1c1c24" });
  add("ledwall", 0, -4.9, H, { w: 18, h: 9, name: "Main LED wall", led: { mode: "plasma", color: "#ec4899" } });
  [-12, -9.5, 9.5, 12].forEach((x) =>
    add("led-pillar", x, 1.5, H, { w: 1, d: 1, h: 7, name: "LED column", led: { mode: "bars", color: "#8b5cf6", brightness: 0.85 } }),
  );

  for (const x of [-11, 11]) for (const y of [4.6, -4.4]) add("truss-tower", x, y, 0, { h: 14 });
  for (const y of [4.6, 0.2, -4.4]) add("truss", 0, y, 13.7, { w: 22.3, name: y > 2 ? "Front truss" : y < -2 ? "Rear truss" : "Mid truss" });
  row(12, -10, 10).forEach((x, i) => {
    const o = add("moving-head", x, 4.6, 13.15, { name: `Beam ${i + 1}`, light: { color: i % 2 ? "#ec4899" : "#ffffff", beam: 4, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.8, 10, 0));
  });
  row(8, -9, 9).forEach((x, i) => {
    const o = add("moving-head", x, 0.2, 13.15, { name: `Spot ${i + 1}`, light: { color: "#ffffff", beam: 14, group: "B" } });
    Object.assign(o.light!, aimAt(o, x * 0.4, 0, H));
  });
  row(10, -10, 10).forEach((x, i) => add("wash", x, -4.4, 13.2, { name: `Wash ${i + 1}`, light: { color: "#8b5cf6", beam: 40, group: "C", tilt: 10 } }));
  // pixel bars on the step noses
  for (let i = 0; i < 3; i++)
    row(4 - (i === 2 ? 1 : 0), -(4.4 - i * 0.75), 4.4 - i * 0.75).forEach((x, k) =>
      add("ledbar", x, -0.7 - i, H + 0.4 * (i + 1), { name: `Step bar ${i + 1}.${k + 1}`, w: 1.5, light: { color: "#ec4899", pan: 180, tilt: -20, beam: 12, group: "D" } }),
    );
  row(8, -9, 9).forEach((x, i) => add("ledbar", x, 4.95, H, { name: `Front bar ${i + 1}`, w: 1.4, light: { color: "#ffffff", pan: 180, tilt: -10, beam: 10, group: "D" } }));
  [-13.5, 13.5].forEach((x) => add("line-array", x, 4.2, 4, { h: 5.6, name: "PA" }));
  row(8, -9, 9).forEach((x) => add("sub", x, 6.4, 0, { w: 1.2 }));

  row(8, -4.5, 4.5).forEach((x) => add("spark", x, -4.3, H + 1.6, { sfx: { group: "1" } }));
  [-6, -2, 2, 6].forEach((x) => add("confetti", x, 4.4, H, { sfx: { group: "2", angle: x > 0 ? -10 : 10, color: "multi" } }));
  row(4, -9, 9).forEach((x) => add("co2", x, 4.6, H, { sfx: { group: "3" } }));
  [-4, 4].forEach((x) => add("fog", x, -4, H, { sfx: { power: 0.7 } }));
  return { objects: objs, fx: { haze: 0.6 }, bpm: 118 };
}
