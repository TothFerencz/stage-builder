import { aimAt, builder, cue, inGroup, sfxIs, type PresetResult } from "../builder";

export function festival(): PresetResult {
  const { objs, add, row } = builder();
  const H = 1.6;
  [-6, 0, 6].forEach((x) => add("stage", x, 0, 0, { w: 6, d: 10, h: H }));
  [-10.5, 10.5].forEach((x) => add("stage", x, -1, 0, { w: 3, d: 6, h: H, name: "Wing" }));
  add("riser", 0, -2.5, H, { w: 3, d: 2.5, h: 0.6, name: "Drum riser" });
  add("riser", -5, -2.5, H, { w: 2.5, d: 2, h: 0.4, name: "Keys riser" });
  add("riser", 5, -2.5, H, { w: 2.5, d: 2, h: 0.4, name: "DJ riser" });
  add("ledwall", 0, -4.8, 3, { w: 12, h: 6, name: "Main LED wall", led: { mode: "wave" } });
  [-12.6, 12.6].forEach((x) => add("ledwall", x, 3.2, 7, { w: 4.5, h: 2.6, name: "Side screen", led: { mode: "rainbow", brightness: 0.7 } }));
  for (const x of [-9.7, 9.7]) for (const y of [3.6, -4.4]) add("truss-tower", x, y, 0, { h: 13.6 });
  for (const y of [3.6, -0.4, -4.4]) add("truss", 0, y, 13.3, { w: 19.7, name: y > 0 ? "Front truss" : y < -2 ? "Rear truss" : "Mid truss" });

  row(10, -8.1, 8.1).forEach((x, i) => {
    const o = add("moving-head", x, 3.6, 12.75, { name: `Beam ${i + 1}`, light: { color: i % 2 ? "#22d3ee" : "#e879f9", beam: 6, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.6, -1, 0));
  });
  row(8, -7.5, 7.5).forEach((x, i) => {
    const o = add("moving-head", x, -0.4, 12.75, { name: `Spot MH ${i + 1}`, light: { color: "#ffffff", beam: 14, group: "B", intensity: 0.9 } });
    Object.assign(o.light!, aimAt(o, x * 1.6, 8, 0));
  });
  row(8, -8, 8).forEach((x, i) =>
    add("wash", x, -4.4, 12.8, { name: `Wash ${i + 1}`, light: { color: "#7c3aed", beam: 38, intensity: 0.85, group: "C", tilt: 8 } }),
  );
  row(8, -8.1, 8.1).forEach((x, i) =>
    add("ledbar", x, 4.85, H, { name: `Bar ${i + 1}`, w: 1.4, light: { color: "#f43f5e", pan: 180, tilt: -10, beam: 10, group: "D" } }),
  );
  [-12.6, 12.6].forEach((x) => add("line-array", x, 3.8, 2.4, { h: 4.9, name: "PA" }));
  row(8, -7.7, 7.7).forEach((x) => add("sub", x, 6.3, 0, { w: 1.2 }));
  [-2.5, 2.5].forEach((x) => add("speaker", x, 4.2, H, { name: "Monitor", w: 0.8, h: 0.45 }));

  row(4, -7.5, 7.5).forEach((x) => add("co2", x, 4.6, H, { sfx: { group: "1" } }));
  [-4, 4].forEach((x) => add("confetti", x, 4.4, H, { sfx: { group: "2", angle: x > 0 ? -12 : 12 } }));
  row(6, -5.5, 5.5).forEach((x) => add("spark", x, -4.2, H, { sfx: { group: "3" } }));
  [-11.5, -9.5, 9.5, 11.5].forEach((x) => add("flame", x, 1, H, { sfx: { group: "4" } }));
  [-3, 3].forEach((x) => add("fog", x, -3.9, H, { sfx: { power: 0.8 } }));

  const cues = [
    cue(objs, "Intro", "Digit1", "#1d4ed8", 2.5, (o) => (inGroup(o, "C") ? { color: "#1e3a8a", intensity: 0.7 } : null), { haze: 0.8 }, () => false, () => ({ mode: "wave", brightness: 0.4 })),
    cue(
      objs,
      "Verse",
      "Digit2",
      "#a855f7",
      1.5,
      (o) => (inGroup(o, "B") ? null : inGroup(o, "A") ? { intensity: 0.8 } : inGroup(o, "D") ? { intensity: 0.4, color: "#a855f7" } : { color: "#6d28d9" }),
      { movement: "sweep", speed: 0.5 },
    ),
    cue(objs, "Build", "Digit3", "#f8fafc", 0.5, () => ({ color: "#ffffff", intensity: 1 }), { chase: true, speed: 2.2, movement: "fan" }),
    cue(
      objs,
      "DROP",
      "Digit4",
      "#facc15",
      0,
      () => ({ intensity: 1 }),
      { rainbow: true, chase: true, movement: "ballyhoo", speed: 1.6 },
      (o) => sfxIs(o, "co2") || sfxIs(o, "confetti"),
      () => ({ mode: "rainbow", brightness: 1 }),
    ),
    cue(
      objs,
      "Fire",
      "Digit5",
      "#f97316",
      0.2,
      (o) => ({ color: o.x % 2 ? "#ef4444" : "#f97316", intensity: 1 }),
      { movement: "fan", speed: 1.2, strobe: false },
      (o) => sfxIs(o, "flame"),
      () => ({ mode: "pulse", color: "#ea580c" }),
    ),
    cue(
      objs,
      "Ballad",
      "Digit6",
      "#fbbf24",
      3,
      (o) => (inGroup(o, "C") ? { color: "#f59e0b", intensity: 0.55 } : inGroup(o, "B") ? { color: "#fff2cc", intensity: 0.7, beam: 8 } : null),
      { haze: 0.75 },
      (o) => sfxIs(o, "spark"),
      () => ({ mode: "solid", color: "#78350f", brightness: 0.5 }),
    ),
  ];
  return { objects: objs, fx: { haze: 0.65 }, cues };
}
