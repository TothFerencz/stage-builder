"use client";

import { useStage } from "@/store/useStage";
import { uid } from "./catalog";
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
      if (o.light && cue.lights[o.id]) return { ...o, light: { ...cue.lights[o.id] } };
      if (o.led && cue.leds[o.id]) return { ...o, led: { ...cue.leds[o.id] } };
      return o;
    }),
    activeCue: cue.id,
  });
  if (cue.fx) s.setFx({ ...cue.fx, audio: s.fx.audio, haze: cue.fx.haze });
  if (cue.fire.length) engine.fire(cue.fire);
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
