"use client";

import { ChevronDown, Clapperboard, Plus, Power } from "lucide-react";
import { useState } from "react";
import { freeCueKey, SFX_META } from "@/lib/constants";
import { captureCue, keyLabel, recallCue } from "@/lib/cues";
import { engine } from "@/lib/engine";
import { useStage } from "@/store/useStage";
import { useOutsideClose } from "./header/Menu";
import { ITEM_ICONS } from "./icons";
import { TapButton } from "./TapPad";
import { cx, Kbd, TOOL, TOOL_OFF, TOOL_ON } from "./ui";

/** One-shot machines get quick-fire buttons (fog runs continuously). */
const SFX = SFX_META.filter((m) => m.kind !== "fog");

/**
 * Cue pad: a compact button over the stage view that opens a pad grid (cues, record,
 * SFX quick fire, tap). Blackout stays one click away next to it. Cue keys always work.
 */
export default function CuePad({ onOpenCues }: { onOpenCues: () => void }) {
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
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  const activeCue = cues.find((c) => c.id === active);

  const record = () => {
    const s = useStage.getState();
    s.setCues([...s.cues, captureCue(s.objects, { key: freeCueKey(s.cues.map((c) => c.key)) })]);
    onOpenCues();
  };

  return (
    <div ref={ref} data-tour="cues" className="relative flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Cue pad: play cues, record, fire effects, tap the tempo"
        className={cx(TOOL, open ? TOOL_ON : TOOL_OFF, "text-zinc-200")}
      >
        <Clapperboard />
        <span className="hidden max-w-[140px] truncate sm:inline">
          {activeCue ? (
            <>
              <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: activeCue.color }} />
              {activeCue.name}
            </>
          ) : (
            "Cues"
          )}
        </span>
        <span className="font-mono text-[10.5px] text-zinc-500">{cues.length}</span>
        <ChevronDown className={cx("text-zinc-500 transition-transform", open && "rotate-180")} />
      </button>
      <button
        type="button"
        onClick={() => setFx({ blackout: !blackout })}
        title="Blackout (B)"
        className={cx(
          TOOL,
          "tracking-[0.15em]",
          blackout ? "border-red-500 bg-red-500 text-white shadow-[0_0_16px_-2px_rgba(239,68,68,0.8)]" : "border-red-500/25 bg-red-500/[0.04] text-red-300 hover:bg-red-500/15",
        )}
      >
        <Power />
        BO
      </button>

      {open && (
        <div className="sb-pop absolute left-0 top-10 z-40 flex max-h-[min(70vh,560px)] w-[min(440px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/95 shadow-2xl shadow-black/70 backdrop-blur-xl">
          <div className="flex items-center gap-2 border-b border-white/[0.06] px-3 py-2">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Cues</span>
            <span className="text-[11px] text-zinc-600">click or press the key</span>
            <button type="button" onClick={onOpenCues} className="ml-auto text-[11px] font-medium text-zinc-400 hover:text-white">
              Edit list
            </button>
          </div>
          <div className="grid min-h-0 grid-cols-3 gap-1.5 overflow-y-auto p-2">
            {cues.map((c) => {
              const on = active === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => recallCue(c)}
                  title={`${c.name} · ${keyLabel(c.key)}`}
                  className={cx(
                    "flex h-14 flex-col justify-between rounded-xl border px-2 py-1.5 text-left transition-[background-color,border-color,transform] duration-150 active:scale-95",
                    on ? "border-transparent" : "border-white/[0.06] bg-white/[0.03] hover:border-white/[0.14] hover:bg-white/[0.06]",
                  )}
                  style={on ? { background: `${c.color}26`, boxShadow: `inset 0 0 0 1px ${c.color}bb` } : undefined}
                >
                  <span className="flex items-center justify-between">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.color }} />
                    <Kbd className="text-[9.5px] opacity-80">{keyLabel(c.key)}</Kbd>
                  </span>
                  <span className={cx("truncate text-[12px] font-medium", on ? "text-white" : "text-zinc-300")}>{c.name}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={record}
              title="Store the current state as a new cue"
              className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-white/15 text-[11px] text-zinc-400 transition-colors hover:border-brand-400/60 hover:text-brand-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Record
            </button>
          </div>
          <div className="flex items-center gap-1.5 border-t border-white/[0.06] p-2">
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
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.03] transition-all hover:bg-white/[0.07] active:scale-90"
                  style={{ color: s.color }}
                >
                  <Icon className="h-4 w-4" />
                </button>
              );
            })}
            <div className="flex-1" />
            <TapButton className="h-9" />
          </div>
        </div>
      )}
    </div>
  );
}
