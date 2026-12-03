"use client";

import { useState } from "react";
import LiveRig from "./LiveRig";
import { LOOKS, PROGRAM } from "./rigProgram";

const SWATCH_HEX = ["#e879f9", "#22d3ee", "#a78bfa", "#eef2ff", "#3b82f6"];
const GROUPS = [
  { g: "A", name: "Beams", c: "#e879f9" },
  { g: "B", name: "Washes", c: "#a78bfa" },
  { g: "C", name: "LED bars", c: "#22d3ee" },
];

/**
 * A self-running miniature of the studio, drawn in code: window chrome, the live rig,
 * a desk panel and the cue bar. It follows the rig's automatic show and takes no input.
 */
export default function StudioDemo() {
  const [step, setStep] = useState(0);
  const p = PROGRAM[step] ?? PROGRAM[0];
  const look = LOOKS[p.look];

  return (
    <div className="lp-demo pointer-events-none select-none overflow-hidden rounded-[22px]" aria-hidden>
      {/* title bar */}
      <div className="flex h-11 items-center gap-3 border-b border-white/[0.06] bg-[#0b0b13] px-4">
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </div>
        <div className="ml-2 hidden text-[12.5px] text-[#c3c6d4] sm:block">
          Stage Builder <span className="text-[#5b5f72]">/</span> Festival main stage
        </div>
        <div className="mx-auto flex rounded-lg border border-white/[0.06] bg-black/30 p-0.5 text-[11.5px] sm:mx-0 sm:ml-auto">
          <span className="rounded-md bg-white/[0.1] px-2.5 py-0.5 text-white">Front</span>
          <span className="px-2.5 py-0.5 text-[#7d8196]">Top</span>
          <span className="px-2.5 py-0.5 text-[#7d8196]">3D</span>
        </div>
        <div className="hidden items-center gap-1.5 rounded-lg border border-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-[#c3c6d4] sm:flex">
          <span className="lp-demo-beat h-1.5 w-1.5 rounded-full bg-[#e879f9]" />
          118 BPM
        </div>
      </div>

      <div className="flex">
        {/* stage */}
        <div className="relative min-w-0 flex-1">
          <LiveRig compact onStep={setStep} className="relative h-[300px] overflow-hidden bg-[#05050a] sm:h-[420px]" />
          <div className="absolute right-3 top-3 rounded-md border border-white/[0.08] bg-black/50 px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-[#9aa0b4] backdrop-blur">
            Front view
          </div>
        </div>

        {/* desk panel */}
        <div className="hidden w-[250px] shrink-0 flex-col gap-4 border-l border-white/[0.06] bg-[#0b0b13] p-4 md:flex">
          <div>
            <div className="mb-2 text-[11px] text-[#7d8196]">Effect</div>
            <div className="grid grid-cols-2 gap-1">
              {LOOKS.map((l) => (
                <span
                  key={l.id}
                  className="rounded-lg border px-2 py-1.5 text-[11.5px] transition-colors duration-500"
                  style={
                    l.id === look.id
                      ? { borderColor: "transparent", background: "#22d3ee", color: "#05050a", boxShadow: "0 0 16px -4px #22d3ee" }
                      : { borderColor: "rgb(255 255 255 / 0.06)", background: "rgb(255 255 255 / 0.03)", color: "#9aa0b4" }
                  }
                >
                  {l.name}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 text-[11px] text-[#7d8196]">Color</div>
            <div className="flex gap-1.5">
              {SWATCH_HEX.map((c, i) => (
                <span
                  key={c}
                  className="h-5 w-5 rounded-full transition-shadow duration-500"
                  style={{ background: c, boxShadow: i === p.color ? `0 0 0 2px #0b0b13, 0 0 0 3.5px ${c}, 0 0 12px ${c}` : undefined }}
                />
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 text-[11px] text-[#7d8196]">Groups</div>
            <div className="space-y-2.5">
              {GROUPS.map((g, i) => (
                <div key={g.g} className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold text-[#05050a]" style={{ background: g.c }}>
                    {g.g}
                  </span>
                  <span className="w-14 text-[11.5px] text-[#c3c6d4]">{g.name}</span>
                  <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                    <span className="lp-demo-fader absolute inset-y-0 left-0 rounded-full" style={{ background: g.c, animationDelay: `${-i * 1.7}s` }} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* cue bar */}
      <div className="flex h-14 items-center gap-1.5 overflow-hidden border-t border-white/[0.06] bg-[#0b0b13] px-3">
        {LOOKS.map((l, i) => {
          const on = l.id === look.id;
          const c = SWATCH_HEX[PROGRAM.find((x) => x.look === i)?.color ?? 0];
          return (
            <span
              key={l.id}
              className="flex h-9 shrink-0 items-center gap-2 rounded-xl border pl-2.5 pr-2 text-[12px] transition-[background-color,box-shadow,border-color] duration-500"
              style={
                on
                  ? { background: `${c}22`, borderColor: "transparent", boxShadow: `inset 0 0 0 1px ${c}aa, 0 0 22px -8px ${c}`, color: "#fff" }
                  : { borderColor: "rgb(255 255 255 / 0.06)", background: "rgb(255 255 255 / 0.025)", color: "#c3c6d4" }
              }
            >
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: c, boxShadow: on ? `0 0 8px ${c}` : undefined }} />
              {l.name}
              <span className="rounded border border-white/15 px-1 font-mono text-[10px] text-[#9aa0b4]">{l.key}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
