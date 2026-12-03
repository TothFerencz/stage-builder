import { aimAt, builder, cue, inGroup, type PresetResult } from "../builder";

export function theatre(): PresetResult {
  const { objs, add, row } = builder();
  const H = 0.9;
  [-2.5, 2.5].forEach((x) => add("stage", x, 0, 0, { w: 5, d: 7, h: H, color: "#3b2a20", name: "Stage (wood)" }));
  add("ledwall", 0, -3.4, H, { w: 10, h: 5.5, name: "Cyclorama", led: { mode: "solid", color: "#1e3a8a", brightness: 0.35 } });
  add("truss", 0, 6, 7, { w: 11, name: "FOH bridge" });
  add("truss", 0, -2.2, 7, { w: 11, name: "Rear bridge" });
  row(6, -4, 4).forEach((x, i) => {
    const o = add("spot", x, 6, 6.4, { name: `Profile ${i + 1}`, light: { color: "#fff1d6", beam: 9, group: "A", intensity: 0.9 } });
    Object.assign(o.light!, aimAt(o, x * 0.5, 0, H));
  });
  row(6, -4.5, 4.5).forEach((x, i) =>
    add("wash", x, -2.2, 6.55, { name: `Wash ${i + 1}`, light: { color: i % 2 ? "#f59e0b" : "#2563eb", beam: 40, intensity: 0.7, group: "B", tilt: 18 } }),
  );
  row(4, -3.8, 3.8).forEach((x, i) =>
    add("par", x, -3, H, { name: `Cyc PAR ${i + 1}`, light: { color: "#1d4ed8", pan: 180, tilt: -10, beam: 30, group: "C" } }),
  );
  [-5.8, 5.8].forEach((x) => add("speaker", x, 3, H, { w: 0.5, h: 0.8 }));
  add("fog", 0, -2.8, H, { sfx: { power: 0.35 } });

  const cues = [
    cue(objs, "Preshow", "Digit1", "#1e3a8a", 3, (o) => (inGroup(o, "C") ? { intensity: 0.5 } : null), { haze: 0.3 }),
    cue(
      objs,
      "Monologue",
      "Digit2",
      "#fff1d6",
      2,
      (o) => (o.name === "Profile 3" || o.name === "Profile 4" ? { intensity: 1 } : inGroup(o, "C") ? { intensity: 0.25 } : null),
      { haze: 0.35 },
    ),
    cue(objs, "Scene", "Digit3", "#f59e0b", 2.5, (o) => (inGroup(o, "A") ? { intensity: 0.8 } : inGroup(o, "B") ? {} : { intensity: 0.4 }), { haze: 0.3 }),
    cue(objs, "Finale", "Digit4", "#fbbf24", 1.5, () => ({ intensity: 1 }), { haze: 0.45 }, () => false, () => ({ color: "#b45309", brightness: 0.6 })),
  ];
  return { objects: objs, fx: { haze: 0.3 }, cues };
}
