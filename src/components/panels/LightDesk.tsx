"use client";

import { Activity, Drum, Music, Pause, Play, Power, Rainbow, Repeat, Siren, Sun, Upload, Users, Waves } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMusicAudio } from "@/hooks/useAudioSettings";
import { audio } from "@/lib/audio";
import { COLOR_FX as COLORS, DIMMER_FX as DIMMERS, GROUPS, MOVEMENTS as MOVES } from "@/lib/constants";
import { useStage } from "@/store/useStage";
import { TempoPanel } from "../TapPad";
import { Btn, cx, Section, Segmented, Slider } from "../ui";

function AudioMeter() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = -1;
    const loop = () => {
      // transform only (no layout), and only when the value changes
      const v = Math.round(audio.level * 100);
      if (bar.current && v !== last) {
        last = v;
        bar.current.style.transform = `scaleX(${v / 100})`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
      <div ref={bar} className="h-full w-full origin-left scale-x-0 rounded-full bg-brand-400 transition-transform duration-75" />
    </div>
  );
}

function FxPad({ on, onClick, icon, label, color }: { on: boolean; onClick: () => void; icon: React.ReactNode; label: string; color: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-semibold transition-all [&>svg]:h-4 [&>svg]:w-4",
        on ? "border-transparent text-zinc-950" : "border-white/[0.06] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07] hover:text-white",
      )}
      style={on ? { background: color, boxShadow: `0 0 22px -4px ${color}` } : undefined}
    >
      {icon}
      {label}
    </button>
  );
}

export default function LightDesk() {
  const fx = useStage((s) => s.fx);
  const objects = useStage((s) => s.objects);
  const setFx = useStage((s) => s.setFx);
  const selectGroup = useStage((s) => s.selectGroup);
  const updateLights = useStage((s) => s.updateLights);
  const [track, setTrack] = useState(audio.fileName);
  const { playing, volume, setVolume } = useMusicAudio();
  const fileRef = useRef<HTMLInputElement>(null);

  const lights = objects.filter((o) => o.light);
  const count = (g: string) => lights.filter((o) => g === "all" || o.light!.group === g).length;
  const usedGroups = GROUPS.filter((g) => count(g) > 0);
  const groupIds = (g: string) => lights.filter((o) => g === "all" || o.light!.group === g).map((o) => o.id);
  const groupOn = (g: string) => lights.some((o) => (g === "all" || o.light!.group === g) && o.light!.on);

  return (
    <div className="pb-4">
      <Section title="Master" icon={<Sun />}>
        <Slider label="Grand master" value={fx.master} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(master) => setFx({ master })} />
        <Slider label="Haze" value={fx.haze} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} accent="cool" onChange={(haze) => setFx({ haze })} />
        <button
          type="button"
          onClick={() => setFx({ blackout: !fx.blackout })}
          className={cx(
            "flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold tracking-[0.2em] transition-all",
            fx.blackout ? "bg-red-500 text-white shadow-[0_0_24px_-2px_rgba(239,68,68,0.8)]" : "border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20",
          )}
        >
          <Power className="h-4 w-4" />
          BLACKOUT
        </button>
      </Section>

      <Section title="Groups" icon={<Users />}>
        <div className="space-y-1">
          {["all", ...usedGroups].map((g) => (
            <div key={g} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateLights(groupIds(g), { on: !groupOn(g) })}
                className={cx(
                  "flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-bold transition-all",
                  groupOn(g) ? "bg-brand-400 text-zinc-950 shadow-[0_0_12px_-2px_#f2b13d]" : "bg-white/[0.06] text-zinc-500",
                )}
                title="On / off"
              >
                {g === "all" ? "∗" : g}
              </button>
              <span className="flex-1 text-xs text-zinc-300">
                {g === "all" ? "All lights" : `Group ${g}`} <span className="text-zinc-600">· {count(g)}</span>
              </span>
              <Btn size="sm" onClick={() => selectGroup(g)}>
                Select
              </Btn>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Tempo · tap" icon={<Drum />}>
        <TempoPanel />
      </Section>

      <Section title="Effects" icon={<Activity />}>
        <div>
          <div className="mb-1 text-[11.5px] text-zinc-400">Target</div>
          <Segmented value={fx.target} onChange={(target) => setFx({ target })} options={["all", ...usedGroups].map((g) => ({ id: g, label: g === "all" ? "All" : g }))} />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <FxPad on={fx.strobe} onClick={() => setFx({ strobe: !fx.strobe })} icon={<Siren />} label="Strobe" color="#f8fafc" />
          <FxPad on={fx.rainbow} onClick={() => setFx({ rainbow: !fx.rainbow })} icon={<Rainbow />} label="Rainbow" color="#fb7185" />
          <FxPad on={fx.chase} onClick={() => setFx({ chase: !fx.chase })} icon={<Repeat />} label="Chase" color="#f2b13d" />
        </div>
        <div>
          <div className="mb-1 text-[11.5px] text-zinc-400">Movement (moving heads)</div>
          <div className="grid grid-cols-5 gap-1">
            {MOVES.map((m) => (
              <Btn key={m.id} size="sm" active={fx.movement === m.id} onClick={() => setFx({ movement: m.id })} className="px-0">
                {m.label}
              </Btn>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[11.5px] text-zinc-400">Dimmer effect</div>
          <div className="grid grid-cols-4 gap-1">
            {DIMMERS.map((m) => (
              <Btn key={m.id} size="sm" active={(fx.dimmerFx ?? "none") === m.id} onClick={() => setFx({ dimmerFx: m.id })} className="px-0">
                {m.label}
              </Btn>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[11.5px] text-zinc-400">Color effect</div>
          <div className="grid grid-cols-4 gap-1">
            {COLORS.map((m) => (
              <Btn key={m.id} size="sm" active={(fx.colorFx ?? "none") === m.id} onClick={() => setFx({ colorFx: m.id })} className="px-0">
                {m.label}
              </Btn>
            ))}
          </div>
          {(fx.colorFx === "twotone" || fx.colorFx === "gradient") && (
            <div className="mt-2 flex items-center gap-2 text-[11px] text-zinc-400">
              Colors:
              {(["colorA", "colorB"] as const).map((k) => (
                <label key={k} className="relative h-6 w-10 overflow-hidden rounded-md ring-1 ring-white/15" style={{ background: fx[k] ?? "#fff" }}>
                  <input type="color" value={fx[k] ?? "#ffffff"} onChange={(e) => setFx({ [k]: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
                </label>
              ))}
            </div>
          )}
        </div>
        <Slider label="Strobe rate" value={fx.strobeRate} min={1} max={20} step={0.5} unit=" Hz" accent="amber" onChange={(strobeRate) => setFx({ strobeRate })} />
      </Section>

      <Section title="Music" icon={<Music />}>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              await audio.load(f);
              setTrack(f.name);
              setFx({ audio: true });
            } catch {
              setTrack("Could not play this file.");
            }
          }}
        />
        <div className="flex gap-1.5">
          <Btn onClick={() => fileRef.current?.click()} className="flex-1">
            <Upload />
            Load music
          </Btn>
          <Btn disabled={!track} onClick={() => audio.toggle()}>
            {playing ? <Pause /> : <Play />}
          </Btn>
        </div>
        {track && <div className="truncate text-[11px] text-zinc-500">♪ {track}</div>}
        <Slider label="Music volume" value={volume} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={setVolume} />
        <Btn active={fx.audio} onClick={() => setFx({ audio: !fx.audio })} className="w-full">
          <Waves />
          Sound-reactive lights
        </Btn>
        <AudioMeter />
      </Section>
    </div>
  );
}
