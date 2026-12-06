"use client";

import { askConfirm } from "@/lib/confirm";
import { ArrowUpRight, Disc3, Guitar, Plus, RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { GENRES } from "@/lib/presets/showCues";
import { type Act, ACT_LABELS, actMax, PRESET_CATEGORIES, PRESETS, type Preset, type PresetCategory } from "@/lib/presets";
import { listPresetOverrides, resetPresetOverride } from "@/lib/presets/overrides";
import { tr, useT } from "@/lib/i18n";
import { cx } from "../ui";

function StageCard({ p, edited, chosen, onPick, onReset }: { p: Preset; edited: boolean; chosen: boolean; onPick: () => void; onReset: () => void }) {
  const t = useT();
  const cat = t(PRESET_CATEGORIES.find((c) => c.id === p.category)?.label ?? "");
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onPick}
        className={cx(
          "relative flex w-full flex-col overflow-hidden rounded-2xl border bg-[#141519] p-3 pt-3.5 text-left transition-[border-color,transform] duration-200 hover:bg-[#111115]",
          chosen ? "border-brand-400" : "border-white/[0.07] hover:border-white/[0.18]",
        )}
      >
        <span className="absolute inset-x-0 top-0 flex h-1">
          {p.colors.map((c, i) => (
            <span key={i} className="flex-1" style={{ background: c }} />
          ))}
        </span>
        <span className="relative flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
          {cat}
          {edited && <span className="rounded bg-brand-400/15 px-1.5 py-0.5 text-[9px] tracking-[0.12em] text-brand-300">{t("edited")}</span>}
        </span>
        <span className="relative mt-1.5 flex items-start justify-between gap-3">
          <span className="text-[14px] font-semibold leading-snug tracking-tight text-white">{t(p.name)}</span>
          <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-zinc-600 transition-colors group-hover:text-white" />
        </span>
        <span className="relative mt-0.5 text-[12px] text-zinc-400">{t(p.tagline)}</span>
        <span className="relative mt-1.5 text-[10.5px] text-zinc-600">{ACT_LABELS[p.act.kind][p.act.size - 1]} · {GENRES.find((g) => g.id === p.genre)?.name}</span>
      </button>
      {edited && (
        <button
          type="button"
          onClick={onReset}
          title={t("Reset to the original")}
          className="absolute bottom-3 right-3 hidden items-center gap-1 rounded-md bg-black/80 px-2 py-1 text-[11px] text-zinc-400 hover:text-white group-hover:inline-flex"
        >
          <RotateCcw className="h-3 w-3" />
          {t("Reset")}
        </button>
      )}
    </li>
  );
}

/** Who plays: live band of 1…max, or a DJ set of 1…4. */
function ActPicker({ p, act, setAct }: { p: Preset; act: Act; setAct: (a: Act) => void }) {
  const t = useT();
  const max = actMax(p, act.kind);
  const kinds = [
    { id: "band" as const, label: "Live band", icon: <Guitar /> },
    { id: "dj" as const, label: "DJ set", icon: <Disc3 /> },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-xl border border-white/[0.1] p-0.5">
        {kinds.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => setAct({ kind: k.id, size: k.id === act.kind ? act.size : k.id === "dj" ? 1 : Math.min(4, actMax(p, "band")) })}
            className={cx("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold [&>svg]:h-4 [&>svg]:w-4", act.kind === k.id ? "bg-white text-zinc-950" : "text-zinc-400 hover:text-white")}
          >
            {k.icon}
            {t(k.label)}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setAct({ ...act, size: n })}
            title={t(ACT_LABELS[act.kind][n - 1])}
            className={cx("h-8 w-8 rounded-lg text-[13px] font-bold", act.size === n ? "bg-brand-400 text-zinc-950" : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]")}
          >
            {n}
          </button>
        ))}
      </div>
      <span className="text-[12.5px] text-zinc-400">{t(ACT_LABELS[act.kind][Math.min(act.size, max) - 1])}</span>
    </div>
  );
}

/**
 * Step 1: choose a stage. A searchable list of ready-made venues (rig, effects and cues), then who
 * plays. Lives in the step panel next to the stage view.
 */
export default function StagePicker({ onPick, onBlank }: { onPick: (p: Preset, act: Act) => void; onBlank: () => void }) {
  const t = useT();
  const [edited, setEdited] = useState(() => new Set(Object.keys(listPresetOverrides())));
  const [cat, setCat] = useState<PresetCategory | "all">("all");
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<Preset | null>(null);
  const [act, setAct] = useState<Act>({ kind: "band", size: 4 });
  const choose = (p: Preset) => {
    setChosen(p);
    setAct(p.act);
  };

  const s = q.trim().toLowerCase();
  const list = PRESETS.filter(
    (p) => (cat === "all" || p.category === cat) && (!s || `${p.name} ${p.tagline} ${p.description}`.toLowerCase().includes(s)),
  );
  const reset = async (p: Preset) => {
    const yes = await askConfirm({
      title: tr("Reset “{name}”?", { name: tr(p.name) }),
      body: tr("The stage goes back to the original. Your saved changes to this stage will be lost."),
      ok: tr("Reset"),
      danger: true,
    });
    if (!yes) return;
    resetPresetOverride(p.id);
    setEdited(new Set(Object.keys(listPresetOverrides())));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 px-3 pb-2">
        <label className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-black/20 px-3 py-2 focus-within:border-brand-400/60">
          <Search className="h-4 w-4 text-zinc-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search stages")} className="w-full bg-transparent text-[13px] text-zinc-100 outline-none placeholder:text-zinc-600" />
        </label>
        <div className="flex flex-wrap gap-1">
          {[{ id: "all" as const, label: "All" }, ...PRESET_CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={cx(
                "rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors",
                cat === c.id ? "bg-white text-zinc-950" : "bg-white/[0.05] text-zinc-400 hover:bg-white/[0.1] hover:text-white",
              )}
            >
              {t(c.label)}
            </button>
          ))}
        </div>
      </div>
      <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-3">
        <li>
          <button
            type="button"
            onClick={onBlank}
            className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-white/[0.14] p-3 text-left text-zinc-300 transition-colors hover:border-brand-400/50 hover:text-white"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.12]">
              <Plus className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-[13.5px] font-semibold">{t("Blank stage")}</span>
              <span className="block text-[11.5px] text-zinc-500">{t("Build your own rig from scratch")}</span>
            </span>
          </button>
        </li>
        {list.map((p) => (
          <StageCard key={p.id} p={p} edited={edited.has(p.id)} chosen={chosen?.id === p.id} onPick={() => choose(p)} onReset={() => reset(p)} />
        ))}
        {!list.length && <li className="py-8 text-center text-sm text-zinc-500">{t("No stage matches “{q}”.", { q })}</li>}
      </ul>
      {chosen && (
        <div className="space-y-2.5 border-t border-white/[0.08] bg-black/20 p-3">
          <div>
            <div className="text-[14px] font-semibold text-white">{t(chosen.name)}</div>
            <div className="text-[11.5px] text-zinc-500">{t(chosen.tagline)} · {t("30 cues")}</div>
          </div>
          <ActPicker p={chosen} act={act} setAct={setAct} />
          <button type="button" onClick={() => onPick(chosen, act)} className="w-full rounded-xl bg-brand-400 py-2.5 text-[14px] font-bold text-zinc-950 hover:bg-brand-300">
            {t("Open this stage")}
          </button>
        </div>
      )}
    </div>
  );
}
