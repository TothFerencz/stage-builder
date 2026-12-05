"use client";

import { ChevronsLeft, Circle, Library, Play, Plus, Power, Search, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { CUE_KEYS } from "@/lib/constants";
import { addPatternCue, cueFlash, cueGo, keyLabel, recordCue } from "@/lib/cues";
import { holdHandlers } from "@/lib/hold";
import { GENRES, PATTERNS, patternName } from "@/lib/presets/showCues";
import type { Cue } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { cx, Section } from "../ui";
import { CueCard, CueListEditor } from "./CuePanel";

const CUE_MIME = "application/x-stage-cue";

/** Puts a cue on a key; whatever held that key before loses it. */
function assignKey(cueId: string, key: string | null) {
  const s = useStage.getState();
  s.setCues(s.cues.map((c) => (c.id === cueId ? { ...c, key } : c.key === key && key ? { ...c, key: null } : c)));
}

/** One of the twenty cue keys: a drop target; tap plays the cue, hold flashes it. */
function KeySlot({ k, cue, active }: { k: string; cue: Cue | undefined; active: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(CUE_MIME)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        const id = e.dataTransfer.getData(CUE_MIME);
        if (id) assignKey(id, k);
      }}
      className={cx("group relative h-14 rounded-lg border transition-colors", over ? "border-brand-400 bg-brand-400/15" : cue ? "border-white/[0.08]" : "border-dashed border-white/[0.1]")}
      style={cue ? { background: `linear-gradient(160deg, ${cue.color}38, ${cue.color}10)`, boxShadow: active ? `0 0 0 1.5px ${cue.color}, 0 0 16px -4px ${cue.color}` : undefined } : undefined}
    >
      {cue ? (
        <button type="button" {...holdHandlers(`slot-${k}`, cue.name, cue.color, () => cueFlash(cue), true)} className="flex h-full w-full flex-col justify-between p-1.5 text-left" title="Tap: play · hold: flash">
          <span className="font-mono text-[10px] font-bold text-zinc-400">{keyLabel(k)}</span>
          <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-white">{cue.name}</span>
        </button>
      ) : (
        <span className="flex h-full flex-col justify-between p-1.5">
          <span className="font-mono text-[10px] font-bold text-zinc-600">{keyLabel(k)}</span>
          <span className="text-[10px] text-zinc-600">drop a cue</span>
        </span>
      )}
      {cue && (
        <button
          type="button"
          onClick={() => assignKey(cue.id, null)}
          title="Take the cue off this key"
          className="absolute right-0.5 top-0.5 hidden rounded p-0.5 text-zinc-400 hover:bg-black/50 hover:text-white group-hover:block"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

/** Choose a genre, then add individual cue presets made for the current stage. */
function GenreCuePresets() {
  const genre = useStage((s) => s.genre);
  const [notice, setNotice] = useState("");
  const selected = GENRES.find((g) => g.id === genre);
  const presets = (selected?.show ?? [])
    .map((id) => PATTERNS.find((pattern) => pattern.id === id))
    .filter((pattern): pattern is (typeof PATTERNS)[number] => !!pattern);

  const chooseGenre = (id: string) => {
    const option = GENRES.find((g) => g.id === id);
    if (!option) return;
    useStage.getState().setGenre(id);
    useStage.getState().setBpm(option.bpm);
    setNotice("");
  };
  return (
    <Section title="Cue presets" icon={<Sparkles />}>
      <label className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-2 text-[11px] text-zinc-400">
        Genre
        <select
          value={genre ?? ""}
          onChange={(e) => chooseGenre(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-[#17181c] px-2 py-1.5 text-[12px] text-zinc-100"
        >
          <option value="">Choose a genre…</option>
          {GENRES.map((g) => <option key={g.id} value={g.id}>{g.name} · {g.bpm} BPM</option>)}
        </select>
      </label>
      <p className="text-[11px] leading-4 text-zinc-500">
        Choose a genre, then tap a look to add it as a cue and play it. Existing cues stay in your library.
      </p>
      {selected && (
        <div className="grid grid-cols-2 gap-1.5">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                const cue = addPatternCue(preset.id);
                setNotice(cue ? `${cue.name} added to Cue library and playing.` : `${patternName(preset.id)} needs equipment that is not on this stage.`);
              }}
              className="flex min-h-11 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 text-left text-[11px] text-zinc-200 hover:border-brand-400/40 hover:bg-white/[0.07]"
              title={`Add ${patternName(preset.id)} as a cue and play it`}
            >
              <Plus className="h-3 w-3 shrink-0 text-brand-300" />
              <span className="min-w-0 flex-1 truncate">{patternName(preset.id)}</span>
              <span className="shrink-0 text-[9px] text-zinc-600">{preset.tag}</span>
            </button>
          ))}
        </div>
      )}
      {notice && <p className="text-[10.5px] text-brand-200">{notice}</p>}
    </Section>
  );
}

export default function CueDeck() {
  const cues = useStage((s) => s.cues);
  const active = useStage((s) => s.activeCue);
  const activeSince = useStage((s) => s.activeCueSince);
  const activeCue = useStage((s) => s.cues.find((c) => c.id === active));
  const blackout = useStage((s) => s.fx.blackout);
  const [q, setQ] = useState("");
  const [shift, setShift] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active || !activeSince) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [active, activeSince]);
  const byKey = new Map(cues.filter((c) => c.key).map((c) => [c.key!, c]));
  const keys = CUE_KEYS.slice(shift ? 10 : 0, shift ? 20 : 10);
  const s = q.trim().toLowerCase();
  const shown = cues.filter((c) => !s || c.name.toLowerCase().includes(s));

  const big = "flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold [&>svg]:h-4 [&>svg]:w-4";
  return (
    <div className="pb-4">
      <GenreCuePresets />
      {activeCue && (
        <Section title="Now playing" icon={<Play />}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium text-zinc-100">{activeCue.name}</span>
            <span className="shrink-0 font-mono tabular-nums text-brand-200">
              {formatRuntime(Math.max(0, Math.floor((now - activeSince) / 1000)))}{activeCue.hold ? ` / ${formatRuntime(activeCue.hold)}` : " elapsed"}
            </span>
          </div>
          {activeCue.hold ? (
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.08]">
              <div className="h-full rounded-full bg-brand-400" style={{ width: `${Math.min(100, ((now - activeSince) / 1000 / activeCue.hold) * 100)}%` }} />
            </div>
          ) : null}
        </Section>
      )}
      <div className="mx-2 mt-2 flex gap-1.5">
        <button type="button" onClick={() => cueGo(-1)} className={cx(big, "max-w-14 bg-white/[0.06] text-zinc-200 hover:bg-white/[0.1]")} title="Back (←)">
          <ChevronsLeft />
        </button>
        <button type="button" onClick={() => cueGo(1)} className={cx(big, "bg-emerald-500 text-zinc-950 hover:bg-emerald-400")} title="GO: next cue (Space)">
          <Play fill="currentColor" />
          GO
        </button>
        <button type="button" onClick={() => recordCue()} className={cx(big, "bg-white/[0.06] text-red-300 hover:bg-white/[0.1]")} title="Store the current look as a new cue (R)">
          <Circle fill="currentColor" />
          New cue
        </button>
        <button
          type="button"
          onClick={() => useStage.getState().setFx({ blackout: !blackout })}
          className={cx(big, "max-w-16", blackout ? "bg-red-500 text-white" : "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.1]")}
          title="Blackout (B)"
        >
          <Power />
          BO
        </button>
      </div>

      <Section
        title="Keys"
        right={
          <div className="flex rounded-md bg-white/[0.05] p-0.5 text-[11px] font-semibold">
            {["1 … 0", "⇧1 … ⇧0"].map((l, i) => (
              <button key={l} type="button" onClick={() => setShift(!!i)} className={cx("rounded px-2 py-0.5", shift === !!i ? "bg-white/[0.14] text-white" : "text-zinc-400")}>
                {l}
              </button>
            ))}
          </div>
        }
      >
        <p className="text-[11.5px] leading-4 text-zinc-500">Drag a cue from the library onto a key. Tap a key to play it, hold it to flash.</p>
        <div className="grid grid-cols-5 gap-1.5">
          {keys.map((k) => {
            const c = byKey.get(k);
            return <KeySlot key={k} k={k} cue={c} active={!!c && c.id === active} />;
          })}
        </div>
      </Section>

      <Section title={`Cue library · ${cues.length}`} icon={<Library />}>
        <label className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 text-zinc-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cues" className="w-full bg-transparent text-[12.5px] text-zinc-100 outline-none placeholder:text-zinc-600" />
        </label>
        {shown.map((c) => (
          <div
            key={c.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(CUE_MIME, c.id);
              e.dataTransfer.effectAllowed = "move";
            }}
            className="cursor-grab active:cursor-grabbing"
          >
            <CueCard cue={c} index={cues.indexOf(c)} />
          </div>
        ))}
        {!cues.length && <p className="text-[12px] text-zinc-500">No cues yet. Set the lights, then press New cue.</p>}
      </Section>

      <CueListEditor />
    </div>
  );
}

function formatRuntime(seconds: number): string {
  const value = Math.floor(seconds);
  return `${Math.floor(value / 60).toString().padStart(2, "0")}:${(value % 60).toString().padStart(2, "0")}`;
}
