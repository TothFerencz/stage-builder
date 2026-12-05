"use client";

import { Boxes, GripVertical, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import { CATALOG, CATEGORIES, type Category, type CatalogItem } from "@/lib/catalog";
import { useT } from "@/lib/i18n";
import { type Kit, KITS } from "@/lib/kits";
import { useStage } from "@/store/useStage";
import { ITEM_ICONS } from "../icons";
import { cx } from "../ui";
import { KIT_DND_MIME, STORE_DND_MIME } from "./dnd";

/** Scenery is not part of a real stage: it is not offered. */
const SHOWN = CATEGORIES.filter((c) => c.id !== "decor");
const CATEGORY_COLOR = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.color])) as Record<Category, string>;
const KIT_COLOR = "#f2b13d";

const dims = (c: CatalogItem) => `${c.defaults.w} × ${c.defaults.d} × ${c.defaults.h} m`;

/** Places a kit at a floor point (the view center when none is given). */
export function placeKit(kit: Kit, clientX?: number, clientY?: number) {
  const r = rendererRef.current;
  if (!r) return;
  const p = r.floorPoint(clientX, clientY);
  const s = useStage.getState();
  s.addObjects(kit.build(p.x, p.y, s.objects));
}

/** Number of placed objects per type; recomputed only when the object list changes. */
function usePlacedCounts() {
  const objects = useStage((s) => s.objects);
  return useMemo(() => {
    const m: Partial<Record<string, number>> = {};
    for (const o of objects) m[o.type] = (m[o.type] ?? 0) + 1;
    return m;
  }, [objects]);
}

function Card({
  label,
  hint,
  size,
  color,
  icon,
  count,
  mime,
  payload,
  onAdd,
  onDragState,
}: {
  label: string;
  hint: string;
  size: string;
  color: string;
  icon: CatalogItem["type"];
  count?: number;
  mime: string;
  payload: string;
  onAdd: () => void;
  onDragState: (dragging: boolean) => void;
}) {
  const t = useT();
  const Icon = ITEM_ICONS[icon];
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(mime, payload);
        e.dataTransfer.effectAllowed = "copy";
        // changing the drag source's styles inside dragstart cancels the drag in Chrome: defer it
        setTimeout(() => onDragState(true), 0);
      }}
      onDragEnd={() => onDragState(false)}
      onClick={onAdd}
      title={t("Drag onto the stage, or click to add it to the middle of the view")}
      className="group relative flex cursor-grab items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.04] p-2 text-left transition-colors hover:border-white/25 hover:bg-white/[0.08] active:cursor-grabbing"
    >
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
        style={{ background: `${color}22`, boxShadow: `inset 0 0 0 1px ${color}40` }}
      >
        <Icon className="h-5 w-5" style={{ color }} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-zinc-100 group-hover:text-white">{t(label)}</span>
        <span className="block truncate text-[11px] text-zinc-400">{t(hint)}</span>
        <span className="block font-mono text-[10px] text-zinc-500">{size}</span>
      </span>
      {!!count && <span className="rounded-md bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">×{count}</span>}
      <GripVertical className="h-4 w-4 shrink-0 text-white/20 group-hover:text-white/50" />
    </button>
  );
}

/**
 * The gear library: kits (structure + gear in one) and single items. Docked to the left in the
 * Build mode on wide screens, a drawer over the stage on small ones. Drag onto the stage or click.
 */
export default function StoreDrawer({ open, docked, onClose }: { open: boolean; docked: boolean; onClose: () => void }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "kits" | "all">("all");
  const [dragging, setDragging] = useState(false);
  const counts = usePlacedCounts();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && !docked) searchRef.current?.focus({ preventScroll: true });
  }, [open, docked]);

  const q = query.trim().toLowerCase();
  const match = (label: string, hint: string) => !q || [label, hint, t(label), t(hint)].some((s) => s.toLowerCase().includes(q));
  const kits = category === "all" || category === "kits" ? KITS.filter((k) => match(k.label, k.hint)) : [];
  const items = CATALOG.filter((c) => c.category !== "decor" && (category === "all" || c.category === category) && match(c.label, c.hint));
  const sections = SHOWN.map((cat) => ({ cat, items: items.filter((i) => i.category === cat.id) })).filter((s) => s.items.length);

  return (
    <aside
      aria-hidden={!open}
      className={cx(
        "flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1b1c20]",
        docked
          ? "w-[300px] shrink-0"
          : cx(
              "absolute bottom-3 left-3 top-3 z-20 w-[min(330px,calc(100%-1.5rem))] shadow-2xl shadow-black/60 transition-all duration-200",
              open ? "translate-x-0 opacity-100" : "pointer-events-none -translate-x-[110%] opacity-0",
            ),
        // while an item is being dragged, let the drop reach the stage underneath
        dragging && !docked && "pointer-events-none opacity-30",
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 pb-1 pt-3">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
          <Boxes className="h-4 w-4 text-brand-300" />
          {t("Add to the stage")}
        </div>
        <button type="button" onClick={onClose} title={t("Close (A)")} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="px-3.5 pb-2 text-[11.5px] leading-4 text-zinc-400">{t("Drag onto the stage, or click to add it to the middle of the view.")}</p>

      <div className="px-3">
        <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/25 px-2.5 py-1.5 focus-within:border-brand-400/50">
          <Search className="h-3.5 w-3.5 text-zinc-400" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && e.currentTarget.blur()}
            placeholder={t("Search…")}
            className="w-full bg-transparent text-[12.5px] text-zinc-100 outline-none placeholder:text-zinc-500"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1 pb-2">
          {[{ id: "all" as const, label: "All", color: "#ffffff" }, { id: "kits" as const, label: "Kits", color: KIT_COLOR }, ...SHOWN].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={cx(
                "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                category === c.id ? "border-white/25 bg-white/[0.12] text-white" : "border-white/[0.08] text-zinc-300 hover:text-white",
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.color }} />
              {t(c.label)}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {kits.length === 0 && sections.length === 0 && <div className="py-10 text-center text-xs text-zinc-400">{t("Nothing found.")}</div>}
        {kits.length > 0 && (
          <section className="mb-3">
            <h3 className="mb-1 flex items-center gap-2 px-0.5 pt-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-brand-300">
              {t("Kits · structure + gear together")}
              <span className="h-px flex-1 bg-white/[0.08]" />
            </h3>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
              {kits.map((k) => (
                <Card
                  key={k.id}
                  label={k.label}
                  hint={k.hint}
                  size={k.size}
                  color={KIT_COLOR}
                  icon={k.icon}
                  mime={KIT_DND_MIME}
                  payload={k.id}
                  onAdd={() => placeKit(k)}
                  onDragState={setDragging}
                />
              ))}
            </div>
          </section>
        )}
        {sections.map(({ cat, items }) => (
          <section key={cat.id} className="mb-3">
            <h3 className="mb-1 flex items-center gap-2 px-0.5 pt-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: cat.color }} />
              {t(cat.label)}
              <span className="h-px flex-1 bg-white/[0.08]" />
            </h3>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
              {items.map((item) => (
                <Card
                  key={item.type}
                  label={item.label}
                  hint={item.hint}
                  size={dims(item)}
                  color={CATEGORY_COLOR[item.category]}
                  icon={item.type}
                  count={counts[item.type] ?? 0}
                  mime={STORE_DND_MIME}
                  payload={item.type}
                  onAdd={() => rendererRef.current?.addAtCenter(item.type)}
                  onDragState={setDragging}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </aside>
  );
}
