import { builder, cue, inGroup, type PresetResult } from "../builder";

export function basic(): PresetResult {
  const { objs, add } = builder();
  add("stage", -4, 0, 0, { w: 4, d: 8 });
  add("stage", 0, 0, 0, { w: 4, d: 8 });
  add("stage", 4, 0, 0, { w: 4, d: 8 });
  add("riser", 0, -2.2, 1.2, { w: 3, d: 2, h: 0.5, name: "Drum riser" });
  add("ledwall", 0, -3.8, 2, { w: 9, h: 4.2 });
  add("truss-tower", -6.5, 0, 0, { h: 8.2 });
  add("truss-tower", 6.5, 0, 0, { h: 8.2 });
  add("truss", 0, 0, 7.9, { w: 13.3 });
  add("truss", 0, -3.2, 7.9, { w: 13.3, name: "Rear truss" });
  [-5, -3, -1, 1, 3, 5].forEach((x, i) =>
    add("moving-head", x, 0, 7.35, {
      name: `MH ${i + 1}`,
      light: { color: i % 2 ? "#60a5fa" : "#e879f9", pan: (x / 5) * -18, tilt: 10, beam: 9, group: "A" },
    }),
  );
  [-4, -1.4, 1.4, 4].forEach((x, i) =>
    add("wash", x, -3.2, 7.35, { name: `Wash ${i + 1}`, light: { color: "#8b5cf6", intensity: 0.8, beam: 32, group: "B" } }),
  );
  [-5.6, 5.6].forEach((x, i) =>
    add("spot", x, 0, 5.2, { name: `Spot ${i + 1}`, light: { color: "#fff2cc", intensity: 0.9, pan: x > 0 ? -38 : 38, beam: 7, group: "C" } }),
  );
  [-3, 3].forEach((x, i) =>
    add("ledbar", x, 3.7, 1.2, { name: `LED bar ${i + 1}`, w: 1.6, light: { color: "#22d3ee", pan: 180, beam: 12, group: "D" } }),
  );
  add("line-array", -8, 1.5, 4.2, { name: "PA left" });
  add("line-array", 8, 1.5, 4.2, { name: "PA right" });
  [-7.6, -6.3, 6.3, 7.6].forEach((x) => add("sub", x, 4.6, 0));
  add("speaker", -2.5, 3.5, 1.2, { name: "Monitor", w: 0.7, h: 0.4 });
  add("speaker", 2.5, 3.5, 1.2, { name: "Monitor", w: 0.7, h: 0.4 });
  [-5, 5].forEach((x) => add("co2", x, 3.6, 1.2, { sfx: { group: "1" } }));
  add("confetti", 0, 3.6, 1.2, { sfx: { group: "2" } });
  add("fog", 2.5, -2.8, 1.2);

  const cues = [
    cue(objs, "Opening", "Digit1", "#3b82f6", 2, (o) => (inGroup(o, "B") ? { color: "#1d4ed8", intensity: 0.8 } : null), { haze: 0.7 }),
    cue(objs, "Groove", "Digit2", "#e879f9", 1, (o, L) => ({ intensity: inGroup(o, "D") ? 0.6 : L.intensity }), { movement: "sweep", speed: 0.6 }),
    cue(
      objs,
      "Drop!",
      "Digit3",
      "#facc15",
      0,
      () => ({ intensity: 1 }),
      { rainbow: true, chase: true, movement: "ballyhoo", speed: 1.5 },
      (o) => !!o.sfx && o.sfx.kind !== "fog",
    ),
  ];
  return { objects: objs, fx: { haze: 0.55 }, cues };
}
