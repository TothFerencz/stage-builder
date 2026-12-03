import { aimAt, builder, cue, inGroup, sfxIs, type PresetResult } from "../builder";

/** Hip-hop arena: wide low stage, giant LED wall, a ring of beam fixtures, flames on the drop. */
export function hiphop(): PresetResult {
  const { objs, add, row } = builder();
  const H = 1.4;
  add("stage", 0, 0, 0, { w: 16, d: 7, h: H, color: "#18181c" });
  add("riser", 0, -2, H, { w: 4, d: 2, h: 0.6, name: "DJ riser" });
  add("booth", 0, -2, H + 0.6, { w: 2.6 });
  add("ledwall", 0, -3.4, H + 0.4, { w: 14, h: 6, led: { mode: "bars", color: "#f59e0b", brightness: 0.9 } });
  [-9, 9].forEach((x) => add("truss-tower", x, 0, 0, { h: 10 }));
  add("truss", 0, 0, 9.7, { w: 18.3 });
  add("truss", 0, -2.8, 9.7, { w: 18.3, name: "Rear truss" });
  row(10, -8, 8).forEach((x, i) => {
    const o = add("moving-head", x, 0, 9.15, { name: `Beam ${i + 1}`, light: { color: i % 2 ? "#f59e0b" : "#ffffff", beam: 4, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.4, 8, 0));
  });
  row(6, -7, 7).forEach((x, i) =>
    add("wash", x, -2.8, 9.15, { name: `Wash ${i + 1}`, light: { color: "#7c3aed", beam: 34, intensity: 0.85, group: "B" } }),
  );
  row(8, -7, 7).forEach((x, i) =>
    add("ledbar", x, 3.3, H, { name: `Floor bar ${i + 1}`, w: 1.4, light: { color: "#f59e0b", pan: 180, beam: 10, group: "C" } }),
  );
  [-8.4, 8.4].forEach((x, i) => add("spot", x, 0.2, 7, { name: `Key ${i + 1}`, light: { color: "#fff1d6", pan: x > 0 ? -30 : 30, tilt: 18, beam: 8, group: "D" } }));
  [-11, 11].forEach((x) => add("line-array", x, 1.5, 5, { name: "PA" }));
  [-6, -2, 2, 6].forEach((x) => add("sub", x, 4.2, 0, { w: 1.2 }));
  row(6, -7, 7).forEach((x) => add("flame", x, 3.2, H, { sfx: { group: "1", power: 0.9 } }));
  [-4, 4].forEach((x) => add("co2", x, 3, H, { sfx: { group: "2" } }));
  add("fog", -6, -2.6, H, { sfx: { power: 0.5 } });

  const cues = [
    cue(objs, "Walk-on", "Digit1", "#7c3aed", 2, (o) => (inGroup(o, "B") ? { intensity: 0.6 } : inGroup(o, "D") ? {} : null), { movement: "sweep", speed: 0.5 }, undefined, () => ({ mode: "plasma" })),
    cue(objs, "Verse bounce", "Digit2", "#f59e0b", 0.3, (o) => (inGroup(o, "A") ? { color: "#f59e0b" } : {}), { dimmerFx: "beat", movement: "nod" }, undefined, () => ({ mode: "beat", color: "#f59e0b" })),
    cue(objs, "Hook", "Digit3", "#facc15", 0, () => ({ intensity: 1, color: "#ffffff" }), { dimmerFx: "halves", movement: "snap" }, (o) => sfxIs(o, "co2"), () => ({ mode: "bars" })),
    cue(objs, "Fire drop", "Digit4", "#ef4444", 0, () => ({ intensity: 1 }), { colorFx: "fire", movement: "ballyhoo", dimmerFx: "beat" }, (o) => sfxIs(o, "flame"), () => ({ mode: "tunnel", color: "#ef4444" })),
    cue(objs, "Gold rain", "Digit5", "#fbbf24", 1, () => ({ color: "#fbbf24" }), { dimmerFx: "sparkle", movement: "converge" }, undefined, () => ({ mode: "stars", color: "#fbbf24" })),
  ];
  return { objects: objs, fx: { haze: 0.6 }, cues, bpm: 92 };
}
