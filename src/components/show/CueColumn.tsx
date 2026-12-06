"use client";

import { ChevronsLeft, Circle, Music2, Play, Power, X } from "lucide-react";
import { memo, useRef, useState } from "react";
import { CUE_KEYS } from "@/lib/constants";
import { addPatternCue, assignKey, CUE_MIME, cueFlash, cueGo, keyLabel, LOOK_MIME, recallCue, recordCue, recordOnKey, swapKeys } from "@/lib/cues";
import { HOLD_MS } from "@/lib/hold";
import { restyleCues } from "@/lib/presets/restyle";
import { GENRES, patternName } from "@/lib/presets/showCues";
import type { Cue } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { TapButton } from "../TapPad";
import { Select } from "../Select";
import { cx } from "../ui";
import CueDeck from "../panels/CueDeck";

const KEY_MIME = "application/x-stage-key";

/** Music style: swaps the style's ready-made cues for another style's (your own cues stay). */
export function MusicStyle({ notify, className }: { notify?: (m: string) => void; className?: string }) {
  const genre = useStage((s) => s.genre);
  const options = GENRES.map((g) => ({ value: g.id, label: g.name, text: g.name, hint: `${g.bpm} BPM` }));
  return (
    <Select
      value={genre}
      options={options}
      placeholder="Music style…"
      icon={<Music2 />}
      size="sm"
      variant="chip"
      className={className}
      title="Music style: loads its cues and tempo (your own cues stay)"
      onChange={(id) => {
        const s = useStage.getState();
        const r = restyleCues(s.objects, s.cues, id, s.presetId);
        s.setCues(r.cues);
        s.setCueList(null);
        s.setBpm(r.bpm);
        s.setGenre(id);
        notify?.(`${GENRES.find((g) => g.id === id)?.name} cues on the keys · ${r.bpm} BPM`);
      }}
    />
  );
}

/**
 * One cue key as a pad. Tap plays (latches), holding flashes it until release. Drag a pad onto
 * another to swap them; drop a look or a cue from the library to put it on this key.
 * An empty pad stores the look on stage right now.
 */
const Pad = memo(function Pad({ k, cue, active, notify }: { k: string; cue: Cue | undefined; active: boolean; notify: (m: string) => void }) {
  const [over, setOver] = useState(false);
  const hold = useRef<{ timer: number; undo: (() => void) | null; dragged: boolean } | null>(null);

  const down = (e: React.PointerEvent) => {
    if (e.button !== 0 || !cue) return;
    const h = { timer: 0, undo: null as (() => void) | null, dragged: false };
    // held long enough without dragging: a flash that ends on release
    h.timer = window.setTimeout(() => {
      if (h.dragged) return;
      h.undo = cueFlash(cue);
    }, HOLD_MS);
    hold.current = h;
  };
  const up = () => {
    const h = hold.current;
    hold.current = null;
    if (!h) return;
    clearTimeout(h.timer);
    if (h.undo) {
      h.undo();
    } else if (!h.dragged && cue) recallCue(cue);
  };

  return (
    <div
      onDragOver={(e) => {
        const t = e.dataTransfer.types;
        if (!t.includes(CUE_MIME) && !t.includes(LOOK_MIME) && !t.includes(KEY_MIME)) return;
        e.preventDefault();
        if (!over) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const from = e.dataTransfer.getData(KEY_MIME);
        const cueId = e.dataTransfer.getData(CUE_MIME);
        const look = e.dataTransfer.getData(LOOK_MIME);
        if (from) swapKeys(from, k);
        else if (cueId) assignKey(cueId, k);
        else if (look) {
          const c = addPatternCue(look, k);
          notify(c ? `${c.name} on key ${keyLabel(k)}` : `${patternName(look)} needs gear this stage does not have`);
        }
      }}
      className={cx(
        "group relative h-12 min-w-0 rounded-xl border transition-[border-color,box-shadow,background-color]",
        over ? "border-brand-400 bg-brand-400/15" : cue ? "border-white/[0.07]" : "border-dashed border-white/[0.12] hover:border-white/25",
      )}
      style={
        cue && !over
          ? { background: `linear-gradient(155deg, ${cue.color}55, ${cue.color}14 70%)`, boxShadow: active ? `0 0 0 2px ${cue.color}, 0 0 22px -4px ${cue.color}` : undefined }
          : undefined
      }
    >
      {cue ? (
        <button
          type="button"
          draggable
          onDragStart={(e) => {
            if (hold.current) {
              hold.current.dragged = true;
              clearTimeout(hold.current.timer);
            }
            e.dataTransfer.setData(KEY_MIME, k);
            e.dataTransfer.setData(CUE_MIME, cue.id);
            e.dataTransfer.effectAllowed = "move";
          }}
          onPointerDown={down}
          onPointerUp={up}
          onPointerLeave={() => hold.current?.undo && up()}
          onDragEnd={() => (hold.current = null)}
          title={`${cue.name} · tap: play · hold: flash · drag: move to another key`}
          className="flex h-full w-full cursor-pointer flex-col justify-between rounded-xl p-1.5 text-left active:scale-[0.97]"
        >
          <span className="flex items-center gap-1 font-mono text-[10px] font-bold text-white/60">
            {keyLabel(k)}
            {active && <span className="h-1.5 w-1.5 rounded-full" style={{ background: cue.color, boxShadow: `0 0 6px ${cue.color}` }} />}
          </span>
          <span className="truncate text-[12px] font-semibold leading-tight text-white">{cue.name}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => notify(`${recordOnKey(k).name} stored: the look on stage now`)}
          title="Empty key: click to store the look on stage now, or drop a look here"
          className="flex h-full w-full flex-col justify-between p-1.5 text-left"
        >
          <span className="font-mono text-[10px] font-bold text-zinc-600">{keyLabel(k)}</span>
          <span className="text-[10px] leading-tight text-zinc-600 group-hover:text-zinc-400">+ store / drop</span>
        </button>
      )}
      {cue && (
        <button
          type="button"
          onClick={() => assignKey(cue.id, null)}
          title="Take off this key (stays in the library)"
          className="absolute right-0.5 top-0.5 hidden rounded-md p-0.5 text-white/70 hover:bg-black/50 hover:text-white group-hover:block"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
});

/**
 * Step 4 (Show), left column: music style and tempo, what is playing, playback, the ten cue pads
 * of the current page, then the ready-made looks and your cues to drag onto the pads.
 */
export default function CueColumn({ notify }: { notify: (m: string) => void }) {
  const cues = useStage((s) => s.cues);
  const active = useStage((s) => s.activeCue);
  const blackout = useStage((s) => s.fx.blackout);
  const [page, setPage] = useState(0);
  const byKey = new Map(cues.filter((c) => c.key).map((c) => [c.key!, c]));
  const keys = CUE_KEYS.slice(page * 10, page * 10 + 10);
  const now = cues.find((c) => c.id === active);

  const b = "flex h-9 items-center justify-center gap-1 rounded-lg px-2.5 text-[12px] font-bold [&>svg]:h-4 [&>svg]:w-4";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div data-tour="showbar" className="shrink-0 space-y-2 border-b border-white/[0.08] p-3">
        <div className="flex items-center gap-1.5">
          <MusicStyle notify={notify} className="min-w-0 flex-1" />
          <TapButton />
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-black/25 px-2.5 py-2">
          <span className="h-6 w-1.5 shrink-0 rounded-full" style={{ background: now?.color ?? "#3f3f46", boxShadow: now ? `0 0 10px ${now.color}` : undefined }} />
          <div className="min-w-0 flex-1">
            <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Now playing</div>
            <div className="truncate text-[13px] font-semibold text-zinc-100">{now?.name ?? "Nothing yet"}</div>
          </div>
        </div>
        <div className="grid grid-cols-[auto_1fr_auto_auto] gap-1.5">
          <button type="button" onClick={() => cueGo(-1)} title="Back (Shift+Space)" className={cx(b, "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]")}>
            <ChevronsLeft />
          </button>
          <button
            type="button"
            onClick={() => !cueGo(1) && notify("No cues yet: drop a look on a pad")}
            title="GO: next cue (Space)"
            className={cx(b, "bg-emerald-500 text-zinc-950 hover:bg-emerald-400")}
          >
            <Play fill="currentColor" />
            GO
          </button>
          <button
            type="button"
            onClick={() => {
              const c = recordCue();
              notify(c ? `${c.name} stored on key ${keyLabel(c.key)}` : "Every key is taken");
            }}
            title="Store the look on stage as a new cue (R)"
            className={cx(b, "bg-white/[0.06] text-red-300 hover:bg-white/[0.12]")}
          >
            <Circle fill="currentColor" />
          </button>
          <button
            type="button"
            onClick={() => useStage.getState().setFx({ blackout: !blackout })}
            title="Blackout (B)"
            className={cx(b, blackout ? "bg-red-500 text-white" : "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]")}
          >
            <Power />
          </button>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Cue pads</span>
          <div className="flex rounded-lg bg-white/[0.05] p-0.5 text-[11px] font-semibold">
            {["1 … 0", "⇧ 1 … 0"].map((l, i) => (
              <button key={l} type="button" onClick={() => setPage(i)} className={cx("rounded-md px-2 py-0.5", page === i ? "bg-white/[0.14] text-white" : "text-zinc-400 hover:text-white")}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {keys.map((k) => {
            const c = byKey.get(k);
            return <Pad key={k} k={k} cue={c} active={!!c && c.id === active} notify={notify} />;
          })}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <CueDeck />
      </div>
    </div>
  );
}
