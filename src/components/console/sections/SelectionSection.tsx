"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { engine } from "@/lib/engine";
import { COLOR_FX, DIMMER_FX, GROUPS, MOVEMENTS } from "@/lib/constants";
import type { StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { cx } from "../../ui";
import { Chip, ColorWheel, Key, Module, ScreenTabs, TouchScreen, XYPad } from "../parts";
import { clamp, fanPan, targetIds } from "../shared";
import { onFrame } from "@/lib/ticker";

/** Section 1: touchscreen (fixtures, color, position, effects) and group keys. */
type T1 = "standby" | "fixture" | "color" | "position" | "effects";

const PALETTES = ["#ffffff", "#fff1d6", "#ef4444", "#f97316", "#facc15", "#22c55e", "#22d3ee", "#3b82f6", "#8b5cf6", "#e879f9", "#f43f5e", "#14b8a6"];

/** Neutral starting look for programming: bring every fixture up in white and stop live playback. */
function activateStandby() {
  const s = useStage.getState();
  const ids = s.objects.filter((o) => o.light).map((o) => o.id);
  engine.stopShow();
  engine.startFade(s.objects, 0.3);
  s.mapLights(ids, () => ({ color: "#ffffff", intensity: 1, on: true }), "standby");
  s.setFx({ master: 1, blackout: false, haze: 0, fxSize: 1, strobe: false, rainbow: false, chase: false, movement: "none", dimmerFx: "none", colorFx: "none", audio: false });
  s.setActiveCue(null);
  s.select(ids);
}

function Screen1({ fixtures }: { fixtures: StageObject[] }) {
  const buildMode = useStage((s) => s.buildMode);
  const [tab, setTab] = useState<T1>(() => useStage.getState().buildMode ? "standby" : "fixture");
  const [page, setPage] = useState(0);
  const selected = useStage((s) => s.selected);
  const fx = useStage((s) => s.fx);
  const { toggleSelect, mapLights, setFx, select } = useStage.getState();
  const sel = new Set(selected);
  const first = fixtures.find((f) => sel.has(f.id))?.light ?? null;
  const posStart = useRef<Map<string, { pan: number; tilt: number }>>(new Map());

  useEffect(() => {
    setTab(buildMode ? "standby" : "fixture");
    if (buildMode) activateStandby();
  }, [buildMode]);

  // the tiles and the position pad show the live output (effects, chases, movement), not just
  // the programmed values: updated straight in the DOM every frame, no React re-render
  const grid = useRef<HTMLDivElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
    // last written state per element: the DOM is only touched when the output changes
    const seen = new WeakMap<HTMLElement, string>();
    const changed = (el: HTMLElement, key: string) => {
      if (seen.get(el) === key) return false;
      seen.set(el, key);
      return true;
    };
    const loop = () => {
      grid.current?.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => {
        const l = engine.live.get(el.dataset.live!);
        if (!l || !changed(el, `${l.on}${l.intensity.toFixed(2)}${l.color}${l.pan | 0}${l.tilt | 0}`)) return;
        const k = l.on ? l.intensity : 0;
        const c = hex(l.color);
        const bar = el.querySelector<HTMLElement>('[data-p="bar"]')!;
        const lvl = el.querySelector<HTMLElement>('[data-p="lvl"]')!;
        const dot = el.querySelector<HTMLElement>('[data-p="dot"]');
        bar.style.background = k > 0.02 ? c : "#333";
        bar.style.boxShadow = k > 0.02 ? `0 0 6px ${c}` : "none";
        lvl.style.width = `${k * 100}%`;
        if (dot) {
          dot.style.left = `${50 + clamp(l.pan / 90, -1, 1) * 42}%`;
          dot.style.top = `${50 + clamp(-l.tilt / 80, -1, 1) * 42}%`;
          dot.style.background = k > 0.02 ? c : "#52525b";
        }
      });
      pad.current?.querySelectorAll<HTMLElement>("[data-live]").forEach((el) => {
        const l = engine.live.get(el.dataset.live!);
        if (!l || !changed(el, `${l.on}${l.intensity > 0.02}${l.color}${l.pan | 0}${l.tilt | 0}`)) return;
        el.style.left = `${50 + clamp(l.pan / 90, -1, 1) * 50}%`;
        el.style.top = `${50 + clamp(-l.tilt / 80, -1, 1) * 50}%`;
        el.style.background = hex(l.color);
        el.style.opacity = l.on && l.intensity > 0.02 ? "0.9" : "0.25";
      });
    };
    return onFrame(loop, 30);
  }, []);
  const movers = (selected.length ? fixtures.filter((f) => sel.has(f.id)) : fixtures).filter((f) => f.light!.kind !== "bar").slice(0, 24);

  const PER = 32;
  const pages = Math.max(1, Math.ceil(fixtures.length / PER));
  const pg = Math.min(page, pages - 1);

  return (
    <TouchScreen style={{ height: 300 }}>
      <ScreenTabs<T1>
        value={tab}
        onChange={(next) => {
          setTab(next);
          if (next === "standby") activateStandby();
        }}
        tabs={[
          { id: "standby", label: "Standby" },
          { id: "fixture", label: "Fixture" },
          { id: "color", label: "Color" },
          { id: "position", label: "Position" },
          { id: "effects", label: "Effects" },
        ]}
      />
      <div className="h-[252px] overflow-y-auto overscroll-y-contain touch-pan-y p-2.5 [scrollbar-width:thin]">
        {tab === "standby" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 text-[10px] leading-4 text-zinc-400">
                <MapPin className="h-3 w-3 shrink-0 text-brand-300" />
                <span>Standby · all fixtures white. Select one or more below, then program them.</span>
              </div>
              <div className="flex shrink-0 gap-1">
                <Chip on={false} onClick={() => select(fixtures.map((f) => f.id))}>All</Chip>
                <Chip on={false} onClick={() => select([])}>Clear</Chip>
              </div>
            </div>
            {GROUPS.map((g) => {
              const members = fixtures.filter((f) => f.light!.group === g);
              if (!members.length) return null;
              const groupSelected = members.every((f) => sel.has(f.id));
              return (
                <section key={g} className="space-y-1">
                  <div className="flex items-center justify-between px-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                    <span>Group {g} · {members.length}</span>
                    <button
                      type="button"
                      onClick={() => select(groupSelected ? selected.filter((id) => !members.some((f) => f.id === id)) : [...new Set([...selected, ...members.map((f) => f.id)])])}
                      className={cx("rounded px-1.5 py-0.5", groupSelected ? "bg-brand-400/15 text-brand-200" : "text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200")}
                    >
                      {groupSelected ? "Deselect group" : "Add group"}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {members.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleSelect(f.id)}
                        className={cx("min-w-0 rounded-md border px-1.5 py-1 text-left", sel.has(f.id) ? "border-brand-400/60 bg-brand-400/10" : "border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.07]")}
                      >
                        <span className="block truncate text-[10px] font-semibold text-zinc-100">{f.name}</span>
                        <span className="block truncate font-mono text-[8px] text-zinc-500">{f.type} · X{f.x.toFixed(1)} Y{f.y.toFixed(1)} Z{f.z.toFixed(1)}m</span>
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
            {!fixtures.length && <div className="rounded-md bg-white/[0.03] p-3 text-center text-[10px] text-zinc-500">No fixtures yet. Add lights in Build mode and their group map will appear here.</div>}
          </div>
        )}
        {tab === "fixture" && (
          <div className="flex h-full flex-col">
            <div ref={grid} className="grid flex-1 grid-cols-8 gap-1.5">
              {Array.from({ length: PER }, (_, i) => {
                const f = fixtures[pg * PER + i];
                if (!f) return <div key={i} className="rounded-md bg-white/[0.02]" />;
                const on = sel.has(f.id);
                const L = f.light!;
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-live={f.id}
                    title={f.name}
                    onClick={() => toggleSelect(f.id)}
                    className={cx("relative flex flex-col overflow-hidden rounded-md px-1 pb-1 pt-0.5 text-left transition-all active:scale-95", on ? "bg-brand-400/20" : "bg-white/[0.05] hover:bg-white/[0.09]")}
                    style={on ? { boxShadow: "inset 0 0 0 1.5px #f2b13d" } : undefined}
                  >
                    <span data-p="bar" className="h-[3px] w-full rounded-full" style={{ background: L.on ? L.color : "#333" }} />
                    <span className="mt-0.5 font-mono text-[12px] font-bold text-white">{pg * PER + i + 1}</span>
                    <span className="truncate text-[9px] text-zinc-400">{f.name}</span>
                    {L.kind !== "bar" && (
                      // live pan / tilt: the dot moves with the movement effect
                      <span className="absolute right-1 top-[7px] h-[15px] w-[15px] rounded-[3px] bg-black/50 ring-1 ring-white/10">
                        <span className="absolute left-1/2 top-0 h-full w-px bg-white/10" />
                        <span className="absolute left-0 top-1/2 h-px w-full bg-white/10" />
                        <span data-p="dot" className="absolute h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: "50%", top: "50%" }} />
                      </span>
                    )}
                    <span className="mt-auto h-[3px] w-full overflow-hidden rounded-full bg-white/10">
                      <span data-p="lvl" className="block h-full bg-amber-300" style={{ width: `${(L.on ? L.intensity : 0) * 100}%` }} />
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                {selected.length} selected · {fixtures.length} fixtures
              </span>
              <div className="flex items-center gap-1.5">
                <Chip on={false} onClick={() => setPage((p) => (p - 1 + pages) % pages)}>
                  ◀
                </Chip>
                <span className="font-mono">
                  {pg + 1}/{pages}
                </span>
                <Chip on={false} onClick={() => setPage((p) => (p + 1) % pages)}>
                  ▶
                </Chip>
              </div>
            </div>
          </div>
        )}
        {tab === "color" && (
          <div className="flex h-full items-center gap-4">
            <ColorWheel size={210} value={first?.color ?? null} onPick={(c) => mapLights(targetIds(fixtures), () => ({ color: c }), "wheel")} />
            <div className="flex-1">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Palette {selected.length ? "" : "· all"}</div>
              <div className="grid grid-cols-4 gap-1.5">
                {PALETTES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => mapLights(targetIds(fixtures), () => ({ color: c }), "palette")}
                    className={cx("h-10 rounded-md transition-transform active:scale-95", first?.color.toLowerCase() === c && "ring-2 ring-white")}
                    style={{ background: c, boxShadow: `0 0 14px -4px ${c}` }}
                  />
                ))}
              </div>
              <div className="mt-2.5 flex gap-1.5">
                <Chip on={false} onClick={() => mapLights(targetIds(fixtures), () => ({ color: "#ffffff", intensity: 1, on: true }), "high")}>
                  Highlight
                </Chip>
                <Chip on={!!fx.rainbow} color="#fb7185" onClick={() => setFx({ rainbow: !fx.rainbow })}>
                  Rainbow
                </Chip>
              </div>
            </div>
          </div>
        )}
        {tab === "position" && (
          <div className="flex h-full items-center gap-4">
            <div ref={pad} className="relative">
            <XYPad
              size={225}
              x={first ? clamp(first.pan / 90, -1, 1) : 0}
              y={first ? clamp(-first.tilt / 80, -1, 1) : 0}
              onStart={() => {
                const ids = new Set(targetIds(fixtures));
                posStart.current = new Map(fixtures.filter((f) => ids.has(f.id)).map((f) => [f.id, { pan: f.light!.pan, tilt: f.light!.tilt }]));
                useStage.getState().record();
              }}
              onMove={(dx, dy) => {
                const st = posStart.current;
                const s = useStage.getState();
                useStage.setState({
                  objects: s.objects.map((o) => {
                    const p = st.get(o.id);
                    if (!p || !o.light || o.light.kind === "bar") return o;
                    return { ...o, light: { ...o.light, pan: clamp(p.pan + dx * 180, -180, 180), tilt: clamp(p.tilt - dy * 160, -80, 80) } };
                  }),
                });
              }}
            />
              {/* live beams: where each light points right now, movement effects included */}
              <div className="pointer-events-none absolute inset-0">
                {movers.map((f) => (
                  <span key={f.id} data-live={f.id} className="absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full" />
                ))}
              </div>
            </div>
            <div className="flex-1 space-y-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Position {selected.length ? "" : "· all"}</div>
              <div className="font-mono text-[12px] text-brand-200">
                PAN {first ? Math.round(first.pan) : "—"}° · TILT {first ? Math.round(first.tilt) : "—"}°
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <Chip on={false} onClick={() => mapLights(targetIds(fixtures), (l) => (l.kind === "bar" ? {} : { pan: 0, tilt: 0 }), "home")}>
                  Home
                </Chip>
                <Chip on={false} onClick={() => mapLights(targetIds(fixtures), (l) => (l.kind === "bar" ? {} : { tilt: 25 }), "aud")}>
                  Audience
                </Chip>
                <Chip on={false} onClick={() => fanPan(fixtures, 1)}>
                  Fan +
                </Chip>
                <Chip on={false} onClick={() => fanPan(fixtures, -1)}>
                  Fan −
                </Chip>
              </div>
              <div className="text-[10px] leading-4 text-zinc-500">Drag on the pad: the selected lights move together and keep their relative offsets.</div>
            </div>
          </div>
        )}
        {tab === "effects" && (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1">
              <Chip on={fx.strobe} color="#f8fafc" onClick={() => setFx({ strobe: !fx.strobe })}>
                Strobe
              </Chip>
              <Chip on={fx.rainbow} color="#fb7185" onClick={() => setFx({ rainbow: !fx.rainbow })}>
                Rainbow
              </Chip>
              <Chip on={fx.chase} onClick={() => setFx({ chase: !fx.chase })}>
                Chase
              </Chip>
              <Chip on={fx.audio} color="#4ade80" onClick={() => setFx({ audio: !fx.audio })}>
                Audio
              </Chip>
            </div>
            {(
              [
                ["Dimmer", DIMMER_FX, "dimmerFx", "#fbbf24"],
                ["Color", COLOR_FX, "colorFx", "#fb7185"],
                ["Movement", MOVEMENTS, "movement", "#f472b6"],
              ] as const
            ).map(([title, list, key, color]) => (
              <div key={key}>
                <div className="mb-1 text-[9.5px] font-semibold uppercase tracking-[0.16em] text-zinc-500">{title}</div>
                <div className="flex flex-wrap gap-1">
                  {list.map((d) => (
                    <Chip key={d.id} on={(fx[key] ?? "none") === d.id} color={color} onClick={() => setFx({ [key]: d.id })}>
                      {d.label}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </TouchScreen>
  );
}

export default function SelectionSection({ fixtures }: { fixtures: StageObject[] }) {
  const objects = useStage((s) => s.objects);
  const selected = useStage((s) => s.selected);
  const { selectGroup, select } = useStage.getState();
  return (
    <Module title="Programmer · touchscreen" style={{ width: 506 }}>
      <Screen1 fixtures={fixtures} />
      <div className="mt-2.5 flex justify-between">
        {GROUPS.map((g) => {
          const ls = objects.filter((o) => o.light?.group === g);
          const all = ls.length > 0 && ls.every((o) => selected.includes(o.id));
          return (
            <Key key={g} w={50} h={36} led={ls[0]?.light!.color ?? "#3f3f46"} lit={all} idle={ls.length > 0} onClick={() => selectGroup(g)}>
              <span className="text-[8px] opacity-70">Grp</span>
              {g}
            </Key>
          );
        })}
        <Key w={56} h={36} onClick={() => select(fixtures.map((f) => f.id))}>
          All
        </Key>
        <Key w={56} h={36} led="#f87171" onClick={() => select([])}>
          Clear
        </Key>
      </div>
    </Module>
  );
}
