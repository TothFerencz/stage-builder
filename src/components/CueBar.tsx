"use client";

import { Clapperboard, Plus, Power } from "lucide-react";
import { useEffect, useRef } from "react";
import { freeCueKey, SFX_META } from "@/lib/constants";
import { captureCue, keyLabel, recallCue } from "@/lib/cues";
import { engine } from "@/lib/engine";
import { useStage } from "@/store/useStage";
import { ITEM_ICONS } from "./icons";
import { TapButton } from "./TapPad";
import { cx, Kbd } from "./ui";

/** One-shot machines get quick-fire buttons (fog runs continuously). */
const SFX = SFX_META.filter((m) => m.kind !== "fog");

/** Vertical cue rail beside the stage: cues, record, tap, SFX quick fire and blackout. */
export default function CueBar({ onOpenCues }: { onOpenCues: () => void }) {
  const cues = useStage((s) => s.cues);
  const active = useStage((s) => s.activeCue);
  const blackout = useStage((s) => s.fx.blackout);
  const setFx = useStage((s) => s.setFx);
  const sfxKinds = useStage((s) =>
    s.objects
      .filter((o) => o.sfx)
      .map((o) => o.sfx!.kind)
      .join(),
  );
  const strip = useRef<HTMLDivElement>(null);

  // keep the active cue in view
  useEffect(() => {
    strip.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active]);

  return (
    <div className="flex w-[64px] shrink-0 flex-col gap-1.5 rounded-2xl border border-white/[0.06] bg-[#09090f] p-1.5 sm:w-[156px]">
      <button
        type="button"
        onClick={onOpenCues}
        title="Open the cue list"
        className="flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl px-2 text-zinc-400 transition-colors hover:bg-white/[0.05] hover:text-white sm:justify-start"
      >
        <Clapperboard className="h-4 w-4" />
        <span className="hidden text-[10.5px] font-semibold uppercase tracking-[0.16em] sm:inline">Cues</span>
        <span className="font-mono text-[11px] tabular-nums sm:ml-auto">{cues.length}</span>
      </button>
      <div ref={strip} className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
        {cues.map((c) => {
          const on = active === c.id;
          return (
            <button
              key={c.id}
              type="button"
              data-active={on || undefined}
              onClick={() => recallCue(c)}
              title={`${c.name} · ${keyLabel(c.key)}`}
              className={cx(
                "flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl border px-2 text-left transition-[background-color,border-color,transform] duration-150 active:scale-95 sm:justify-start",
                on ? "border-transparent" : "border-white/[0.06] bg-white/[0.025] hover:border-white/[0.12] hover:bg-white/[0.06]",
              )}
              style={
                on
                  ? {
                      background: `${c.color}22`,
                      boxShadow: `inset 0 0 0 1px ${c.color}aa, 0 0 24px -8px ${c.color}`,
                    }
                  : undefined
              }
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  background: c.color,
                  boxShadow: on ? `0 0 10px ${c.color}` : undefined,
                }}
              />
              <span className={cx("hidden min-w-0 flex-1 truncate text-[12px] font-medium sm:block", on ? "text-white" : "text-zinc-200")}>{c.name}</span>
              <Kbd className="text-[10px] opacity-80">{keyLabel(c.key)}</Kbd>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            const s = useStage.getState();
            s.setCues([
              ...s.cues,
              captureCue(s.objects, {
                key: freeCueKey(s.cues.map((c) => c.key)),
              }),
            ]);
            onOpenCues();
          }}
          className="flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/15 px-2 text-xs text-zinc-400 transition-colors hover:border-cyan-400/60 hover:text-cyan-200"
          title="Store the current state as a new cue"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Record</span>
        </button>
      </div>

      <div className="flex shrink-0 flex-col gap-1.5 border-t border-white/[0.06] pt-1.5">
        <TapButton className="w-full justify-center overflow-hidden px-1 sm:justify-start sm:px-3" />
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {SFX.filter((s) => sfxKinds.includes(s.kind)).map((s) => {
            const Icon = ITEM_ICONS[s.kind];
            return (
              <button
                key={s.kind}
                type="button"
                title={`Fire ${s.label}`}
                onClick={() =>
                  engine.fire(
                    useStage
                      .getState()
                      .objects.filter((o) => o.sfx?.kind === s.kind)
                      .map((o) => o.id),
                  )
                }
                className="flex h-9 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.03] transition-all hover:scale-105 active:scale-90"
                style={{ color: s.color }}
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setFx({ blackout: !blackout })}
          title="Blackout (B)"
          className={cx(
            "flex h-9 items-center justify-center gap-1.5 rounded-xl px-2 text-[11px] font-bold tracking-[0.15em] transition-all",
            blackout ? "bg-red-500 text-white shadow-[0_0_20px_-2px_rgba(239,68,68,0.8)]" : "border border-red-500/30 text-red-300 hover:bg-red-500/10",
          )}
        >
          <Power className="h-4 w-4" />
          BO
        </button>
      </div>
    </div>
  );
}
