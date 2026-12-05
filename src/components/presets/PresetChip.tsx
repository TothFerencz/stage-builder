"use client";

import { useT } from "@/lib/i18n";
import { type LightPreset, PRESET_DND_MIME } from "@/lib/lightPresets";

/** Draggable preset card: drag onto a light in the stage view, or click to apply to the selection. */
export default function PresetChip({ p, onApply, compact = false }: { p: LightPreset; onApply?: (p: LightPreset) => void; compact?: boolean }) {
  const t = useT();
  // only colour presets show their colours; everything else is plain text
  const colors = p.layer === "colour" || p.layer === "color" ? p.swatch.slice(0, 4) : [];
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(PRESET_DND_MIME, p.id);
        e.dataTransfer.effectAllowed = "copy";
      }}
      onClick={() => onApply?.(p)}
      title={`${t(p.name)} – ${t(p.hint)}. ${t("Drag onto a light, or click to apply to the selection.")}`}
      className="group flex min-w-0 items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.025] px-2 py-1.5 text-left transition-colors hover:border-white/[0.14] hover:bg-white/[0.05] active:cursor-grabbing"
    >
      {colors.length > 0 && (
        <span className="flex shrink-0 -space-x-1">
          {colors.map((c, i) => (
            <span key={i} className="h-3 w-3 rounded-full ring-1 ring-black/60" style={{ background: c }} />
          ))}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-medium text-zinc-200 group-hover:text-white">{t(p.name)}</span>
        {!compact && <span className="block truncate text-[10.5px] text-zinc-500">{t(p.hint)}</span>}
      </span>
    </button>
  );
}
