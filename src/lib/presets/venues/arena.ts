import { aimAt, builder, cue, inGroup, sfxIs, type PresetResult } from "../builder";

export function arena(): PresetResult {
  const { objs, add, row } = builder();
  const H = 1.5;
  row(4, -6, 6).forEach((x) => add("stage", x, 0, 0, { w: 4, d: 9, h: H }));
  add("stage", 0, 9.5, 0, { w: 3, d: 10, h: H, name: "Runway" });
  add("stage", 0, 17, 0, { w: 6, d: 5, h: H, name: "B-stage" });
  add("ledwall", 0, -4.3, 2.5, { w: 14, h: 6.5, led: { mode: "rainbow" } });
  [-10.6, 10.6].forEach((x) => [4, -4.2].forEach((y) => add("truss-tower", x, y, 0, { h: 14.6 })));
  add("truss", 0, 4, 14.3, { w: 21.5 });
  add("truss", 0, -4.2, 14.3, { w: 21.5 });
  add("truss", 0, 11, 12, { w: 12, yaw: 90, name: "Runway truss" });
  row(12, -9.5, 9.5).forEach((x, i) => {
    const o = add("moving-head", x, 4, 13.75, { name: `MH ${i + 1}`, light: { color: i % 2 ? "#f472b6" : "#38bdf8", beam: 7, group: "A" } });
    Object.assign(o.light!, aimAt(o, x * 0.8, 0, H));
  });
  row(8, -9, 9).forEach((x, i) =>
    add("wash", x, -4.2, 13.8, { name: `Wash ${i + 1}`, light: { color: "#c026d3", beam: 36, group: "B", tilt: 10 } }),
  );
  row(6, 6, 16).forEach((y, i) => {
    const o = add("moving-head", 0, y, 11.45, { name: `Runway MH ${i + 1}`, light: { color: "#ffffff", beam: 9, group: "C" } });
    Object.assign(o.light!, aimAt(o, i % 2 ? 2 : -2, y, H));
  });
  row(8, -7.5, 7.5).forEach((x, i) =>
    add("ledbar", x, 4.4, H, { name: `Bar ${i + 1}`, w: 1.3, light: { color: "#f472b6", pan: 180, tilt: -8, group: "D" } }),
  );
  [-12.5, 12.5].forEach((x) => add("line-array", x, 4, 6.5, { h: 5.2 }));
  row(8, -8, 8).forEach((x) => add("sub", x, 5.8, 0));
  [8, 13].forEach((y) => [-1.7, 1.7].forEach((x) => add("confetti", x, y, 0, { z: 0, sfx: { group: "2", angle: x > 0 ? 15 : -15 } })));
  row(6, -7.5, 7.5).forEach((x) => add("co2", x, 4.2, H, { sfx: { group: "1" } }));
  [-2.6, 2.6].forEach((x) => [15, 19].forEach((y) => add("spark", x, y, H, { sfx: { group: "3" } })));
  [-4, 4].forEach((x) => add("fog", x, -3.6, H));

  const cues = [
    cue(objs, "Intro", "Digit1", "#38bdf8", 3, (o) => (inGroup(o, "B") ? { color: "#1e40af", intensity: 0.7 } : null), { haze: 0.8 }, () => false, () => ({ mode: "wave", brightness: 0.4 })),
    cue(objs, "Hit song", "Digit2", "#f472b6", 0, () => ({ intensity: 1 }), { rainbow: true, chase: true, movement: "circle", speed: 1.4 }, (o) => sfxIs(o, "confetti") || sfxIs(o, "co2"), () => ({ mode: "rainbow", brightness: 1 })),
    cue(objs, "Runway", "Digit3", "#ffffff", 1, (o) => (inGroup(o, "C") ? { intensity: 1 } : inGroup(o, "B") ? { intensity: 0.3 } : null), { movement: "none" }, (o) => sfxIs(o, "spark")),
    cue(objs, "Finale", "Digit4", "#facc15", 0, () => ({ intensity: 1, color: "#fde68a" }), { chase: true, movement: "ballyhoo", speed: 1.8 }, (o) => !!o.sfx && o.sfx.kind !== "fog", () => ({ mode: "pulse", color: "#facc15" })),
  ];
  return { objects: objs, fx: { haze: 0.6 }, cues };
}
