"use client";

import { GripVertical, Search, Store, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import { CATALOG, CATEGORIES, type Category, type CatalogItem } from "@/lib/catalog";
import { useStage } from "@/store/useStage";
import { ITEM_ICONS } from "../icons";
import { cx } from "../ui";
import { STORE_DND_MIME } from "./dnd";

const CATEGORY_COLOR = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.color])) as Record<Category, string>;

const dims = (c: CatalogItem) => `${c.defaults.w} × ${c.defaults.d} × ${c.defaults.h} m`;

/** Number of placed objects per type; recomputed only when the object list changes. */
function usePlacedCounts() {
  const objects = useStage((s) => s.objects);
  return useMemo(() => {
    const m: Partial<Record<string, number>> = {};
    for (const o of objects) m[o.type] = (m[o.type] ?? 0) + 1;
    return m;
  }, [objects]);
}

function StoreCard({ item, count, onDragState }: { item: CatalogItem; count: number; onDragState: (dragging: boolean) => void }) {
  const Icon = ITEM_ICONS[item.type];
  const color = CATEGORY_COLOR[item.category];
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(STORE_DND_MIME, item.type);
        e.dataTransfer.effectAllowed = "copy";
        // changing the drag source's styles inside dragstart cancels the drag in Chrome: defer it
        setTimeout(() => onDragState(true), 0);
      }}
      onDragEnd={() => onDragState(false)}
      onClick={() => rendererRef.current?.addAtCenter(item.type)}
      title={`${item.label} – drag onto the stage or click to add it to the center`}
      className="group relative flex cursor-grab flex-col overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.025] text-left transition-all hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.05] active:cursor-grabbing"
    >
      <div
        className="relative flex h-[74px] items-center justify-center overflow-hidden"
        style={{ background: `radial-gradient(circle at 50% 120%, ${color}40, transparent 70%), linear-gradient(180deg, ${color}14, transparent)` }}
      >
        <Icon className="h-8 w-8 transition-transform duration-200 group-hover:scale-110" style={{ color, filter: `drop-shadow(0 0 10px ${color}88)` }} />
        <GripVertical className="absolute left-1.5 top-1.5 h-3.5 w-3.5 text-white/20 group-hover:text-white/50" />
        {count > 0 && (
          <span className="absolute right-1.5 top-1.5 rounded-md bg-black/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200">×{count}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-2.5 pb-2.5 pt-2">
        <span className="truncate text-[12.5px] font-semibold text-zinc-100 group-hover:text-white">{item.label}</span>
        <span className="line-clamp-2 text-[10.5px] leading-[14px] text-zinc-500">{item.hint}</span>
        <span className="mt-auto pt-1.5 font-mono text-[9.5px] text-zinc-600">{dims(item)}</span>
      </div>
    </button>
  );
}

/**
 * The gear store: a drawer over the stage with every placeable item.
 * Items are dragged from here onto the stage (or clicked to drop them in the center).
 */
export default function StoreDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "all">("all");
  const [dragging, setDragging] = useState(false);
  const counts = usePlacedCounts();
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) searchRef.current?.focus({ preventScroll: true });
  }, [open]);

  const q = query.trim().toLowerCase();
  const items = CATALOG.filter(
    (c) => (category === "all" || c.category === category) && (!q || c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q)),
  );
  const sections = CATEGORIES.map((cat) => ({ cat, items: items.filter((i) => i.category === cat.id) })).filter((s) => s.items.length);

  return (
    <aside
      aria-hidden={!open}
      className={cx(
        "absolute bottom-3 left-3 top-3 z-20 flex w-[min(352px,calc(100%-1.5rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b12]/92 shadow-2xl shadow-black/70 backdrop-blur-xl transition-all duration-200",
        open ? "translate-x-0 opacity-100" : "pointer-events-none -translate-x-[110%] opacity-0",
        // while an item is being dragged, let the drop reach the stage underneath
        dragging && "pointer-events-none opacity-30",
      )}
    >
      <div className="flex items-start justify-between gap-2 px-4 pb-2 pt-3.5">
        <div>
          <div className="flex items-center gap-2 text-[15px] font-semibold text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-500 to-cyan-400">
              <Store className="h-4 w-4 text-white" />
            </span>
            Store
          </div>
          <p className="mt-1 text-[11px] text-zinc-500">Drag gear onto the stage, or click to add it to the center.</p>
        </div>
        <button type="button" onClick={onClose} title="Close (A)" className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3">
        <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-black/30 px-2.5 py-1.5 focus-within:border-cyan-400/40">
          <Search className="h-3.5 w-3.5 text-zinc-500" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && (e.currentTarget.blur(), onClose())}
            placeholder="Search gear…"
            className="w-full bg-transparent text-xs text-zinc-200 outline-none placeholder:text-zinc-600"
          />
        </div>
        <div className="-mx-1 mt-2 flex gap-1 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[{ id: "all" as const, label: "All", color: "#ffffff" }, ...CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={cx(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                category === c.id ? "border-white/20 bg-white/[0.1] text-white" : "border-white/[0.06] text-zinc-400 hover:text-zinc-100",
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.color }} />
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {sections.length === 0 && <div className="py-10 text-center text-xs text-zinc-500">No gear matches “{query}”.</div>}
        {sections.map(({ cat, items }) => (
          <section key={cat.id} className="mb-3">
            <h3 className="mb-1.5 flex items-center gap-2 px-0.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: cat.color }} />
              {cat.label}
              <span className="h-px flex-1 bg-white/[0.06]" />
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {items.map((item) => (
                <StoreCard key={item.type} item={item} count={counts[item.type] ?? 0} onDragState={setDragging} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </aside>
  );
}
