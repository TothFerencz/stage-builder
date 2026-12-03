import { aimAt, builder, cue, inGroup, sfxIs, type PresetResult } from "../builder";

export function gala(): PresetResult {
  const { objs, add, row } = builder();
  const H = 0.6;
  add("stage", 0, 0, 0, { w: 8, d: 4, h: H, color: "#f5f5f4", name: "White stage" });
  add("riser", 3, -0.8, H, { w: 2, d: 1.5, h: 0.3, color: "#e7e5e4", name: "Band" });
  add("ledwall", 0, -2.2, H + 0.2, { w: 7, h: 3, name: "Backdrop LED", led: { mode: "solid", color: "#b45309", brightness: 0.35 } });
  add("truss", 0, 3.5, 5, { w: 10, name: "Front truss" });
  add("truss", 0, -1.5, 5, { w: 10, name: "Rear truss" });
  row(5, -3, 3).forEach((x, i) => {
    const o = add("spot", x, 3.5, 4.4, { name: `Pinspot ${i + 1}`, light: { color: "#fff7e0", beam: 8, intensity: 0.9, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.6, 0.5, H + 1));
  });
  row(4, -3.6, 3.6).forEach((x, i) =>
    add("wash", x, -1.5, 4.5, { name: `Warm wash ${i + 1}`, light: { color: "#fbbf24", beam: 40, intensity: 0.6, group: "B", tilt: 15 } }),
  );
  // uplights on the venue walls (both sides)
  [-7, -5.5, 5.5, 7].forEach((x, i) =>
    add("par", x, -1, 0, { name: `Uplight ${i + 1}`, light: { color: i % 2 ? "#f9a8d4" : "#c084fc", pan: 180, beam: 28, intensity: 0.8, group: "C" } }),
  );
  [-2, 2].forEach((x, i) =>
    add("moving-head", x, 3.5, 4.45, { name: `Dance floor ${i + 1}`, light: { color: "#f9a8d4", beam: 12, group: "D", tilt: 30 } }),
  );
  [-4.6, 4.6].forEach((x) => add("speaker", x, 1.5, 0, { w: 0.5, h: 1.3, z: 0.9, name: "Speaker" }));
  add("fog", -3, -1.3, H, { sfx: { power: 0.3 } });
  add("confetti", 0, 1.8, H, { sfx: { color: "#ffffff", group: "2" } });
  add("spark", -3.5, 1.6, H, { sfx: { group: "3" } });
  add("spark", 3.5, 1.6, H, { sfx: { group: "3" } });
  const cues = [
    cue(objs, "Guest arrival", "Digit1", "#fbbf24", 3, (o) => (inGroup(o, "B") || inGroup(o, "C") ? {} : null), { dimmerFx: "breathe", haze: 0.25 }),
    cue(objs, "Grand entrance", "Digit2", "#fff7e0", 2, (o) => (inGroup(o, "A") ? { intensity: 1 } : inGroup(o, "C") ? {} : { intensity: 0.3 }), { haze: 0.3 }),
    cue(objs, "First dance", "Digit3", "#f9a8d4", 2, (o) => (inGroup(o, "D") || inGroup(o, "C") ? { color: "#f9a8d4" } : inGroup(o, "A") ? { intensity: 0.4 } : null), { movement: "circle", speed: 0.4, haze: 0.5 }, (o) => sfxIs(o, "spark")),
    cue(objs, "Party", "Digit4", "#c084fc", 0.5, () => ({ intensity: 1 }), { colorFx: "colorchase", movement: "figure8", dimmerFx: "pulse" }, (o) => sfxIs(o, "confetti")),
  ];
  return { objects: objs, fx: { haze: 0.25 }, cues };
}
