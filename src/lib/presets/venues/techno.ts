import { aimAt, builder, cue, inGroup, sfxIs, type PresetResult } from "../builder";

export function techno(): PresetResult {
  const { objs, add, row } = builder();
  const H = 1;
  add("stage", 0, 0, 0, { w: 10, d: 5, h: H, color: "#1a1a1f", name: "Warehouse stage" });
  add("booth", 0, -0.5, H, { w: 2.6, name: "DJ booth" });
  // low truss grid
  for (const y of [-2, 1, 4]) add("truss", 0, y, 5.6, { w: 16, name: "Grid truss" });
  for (const x of [-8, 8]) for (const y of [-2, 4]) add("truss-tower", x, y, 0, { h: 5.9 });
  row(8, -7, 7).forEach((x, i) => {
    const o = add("moving-head", x, 1, 5.05, { name: `Beam ${i + 1}`, light: { color: "#ffffff", beam: 4, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 1.4, 10, 0));
  });
  row(10, -7.5, 7.5).forEach((x, i) =>
    add("ledbar", x, 4, 5.5, { name: `Strobe bar ${i + 1}`, w: 1.2, light: { color: "#ffffff", beam: 20, group: "B", tilt: 10 } }),
  );
  row(10, -7.5, 7.5).forEach((x, i) =>
    add("ledbar", x, -2, 5.5, { name: `Rear bar ${i + 1}`, w: 1.2, light: { color: "#06b6d4", beam: 16, group: "C" } }),
  );
  row(6, -6, 6).forEach((x, i) =>
    add("par", x, 2.6, 0, { name: `Uplight ${i + 1}`, light: { color: "#dc2626", pan: 180, beam: 20, group: "D" } }),
  );
  [-6.5, 6.5].forEach((x) => {
    add("sub", x, 2, 0, { w: 1.2, h: 1.2 });
    add("speaker", x, 2, 1.2, { w: 0.9, h: 1.6, name: "Stack" });
  });
  [-2, 2].forEach((x) => add("co2", x, 2.2, H, { sfx: { group: "1" } }));
  [-4, 4].forEach((x) => add("fog", x, -2.3, H, { sfx: { power: 0.9, on: true } }));
  const cues = [
    cue(objs, "Dark groove", "Digit1", "#06b6d4", 1, (o) => (inGroup(o, "C") ? { intensity: 0.6 } : inGroup(o, "D") ? { intensity: 0.5 } : null), { dimmerFx: "wave", haze: 0.9 }),
    cue(objs, "Beam tunnel", "Digit2", "#ffffff", 0.3, (o) => (inGroup(o, "A") ? {} : inGroup(o, "C") ? { intensity: 0.4 } : null), { movement: "cross", speed: 1.1 }),
    cue(objs, "Strobe wall", "Digit3", "#f8fafc", 0, (o) => (inGroup(o, "B") ? {} : null), { strobe: true, strobeRate: 16 }),
    cue(objs, "Drop", "Digit4", "#dc2626", 0, () => ({ intensity: 1 }), { dimmerFx: "sparkle", movement: "random", speed: 1.3 }, (o) => sfxIs(o, "co2")),
  ];
  return { objects: objs, fx: { haze: 0.85 }, cues };
}
