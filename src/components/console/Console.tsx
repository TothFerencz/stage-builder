"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import ExecutorSection from "./sections/ExecutorSection";
import MasterSection from "./sections/MasterSection";
import PlaybackSection from "./sections/PlaybackSection";
import ProgrammerSection from "./sections/ProgrammerSection";
import SelectionSection from "./sections/SelectionSection";
import { useFixtures } from "./shared";
import { useT } from "@/lib/i18n";
import { cx } from "../ui";

/** The console is laid out at a fixed design size and scaled to the available width. */
const DESIGN_W = 2096;
const DESIGN_H = 436;
/** Design width of the first page (touchscreen, command line, master) with margins. */
const BASE_W = 506 + 372 + 232 + 2 * 14 + 36;
/** Executors, playback (with the gap before them). */
const EXEC_W = 614;
const PLAY_W = 360;

/** Lighting console shown under the stage in console mode (P). */
export default function Console() {
  const outer = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(1400);
  const [page, setPage] = useState(0);
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fixtures = useFixtures();
  const t = useT();

  const say = (m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(""), 2500);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    const el = outer.current!;
    const ro = new ResizeObserver(() => setAvail(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // never taller than ~42% of the window: the stage above must stay visible
  const hScale = ((typeof window === "undefined" ? 900 : window.innerHeight) * 0.42) / (DESIGN_H + 14);
  const scale = Math.min(1.1, hScale, avail / BASE_W);
  // the chassis always runs edge to edge
  const W = avail / scale;
  const paged = W < DESIGN_W;
  // on a split desk the first page takes the executors (or the playback) too when they fit
  const room = W - BASE_W;
  const extra: "exec" | "play" | null = !paged ? null : room >= EXEC_W ? "exec" : room >= PLAY_W ? "play" : null;
  const show = (p: number) => !paged || page === p;
  const execPage = extra === "exec" ? 0 : 1;
  const playPage = extra === "play" ? 0 : 1;

  return (
    <div>
      {paged && (
        <div className="mb-1.5 flex items-center gap-1">
          {[t("Programmer + encoders"), extra === "exec" ? t("Playback") : extra === "play" ? t("Faders") : t("Faders + playback")].map((l, i) => (
            <button
              key={l}
              type="button"
              onClick={() => setPage(i)}
              className={cx(
                "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors",
                page === i ? "bg-brand-400 text-zinc-950" : "bg-white/[0.05] text-zinc-400 hover:text-white",
              )}
            >
              {i + 1} · {l}
            </button>
          ))}
          <span className="ml-1 text-[10.5px] text-zinc-600">{t("Wider window: the whole desk on one page")}</span>
        </div>
      )}
    <div ref={outer} className="relative shrink-0 overflow-hidden" style={{ height: (DESIGN_H + 14) * scale }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: DESIGN_H + 14, transform: `scale(${scale})`, contain: "layout paint" }}>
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
            style={{ background: "linear-gradient(90deg, transparent, #f2b13d, transparent)", boxShadow: "0 0 14px #f2b13d" }}
          />
          <div className="absolute right-[26px] top-[6px] flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.4em] text-zinc-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
            SB-4096 · Lighting Control
          </div>
          <div className="absolute inset-x-[18px] bottom-[10px] top-[24px] flex items-stretch justify-center gap-[14px]">
            {show(0) && <SelectionSection fixtures={fixtures} />}
            {show(0) && <ProgrammerSection fixtures={fixtures} msg={msg} say={say} />}
            {show(execPage) && <ExecutorSection />}
            {show(playPage) && <PlaybackSection say={say} />}
            <MasterSection say={say} />
          </div>
        </div>
        <div
          className="absolute inset-x-[10px] bottom-0 h-[14px] rounded-b-[12px]"
          style={{ background: "linear-gradient(180deg, #141519 0%, #060607 100%)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.07), 0 4px 10px rgba(0,0,0,0.8)" }}
        />
      </div>
    </div>
    </div>
  );
}
