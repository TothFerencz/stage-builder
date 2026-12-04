"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { analyze, LED_SURFACES } from "@/lib/cabling";
import { LED_MODES } from "@/lib/constants";
import type { LedMode, LedProps, StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { cx } from "../ui";
import { Fader, Key, Module, Oled, Silk } from "./parts";

/** Same chassis size as the lighting console, scaled to the width. */
const DESIGN_W = 2096;
const DESIGN_H = 436;
const LED = "#60a5fa";
const PALETTE = ["#ffffff", "#ffd6a0", "#ef4444", "#f97316", "#facc15", "#22c55e", "#22d3ee", "#3b82f6", "#8b5cf6", "#ec4899"];

/** Writes LED settings to screens as one undo step (fader drags merge by key). */
function applyLed(ids: string[], fn: (l: LedProps) => Partial<LedProps>, key: string) {
  if (!ids.length) return;
  const s = useStage.getState();
  s.record(key);
  const set = new Set(ids);
  const patches: Record<string, Partial<StageObject>> = {};
  for (const o of s.objects) if (set.has(o.id) && o.led) patches[o.id] = { led: { ...o.led, ...fn(o.led) } };
  s.patchMany(patches);
}

/**
 * LED / video console: a channel strip per screen (brightness fader, select, black),
 * a content bank and colour palette for the selection, processor groups and a master.
 */
export default function LedConsole() {
  const outer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);
  const objects = useStage((s) => s.objects);
  const cables = useStage((s) => s.cables);
  const [sel, setSel] = useState<string[]>([]);
  /** Mode each screen had before it was blacked out. */
  const before = useRef(new Map<string, LedMode>());

  useLayoutEffect(() => {
    const el = outer.current!;
    const ro = new ResizeObserver(() => setScale(Math.min(1.1, el.clientWidth / DESIGN_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { screens, procs, owner } = useMemo(() => {
    const A = analyze(objects, cables);
    const screens = objects.filter((o) => LED_SURFACES.has(o.type) && o.led);
    const owner = new Map<string, string>();
    for (const w of screens) {
      const c = (A.graph.into.get(w.id) ?? []).find((x) => x.kind === "video" && A.graph.byId.get(x.from)?.type === "led-processor");
      if (c) owner.set(w.id, c.from);
    }
    const procs = objects
      .filter((o) => o.type === "led-processor")
      .map((p) => ({ p, live: A.fed(p.id, "video") && A.fed(p.id, "power"), ids: screens.filter((w) => owner.get(w.id) === p.id).map((w) => w.id) }));
    return { screens, procs, owner };
  }, [objects, cables]);

  const live = new Set(screens.map((s) => s.id));
  const selected = sel.filter((id) => live.has(id));
  const target = selected.length ? selected : screens.map((s) => s.id);
  const first = screens.find((s) => target.includes(s.id))?.led;

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  /** Blacks screens out, or brings back the content they had before. */
  const black = (ids: string[], on: boolean) => {
    const s = useStage.getState();
    s.record();
    const patches: Record<string, Partial<StageObject>> = {};
    for (const o of s.objects) {
      if (!ids.includes(o.id) || !o.led) continue;
      if (on) {
        if (o.led.mode !== "off") before.current.set(o.id, o.led.mode);
        patches[o.id] = { led: { ...o.led, mode: "off" } };
      } else if (o.led.mode === "off") {
        patches[o.id] = { led: { ...o.led, mode: before.current.get(o.id) ?? "wave" } };
      }
    }
    s.patchMany(patches);
  };
  const allBlack = screens.length > 0 && screens.every((s) => s.led!.mode === "off");

  return (
    <div ref={outer} className="relative shrink-0 overflow-hidden" style={{ height: (DESIGN_H + 14) * scale }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: DESIGN_W, height: DESIGN_H + 14, transform: `scale(${scale})` }}>
        <div
          className="absolute inset-x-0 top-0 rounded-t-[20px]"
          style={{ height: DESIGN_H, background: "linear-gradient(180deg, #0c0e13 0%, #07080b 100%)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 -10px 40px rgba(0,0,0,0.7)" }}
        >
          <div className="absolute inset-x-[40px] top-0 h-[2px] rounded-full" style={{ background: `linear-gradient(90deg, transparent, ${LED}, transparent)`, boxShadow: `0 0 14px ${LED}` }} />
          <div className="absolute right-[26px] top-[6px] flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.4em] text-zinc-600">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_#38bdf8]" />
            SB-V8 · LED Video Control
          </div>

          <div className="absolute inset-x-[18px] bottom-[10px] top-[24px] flex items-stretch gap-[10px]">
            {/* screens */}
            <Module title={`Screens · ${screens.length}`} accent={LED} className="min-w-0 flex-1">
              {screens.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-zinc-500">No LED screens on the stage – add one from the store.</div>
              ) : (
                <div className="flex h-full gap-2 overflow-x-auto pb-1">
                  {screens.map((o) => {
                    const l = o.led!;
                    const on = selected.includes(o.id);
                    const off = l.mode === "off";
                    const proc = procs.find((p) => p.p.id === owner.get(o.id));
                    return (
                      <div key={o.id} className={cx("flex w-[104px] shrink-0 flex-col items-center gap-1.5 rounded-[10px] p-1.5", on && "bg-sky-400/[0.07]")}>
                        <Oled className="w-full px-1.5 py-1">
                          <div className="truncate text-[10.5px] text-zinc-100">{o.name}</div>
                          <div className="truncate text-[9px] text-zinc-500">{proc ? proc.p.name : "no processor"}</div>
                        </Oled>
                        <div
                          className="h-[30px] w-full rounded-[4px]"
                          title={`${LED_MODES.find((m) => m.id === l.mode)?.label} · ${Math.round(l.brightness * 100)}%`}
                          style={{
                            background: off ? "#000" : l.mode === "rainbow" ? "linear-gradient(90deg,#ef4444,#facc15,#22c55e,#3b82f6,#a855f7)" : l.color,
                            opacity: off ? 1 : 0.25 + l.brightness * 0.75,
                            boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)",
                          }}
                        />
                        <Silk className="text-[8.5px]">{off ? "black" : LED_MODES.find((m) => m.id === l.mode)?.label}</Silk>
                        <Fader value={l.brightness} height={168} color={LED} onChange={(v) => applyLed([o.id], () => ({ brightness: v }), `ledc:bri:${o.id}`)} />
                        <Key w={88} h={26} lit={on} led={LED} onClick={() => toggle(o.id)}>
                          Select
                        </Key>
                        <Key w={88} h={26} lit={off} led="#ef4444" onClick={() => black([o.id], !off)}>
                          Black
                        </Key>
                      </div>
                    );
                  })}
                </div>
              )}
            </Module>

            {/* content bank */}
            <Module title={`Content → ${selected.length ? `${selected.length} selected` : "all screens"}`} accent={LED} className="w-[520px] shrink-0">
              <div className="grid grid-cols-4 gap-2">
                {LED_MODES.map((m) => (
                  <Key key={m.id} w={116} h={40} lit={first?.mode === m.id} led={LED} onClick={() => applyLed(target, () => ({ mode: m.id }), "ledc:mode")}>
                    {m.label}
                  </Key>
                ))}
              </div>
              <Silk className="mb-1.5 mt-3 text-left">Colour</Silk>
              <div className="flex flex-wrap gap-2">
                {PALETTE.map((c) => (
                  <Key key={c} w={40} h={34} lit={first?.color.toLowerCase() === c} led={c} onClick={() => applyLed(target, () => ({ color: c }), "ledc:color")}>
                    <span className="block h-3 w-3 rounded-full" style={{ background: c }} />
                  </Key>
                ))}
              </div>
            </Module>

            {/* processors */}
            <Module title="Processors" accent={LED} className="w-[260px] shrink-0">
              <div className="flex flex-col gap-2">
                <Key w={230} h={34} lit={selected.length === 0} led={LED} onClick={() => setSel([])}>
                  All screens
                </Key>
                {procs.map(({ p, live: ok, ids }) => (
                  <Key
                    key={p.id}
                    w={230}
                    h={40}
                    led={ok ? LED : "#ef4444"}
                    lit={ids.length > 0 && ids.every((id) => selected.includes(id)) && selected.length === ids.length}
                    onClick={() => setSel(ids)}
                    title={ok ? `${ids.length} screens` : "No video source or power – check the cable plan"}
                  >
                    <span>{p.name}</span>
                    <span className="mt-0.5 text-[8.5px] normal-case tracking-normal text-zinc-400">
                      {ids.length} screens · {ok ? "signal" : "no signal"}
                    </span>
                  </Key>
                ))}
                {procs.length === 0 && <div className="px-1 text-[11px] leading-4 text-zinc-500">No LED processor yet. Wire the screens in the Plan view to group them here.</div>}
              </div>
            </Module>

            {/* master */}
            <Module title="Master" accent={LED} className="w-[210px] shrink-0">
              <div className="flex h-full gap-3">
                <div className="flex flex-col items-center gap-1.5">
                  <Fader
                    value={first?.brightness ?? 0}
                    height={300}
                    color={LED}
                    onChange={(v) => applyLed(target, () => ({ brightness: v }), "ledc:master")}
                  />
                  <Silk>Level</Silk>
                </div>
                <div className="flex flex-col gap-2">
                  <Key w={96} h={52} big lit={allBlack} led="#ef4444" onClick={() => black(screens.map((s) => s.id), !allBlack)}>
                    BLK
                  </Key>
                  <Key w={96} h={40} led="#ffffff" onClick={() => applyLed(target, () => ({ mode: "checker", color: "#ffffff", brightness: 1 }), "ledc:test")}>
                    Test
                  </Key>
                  <Key w={96} h={40} led={LED} onClick={() => applyLed(target, () => ({ brightness: 1 }), "ledc:full")}>
                    Full
                  </Key>
                </div>
              </div>
            </Module>
          </div>
        </div>
        <div
          className="absolute inset-x-[10px] bottom-0 h-[14px] rounded-b-[12px]"
          style={{ background: "linear-gradient(180deg, #141519 0%, #060607 100%)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.07), 0 4px 10px rgba(0,0,0,0.8)" }}
        />
      </div>
    </div>
  );
}
