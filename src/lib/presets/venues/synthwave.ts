import { aimAt, builder, cue, inGroup, sfxIs, type PresetResult } from "../builder";

/** Retro synthwave: neon pinks and cyans, a sunset LED wall, crossing beams and CO2. */
export function synthwave(): PresetResult {
  const { objs, add, row } = builder();
  const H = 1;
  add("stage", 0, 0, 0, { w: 12, d: 6, h: H, color: "#1a1030" });
  add("riser", 0, -1.6, H, { w: 5, d: 2, h: 0.5, name: "Synth riser" });
  add("ledwall", 0, -2.9, H + 0.5, { w: 11, h: 5, led: { mode: "tunnel", color: "#ff2bd6", brightness: 0.85 } });
  [-7, 7].forEach((x) => add("truss-tower", x, 0, 0, { h: 8 }));
  add("truss", 0, 0, 7.7, { w: 14.3 });
  row(8, -6, 6).forEach((x, i) => {
    const o = add("moving-head", x, 0, 7.15, { name: `MH ${i + 1}`, light: { color: i % 2 ? "#00f0ff" : "#ff2bd6", beam: 6, group: "A" } });
    Object.assign(o.light!, aimAt(o, -x * 0.8, 9, 0));
  });
  row(6, -5.5, 5.5).forEach((x, i) =>
    add("ledbar", x, 2.8, H, { name: `Neon bar ${i + 1}`, w: 1.5, light: { color: i % 2 ? "#ff2bd6" : "#00f0ff", pan: 180, beam: 10, group: "B" } }),
  );
  row(4, -5, 5).forEach((x, i) =>
    add("wash", x, -2.4, 7.15, { name: `Wash ${i + 1}`, light: { color: "#8b5cff", beam: 30, intensity: 0.8, group: "C" } }),
  );
  [-8.6, 8.6].forEach((x) => add("line-array", x, 1.2, 4, { name: "PA" }));
  [-3.5, 3.5].forEach((x) => add("co2", x, 2.6, H, { sfx: { group: "1" } }));
  add("confetti", 0, 2.6, H, { sfx: { group: "2", color: "multi" } });
  add("fog", 4.5, -2.2, H, { sfx: { power: 0.6 } });

  const cues = [
    cue(objs, "Night drive", "Digit1", "#8b5cff", 2, (o) => (inGroup(o, "C") ? {} : inGroup(o, "B") ? { intensity: 0.5 } : null), { movement: "pendulum", speed: 0.5 }, undefined, () => ({ mode: "wave", color: "#8b5cff" })),
    cue(objs, "Neon grid", "Digit2", "#00f0ff", 0.5, () => ({}), { colorFx: "gradient", colorA: "#ff2bd6", colorB: "#00f0ff", dimmerFx: "wave", movement: "cross" }, undefined, () => ({ mode: "tunnel" })),
    cue(objs, "Outrun", "Digit3", "#ff2bd6", 0, () => ({ intensity: 1 }), { colorFx: "neon", dimmerFx: "beat", movement: "snap" }, (o) => sfxIs(o, "co2"), () => ({ mode: "beat", color: "#ff2bd6" })),
    cue(objs, "Sunset drive", "Digit4", "#fb923c", 2, () => ({}), { colorFx: "sunset", movement: "sweep", speed: 0.5 }, undefined, () => ({ mode: "plasma" })),
    cue(objs, "Finale", "Digit5", "#facc15", 0, () => ({ intensity: 1 }), { rainbow: true, chase: true, movement: "spiral" }, (o) => !!o.sfx && o.sfx.kind !== "fog", () => ({ mode: "rainbow" })),
  ];
  return { objects: objs, fx: { haze: 0.65 }, cues, bpm: 110 };
}
