"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ExecutorSection from "./sections/ExecutorSection";
import MasterSection from "./sections/MasterSection";
import PlaybackSection from "./sections/PlaybackSection";
import ProgrammerSection from "./sections/ProgrammerSection";
import SelectionSection from "./sections/SelectionSection";
import { useFixtures } from "./shared";

/** The console is laid out at a fixed design size and scaled to the available width. */
const DESIGN_W = 2096;
const DESIGN_H = 436;

/** Lighting console shown under the stage in console mode (P). */
export default function Console() {
  const outer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fixtures = useFixtures();

  const say = (m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(""), 2500);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    const el = outer.current!;
    const ro = new ResizeObserver(() => setScale(Math.min(1.1, el.clientWidth / DESIGN_W)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outer} className="relative shrink-0 overflow-hidden" style={{ height: (DESIGN_H + 14) * scale }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: DESIGN_W, height: DESIGN_H + 14, transform: `scale(${scale})` }}>
        <div
          className="absolute inset-x-0 top-0 rounded-t-[20px]"
          style={{
            height: DESIGN_H,
            background: "linear-gradient(180deg, #0d0e12 0%, #08090b 100%)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 -10px 40px rgba(0,0,0,0.7)",
          }}
        >
          <div
            className="absolute inset-x-[40px] top-0 h-[2px] rounded-full"
            style={{ background: "linear-gradient(90deg, transparent, #22d3ee, #a78bfa, #f472b6, transparent)", boxShadow: "0 0 14px #22d3ee" }}
          />
          <div className="absolute right-[26px] top-[6px] flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.4em] text-zinc-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
            SB-4096 · Lighting Control
          </div>
          <div className="absolute inset-x-[18px] bottom-[10px] top-[24px] flex items-stretch justify-between gap-[10px]">
            <SelectionSection fixtures={fixtures} />
            <ProgrammerSection fixtures={fixtures} msg={msg} say={say} />
            <ExecutorSection />
            <PlaybackSection say={say} />
            <MasterSection say={say} />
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
