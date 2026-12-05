"use client";

import { useStage } from "@/store/useStage";
import { uid } from "./catalog";
import { freeCueKey } from "./constants";
import { patternCue } from "./presets/showCues";
import { engine } from "./engine";
import type { Cue, StageObject } from "./types";

export const CUE_COLORS = ["#22d3ee", "#e879f9", "#facc15", "#f97316", "#22c55e", "#3b82f6", "#f43f5e", "#a78bfa"];

/** Captures a cue from the current state. */
export function captureCue(objects: StageObject[], opts: Partial<Cue> & { includeFx?: boolean } = {}): Cue {
  const s = useStage.getState();
  const lights: Cue["lights"] = {};
  const leds: Cue["leds"] = {};
  for (const o of objects) {
    if (o.light) lights[o.id] = { ...o.light };
    if (o.led) leds[o.id] = { ...o.led };
  }
  return {
    id: uid(),
    name: opts.name ?? `Cue ${s.cues.length + 1}`,
    key: opts.key ?? null,
    fade: opts.fade ?? 1,
    color: opts.color ?? CUE_COLORS[s.cues.length % CUE_COLORS.length],
    lights,
    leds,
    fx: opts.includeFx === false ? null : { ...(opts.fx ?? s.fx), audio: false },
    fire: opts.fire ?? [],
  };
}

export function recallCue(cue: Cue) {
  const s = useStage.getState();
  engine.startFade(s.objects, cue.fade);
  s.record();
  useStage.setState({
    show: null,
    objects: s.objects.map((o) => {
      if (o.cueLocked) return o;
      if (o.light && cue.lights[o.id]) return { ...o, light: { ...cue.lights[o.id] } };
      if (o.led && cue.leds[o.id]) return { ...o, led: { ...cue.leds[o.id] } };
      return o;
    }),
    activeCue: cue.id,
    activeCueSince: Date.now(),
  });
  if (cue.fx) s.setFx({ ...cue.fx, audio: s.fx.audio, haze: cue.fx.haze });
  if (cue.fire.length) engine.fire(cue.fire);
}

/**
 * Plays a cue now and returns how to take it back: on a long hold (flash) the look from before
 * the press comes back on release; a short tap simply keeps the cue.
 */
export function cueFlash(cue: Cue): () => void {
  const s = useStage.getState();
  const before = captureCue(s.objects, { fade: 0.25, includeFx: !!cue.fx });
  const prev = s.activeCue;
  recallCue(cue);
  return () => {
    recallCue(before);
    useStage.setState({ activeCue: prev });
  };
}

/** The GO order of the cue list; a cue may appear several times. */
export function cueSequence(cues: Cue[], list: string[] | null): Cue[] {
  if (!list) return cues;
  const byId = new Map(cues.map((c) => [c.id, c]));
  return list.flatMap((id) => byId.get(id) ?? []);
}

/** Current position in the GO order: the last GO step, or where the active cue first appears. */
export function cueSequencePos(seq: Cue[], cuePos: number, activeCue: string | null): number {
  if (!activeCue) return -1;
  if (seq[cuePos]?.id === activeCue) return cuePos;
  return seq.findIndex((c) => c.id === activeCue);
}

/** Plays the entry at `pos` of the GO order. */
export function playCueAt(pos: number): Cue | null {
  const s = useStage.getState();
  const cue = cueSequence(s.cues, s.cueList)[pos];
  if (!cue) return null;
  recallCue(cue);
  useStage.setState({ cuePos: pos });
  return cue;
}

/** Human readable key code. */
export function keyLabel(code: string | null): string {
  if (!code) return "–";
  if (code.startsWith("Shift+")) return `⇧ + ${keyLabel(code.slice(6))}`;
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Numpad")) return "Num" + code.slice(6);
  if (code.startsWith("F") && /^F\d+$/.test(code)) return code;
  return code.replace("Arrow", "");
}

/** GO: the next entry of the GO order (wraps to the first). */
export function cueGo(dir: 1 | -1 = 1): Cue | null {
  const s = useStage.getState();
  const seq = cueSequence(s.cues, s.cueList);
  if (!seq.length) return null;
  const pos = cueSequencePos(seq, s.cuePos, s.activeCue);
  const next = pos < 0 ? (dir > 0 ? 0 : seq.length - 1) : (pos + dir + seq.length) % seq.length;
  return playCueAt(next);
}

/** The rig's two most used light colours plus white: the palette for patterns added later. */
function rigPalette(objects: StageObject[]) {
  const n = new Map<string, number>();
  for (const o of objects) if (o.light && o.type !== "laser") n.set(o.light.color, (n.get(o.light.color) ?? 0) + 1);
  const top = [...n.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  return { a: top[0] ?? "#3b82f6", b: top[1] ?? top[0] ?? "#8b5cf6", c: "#ffffff" };
}

/** REC: stores the current lights and effects on the next free key. Returns the new cue. */
export function recordCue(includeFx = true): Cue | null {
  const s = useStage.getState();
  const key = freeCueKey(s.cues.map((c) => c.key));
  const cue = captureCue(s.objects, { includeFx, key, name: `Cue ${keyLabel(key)}` });
  s.setCues([...s.cues, cue]);
  useStage.setState({ activeCue: cue.id });
  return cue;
}

/** Adds a ready-made pattern as a cue on the next free key and plays it. Null: the rig lacks its gear. */
export function addPatternCue(id: string): Cue | null {
  const s = useStage.getState();
  const cue = patternCue(s.objects, id, rigPalette(s.objects), freeCueKey(s.cues.map((c) => c.key)));
  if (!cue) return null;
  s.setCues([...s.cues, cue]);
  recallCue(cue);
  return cue;
}


