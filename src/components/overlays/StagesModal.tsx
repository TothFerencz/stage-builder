"use client";

import { ArrowUpRight, Plus, RotateCcw, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { PRESET_CATEGORIES, PRESETS, type Preset, type PresetCategory } from "@/lib/presets";
import { listPresetOverrides, resetPresetOverride } from "@/lib/presets/overrides";
import { cx } from "../ui";

function StageCard({ p, edited, onPick, onReset }: { p: Preset; edited: boolean; onPick: () => void; onReset: () => void }) {
  const cat = PRESET_CATEGORIES.find((c) => c.id === p.category)?.label;
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onPick}
        className="relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0c0c0f] p-4 text-left transition-[border-color,transform] duration-200 hover:border-white/[0.18] hover:bg-[#111115]"
      >
        <span className="relative flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
          {cat}
          {edited && <span className="rounded bg-brand-400/15 px-1.5 py-0.5 text-[9px] tracking-[0.12em] text-brand-300">edited</span>}
        </span>
        <span className="relative mt-1.5 flex items-start justify-between gap-3">
          <span className="text-[15px] font-semibold leading-snug tracking-tight text-white">{p.name}</span>
          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-zinc-600 transition-colors group-hover:text-white" />
        </span>
        <span className="relative mt-0.5 text-[12px] text-zinc-400">{p.tagline}</span>
        <span className="relative mt-2 line-clamp-2 text-[12px] leading-5 text-zinc-500">{p.description}</span>
        {p.inspiredBy && <span className="relative mt-auto truncate pt-4 text-[10.5px] text-zinc-600">{p.inspiredBy}</span>}
      </button>
      {edited && (
        <button
          type="button"
          onClick={onReset}
          title="Reset to the original"
          className="absolute bottom-3 right-3 hidden items-center gap-1 rounded-md bg-black/80 px-2 py-1 text-[11px] text-zinc-400 hover:text-white group-hover:inline-flex"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      )}
    </li>
  );
}

/** Stage picker modal: a searchable grid of ready-made venues (complete rig, effects and cues). */
export default function StagesModal({ onPick, onBlank, onClose }: { onPick: (p: Preset) => void; onBlank: () => void; onClose: () => void }) {
  const [edited, setEdited] = useState(() => new Set(Object.keys(listPresetOverrides())));
  const [cat, setCat] = useState<PresetCategory | "all">("all");
  const [q, setQ] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const s = q.trim().toLowerCase();
  const list = PRESETS.filter(
    (p) => (cat === "all" || p.category === cat) && (!s || `${p.name} ${p.tagline} ${p.description} ${p.inspiredBy ?? ""}`.toLowerCase().includes(s)),
  );
  const reset = (p: Preset) => {
    if (!window.confirm(`Reset “${p.name}” to the original? Your saved changes to this stage will be lost.`)) return;
    resetPresetOverride(p.id);
    setEdited(new Set(Object.keys(listPresetOverrides())));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 backdrop-blur-sm sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Choose a stage"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full max-h-[880px] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#08080a] shadow-2xl"
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold tracking-tight text-white">Choose a stage</h2>
            <p className="text-[12.5px] text-zinc-500">{PRESETS.length} ready-made venues, each with a complete rig, LED content, effect machines and cues.</p>
          </div>
          <label className="flex w-full items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 focus-within:border-brand-400/60 sm:w-64">
            <Search className="h-4 w-4 text-zinc-500" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search stages" className="w-full bg-transparent text-sm text-zinc-100 outline-none placeholder:text-zinc-600" />
          </label>
          <button type="button" onClick={onClose} title="Close (Esc)" className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-5 pt-4">
          {[{ id: "all" as const, label: "All" }, ...PRESET_CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={cx(
                "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
                cat === c.id ? "border-white/20 bg-white text-zinc-950" : "border-white/[0.08] text-zinc-400 hover:border-white/20 hover:text-white",
              )}
            >
              {c.label}
              <span className={cx("ml-1.5 text-[10.5px]", cat === c.id ? "text-zinc-500" : "text-zinc-600")}>
                {c.id === "all" ? PRESETS.length : PRESETS.filter((p) => p.category === c.id).length}
              </span>
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
        <ul className="grid auto-rows-fr gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <li>
            <button
              type="button"
              onClick={onBlank}
              className="flex h-full min-h-[190px] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/[0.12] p-4 text-center text-zinc-400 transition-colors hover:border-brand-400/50 hover:text-white"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1]">
                <Plus className="h-4 w-4" />
              </span>
              <span className="text-[14px] font-semibold">Blank stage</span>
              <span className="text-[11.5px] text-zinc-500">Build your own rig from scratch</span>
            </button>
          </li>
          {list.map((p) => (
            <StageCard key={p.id} p={p} edited={edited.has(p.id)} onPick={() => onPick(p)} onReset={() => reset(p)} />
          ))}
          {!list.length && <li className="col-span-full py-10 text-center text-sm text-zinc-500">No stage matches “{q}”.</li>}
        </ul>
        </div>
      </div>
    </div>
  );
}
