"use client";

import { LayoutTemplate, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import { engine } from "@/lib/engine";
import { PRESETS } from "@/lib/presets";
import { listPresetOverrides, resetPresetOverride, resolvePreset } from "@/lib/presets/overrides";
import { useStage } from "@/store/useStage";

export default function PresetGallery({
  onClose,
  notify,
}: {
  onClose: () => void;
  notify: (m: string) => void;
}) {
  const [edited, setEdited] = useState(() => new Set(Object.keys(listPresetOverrides())));

  const load = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)!;
    const r = resolvePreset(p);
    engine.particles.clear();
    useStage.getState().loadProject(r);
    setTimeout(() => rendererRef.current?.fitAll(), 60);
    notify(
      `${r.name} loaded${edited.has(id) ? " (your version)" : ""} · ${r.cues?.length ?? 0} cues on keys · tap T for tempo`,
    );
    onClose();
  };

  const reset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)!;
    if (!window.confirm(`Reset “${p.name}” to the original? Your saved changes to this preset will be lost.`)) return;
    resetPresetOverride(id);
    setEdited(new Set(Object.keys(listPresetOverrides())));
    notify(`${p.name} reset to the original`);
  };

  return (
    <div
      className="sb-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      onMouseDown={onClose}
    >
      <div
        className="sb-modal flex max-h-full w-full max-w-5xl flex-col overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="overflow-y-auto p-4 sm:p-7">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-300">
                <LayoutTemplate className="h-3.5 w-3.5" />
                Preset gallery
              </div>
              <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Pick a ready-made stage
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Every preset comes with lights, effect machines, a DMX patch and
                cues stored on keys.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PRESETS.map((p) => (
              <div key={p.id} className="relative">
                <button
                  type="button"
                  onClick={() => load(p.id)}
                  className="group w-full overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02] text-left transition-all duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.04] hover:shadow-[0_20px_50px_-20px_rgba(168,85,247,0.55)]"
                >
                  <div
                    className={`relative h-28 overflow-hidden bg-gradient-to-br ${p.gradient} transition-[filter] duration-300 group-hover:brightness-110`}
                  >
                    <PresetArt id={p.id} />
                    {edited.has(p.id) && (
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-300">
                        Edited
                      </span>
                    )}
                  </div>
                  <div className="p-3.5">
                    <div className="text-[15px] font-semibold text-white">
                      {p.name}
                    </div>
                    <div className="mb-1.5 text-[11px] font-medium text-cyan-300/80">
                      {p.tagline}
                    </div>
                    <div className="text-xs leading-5 text-zinc-400">
                      {p.description}
                    </div>
                  </div>
                </button>
                {edited.has(p.id) && (
                  <button
                    type="button"
                    title="Reset to the original preset"
                    onClick={() => reset(p.id)}
                    className="absolute right-2.5 top-2.5 rounded-lg bg-black/60 p-1.5 text-zinc-300 hover:bg-black/80 hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Stylized stage illustration for the cards. */
function PresetArt({ id }: { id: string }) {
  const beams =
    id === "theatre" ? 4 : id === "club" ? 6 : id === "rock" ? 8 : 10;
  return (
    <svg
      viewBox="0 0 300 112"
      className="absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`b-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="300" height="112" fill="#000" opacity="0.45" />
      {Array.from({ length: beams }, (_, i) => {
        const x = 40 + (220 / (beams - 1)) * i;
        const lean = (i - (beams - 1) / 2) * 6;
        return (
          <polygon
            key={i}
            points={`${x - 1.5},14 ${x + 1.5},14 ${x + lean + 14},112 ${x + lean - 14},112`}
            fill={`url(#b-${id})`}
            opacity="0.55"
            style={{ mixBlendMode: "screen" }}
          />
        );
      })}
      <rect x="30" y="10" width="240" height="5" fill="#d4d4d8" opacity="0.8" />
      {id !== "theatre" && (
        <rect
          x="95"
          y="34"
          width="110"
          height="46"
          rx="2"
          fill="#000"
          opacity="0.35"
        />
      )}
      <rect
        x={id === "club" ? 80 : 20}
        y="84"
        width={id === "club" ? 140 : 260}
        height="28"
        fill="#000"
        opacity="0.7"
      />
      {id === "arena" && (
        <rect x="140" y="96" width="20" height="16" fill="#000" opacity="0.7" />
      )}
    </svg>
  );
}
