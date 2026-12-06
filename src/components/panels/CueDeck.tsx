"use client";

import { Eye, GripVertical, Library, Plus, Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { addPatternCue, CUE_MIME, keyLabel, LOOK_MIME, previewLook, rigPalette } from "@/lib/cues";
import { GENRES, lookList, PATTERN_TAGS, type PatternTag } from "@/lib/presets/showCues";
import { useStage } from "@/store/useStage";
import { cx, Section } from "../ui";
import { CueCard, CueListEditor } from "./CuePanel";

type Filter = "style" | PatternTag;

/** Ready-made looks: drag one onto a key above the stage, or press + for the next free key. */
function Looks() {
  const genre = useStage((s) => s.genre);
  // the card colours follow the rig: recomputed only when the light colours change
  const colorKey = useStage((s) => s.objects.map((o) => (o.light ? o.light.color : "")).join(""));
  const looks = useMemo(() => lookList(rigPalette(useStage.getState().objects)), [colorKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const style = GENRES.find((g) => g.id === genre);
  const [filter, setFilter] = useState<Filter>(style ? "style" : "Intro");
  const [msg, setMsg] = useState("");
  const shown =
    filter === "style" ? (style?.show ?? []).map((id) => looks.find((l) => l.id === id)).filter((l) => !!l) : looks.filter((l) => l.tag === filter);
  const fail = (name: string) => setMsg(`${name} needs gear this stage does not have.`);

  return (
    <Section title="Looks" icon={<Sparkles />}>
      <p className="text-[11.5px] leading-4 text-zinc-500">Drag a look onto a cue pad. Click to preview it, + puts it on the next free key.</p>
      <div className="flex flex-wrap gap-1">
        {(["style", ...PATTERN_TAGS] as Filter[]).map((f) =>
          f === "style" && !style ? null : (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cx(
                "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                filter === f ? "bg-brand-400 text-zinc-950" : "bg-white/[0.05] text-zinc-400 hover:bg-white/[0.1] hover:text-white",
              )}
            >
              {f === "style" ? style!.name : f}
            </button>
          ),
        )}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {shown.map((l) => (
          <div
            key={l.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(LOOK_MIME, l.id);
              e.dataTransfer.effectAllowed = "copyMove";
            }}
            onClick={() => (previewLook(l.id) ? setMsg(`Previewing ${l.name} (not saved)`) : fail(l.name))}
            title="Drag onto a key · click to preview (not saved)"
            className="group flex h-11 cursor-grab items-center overflow-hidden rounded-lg border border-white/[0.07] active:cursor-grabbing"
            style={{ background: `linear-gradient(120deg, ${l.color}40, ${l.color}0a 75%)` }}
          >
            <span className="flex h-full min-w-0 flex-1 items-center gap-1 pl-1.5">
              <GripVertical className="h-3.5 w-3.5 shrink-0 text-white/30" />
              <span className="min-w-0 truncate text-[11.5px] font-semibold text-zinc-100">{l.name}</span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const c = addPatternCue(l.id);
                if (c) setMsg(`${c.name} on key ${keyLabel(c.key)}`);
                else fail(l.name);
              }}
              title="Put on the next free key"
              className="flex h-full w-8 shrink-0 items-center justify-center text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
      {msg && (
        <p className="flex items-center gap-1 text-[11px] text-brand-200">
          <Eye className="h-3 w-3" />
          {msg}
        </p>
      )}
    </Section>
  );
}

/** Light show → Looks tab: ready-made looks, your saved cues, and the GO order. */
export default function CueDeck() {
  const cues = useStage((s) => s.cues);
  const [q, setQ] = useState("");
  const s = q.trim().toLowerCase();
  const shown = cues.filter((c) => !s || c.name.toLowerCase().includes(s));
  const offKey = cues.filter((c) => !c.key).length;

  return (
    <div className="pb-4">
      <Looks />
      <Section title={`Your cues · ${cues.length}`} icon={<Library />}>
        <p className="text-[11.5px] leading-4 text-zinc-500">
          Drag a cue onto a key to play it from the keyboard.{offKey > 0 && ` ${offKey} are not on a key yet.`}
        </p>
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
        {!cues.length && <p className="text-[12px] text-zinc-500">No cues yet. Drop a look on a key, or set the lights and press Store.</p>}
      </Section>
      <CueListEditor />
    </div>
  );
}
