"use client";

import { Eraser, Layers } from "lucide-react";
import { useState } from "react";
import { tr, useT } from "@/lib/i18n";
import { clearLayer, LIGHT_PRESETS, type LightPreset, PRESET_LAYERS, type PresetLayer } from "@/lib/lightPresets";
import type { LayerSlot } from "@/lib/types";
import { useStage } from "@/store/useStage";
import PresetChip from "../presets/PresetChip";
import { applyLightPreset } from "../presets/applyLightPreset";
import { Btn, cx, Section } from "../ui";

/** Fixture preset library: drag a preset onto a light, or click it to apply it to the selected lights. */
export default function PresetPanel() {
  const t = useT();
  const [layer, setLayer] = useState<PresetLayer>("move");
  const objects = useStage((s) => s.objects);
  const selected = useStage((s) => s.selected);
  const lights = objects.filter((o) => o.light && selected.includes(o.id));
  const groups = [...new Set(objects.filter((o) => o.light).map((o) => o.light!.group))].sort();
  const [msg, setMsg] = useState<string | null>(null);

  const apply = (p: LightPreset) => {
    // nothing picked: the preset goes on every light (the usual first try)
    if (!lights.length) useStage.getState().selectGroup("all");
    const n = applyLightPreset(p.id, null);
    setMsg(n ? tr("{name} → {n} lights", { name: tr(p.name), n }) : tr("Select lights first, or drag the preset onto a light"));
  };
  const clear = (slot: LayerSlot | "all") => {
    if (!lights.length) return;
    useStage.getState().mapLights(
      lights.map((o) => o.id),
      (l) => clearLayer(l, slot),
    );
  };
  const used = (slot: LayerSlot) => lights.some((o) => o.light!.layers?.[slot]);
  const info = PRESET_LAYERS.find((l) => l.id === layer)!;

  return (
    <div className="pb-4">
      <div className="mx-2 mt-2 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
        <div className="flex items-center gap-2 text-[12.5px] font-semibold text-white">
          <Layers className="h-4 w-4 text-brand-300" />
          {lights.length ? t("{n} lights selected", { n: lights.length }) : t("No light selected")}
        </div>
        <ol className="mt-1.5 space-y-0.5 text-[11.5px] leading-4 text-zinc-400">
          <li>
            <b className="text-zinc-200">1.</b> {t("Pick the lights:")}
          </li>
        </ol>
        <div className="mt-1 flex flex-wrap gap-1">
          {["all", ...groups].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => useStage.getState().selectGroup(g)}
              className="h-8 min-w-8 rounded-lg bg-white/[0.06] px-2 text-[12px] font-bold text-zinc-200 hover:bg-brand-400 hover:text-zinc-950"
            >
              {g === "all" ? t("All") : g}
            </button>
          ))}
        </div>
        <ol className="mt-1.5 space-y-0.5 text-[11.5px] leading-4 text-zinc-400">
          <li>
            <b className="text-zinc-200">2.</b> {t("Tap a preset below: it runs on them at once.")}
          </li>
          <li>
            <b className="text-zinc-200">3.</b> {t("Add one from each tab (position, dimmer, colour): they stack. Press REC to keep the look as a cue.")}
          </li>
        </ol>
        {lights.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {(["move", "dim", "color"] as const).map((slot) => (
              <Btn key={slot} size="sm" disabled={!used(slot)} onClick={() => clear(slot)} title={`Remove the ${slot} layer from the selection`}>
                <Eraser />
                {t(slot === "move" ? "Position" : slot === "dim" ? "Dimmer" : "Color")}
              </Btn>
            ))}
            <Btn size="sm" variant="danger" disabled={!(["move", "dim", "color"] as const).some(used)} onClick={() => clear("all")}>
              {t("Clear all")}
            </Btn>
          </div>
        )}
        {msg && <div className="mt-2 text-[11px] text-brand-200">{msg}</div>}
      </div>

      <div className="mx-2 mt-3 flex flex-wrap gap-1">
        {PRESET_LAYERS.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setLayer(l.id)}
            className={cx(
              "rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors",
              layer === l.id ? "bg-white/[0.1] text-white" : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200",
            )}
          >
            {t(l.label)}
          </button>
        ))}
      </div>

      <Section title={t(info.label)} collapsible={false}>
        <p className="-mt-1 text-[11px] text-zinc-500">{t(info.hint)}</p>
        <div className="grid grid-cols-2 gap-1.5">
          {LIGHT_PRESETS.filter((p) => p.layer === layer).map((p) => (
            <PresetChip key={p.id} p={p} onApply={apply} compact={layer === "colour"} />
          ))}
        </div>
      </Section>
    </div>
  );
}
