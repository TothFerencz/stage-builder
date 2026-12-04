"use client";

import { Gauge, Play, Sparkles, Square } from "lucide-react";
import { useEffect, useRef } from "react";
import { engine } from "@/lib/engine";
import { SHOWS } from "@/lib/shows";
import { useStage } from "@/store/useStage";
import { TempoPanel } from "../TapPad";
import { Btn, cx, Section } from "../ui";

function Progress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = -1;
    const loop = () => {
      const v = Math.round(engine.showProgress() * 500) / 500;
      if (bar.current && v !== last) {
        last = v;
        bar.current.style.transform = `scaleX(${v})`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
      <div ref={bar} className="h-full w-full origin-left scale-x-0 rounded-full bg-brand-400" />
    </div>
  );
}

export default function ShowPanel() {
  const show = useStage((s) => s.show);
  const cur = show ? SHOWS.find((x) => x.id === show.id) : null;
  const step = cur && show ? cur.steps[show.step] : null;

  return (
    <div className="pb-4">
      <Section title="Now playing" icon={<Sparkles />}>
        {cur && step ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-1.5 rounded-full" style={{ background: cur.color, boxShadow: `0 0 12px ${cur.color}` }} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-white">{cur.name}</div>
                <div className="text-[11px] text-zinc-400">
                  {show!.step + 1}/{cur.steps.length} · <span className="text-brand-300">{step.label ?? "step"}</span> · {step.beats} beats
                </div>
              </div>
              <Btn variant="danger" onClick={() => engine.stopShow()}>
                <Square />
                Stop
              </Btn>
            </div>
            <Progress />
            <div className="flex gap-1">
              {cur.steps.map((st, i) => (
                <span
                  key={i}
                  title={st.label}
                  className={cx("h-1 flex-1 rounded-full", i === show!.step ? "bg-brand-300" : i < show!.step ? "bg-white/30" : "bg-white/10")}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="text-xs text-zinc-500">No show running. Pick one below – steps follow the tempo and your taps.</div>
        )}
      </Section>

      <Section title="Tempo" icon={<Gauge />}>
        <TempoPanel />
      </Section>

      <div className="space-y-1.5 px-2">
        {SHOWS.map((s) => {
          const active = show?.id === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => (active ? engine.stopShow() : engine.startShow(s.id))}
              className={cx(
                "group flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all",
                active ? "border-transparent bg-white/[0.07]" : "border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]",
              )}
              style={active ? { boxShadow: `inset 0 0 0 1px ${s.color}, 0 0 20px -8px ${s.color}` } : undefined}
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-950"
                style={{ background: s.color, boxShadow: `0 0 14px -4px ${s.color}` }}
              >
                {active ? <Square className="h-3.5 w-3.5" fill="currentColor" /> : <Play className="h-3.5 w-3.5" fill="currentColor" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-zinc-100">{s.name}</span>
                <span className="block text-[11px] leading-4 text-zinc-500">{s.desc}</span>
              </span>
              <span className="font-mono text-[10px] text-zinc-600">{s.steps.length} steps</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
