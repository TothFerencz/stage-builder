"use client";

import { Footprints, Minus, Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import { FX_RATES } from "@/lib/constants";
import { engine } from "@/lib/engine";
import { musicalRate } from "@/lib/fx";
import { useStage } from "@/store/useStage";
import { Btn, cx, Kbd } from "./ui";

/**
 * Beat lamp as a CSS animation (opacity only, runs on the compositor): JS just keeps the
 * animation's period and phase in step with the beat clock a few times a second.
 */
export function BeatLamp({ color = "#f2b13d", className }: { color?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const bpm = useStage((s) => s.bpm);
  useEffect(() => {
    const sync = () => {
      const el = ref.current;
      if (!el) return;
      const period = 60 / Math.max(1, bpm);
      el.style.animationDuration = `${period}s`;
      el.style.animationDelay = `${-engine.beatPhase() * period}s`;
    };
    sync();
    const id = window.setInterval(sync, 1000);
    return () => window.clearInterval(id);
  }, [bpm]);
  return (
    <span
      ref={ref}
      className={cx("beat-lamp inline-block h-2.5 w-2.5 rounded-full", className)}
      style={{ background: color, boxShadow: `0 0 12px ${color}` }}
    />
  );
}

/** Compact tap button for the cue bar: tap tempo + phase sync, shows BPM. */
export function TapButton({ className }: { className?: string }) {
  const bpm = useStage((s) => s.bpm);
  const follow = useStage((s) => s.beatFollow);
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        engine.tap();
      }}
      title={follow ? "Follow mode: the lights move only when you tap (T · ⇧T to switch off)" : "Tap the tempo (T) · ⇧T: follow mode"}
      className={cx(
        "flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3 transition-transform active:scale-90",
        follow ? "border-brand-400/60 bg-brand-500/15" : "border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.07]",
        className,
      )}
    >
      <BeatLamp />
      <span className="text-left leading-none">
        <span className="block text-[11px] font-bold tracking-[0.14em] text-brand-200">TAP</span>
        <span className="block font-mono text-[10px] text-zinc-400">{bpm} BPM</span>
      </span>
    </button>
  );
}

/** Tempo section: big tap pad, BPM nudge, follow mode and musical FX rate. */
export function TempoPanel() {
  const bpm = useStage((s) => s.bpm);
  const follow = useStage((s) => s.beatFollow);
  const speed = useStage((s) => s.fx.speed);
  const { setBpm, setBeatFollow, setFx } = useStage.getState();
  const rate = musicalRate(speed);

  return (
    <div className="space-y-2">
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            engine.tap();
          }}
          className={cx(
            "relative flex w-24 flex-col items-center justify-center gap-1 rounded-xl border py-2 transition-transform active:scale-90",
            follow ? "border-brand-400/70 bg-brand-500/20" : "border-brand-400/30 bg-brand-500/10",
          )}
        >
          <BeatLamp className="h-3 w-3" />
          <span className="text-sm font-bold tracking-[0.2em] text-brand-100">TAP</span>
          <Kbd className="text-[9px]">T</Kbd>
        </button>
        <div className="flex flex-1 flex-col justify-between gap-1.5">
          <div className="flex items-center gap-1">
            <Btn size="sm" onClick={() => setBpm(bpm - 1)} title="−1 BPM">
              <Minus />
            </Btn>
            <div className="flex-1 text-center">
              <span className="font-mono text-xl font-semibold text-white">{bpm}</span>
              <span className="ml-1 text-[10px] text-zinc-500">BPM</span>
            </div>
            <Btn size="sm" onClick={() => setBpm(bpm + 1)} title="+1 BPM">
              <Plus />
            </Btn>
          </div>
          <div className="flex gap-1">
            <Btn size="sm" className="flex-1" onClick={() => setBpm(bpm / 2)} title="Half time">
              ÷2
            </Btn>
            <Btn size="sm" className="flex-1" onClick={() => setBpm(bpm * 2)} title="Double time">
              ×2
            </Btn>
            <Btn size="sm" className="flex-1" onClick={() => engine.tap(undefined, true)} title="Restart the bar on this beat (no tempo change)">
              Sync
            </Btn>
          </div>
          <Btn size="sm" active={follow} onClick={() => setBeatFollow(!follow)} title="⇧T · the effects advance only when you tap">
            <Footprints />
            Follow my taps
          </Btn>
        </div>
      </div>
      <div>
        <div className="mb-1 text-[11.5px] text-zinc-400">FX rate (relative to the beat)</div>
        <div className="grid grid-cols-5 gap-1">
          {FX_RATES.map((r) => (
            <Btn key={r.id} size="sm" active={rate === r.id} onClick={() => setFx({ speed: r.id })} className="px-0">
              {r.label}
            </Btn>
          ))}
        </div>
      </div>
      <p className="text-[10.5px] leading-4 text-zinc-500">
        Tap <Kbd className="text-[9px]">T</Kbd> on the beat: tempo and phase lock to you. With <b className="text-zinc-300">Follow</b> on, the lights only step when you tap.
      </p>
    </div>
  );
}
