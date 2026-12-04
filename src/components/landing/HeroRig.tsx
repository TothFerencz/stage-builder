"use client";

import { useEffect, useState } from "react";
import LiveRig from "./LiveRig";
import { LOOKS, PROGRAM, SWATCHES } from "./rigProgram";

/**
 * Landing hero: the live rig full-bleed, with the page headline laid over the crowd.
 * Keys 1 to 6 hold a look (as in the studio, where cues sit on the number keys);
 * 0 or Escape hands the rig back to its automatic show.
 */
export default function HeroRig({ children }: { children: React.ReactNode }) {
  const [playing, setPlaying] = useState(0);
  const [held, setHeld] = useState<number>();
  const current = held ?? playing;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable]")) return;
      const n = Number(e.key);
      if (e.key >= "1" && e.key <= String(PROGRAM.length)) setHeld(n - 1);
      else if (e.key === "0" || e.key === "Escape") setHeld(undefined);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <LiveRig onStep={setPlaying} selectedStep={held} className="hero">
      <div className="hero-copy site-container">{children}</div>

      <div className="hero-pads site-container">
        <p className="hero-hint" id="pads-hint">
          {held === undefined ? "Running its own show. Pick a look, or press 1 to 6, to take over." : "You have the rig. Pick the look again, or press 0, to let it run."}
        </p>
        <div className="pads" role="group" aria-labelledby="pads-hint">
          {PROGRAM.map(({ look, color }, i) => {
            const l = LOOKS[look];
            return (
              <button
                key={l.id}
                type="button"
                className="pad"
                aria-pressed={current === i}
                data-held={held === i || undefined}
                style={{ "--gel": SWATCHES[color].c } as React.CSSProperties}
                onClick={() => setHeld(held === i ? undefined : i)}
              >
                <kbd>{l.key}</kbd>
                <span>{l.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </LiveRig>
  );
}
