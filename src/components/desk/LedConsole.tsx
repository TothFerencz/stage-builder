"use client";

import { useState } from "react";
import { LED_MODES } from "@/lib/constants";
import type { LedMode } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { applyLed } from "../panels/VideoPanel";
import { cx, SWATCHES } from "../ui";
import { Cmd, Pane, PoolTile, TouchFader, ValueBar } from "./parts";

/** A still thumbnail of a content mode in a colour (CSS only, nothing animates). */
function thumb(mode: LedMode, c: string): string {
  switch (mode) {
    case "off":
      return "#000";
    case "solid":
      return c;
    case "rainbow":
      return "linear-gradient(90deg,#ef4444,#f59e0b,#22c55e,#22d3ee,#6366f1,#e879f9)";
    case "pulse":
      return `radial-gradient(circle, ${c} 0%, ${c}55 45%, #000 75%)`;
    case "checker":
      return `repeating-conic-gradient(${c} 0 25%, #000 0 50%) 0 0 / 12px 12px`;
    case "wave":
      return `repeating-linear-gradient(100deg, ${c} 0 5px, #000 5px 12px)`;
    case "plasma":
      return `radial-gradient(circle at 30% 30%, ${c}, transparent 55%), radial-gradient(circle at 70% 70%, #e879f9, transparent 55%), #0b0b14`;
    case "tunnel":
      return `repeating-radial-gradient(circle, ${c} 0 2px, #000 2px 7px)`;
    case "scan":
      return `linear-gradient(90deg, #000 40%, ${c} 50%, #000 60%)`;
    case "bars":
      return `linear-gradient(to top, ${c} 0 60%, #000 60%) 0 0 / 7px 100%, #000`;
    case "beat":
      return `radial-gradient(circle, #fff 0 12%, ${c} 30%, #000 70%)`;
    case "stars":
      return `radial-gradient(${c} 1px, transparent 1.5px) 0 0 / 8px 8px, #000`;
    default:
      return c;
  }
}

/** One clip slot: thumbnail + name; the playing one has a green frame. */
function Clip({ mode, color, label, live, onClick }: { mode: LedMode; color: string; label: string; live: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${label}: play on this layer`}
      className={cx("relative h-[38px] w-[58px] shrink-0 overflow-hidden rounded border-2", live ? "border-emerald-400" : "border-transparent hover:border-white/30")}
      style={{ background: thumb(mode, color) }}
    >
      <span className="absolute inset-x-0 bottom-0 truncate bg-black/65 px-1 text-left text-[9px] font-semibold text-white">{label}</span>
    </button>
  );
}

/**
 * LED / video console as VJ software: every screen is a layer with a row of clips (the content
 * modes). Click a clip to play it on that layer, drag the layer's level, pick its colour on the
 * right. The top layer drives all screens at once.
 */
export default function LedConsole({ say }: { say: (m: string) => void }) {
  // walls as a stable string: the console does not re-render on light changes
  const wallKey = useStage((s) =>
    s.objects
      .filter((o) => o.led)
      .map((o) => `${o.id}\t${o.name}\t${o.led!.mode}\t${o.led!.color}\t${o.led!.brightness}`)
      .join("\n"),
  );
  const walls = wallKey ? wallKey.split("\n").map((l) => l.split("\t")) : [];
  const [layer, setLayer] = useState<string | null>(null);
  if (!walls.length) return <p className="self-center px-6 text-[12px] text-zinc-500">No LED walls on this stage. Add one in the Build step.</p>;

  const allIds = walls.map((w) => w[0]);
  const rows = [
    { id: "", name: "All screens", ids: allIds, mode: walls[0][2] as LedMode, color: walls[0][3], level: Number(walls[0][4]), same: walls.every((w) => w[2] === walls[0][2]) },
    ...walls.map((w) => ({ id: w[0], name: w[1], ids: [w[0]], mode: w[2] as LedMode, color: w[3], level: Number(w[4]), same: true })),
  ];
  const cur = rows.find((r) => r.id === (layer ?? "")) ?? rows[0];
  const master = Math.max(...walls.map((w) => Number(w[4])));

  return (
    <div className="flex h-full gap-1.5">
      <Pane title="Layers · clips" className="min-w-0 flex-1">
        <div className="flex flex-col gap-1">
          {rows.map((r) => (
            <div key={r.id} className={cx("flex items-center gap-1.5 rounded-md p-1", cur.id === r.id ? "bg-brand-400/[0.1] ring-1 ring-brand-400/60" : "bg-[#1b1d21]")}>
              <button type="button" onClick={() => setLayer(r.id || null)} className="flex w-[150px] shrink-0 items-center gap-1.5 text-left" title="Select this layer (colour on the right)">
                <span className="h-6 w-6 shrink-0 rounded border border-white/10" style={{ background: thumb(r.mode, r.color) }} />
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-semibold text-zinc-100">{r.name}</span>
                  <span className="block truncate text-[9.5px] text-zinc-500">{r.same ? LED_MODES.find((m) => m.id === r.mode)?.label : "mixed"}</span>
                </span>
              </button>
              <div className="w-[120px] shrink-0">
                <ValueBar
                  label="Level"
                  value={r.level}
                  readout={`${Math.round(r.level * 100)}`}
                  color="#38bdf8"
                  onChange={(brightness) => applyLed(r.ids, { brightness }, `desk:led:lvl:${r.id}`)}
                  onStep={(d) => applyLed(r.ids, { brightness: Math.min(1, Math.max(0, r.level + d * 0.05)) }, `desk:led:lvl:${r.id}`)}
                />
              </div>
              <div className="flex min-w-0 gap-1 overflow-x-auto">
                {LED_MODES.map((m) => (
                  <Clip
                    key={m.id}
                    mode={m.id}
                    color={r.color}
                    label={m.label}
                    live={r.same && r.mode === m.id}
                    onClick={() => {
                      applyLed(r.ids, { mode: m.id }, `desk:led:clip:${r.id}`);
                      say(`${m.label} on ${r.name}`);
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Pane>

      <Pane title={`Colour · ${cur.name}`} className="w-[190px] shrink-0">
        <div className="grid grid-cols-3 gap-1">
          {SWATCHES.map((c) => (
            <PoolTile key={c} name="" color={c} swatch selected={cur.color.toLowerCase() === c} onClick={() => applyLed(cur.ids, { color: c }, `desk:led:col:${cur.id}`)} title={c} />
          ))}
        </div>
      </Pane>

      <Pane title="Output" className="shrink-0">
        <div className="flex h-full gap-1.5">
          <TouchFader label="Master" value={master} onChange={(v) => applyLed(allIds, { brightness: v }, "desk:led:master")} color="#38bdf8" />
          <div className="flex w-[70px] flex-col gap-1">
            <Cmd
              on={walls.every((w) => w[2] === "off")}
              color="#ef4444"
              title="All screens to black"
              className="flex-1"
              onClick={() => {
                const off = walls.every((w) => w[2] === "off");
                applyLed(allIds, { mode: off ? "wave" : "off" }, "desk:led:black");
              }}
            >
              Black
            </Cmd>
            <Cmd title="Full level on every screen" className="flex-1" onClick={() => applyLed(allIds, { brightness: 1 }, "desk:led:full")}>
              Full
            </Cmd>
          </div>
        </div>
      </Pane>
    </div>
  );
}
