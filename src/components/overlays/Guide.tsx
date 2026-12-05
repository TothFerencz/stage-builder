"use client";

import { Check, Compass, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { WorkMode } from "@/lib/shortcuts";
import type { StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { cx, Kbd } from "../ui";

interface Step {
  title: string;
  text: string;
  keys?: string;
  done: (s: { objects: StageObject[]; cues: number; cables: number; played: boolean }) => boolean;
  action?: { label: string; run: (a: GuideActions) => void };
}

export interface GuideActions {
  openPresets: () => void;
  openLibrary: () => void;
  setMode: (m: WorkMode) => void;
}

const has = (objects: StageObject[], f: (o: StageObject) => boolean) => objects.some(f);

const STEPS: Step[] = [
  {
    title: "Start",
    text: "Load a ready-made stage to look around, or start blank to build your own.",
    done: (s) => s.objects.length > 0,
    action: { label: "Stages", run: (a) => a.openPresets() },
  },
  {
    title: "Lay the floor",
    text: "Build mode → Add → Stage: drag a Stage deck onto the view. Drag its corner square to resize it.",
    keys: "A",
    done: (s) => has(s.objects, (o) => o.type === "stage"),
    action: { label: "Open the library", run: (a) => a.openLibrary() },
  },
  {
    title: "Put up a truss",
    text: "Easiest: Kits → drop a whole light row (towers + truss + lights). Or place two Truss towers and drop a Truss on top.",
    done: (s) => has(s.objects, (o) => o.type === "truss"),
    action: { label: "Open the library", run: (a) => a.openLibrary() },
  },
  {
    title: "Hang lights",
    text: "Drop moving heads, washes or PARs onto the truss – they hang on it. Click a light and drag its yellow handle to aim it.",
    done: (s) => has(s.objects, (o) => !!o.light),
    action: { label: "Open the library", run: (a) => a.openLibrary() },
  },
  {
    title: "Screen and effects",
    text: "Optional: an LED wall behind, CO2, sparks or confetti at the deck front.",
    done: (s) => has(s.objects, (o) => !!o.led || !!o.sfx),
    action: { label: "Open the library", run: (a) => a.openLibrary() },
  },
  {
    title: "Make the show",
    text: "Switch to Light show. Press Patterns and click looks you like – each lands on a key. Or set the lights by hand and press REC.",
    keys: "Tab · R",
    done: (s) => s.cues > 0,
    action: { label: "Light show", run: (a) => a.setMode("show") },
  },
  {
    title: "Play it",
    text: "Keys 1…0 play the cues (⇧1…⇧0 the extra ones). Space = next cue, B = blackout, S = strobe.",
    keys: "1…0 · Space",
    done: (s) => s.played,
  },
  {
    title: "Cables (optional)",
    text: "Cables mode → Auto-wire all draws power, DMX and video runs and lists what is missing.",
    done: (s) => s.cables > 0,
    action: { label: "Cables", run: (a) => a.setMode("cables") },
  },
];

/** "How do I start?": a checklist that ticks itself off as the stage grows. Open any time from the header. */
export default function Guide({ onClose, actions }: { onClose: () => void; actions: GuideActions }) {
  const t = useT();
  const objects = useStage((s) => s.objects);
  const cues = useStage((s) => s.cues.length);
  const cables = useStage((s) => s.cables.length);
  const played = useStage((s) => s.activeCue !== null);
  const state = { objects, cues, cables, played };
  const next = STEPS.findIndex((st) => !st.done(state));
  return (
    <div className="sb-pop absolute bottom-3 right-3 z-30 flex max-h-[calc(100%-1.5rem)] w-[340px] flex-col overflow-hidden rounded-2xl border border-white/[0.12] bg-[#1b1c20]/97 shadow-2xl shadow-black">
      <div className="flex items-center gap-2 border-b border-white/[0.08] px-3.5 py-2.5">
        <Compass className="h-4 w-4 text-brand-300" />
        <span className="text-[13.5px] font-semibold text-white">{t("Guide: build your own stage")}</span>
        <button type="button" onClick={onClose} title={t("Close")} className="ml-auto rounded-lg p-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>
      <ol className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        {STEPS.map((st, i) => {
          const done = st.done(state);
          const current = i === next;
          return (
            <li
              key={st.title}
              className={cx("rounded-xl px-2.5 py-2", current ? "bg-brand-400/10 ring-1 ring-brand-400/40" : done ? "opacity-60" : "")}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cx(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10.5px] font-bold",
                    done ? "bg-emerald-500 text-zinc-950" : current ? "bg-brand-400 text-zinc-950" : "bg-white/10 text-zinc-300",
                  )}
                >
                  {done ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
                </span>
                <span className="text-[13px] font-semibold text-zinc-100">{t(st.title)}</span>
                {st.keys && <Kbd className="ml-auto">{st.keys}</Kbd>}
              </div>
              {(current || !done) && <p className="mt-1 pl-7 text-[12px] leading-[18px] text-zinc-400">{t(st.text)}</p>}
              {current && st.action && (
                <button
                  type="button"
                  onClick={() => st.action!.run(actions)}
                  className="ml-7 mt-1.5 rounded-lg bg-brand-400 px-2.5 py-1 text-[12px] font-semibold text-zinc-950 hover:bg-brand-300"
                >
                  {t(st.action.label)} →
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
