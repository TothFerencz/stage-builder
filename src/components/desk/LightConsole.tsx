"use client";

import { ChevronsLeft, Play, Power, Undo2 } from "lucide-react";
import { useState } from "react";
import { COLOR_FX, DIMMER_FX, GROUPS, MOVEMENTS } from "@/lib/constants";
import { captureCue, cueGo, keyLabel, recordCue } from "@/lib/cues";
import { engine } from "@/lib/engine";
import type { LightProps, StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { SWATCHES } from "../ui";
import { Cmd, Pane, PaneTabs, PoolTile, TouchFader, ValueBar } from "./parts";

type PresetTab = "colour" | "dimmer" | "colourfx" | "move";

const COLOUR_NAMES: Record<string, string> = {
  "#ffffff": "White",
  "#fff2cc": "Warm",
  "#ef4444": "Red",
  "#f97316": "Orange",
  "#facc15": "Yellow",
  "#22c55e": "Green",
  "#22d3ee": "Cyan",
  "#3b82f6": "Blue",
  "#8b5cf6": "Violet",
  "#e879f9": "Magenta",
  "#f43f5e": "Pink",
};

/** Fader levels from before a flash went down. */
const flashPrev = new Map<string, number>();

/** Programmer attributes: range, step per wheel notch, display. */
const ATTR: { key: keyof Pick<LightProps, "intensity" | "pan" | "tilt" | "beam">; label: string; min: number; max: number; step: number; fmt: (v: number) => string; color: string }[] = [
  { key: "intensity", label: "Dimmer", min: 0, max: 1, step: 0.02, fmt: (v) => `${Math.round(v * 100)} %`, color: "#f2b13d" },
  { key: "pan", label: "Pan", min: -170, max: 170, step: 2, fmt: (v) => `${Math.round(v)}°`, color: "#38bdf8" },
  { key: "tilt", label: "Tilt", min: -90, max: 90, step: 2, fmt: (v) => `${Math.round(v)}°`, color: "#38bdf8" },
  { key: "beam", label: "Zoom", min: 2, max: 60, step: 1, fmt: (v) => `${Math.round(v)}°`, color: "#a78bfa" },
];

/**
 * Lighting console as software (onPC style), read left to right like the work goes:
 * pick fixtures → apply presets → fine-tune in the programmer → run it on the playbacks.
 * A command bar on top holds Store / Update / Clear and the effect keys.
 */
export default function LightConsole({ say }: { say: (m: string) => void }) {
  const [tab, setTab] = useState<PresetTab>("colour");
  const objects = useStage((s) => s.objects);
  const selected = useStage((s) => s.selected);
  const fx = useStage((s) => s.fx);
  const subs = useStage((s) => s.subs);
  const bpm = useStage((s) => s.bpm);
  const cue = useStage((s) => s.cues.find((c) => c.id === s.activeCue));
  const st = useStage.getState();

  const lights = objects.filter((o) => o.light);
  const groups = GROUPS.filter((g) => lights.some((o) => o.light!.group === g));
  const sel = new Set(selected);
  const picked = lights.filter((o) => sel.has(o.id));
  const tgt = picked.length ? picked : lights;
  const first = tgt[0]?.light;
  const groupOf = (g: string) => lights.filter((o) => o.light!.group === g);
  const isGroup = (g: string) => picked.length > 0 && picked.length === groupOf(g).length && picked.every((o) => o.light!.group === g);
  const selName = !picked.length ? `All lights · ${lights.length}` : groups.find(isGroup) ? `Group ${groups.find(isGroup)} · ${picked.length}` : `${picked.length} fixtures`;
  const ids = tgt.map((o) => o.id);
  const groupOn = (g: string) => groupOf(g).some((o) => o.light!.on);
  const anyFx = fx.strobe || fx.rainbow || fx.chase || fx.movement !== "none" || (fx.dimmerFx ?? "none") !== "none" || (fx.colorFx ?? "none") !== "none";
  const stopFx = () => st.setFx({ strobe: false, rainbow: false, chase: false, movement: "none", dimmerFx: "none", colorFx: "none" });

  const setAttr = (a: (typeof ATTR)[number], mk: (v: number) => number) => {
    const s = useStage.getState();
    s.record(`desk:${a.key}`);
    const patches: Record<string, Partial<StageObject>> = {};
    for (const o of tgt) patches[o.id] = { light: { ...o.light!, [a.key]: Math.min(a.max, Math.max(a.min, mk(o.light![a.key] as number))) } };
    s.patchMany(patches);
  };
  const flash = (g: string, on: boolean) => {
    if (on) {
      if (!flashPrev.has(g)) flashPrev.set(g, subs[g] ?? 1);
      st.setSub(g, 1);
    } else if (flashPrev.has(g)) {
      st.setSub(g, flashPrev.get(g)!);
      flashPrev.delete(g);
    }
  };

  return (
    <div className="flex h-full flex-col gap-1.5">
      {/* command bar */}
      <div className="flex shrink-0 items-center gap-1">
        <div className="mr-1 flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-white/[0.07] bg-[#0f1013] px-2.5 font-mono text-[11px]">
          <span className="text-brand-300">Programmer</span>
          <span className="truncate text-zinc-300">{selName}</span>
          <span className="ml-auto shrink-0 text-zinc-500">{bpm} BPM</span>
        </div>
        <Cmd
          on
          color="#ef4444"
          title="Store the look on stage as a new cue (R)"
          onClick={() => {
            const c = recordCue();
            say(c ? `Stored “${c.name}” on key ${keyLabel(c.key)}` : "Every cue key is taken");
          }}
        >
          Store
        </Cmd>
        <Cmd
          title="Overwrite the running cue with the look on stage"
          onClick={() => {
            if (!cue) return say("No cue running to update");
            const fresh = captureCue(useStage.getState().objects, { includeFx: !!cue.fx });
            st.updateCue(cue.id, { lights: fresh.lights, leds: fresh.leds, fx: cue.fx ? fresh.fx : null });
            say(`Updated “${cue.name}”`);
          }}
        >
          Update
        </Cmd>
        <Cmd
          title="Deselect and stop every effect"
          onClick={() => {
            st.select([]);
            stopFx();
          }}
        >
          Clear
        </Cmd>
        <Cmd title="Undo (⌘Z)" onClick={() => st.undo()}>
          <Undo2 />
        </Cmd>
        <span className="mx-1 h-5 w-px bg-white/10" />
        <Cmd on={fx.strobe} color="#f4f4f5" title="Strobe while held" onDown={() => st.setFx({ strobe: true })} onUp={() => useStage.getState().fx.strobe && st.setFx({ strobe: false })}>
          Strobe
        </Cmd>
        <Cmd on={fx.rainbow} color="#fb7185" onClick={() => st.setFx({ rainbow: !fx.rainbow })}>
          Rainbow
        </Cmd>
        <Cmd on={fx.chase} onClick={() => st.setFx({ chase: !fx.chase })}>
          Chase
        </Cmd>
        <Cmd title="Stop every effect" onClick={stopFx} className={anyFx ? "text-fuchsia-300" : ""}>
          FX off
        </Cmd>
        <Cmd title="Tap the tempo" onClick={() => engine.tap(performance.now())}>
          Tap
        </Cmd>
      </div>

      <div className="flex min-h-0 flex-1 gap-1.5">
        {/* 1 · fixtures */}
        <Pane title="Groups" className="w-[156px] shrink-0">
          <div className="grid grid-cols-2 gap-1">
            <PoolTile n={0} name="All" sub={`${lights.length} fix`} selected={!picked.length} onClick={() => st.select([])} />
            {groups.map((g, i) => (
              <PoolTile key={g} n={i + 1} name={`Group ${g}`} sub={`${groupOf(g).length} fix`} color={groupOf(g)[0]?.light!.color} selected={isGroup(g)} onClick={() => st.selectGroup(g)} />
            ))}
          </div>
        </Pane>

        {/* 2 · presets */}
        <Pane
          title="Presets"
          className="w-[272px] shrink-0"
          tools={
            <PaneTabs
              tab={tab}
              onTab={setTab}
              tabs={[
                { id: "colour", label: "Colour" },
                { id: "dimmer", label: "Dim FX" },
                { id: "colourfx", label: "Col FX" },
                { id: "move", label: "Move" },
              ]}
            />
          }
        >
          <div className="grid grid-cols-3 gap-1">
            {tab === "colour" &&
              SWATCHES.map((c, i) => (
                <PoolTile key={c} n={i + 1} name={COLOUR_NAMES[c] ?? c} color={c} swatch selected={first?.color.toLowerCase() === c} onClick={() => st.updateLights(ids, { color: c }, "desk:color")} />
              ))}
            {tab === "dimmer" &&
              DIMMER_FX.map((m, i) => <PoolTile key={m.id} n={i + 1} name={m.label} active={(fx.dimmerFx ?? "none") === m.id && m.id !== "none"} selected={(fx.dimmerFx ?? "none") === m.id} onClick={() => st.setFx({ dimmerFx: m.id })} />)}
            {tab === "colourfx" &&
              COLOR_FX.map((m, i) => <PoolTile key={m.id} n={i + 1} name={m.label} active={(fx.colorFx ?? "none") === m.id && m.id !== "none"} selected={(fx.colorFx ?? "none") === m.id} onClick={() => st.setFx({ colorFx: m.id })} />)}
            {tab === "move" &&
              MOVEMENTS.map((m, i) => <PoolTile key={m.id} n={i + 1} name={m.label} active={fx.movement === m.id && m.id !== "none"} selected={fx.movement === m.id} onClick={() => st.setFx({ movement: m.id })} />)}
          </div>
        </Pane>

        {/* 3 · programmer values of the selection */}
        <Pane title="Values" className="w-[156px] shrink-0">
          <div className="flex flex-col gap-1">
            {ATTR.map((a) => {
              const v = first ? (first[a.key] as number) : a.min;
              return (
                <ValueBar
                  key={a.key}
                  label={a.label}
                  color={a.color}
                  value={(v - a.min) / (a.max - a.min)}
                  readout={first ? a.fmt(v) : "–"}
                  onChange={(k) => setAttr(a, () => a.min + k * (a.max - a.min))}
                  onStep={(d) => setAttr(a, (x) => x + d * a.step)}
                />
              );
            })}
          </div>
        </Pane>

        {/* 4 · playback */}
        <Pane title="Playback" className="min-w-[330px] flex-1">
          <div className="flex h-full gap-1">
            <div className="flex h-full min-w-0 flex-1 gap-1 overflow-x-auto">
              <TouchFader label="FX size" value={fx.fxSize ?? 1} onChange={(fxSize) => st.setFx({ fxSize })} color="#e879f9" dim={!anyFx} />
              {groups.map((g) => {
                const col = groupOf(g)[0]?.light!.color ?? "#f2b13d";
                return (
                  <div key={g} className="flex h-full shrink-0 flex-col gap-1">
                    <div className="min-h-0 flex-1">
                      <TouchFader label={`Group ${g}`} value={subs[g] ?? 1} onChange={(v) => st.setSub(g, v)} color={col} dim={!groupOn(g)} />
                    </div>
                    <div className="grid grid-cols-2 gap-0.5">
                      <button type="button" onClick={() => st.updateLights(groupOf(g).map((o) => o.id), { on: !groupOn(g) })} className="h-6 rounded text-[9.5px] font-bold" style={groupOn(g) ? { background: col, color: "#09090b" } : { background: "#25272d", color: "#a1a1aa" }}>
                        ON
                      </button>
                      <button type="button" onPointerDown={() => flash(g, true)} onPointerUp={() => flash(g, false)} onPointerLeave={() => flash(g, false)} title="Flash: full while held" className="h-6 rounded bg-[#25272d] text-[9.5px] font-bold text-zinc-300 hover:bg-[#2e3138]">
                        FL
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="ml-1 flex h-full w-[96px] shrink-0 flex-col gap-1 border-l border-white/[0.06] pl-2">
              <div className="truncate rounded bg-black/30 px-1.5 py-1 text-[11px] font-semibold" style={{ color: cue?.color ?? "#71717a" }}>
                {cue?.name ?? "No cue"}
              </div>
              <button type="button" onClick={() => !cueGo(1) && say("No cues yet")} title="GO: next cue (Space)" className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-emerald-500 text-[15px] font-bold text-zinc-950 hover:bg-emerald-400">
                <Play className="h-4 w-4" fill="currentColor" />
                GO
              </button>
              <div className="grid grid-cols-2 gap-1">
                <Cmd title="Back (Shift+Space)" onClick={() => cueGo(-1)}>
                  <ChevronsLeft />
                </Cmd>
                <Cmd on={fx.blackout} color="#ef4444" title="Blackout (B)" onClick={() => st.setFx({ blackout: !fx.blackout })}>
                  <Power />
                </Cmd>
              </div>
            </div>
            <TouchFader label="Grand" value={fx.blackout ? 0 : fx.master} onChange={(master) => st.setFx({ master, blackout: false })} color="#f4f4f5" />
          </div>
        </Pane>
      </div>
    </div>
  );
}
