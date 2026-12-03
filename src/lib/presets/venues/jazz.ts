import { builder, cue, inGroup, type PresetResult } from "../builder";

/** Intimate jazz lounge: low riser, warm pinspots, amber uplights and a soft LED backdrop. */
export function jazz(): PresetResult {
  const { objs, add, row } = builder();
  const H = 0.5;
  add("stage", 0, 0, 0, { w: 7, d: 4, h: H, color: "#3b2a1e" });
  add("riser", -1.6, -1, H, { w: 2, d: 1.6, h: 0.3, name: "Drum riser" });
  add("ledwall", 0, -1.9, H + 0.2, { w: 6.5, h: 2.6, led: { mode: "wave", color: "#b45309", brightness: 0.35 } });
  add("truss", 0, 0.8, 4.2, { w: 8, name: "Lighting bar" });
  [-4.1, 4.1].forEach((x) => add("truss-tower", x, 0.8, 0, { h: 4.5 }));
  row(5, -3, 3).forEach((x, i) =>
    add("spot", x, 0.8, 3.65, { name: `Pinspot ${i + 1}`, light: { color: "#ffe3b0", beam: 9, intensity: 0.85, tilt: -8, group: "A" } }),
  );
  [-2.4, 0, 2.4].forEach((x, i) => add("wash", x, 0.8, 3.65, { name: `Wash ${i + 1}`, light: { color: "#f59e0b", beam: 36, intensity: 0.5, group: "B" } }));
  row(6, -3.2, 3.2).forEach((x, i) =>
    add("par", x, -1.7, H, { name: `Uplight ${i + 1}`, light: { color: i % 2 ? "#9a3412" : "#7c2d12", beam: 30, pan: 180, tilt: 0, group: "C" } }),
  );
  [-2, 2].forEach((x, i) => add("moving-head", x, 0.8, 3.6, { name: `MH ${i + 1}`, light: { color: "#60a5fa", beam: 12, intensity: 0.6, group: "D" } }));
  [-4.6, 4.6].forEach((x) => add("speaker", x, 1, 0, { w: 0.6, h: 1.4, name: "Speaker" }));
  add("fog", 3, -1.5, H, { sfx: { power: 0.3, on: true } });
  add("spark", 0, 1.7, H, { sfx: { group: "1", power: 0.5 } });

  const cues = [
    cue(objs, "Smoky room", "Digit1", "#b45309", 3, (o) => (inGroup(o, "C") ? { intensity: 0.7 } : inGroup(o, "A") ? { intensity: 0.4 } : null), { haze: 0.75 }),
    cue(objs, "Solo", "Digit2", "#fde68a", 1.5, (o) => (inGroup(o, "A") ? { intensity: 1 } : inGroup(o, "C") ? { intensity: 0.3 } : null), {}),
    cue(objs, "Blue note", "Digit3", "#3b82f6", 2.5, (o) => (inGroup(o, "D") ? { color: "#1d4ed8", intensity: 0.9 } : inGroup(o, "C") ? { color: "#1e3a8a" } : { intensity: 0.5 }), { movement: "pendulum", speed: 0.25 }, undefined, () => ({ color: "#1e3a8a", mode: "wave" })),
    cue(objs, "Swing", "Digit4", "#f59e0b", 1, () => ({}), { dimmerFx: "wave", movement: "sweep", speed: 0.5 }),
    cue(objs, "Encore", "Digit5", "#fbbf24", 0.5, () => ({ intensity: 1 }), { colorFx: "sunset", dimmerFx: "breathe" }, (o) => !!o.sfx && o.sfx.kind === "spark"),
  ];
  return { objects: objs, fx: { haze: 0.7 }, cues, bpm: 104 };
}
