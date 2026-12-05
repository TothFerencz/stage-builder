"use client";

import { ChevronsLeft, Play, Power, SlidersVertical } from "lucide-react";
import { cueGo } from "@/lib/cues";
import { useStage } from "@/store/useStage";
import { cx } from "../ui";

/**
 * Light show mode: a small playback box in the corner of the stage view (the cue keys live on
 * the Cues tab and on the keyboard). Shows the running cue; BACK, GO, blackout, console.
 */
export default function PlayBox() {
  const cue = useStage((s) => s.cues.find((c) => c.id === s.activeCue));
  const blackout = useStage((s) => s.fx.blackout);
  const b = "flex h-9 items-center justify-center gap-1 rounded-lg px-2.5 text-[12px] font-bold [&>svg]:h-4 [&>svg]:w-4";
  return (
    <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#18191d]/90 p-1.5 shadow-xl backdrop-blur">
      <div className="flex min-w-28 max-w-44 items-center gap-2 px-1.5">
        <span className="h-6 w-1.5 shrink-0 rounded-full" style={{ background: cue?.color ?? "#3f3f46" }} />
        <span className="truncate text-[12.5px] font-semibold text-zinc-100">{cue?.name ?? "No cue"}</span>
      </div>
      <button type="button" onClick={() => cueGo(-1)} title="Back" className={cx(b, "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]")}>
        <ChevronsLeft />
      </button>
      <button type="button" onClick={() => cueGo(1)} title="GO: next cue (Space)" className={cx(b, "bg-emerald-500 px-3.5 text-zinc-950 hover:bg-emerald-400")}>
        <Play fill="currentColor" />
        GO
      </button>
      <button
        type="button"
        onClick={() => useStage.getState().setFx({ blackout: !blackout })}
        title="Blackout (B)"
        className={cx(b, blackout ? "bg-red-500 text-white" : "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]")}
      >
        <Power />
      </button>
      <button type="button" onClick={() => useStage.getState().setConsoleMode(true)} title="Open the consoles (P)" className={cx(b, "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]")}>
        <SlidersVertical />
        Consoles
      </button>
    </div>
  );
}
