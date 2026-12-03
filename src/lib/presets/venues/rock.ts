import { aimAt, builder, cue, inGroup, sfxIs, type PresetResult } from "../builder";

export function rock(): PresetResult {
  const { objs, add, row } = builder();
  const H = 1.4;
  [-3, 3].forEach((x) => add("stage", x, 0, 0, { w: 6, d: 8, h: H }));
  add("riser", 0, -2, H, { w: 3, d: 2.5, h: 0.6, name: "Drum riser" });
  [-3.6, -2.8, 2.8, 3.6].forEach((x) => add("speaker", x, -2.9, H, { w: 0.75, h: 1.5, name: "Amp", color: "#151515" }));
  add("ledwall", 0, -3.9, 1.9, { w: 11, h: 5.5, led: { mode: "solid", color: "#7f1d1d", brightness: 0.45 } });
  [-7, 7].forEach((x) => [2.5, -3.2].forEach((y) => add("truss-tower", x, y, 0, { h: 9.6 })));
  add("truss", 0, 2.5, 9.3, { w: 14.3, name: "Front truss" });
  add("truss", 0, -3.2, 9.3, { w: 14.3, name: "Rear truss" });
  row(12, -6.2, 6.2).forEach((x, i) =>
    add("par", x, 2.5, 8.95, { name: `PAR ${i + 1}`, light: { color: i % 3 === 0 ? "#f59e0b" : "#dc2626", beam: 22, tilt: -14, group: "B" } }),
  );
  row(6, -5.5, 5.5).forEach((x, i) => {
    const o = add("moving-head", x, -3.2, 8.75, { name: `MH ${i + 1}`, light: { color: "#ffffff", beam: 8, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 1.5, 10, 0));
  });
  [-7, 7].forEach((x, i) => {
    const o = add("spot", x, 2.5, 6.2, { name: `Follow ${i + 1}`, light: { color: "#fff7e0", beam: 6, group: "C" } });
    Object.assign(o.light!, aimAt(o, 0, 0, H + 1));
  });
  row(4, -4.5, 4.5).forEach((x, i) =>
    add("wash", x, -3.2, 8.9, { name: `Wash ${i + 1}`, light: { color: "#b91c1c", beam: 36, group: "D" } }),
  );
  [-8.8, 8.8].forEach((x) => add("line-array", x, 2.8, 4.6, { h: 3.8 }));
  row(6, -6.5, 6.5).forEach((x) => add("sub", x, 4.9, 0));
  [-5.5, -2.5, 2.5, 5.5].forEach((x) => add("flame", x, 3.6, H, { sfx: { group: "4" } }));
  [-2, 2].forEach((x) => add("spark", x, -0.6, H, { sfx: { group: "3" } }));
  add("fog", -4.5, -3, H);

  const cues = [
    cue(objs, "Riff", "Digit1", "#dc2626", 0.5, (o) => (inGroup(o, "B") || inGroup(o, "D") ? {} : null), { chase: true, target: "B", speed: 1.2 }),
    cue(objs, "Chorus", "Digit2", "#f59e0b", 0.3, (o) => (inGroup(o, "A") ? { color: "#fde68a" } : { color: "#f59e0b" }), { movement: "fan", speed: 1 }),
    cue(objs, "Guitar solo", "Digit3", "#fff7e0", 1.5, (o) => (inGroup(o, "C") ? { intensity: 1 } : inGroup(o, "D") ? { intensity: 0.25, color: "#450a0a" } : null), { haze: 0.8 }, (o) => sfxIs(o, "spark")),
    cue(objs, "Flames", "Digit4", "#f97316", 0, () => ({ color: "#ef4444", intensity: 1 }), { strobe: true, strobeRate: 10 }, (o) => sfxIs(o, "flame")),
  ];
  return { objects: objs, fx: { haze: 0.55 }, cues };
}
