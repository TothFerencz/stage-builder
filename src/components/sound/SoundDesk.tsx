"use client";

import { Headphones, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef } from "react";
import { engine } from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { type ChannelDef, meterLevels, PLAYBACK, type Strip, stripOf, useMixer } from "@/lib/mixer";
import { useStageChannels } from "@/lib/stageChannels";
import { onFrame } from "@/lib/ticker";
import { cx } from "../ui";

/** All meters of the desk in one shared frame callback; the DOM is touched only on change. */
function useMeters(root: React.RefObject<HTMLDivElement | null>, defs: React.RefObject<ChannelDef[]>) {
  useEffect(() => {
    const last = new WeakMap<HTMLElement, number>();
    return onFrame((now) => {
      const el = root.current;
      if (!el) return;
      const lv = meterLevels(defs.current, engine.clock.beat, now / 1000, engine.particles.list.length > 0);
      el.querySelectorAll<HTMLElement>("[data-meter]").forEach((m) => {
        const id = m.dataset.meter!;
        // the right side of a stereo pair moves a little differently
        const k = m.dataset.side === "r" ? 0.93 + 0.07 * Math.sin(now / 90) : 1;
        const v = Math.round((lv[id] ?? 0) * k * 40) / 40;
        if (last.get(m) === v) return;
        last.set(m, v);
        m.style.transform = `scaleY(${v})`;
      });
    }, 30);
  }, [root, defs]);
}

function Meter({ id, h, w = 8, side }: { id: string; h: number; w?: number; side?: "r" }) {
  return (
    <div className="relative overflow-hidden rounded-sm bg-black/60" style={{ height: h, width: w }}>
      <div
        data-meter={id}
        data-side={side}
        className="absolute inset-0 origin-bottom scale-y-0 bg-[linear-gradient(to_top,#22c55e_0%,#22c55e_60%,#facc15_80%,#ef4444_100%)] transition-transform duration-75"
      />
    </div>
  );
}

/** Vertical fader (a rotated range input keeps keyboard and wheel support). */
function Fader({ value, onChange, h, title }: { value: number; onChange: (v: number) => void; h: number; title: string }) {
  return (
    <input
      type="range"
      min={0}
      max={1}
      step={0.01}
      value={value}
      title={`${title}: ${Math.round(value * 100)}%`}
      onChange={(e) => onChange(Number(e.target.value))}
      onWheel={(e) => onChange(Math.max(0, Math.min(1, value - Math.sign(e.deltaY) * 0.02)))}
      className="cursor-pointer accent-brand-400 [direction:rtl] [writing-mode:vertical-lr]"
      style={{ height: h }}
    />
  );
}

function Knob({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const fmt = min < 0 && max === 12 ? `${value > 0 ? "+" : ""}${value.toFixed(0)}` : value === 0 ? "C" : value < 0 ? `L${Math.round(-value * 100)}` : `R${Math.round(value * 100)}`;
  return (
    <label className="flex w-full flex-col items-center gap-0.5" title={label}>
      <span className="flex w-full justify-between text-[9px] font-semibold uppercase text-zinc-500">
        {label}
        <span className="font-mono text-zinc-300">{fmt}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={max === 12 ? 1 : 0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(0)}
        className="h-1 w-full cursor-pointer accent-zinc-300"
      />
    </label>
  );
}

function ChannelStrip({ ch, compact, desk }: { ch: ChannelDef; compact?: boolean; desk?: boolean }) {
  const t = useT();
  const id = ch.id;
  const s = useMixer((m) => stripOf(m, id));
  const setStrip = useMixer((m) => m.setStrip);
  const set = (p: Partial<Strip>) => setStrip(id, p);
  return (
    <div
      className={cx(
        "flex flex-col items-center gap-1.5 rounded-xl border border-white/[0.06] bg-white/[0.03] p-1.5",
        desk ? "min-w-0 flex-1 px-3" : compact ? "w-[68px] shrink-0" : "w-[84px] shrink-0",
      )}
    >
      <div className="h-1 w-full rounded-full" style={{ background: ch.color }} />
      <div className="w-full truncate text-center text-[11px] font-semibold text-zinc-100" title={ch.real ? t(ch.label) : `${t(ch.label)} · ${ch.live ? t("simulated live band") : ch.patched ? t("NO SIGNAL") : t("NOT PATCHED")}`}>
        {ch.num ? `${ch.num} ` : ""}
        {t(ch.label)}
        {!ch.real && <span className="ml-0.5 text-[8.5px] font-normal text-zinc-500">sim</span>}
      </div>
      {!compact && (
        <>
          <Knob label={t("Hi")} value={s.hi} min={-12} max={12} onChange={(hi) => set({ hi })} />
          <Knob label={t("Mid")} value={s.mid} min={-12} max={12} onChange={(mid) => set({ mid })} />
          <Knob label={t("Lo")} value={s.lo} min={-12} max={12} onChange={(lo) => set({ lo })} />
        </>
      )}
      <Knob label={t("Pan")} value={s.pan} min={-1} max={1} onChange={(pan) => set({ pan })} />
      <div className="flex w-full gap-1">
        <button
          type="button"
          onClick={() => set({ mute: !s.mute })}
          className={cx("flex-1 rounded-md py-0.5 text-[10px] font-bold", s.mute ? "bg-red-500 text-white" : "bg-white/[0.06] text-zinc-400 hover:text-white")}
          title={t("Mute")}
        >
          M
        </button>
        <button
          type="button"
          onClick={() => set({ solo: !s.solo })}
          className={cx("flex-1 rounded-md py-0.5 text-[10px] font-bold", s.solo ? "bg-amber-400 text-zinc-950" : "bg-white/[0.06] text-zinc-400 hover:text-white")}
          title={t("Solo")}
        >
          S
        </button>
      </div>
      <div className="flex items-end gap-1.5">
        <Fader value={s.fader} onChange={(fader) => set({ fader })} h={desk ? 168 : 96} title={t(ch.label)} />
        <Meter id={id} h={desk ? 168 : 96} w={desk ? 10 : 8} />
      </div>
      <span className="font-mono text-[10px] tabular-nums text-zinc-400">{Math.round(s.fader * 100)}</span>
    </div>
  );
}

function MasterStrip({ compact, desk }: { compact?: boolean; desk?: boolean }) {
  const t = useT();
  const master = useMixer((m) => m.master);
  const setMaster = useMixer((m) => m.setMaster);
  const reset = useMixer((m) => m.reset);
  return (
    <div className={cx("flex shrink-0 flex-col items-center gap-1.5 rounded-xl border border-brand-400/30 bg-brand-400/[0.06] p-1.5", desk ? "w-[170px]" : compact ? "w-[72px]" : "w-[92px]")}>
      <div className="h-1 w-full rounded-full bg-brand-400" />
      <div className="text-[11px] font-bold uppercase tracking-wider text-brand-200">{t("Master")}</div>
      <button
        type="button"
        onClick={() => setMaster(master > 0 ? 0 : 0.85)}
        className={cx("flex w-full items-center justify-center gap-1 rounded-md py-1 text-[10px] font-bold", master === 0 ? "bg-red-500 text-white" : "bg-white/[0.06] text-zinc-300 hover:text-white")}
        title={t("Mute everything")}
      >
        {master === 0 ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
      </button>
      <div className="flex items-end gap-1.5">
        <Fader value={master} onChange={setMaster} h={desk ? 290 : compact ? 96 : 144} title={t("Master")} />
        <Meter id="master" h={desk ? 290 : compact ? 96 : 144} w={desk ? 12 : 8} />
        <Meter id="master" side="r" h={desk ? 290 : compact ? 96 : 144} w={desk ? 12 : 8} />
      </div>
      <span className="font-mono text-[10px] tabular-nums text-brand-200">{Math.round(master * 100)}</span>
      <button type="button" onClick={reset} title={t("Reset the desk")} className="rounded-md p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-white">
        <RotateCcw className="h-3 w-3" />
      </button>
    </div>
  );
}

const NOTE =
  "Music and SFX are real channels. EQ and pan work on a loaded audio file; a YouTube video follows the fader, mute and master. Stage inputs (mics, drums, amps) play a simulated band along with the music.";

/** Sound desk for the side panel. */
export default function SoundDesk() {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const stage = useStageChannels();
  const defs = useRef<ChannelDef[]>([]);
  useEffect(() => {
    defs.current = [...stage, ...PLAYBACK];
  }, [stage]);
  useMeters(root, defs);
  return (
    <div ref={root} className="flex flex-col gap-2 p-2.5">
      <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
        <Headphones className="h-3.5 w-3.5" />
        {t("Sound desk")}
      </div>
      <div className="flex flex-wrap gap-1.5 pb-1">
        {[...stage, ...PLAYBACK].map((c) => (
          <ChannelStrip key={c.id} ch={c} compact />
        ))}
        <MasterStrip compact />
      </div>
      {!stage.length && <p className="text-[11px] leading-4 text-amber-200/80">{t("No stage inputs yet: place mics or instruments on the stage (Build → Band & mics) and wire them to the stagebox.")}</p>}
      <p className="text-[10.5px] leading-4 text-zinc-500">{t(NOTE)}</p>
    </div>
  );
}
