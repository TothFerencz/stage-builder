"use client";

import { ArrowDown, ArrowUp, Clapperboard, Keyboard, ListOrdered, ListPlus, Play, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { freeCueKey } from "@/lib/constants";
import { captureCue, cueSequence, cueSequencePos, keyLabel, playCueAt, recallCue } from "@/lib/cues";
import type { Cue } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { Select } from "../Select";
import { Btn, cx, Empty, Kbd, NumField, Section, Toggle } from "../ui";

/** Global shortcuts are paused while a key is being assigned. */
export const keyCapture = { active: false };

const RESERVED = new Set([
  "Escape",
  "Tab",
  "Delete",
  "Backspace",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "MetaLeft",
  "MetaRight",
  "ControlLeft",
  "ControlRight",
  "AltLeft",
  "AltRight",
]);

function KeyButton({ cue }: { cue: Cue }) {
  const [listening, setListening] = useState(false);
  const updateCue = useStage((s) => s.updateCue);
  const cues = useStage((s) => s.cues);

  useEffect(() => {
    if (!listening) return;
    keyCapture.active = true;
    const h = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        setListening(false);
        return;
      }
      if (e.code === "Backspace" || e.code === "Delete") {
        updateCue(cue.id, { key: null });
        setListening(false);
        return;
      }
      if (RESERVED.has(e.code) && !e.shiftKey) return;
      const assigned = `${e.shiftKey ? "Shift+" : ""}${e.code}`;
      // remove the same key from any other cue
      for (const c of cues) if (c.id !== cue.id && c.key === assigned) updateCue(c.id, { key: null });
      updateCue(cue.id, { key: assigned });
      setListening(false);
    };
    window.addEventListener("keydown", h, { capture: true });
    return () => {
      window.removeEventListener("keydown", h, { capture: true });
      keyCapture.active = false;
    };
  }, [listening, cue.id, cues, updateCue]);

  return (
    <button
      type="button"
      onClick={() => setListening((v) => !v)}
      title="Click, then press a key (Backspace: clear, Esc: cancel)"
      className={cx(
        "flex h-8 min-w-12 items-center justify-center gap-1 rounded-lg border px-2 font-mono text-xs font-bold transition-all",
        listening ? "animate-pulse border-amber-400 bg-amber-400/15 text-amber-200" : "border-white/15 bg-black/40 text-zinc-100 hover:border-brand-400/60",
      )}
    >
      {listening ? "…" : cue.key ? keyLabel(cue.key) : <Keyboard className="h-3.5 w-3.5 text-zinc-500" />}
    </button>
  );
}

function CueCard({ cue, index }: { cue: Cue; index: number }) {
  const updateCue = useStage((s) => s.updateCue);
  const setCues = useStage((s) => s.setCues);
  const active = useStage((s) => s.activeCue === cue.id);
  const objects = useStage((s) => s.objects);
  const sfx = objects.filter((o) => o.sfx && o.sfx.kind !== "fog");
  const [open, setOpen] = useState(false);

  return (
    <div
      className={cx("rounded-xl border transition-all", active ? "border-transparent bg-white/[0.06]" : "border-white/[0.06] bg-white/[0.02]")}
      style={active ? { boxShadow: `0 0 0 1px ${cue.color}, 0 0 20px -6px ${cue.color}` } : undefined}
    >
      <div className="flex items-center gap-2 p-2">
        <button
          type="button"
          onClick={() => recallCue(cue)}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-950 transition-transform hover:scale-105 active:scale-95"
          style={{
            background: cue.color,
            boxShadow: `0 0 14px -3px ${cue.color}`,
          }}
          title="Play"
        >
          <Play className="h-3.5 w-3.5" fill="currentColor" />
        </button>
        <div className="min-w-0 flex-1">
          <input
            value={cue.name}
            onChange={(e) => updateCue(cue.id, { name: e.target.value })}
            className="w-full bg-transparent text-[13px] font-semibold text-zinc-100 outline-none"
          />
          <button type="button" onClick={() => setOpen((v) => !v)} className="text-[10.5px] text-zinc-500 hover:text-zinc-300">
            #{index + 1} · fade {cue.fade}s{cue.fx ? " · effects" : ""}
            {cue.fire.length ? ` · ${cue.fire.length} SFX` : ""} · {open ? "close" : "edit"}
          </button>
        </div>
        <KeyButton cue={cue} />
      </div>
      {open && (
        <div className="space-y-2.5 border-t border-white/[0.06] p-2.5">
          <div className="flex gap-1.5">
            <NumField label="FADE s" value={cue.fade} min={0} max={30} step={0.1} onChange={(fade) => updateCue(cue.id, { fade })} className="flex-1" />
            <label className="relative h-7 w-9 overflow-hidden rounded-lg ring-1 ring-white/15" style={{ background: cue.color }} title="Color">
              <input
                type="color"
                value={cue.color}
                onChange={(e) => updateCue(cue.id, { color: e.target.value })}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
            </label>
          </div>
          <Toggle
            on={!!cue.fx}
            onChange={(on) =>
              updateCue(cue.id, {
                fx: on ? { ...useStage.getState().fx, audio: false } : null,
              })
            }
            label="Store effects (strobe, chase, movement, haze)"
          />
          {sfx.length > 0 && (
            <div>
              <div className="mb-1 text-[11px] text-zinc-400">Effect machines to fire</div>
              <div className="flex flex-wrap gap-1">
                {sfx.map((o) => {
                  const on = cue.fire.includes(o.id);
                  return (
                    <Btn
                      key={o.id}
                      size="sm"
                      active={on}
                      onClick={() =>
                        updateCue(cue.id, {
                          fire: on ? cue.fire.filter((x) => x !== o.id) : [...cue.fire, o.id],
                        })
                      }
                    >
                      {o.name}
                    </Btn>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex gap-1.5">
            <Btn
              onClick={() => {
                const s = useStage.getState();
                s.setCueList([...(s.cueList ?? s.cues.map((c) => c.id)), cue.id]);
              }}
              title="Add this cue to the end of the GO list again (play it several times)"
            >
              <ListPlus />
            </Btn>
            <Btn
              className="flex-1"
              onClick={() => {
                const fresh = captureCue(useStage.getState().objects, {
                  includeFx: !!cue.fx,
                });
                updateCue(cue.id, {
                  lights: fresh.lights,
                  leds: fresh.leds,
                  fx: cue.fx ? fresh.fx : null,
                });
              }}
              title="Overwrite this cue with the current stage state"
            >
              <RotateCcw />
              Update now
            </Btn>
            <Btn variant="danger" onClick={() => setCues(useStage.getState().cues.filter((c) => c.id !== cue.id))}>
              <Trash2 />
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}

/** GO order of the cue list: the same cue can appear several times. */
function CueListEditor() {
  const cues = useStage((s) => s.cues);
  const cueList = useStage((s) => s.cueList);
  const cuePos = useStage((s) => s.cuePos);
  const activeCue = useStage((s) => s.activeCue);
  const setCueList = useStage((s) => s.setCueList);
  const seq = cueSequence(cues, cueList);
  const pos = cueSequencePos(seq, cuePos, activeCue);
  const ids = seq.map((c) => c.id);

  const move = (i: number, d: -1 | 1) => {
    const next = [...ids];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setCueList(next);
  };

  return (
    <Section
      title="Cue list · GO order"
      icon={<ListOrdered />}
      right={
        cueList && (
          <Btn size="sm" variant="ghost" onClick={() => setCueList(null)} title="Back to the order of the stored cues, one of each">
            <RotateCcw />
            Reset
          </Btn>
        )
      }
    >
      <p className="text-[11.5px] leading-5 text-zinc-500">GO and BACK on the console step through this list. Add a cue more than once to repeat it.</p>
      <div className="space-y-1">
        {seq.map((c, i) => (
          <div
            key={`${i}-${c.id}`}
            className={cx("flex items-center gap-1.5 rounded-lg px-1.5 py-1", i === pos ? "bg-white/[0.07]" : "bg-white/[0.02]")}
            style={i === pos ? { boxShadow: `inset 0 0 0 1px ${c.color}` } : undefined}
          >
            <button type="button" onClick={() => playCueAt(i)} className="flex min-w-0 flex-1 items-center gap-2 text-left" title="Play from here">
              <span className="w-5 font-mono text-[10.5px] text-zinc-500">{i + 1}</span>
              <span className="h-3.5 w-1 shrink-0 rounded-full" style={{ background: c.color }} />
              <span className="truncate text-[12px] text-zinc-200">{c.name}</span>
            </button>
            <Btn size="sm" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} title="Move up">
              <ArrowUp />
            </Btn>
            <Btn size="sm" variant="ghost" disabled={i === seq.length - 1} onClick={() => move(i, 1)} title="Move down">
              <ArrowDown />
            </Btn>
            <Btn size="sm" variant="ghost" onClick={() => setCueList(ids.filter((_, j) => j !== i))} title="Remove from the list (the cue stays stored)">
              <X />
            </Btn>
          </div>
        ))}
        {seq.length === 0 && <div className="text-[11px] text-zinc-500">The list is empty. Add a cue below.</div>}
      </div>
      <Select<string>
        value={null}
        placeholder="+ Add a cue to the list…"
        onChange={(id) => setCueList([...ids, id])}
        options={cues.map((c) => ({
          value: c.id,
          label: c.name,
          icon: <span className="block h-2 w-2 rounded-full" style={{ background: c.color }} />,
        }))}
      />
    </Section>
  );
}

export default function CuePanel() {
  const cues = useStage((s) => s.cues);
  const setCues = useStage((s) => s.setCues);
  const [withFx, setWithFx] = useState(true);

  const record = () => {
    const s = useStage.getState();
    setCues([
      ...s.cues,
      captureCue(s.objects, {
        includeFx: withFx,
        key: freeCueKey(s.cues.map((c) => c.key)),
      }),
    ]);
  };

  return (
    <div className="pb-4">
      <Section title="Record a cue" icon={<Clapperboard />}>
        <p className="text-[11.5px] leading-5 text-zinc-500">
          Set up lights and effects, then store them as a cue. Assign it to any key – pressing the key fades the cue in.
        </p>
        <Toggle on={withFx} onChange={setWithFx} label="Include effects (strobe, chase, movement)" />
        <Btn variant="primary" className="w-full py-2" onClick={record}>
          <Plus />
          Store current state
        </Btn>
      </Section>
      {cues.length === 0 ? (
        <Empty icon={<Keyboard />} title="No cues yet">
          Store a cue, then click its key button and press a key (e.g. <Kbd>1</Kbd>, <Kbd>Q</Kbd>, <Kbd>F1</Kbd>).
        </Empty>
      ) : (
        <>
          <div className="space-y-1.5 px-2">
            {cues.map((c, i) => (
              <CueCard key={c.id} cue={c} index={i} />
            ))}
          </div>
          <CueListEditor />
        </>
      )}
    </div>
  );
}
