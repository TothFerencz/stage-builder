"use client";

import { useEffect, useMemo } from "react";
import { analyze, AUDIO_SOURCES, portsOf } from "./cabling";
import { CATALOG_BY_TYPE } from "./catalog";
import { type ChannelDef, type Instrument, useMixer } from "./mixer";
import type { Cable, StageObject } from "./types";
import { useStage } from "@/store/useStage";

/** Input lines per source type: label and instrument (sets the meter and the colour). */
const LINES: Partial<Record<StageObject["type"], { label: string; inst: Instrument }[]>> = {
  mic: [{ label: "Vox", inst: "vox" }],
  "drum-kit": [
    { label: "Kick", inst: "kick" },
    { label: "Snare", inst: "snare" },
    { label: "Toms", inst: "toms" },
    { label: "OH", inst: "oh" },
  ],
  "guitar-amp": [{ label: "Gtr", inst: "gtr" }],
  "bass-amp": [{ label: "Bass", inst: "bass" }],
  keyboard: [
    { label: "Keys L", inst: "keys" },
    { label: "Keys R", inst: "keys" },
  ],
  booth: [
    { label: "DJ L", inst: "dj" },
    { label: "DJ R", inst: "dj" },
  ],
};

const COLORS: Record<Instrument, string> = {
  music: "#60a5fa",
  sfx: "#f97316",
  vox: "#facc15",
  kick: "#f43f5e",
  snare: "#fb7185",
  toms: "#e11d48",
  oh: "#fda4af",
  gtr: "#34d399",
  bass: "#a78bfa",
  keys: "#2dd4bf",
  dj: "#38bdf8",
};

/**
 * Desk input channels from the stage: every audio output of a mic, drum kit, amp, keyboard or
 * DJ booth is one channel. Wired to a stagebox = patched; the stagebox powered and linked to
 * the audio console (and the source powered) = live signal on the desk.
 */
export function stageChannels(objects: StageObject[], cables: Cable[]): ChannelDef[] {
  const sources = objects.filter((o) => AUDIO_SOURCES.has(o.type)).sort((a, b) => a.x - b.x || a.y - b.y);
  if (!sources.length) return [];
  const A = analyze(objects, cables);
  const byId = A.graph.byId;
  const out: ChannelDef[] = [];
  const seen = new Map<string, number>();
  for (const o of sources) {
    const lines = LINES[o.type] ?? [{ label: o.name, inst: "vox" as Instrument }];
    const n = portsOf(o).out.audio ?? lines.length;
    const toBox = (A.graph.outOf.get(o.id) ?? []).filter((c) => c.kind === "audio" && byId.get(c.to)?.type === "stagebox");
    const powered = !portsOf(o).in.power || A.fed(o.id, "power");
    // a renamed item keeps its own name on the desk
    const custom = o.name !== CATALOG_BY_TYPE[o.type]?.defaults.name ? o.name : "";
    for (let i = 0; i < n; i++) {
      const line = lines[i] ?? lines[lines.length - 1];
      let label = custom ? (n > 1 ? `${custom} ${line.label}` : custom) : line.label;
      if (!custom && n === 1) {
        const k = (seen.get(label) ?? 0) + 1;
        seen.set(label, k);
        if (k > 1) label = `${label} ${k}`;
      }
      const cable = toBox[i];
      const box = cable ? byId.get(cable.to) : undefined;
      const live = !!box && powered && A.fed(box.id, "power") && A.fed(box.id, "network");
      out.push({ id: `${o.id}:${i}`, label, color: COLORS[line.inst], inst: line.inst, real: false, patched: !!cable, live, num: out.length + 1 });
    }
  }
  // the first mic of a kind gets no number: "Vox", "Vox 2" … → "Vox 1", "Vox 2"
  for (const [label, k] of seen) if (k > 1) out.find((c) => c.label === label)!.label = `${label} 1`;
  return out;
}

/** Stage channels of the current project (recomputed when the gear or the cables change). */
export function useStageChannels(): ChannelDef[] {
  const objects = useStage((s) => s.objects);
  const cables = useStage((s) => s.cables);
  return useMemo(() => stageChannels(objects, cables), [objects, cables]);
}

/** Keeps the desk settings in step with the stage (deleted gear loses its channel). */
export function MixerSync() {
  const ch = useStageChannels();
  useEffect(() => useMixer.getState().prune(ch.map((c) => c.id)), [ch]);
  return null;
}
