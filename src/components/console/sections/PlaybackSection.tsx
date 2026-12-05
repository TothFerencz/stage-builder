"use client";

import { useEffect, useRef } from "react";
import { captureCue, cueSequence, cueSequencePos, keyLabel, playCueAt } from "@/lib/cues";
import { useStage } from "@/store/useStage";
import { cx } from "../../ui";
import { Key, Module, Oled, TouchScreen } from "../parts";
import { clamp } from "../shared";

/** Section 4: cue list touchscreen with GO, BACK and REC. */
export default function PlaybackSection({ say }: { say: (m: string) => void }) {
  const cues = useStage((s) => s.cues);
  const cueList = useStage((s) => s.cueList);
  const cuePos = useStage((s) => s.cuePos);
  const activeCue = useStage((s) => s.activeCue);
  const bpm = useStage((s) => s.bpm);
  const seq = cueSequence(cues, cueList);
  const idx = cueSequencePos(seq, cuePos, activeCue);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" });
  }, [activeCue, idx]);

  const go = (dir: 1 | -1) => {
    if (!seq.length) return say("NO CUES");
    const n = idx < 0 ? 0 : clamp(idx + dir, 0, seq.length - 1);
    const cue = playCueAt(n);
    if (cue) say(`GO · CUE ${n + 1} ${cue.name.toUpperCase()}`);
  };

  return (
    <Module title="Playback · cues" style={{ width: 346 }} accent="#4ade80">
      <TouchScreen style={{ height: 232 }}>
        <div ref={listRef} className="h-[184px] overflow-y-auto p-1.5">
          {seq.length ? (
            seq.map((c, i) => {
              const act = i === idx;
              const next = i === idx + 1 || (idx < 0 && i === 0);
              return (
                <button
                  key={`${i}-${c.id}`}
                  type="button"
                  data-active={act ? "" : undefined}
                  onClick={() => playCueAt(i)}
                  className={cx("mb-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-all active:scale-[0.98]", act ? "bg-emerald-400/20" : "bg-white/[0.04] hover:bg-white/[0.08]")}
                  style={act ? { boxShadow: "inset 0 0 0 1.5px #4ade80" } : undefined}
                >
                  <span className="w-6 font-mono text-[11px] text-zinc-500">{i + 1}</span>
                  <span className="h-4 w-1 rounded-full" style={{ background: c.color }} />
                  <span className={cx("flex-1 truncate text-[12px] font-medium", act ? "text-white" : next ? "text-amber-200" : "text-zinc-300")}>
                    {act ? "▶ " : next ? "› " : ""}
                    {c.name}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">{c.hold ? `${c.hold}s` : "∞"}</span>
                  <span className="rounded border border-white/15 px-1 font-mono text-[10px] text-zinc-300">{keyLabel(c.key)}</span>
                </button>
              );
            })
          ) : (
            <div className="p-4 text-center text-[11px] text-zinc-500">{cues.length ? "Cue list empty. Add cues in the Cues panel." : "No cues. Press REC."}</div>
          )}
        </div>
      </TouchScreen>
      <div className="mt-2.5 flex items-end gap-2">
        <div className="flex flex-col gap-1.5">
          <Key w={72} h={30} onClick={() => go(-1)}>
            ◀ Back
          </Key>
          <Key
            w={72}
            h={30}
            led="#f87171"
            onClick={() => {
              const s = useStage.getState();
              const active = s.cues.find((cue) => cue.id === s.activeCue);
              if (active) {
                // REC while a cue is active stores the live console state back
                // into that cue, retaining its name, key, fade and triggers.
                s.updateCue(active.id, captureCue(s.objects, {
                  id: active.id,
                  name: active.name,
                  key: active.key,
                  fade: active.fade,
                  color: active.color,
                  fire: active.fire,
                  fx: active.fx ?? undefined,
                  includeFx: active.fx !== null,
                }));
                say(`CUE ${active.name.toUpperCase()} UPDATED`);
              } else {
                s.setCues([...s.cues, captureCue(s.objects)]);
                say(`CUE ${s.cues.length + 1} RECORDED`);
              }
            }}
          >
            ● Rec
          </Key>
        </div>
        <Key w={118} h={66} big led="#4ade80" lit onClick={() => go(1)}>
          GO
        </Key>
        <div className="flex flex-col gap-1.5">
          <Oled className="flex h-[30px] w-[110px] items-center justify-center text-[11px] font-semibold text-zinc-300">CUE LIST</Oled>
          <Oled className="flex h-[30px] w-[110px] items-center justify-center text-[12px] font-semibold text-brand-200">{bpm} BPM</Oled>
        </div>
      </div>
    </Module>
  );
}
