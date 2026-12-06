"use client";

import { Cpu, Grid3x3, MonitorOff, Tv } from "lucide-react";
import { useMemo } from "react";
import { analyze, LED_SURFACES } from "@/lib/cabling";
import { LED_MODES } from "@/lib/constants";
import type { LedProps, StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { ITEM_ICONS } from "../icons";
import { Btn, ColorPicker, cx, Empty, Section, Slider } from "../ui";

/** Writes LED settings to a set of surfaces as one undo step (slider drags merge by key). */
export function applyLed(ids: string[], patch: Partial<LedProps>, key: string) {
  const s = useStage.getState();
  s.record(key);
  const set = new Set(ids);
  const patches: Record<string, Partial<StageObject>> = {};
  for (const o of s.objects) if (set.has(o.id) && o.led) patches[o.id] = { led: { ...o.led, ...patch } };
  s.patchMany(patches);
}

/** Content controls for one screen or a group of screens (state shown from the first one). */
function LedControls({ walls, keyBase, compact }: { walls: StageObject[]; keyBase: string; compact?: boolean }) {
  const first = walls[0]?.led;
  if (!first) return null;
  const ids = walls.map((w) => w.id);
  const mixed = walls.some((w) => w.led?.mode !== first.mode);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {LED_MODES.map((m) => (
          <Btn key={m.id} size="sm" active={!mixed && first.mode === m.id} onClick={() => applyLed(ids, { mode: m.id }, `${keyBase}:mode`)}>
            {m.label}
          </Btn>
        ))}
      </div>
      {!compact && <ColorPicker value={first.color} onChange={(color) => applyLed(ids, { color }, `${keyBase}:color`)} />}
      <Slider
        label="Brightness"
        value={first.brightness}
        min={0}
        max={1}
        step={0.01}
        accent="cool"
        format={(v) => `${Math.round(v * 100)}%`}
        onChange={(brightness) => applyLed(ids, { brightness }, `${keyBase}:bri`)}
      />
    </div>
  );
}

function WallRow({ o }: { o: StageObject }) {
  const select = useStage((s) => s.select);
  const selected = useStage((s) => s.selected.includes(o.id));
  const Icon = ITEM_ICONS[o.type];
  return (
    <details className="group rounded-lg border border-white/[0.05] bg-black/20">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-2 py-1.5 text-[11.5px]">
        <Icon className="h-3.5 w-3.5 text-sky-300" />
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            select([o.id]);
          }}
          className={cx("min-w-0 flex-1 truncate text-left", selected ? "text-brand-200" : "text-zinc-200 hover:text-white")}
        >
          {o.name}
        </button>
        <span className="h-3 w-3 rounded-sm ring-1 ring-white/20" style={{ background: o.led?.mode === "off" ? "#000" : o.led?.color }} />
        <span className="w-14 text-right text-[10.5px] text-zinc-500">{LED_MODES.find((m) => m.id === o.led?.mode)?.label}</span>
      </summary>
      <div className="border-t border-white/[0.05] p-2">
        <LedControls walls={[o]} keyBase={`led:${o.id}`} />
      </div>
    </details>
  );
}

/**
 * LED wall control, separate from the lighting desk: every LED processor is a layer
 * that drives the screens cabled to it; screens without a processor are listed alone.
 */
export default function VideoPanel() {
  const objects = useStage((s) => s.objects);
  const cables = useStage((s) => s.cables);
  const setView = useStage((s) => s.setView);

  const { groups, loose, walls } = useMemo(() => {
    const A = analyze(objects, cables);
    const walls = objects.filter((o) => LED_SURFACES.has(o.type) && o.led);
    const procs = objects.filter((o) => o.type === "led-processor");
    const owner = new Map<string, string>();
    for (const w of walls) {
      const c = (A.graph.into.get(w.id) ?? []).find((x) => x.kind === "video" && A.graph.byId.get(x.from)?.type === "led-processor");
      if (c) owner.set(w.id, c.from);
    }
    return {
      walls,
      groups: procs.map((p) => ({
        proc: p,
        live: A.fed(p.id, "video") && A.fed(p.id, "power"),
        source: (A.graph.into.get(p.id) ?? []).filter((c) => c.kind === "video").map((c) => A.graph.byId.get(c.from)?.name),
        walls: walls.filter((w) => owner.get(w.id) === p.id),
      })),
      loose: walls.filter((w) => !owner.has(w.id)),
    };
  }, [objects, cables]);

  if (!walls.length) {
    return (
      <Empty icon={<Tv />} title="No LED screens">
        Add an LED wall, arch, ring or pillar from the store. Cable them to an LED processor in the Plan view to control them per processor.
      </Empty>
    );
  }

  const allIds = walls.map((w) => w.id);

  return (
    <div className="pb-4">
      <Section title={`All screens · ${walls.length}`} icon={<Tv />} collapsible={false}>
        <div className="flex gap-1.5">
          <Btn size="sm" variant="danger" onClick={() => applyLed(allIds, { mode: "off" }, "led:all:mode")}>
            <MonitorOff /> Black
          </Btn>
          <Btn size="sm" onClick={() => applyLed(allIds, { mode: "checker", color: "#ffffff", brightness: 1 }, "led:all:test")} title="Test pattern on every screen">
            <Grid3x3 /> Test pattern
          </Btn>
        </div>
        <LedControls walls={walls} keyBase="led:all" />
      </Section>

      {groups.map((g) => (
        <Section key={g.proc.id} title={`${g.proc.name} · ${g.walls.length}`} icon={<Cpu />}>
          <div className="flex items-center gap-1.5 text-[11px]">
            <span className={cx("h-2 w-2 rounded-full", g.live ? "bg-emerald-400 shadow-[0_0_6px_#34d399]" : "bg-red-400")} />
            <span className="text-zinc-400">
              {g.live ? `Signal from ${g.source.join(", ")}` : g.source.length ? "Processor has no power" : "No video source – cable a media server to it"}
            </span>
          </div>
          {g.walls.length ? (
            <>
              <LedControls walls={g.walls} keyBase={`led:${g.proc.id}`} />
              <div className="space-y-1">
                {g.walls.map((w) => (
                  <WallRow key={w.id} o={w} />
                ))}
              </div>
            </>
          ) : (
            <div className="text-[11px] text-zinc-500">No screens on this processor yet.</div>
          )}
        </Section>
      ))}

      {loose.length > 0 && (
        <Section title={`Not on a processor · ${loose.length}`} icon={<Tv />}>
          <div className="space-y-1">
            {loose.map((w) => (
              <WallRow key={w.id} o={w} />
            ))}
          </div>
          <Btn size="sm" onClick={() => setView("plan")}>
            Wire in the Plan view
          </Btn>
        </Section>
      )}
    </div>
  );
}
