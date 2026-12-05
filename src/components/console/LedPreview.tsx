"use client";

import type { LedMode } from "@/lib/types";

/**
 * A small moving picture of an LED content (CSS only, no canvas): what the screen will show,
 * in its colour. Used as the touch tiles of the video console.
 */
export function LedPreview({ mode, color, className = "", live = true }: { mode: LedMode; color: string; className?: string; live?: boolean }) {
  const c = color;
  // only live tiles move (hovered ones too, see globals.css): a grid of always-running
  // animations kept the compositor busy every frame
  const base = `led-anim relative overflow-hidden rounded-[6px] bg-black ${live ? "" : "led-still"} ${className}`;
  // transform-only scroll (runs on the compositor, unlike an animated background-position)
  const slide = (image: string, s: string) => (
    <div className={base}>
      <div className="absolute inset-y-0 left-0 w-[400%]" style={{ backgroundImage: image, backgroundSize: "50% 100%", animation: `ledSlide ${s} linear infinite` }} />
    </div>
  );
  switch (mode) {
    case "off":
      return <div className={base} />;
    case "solid":
      return <div className={base} style={{ backgroundColor: c }} />;
    case "rainbow":
      return slide("linear-gradient(90deg,#ef4444,#facc15,#22c55e,#22d3ee,#3b82f6,#a855f7,#ef4444)", "3s");
    case "wave":
      return slide(`repeating-linear-gradient(100deg, ${c} 0 12%, #000 24%, ${c} 36%)`, "2.4s");
    case "pulse":
    case "beat":
      return (
        <div className={base}>
          <div className="absolute inset-0" style={mode === "beat" ? { backgroundColor: c, animation: `ledPulse 0.5s ease-in-out infinite` } : { backgroundImage: `radial-gradient(circle, ${c} 0%, transparent 70%)`, animation: `ledPulse 1.2s ease-in-out infinite` }} />
        </div>
      );
    case "checker":
      return <div className={base} style={{ backgroundImage: `conic-gradient(${c} 25%, #000 0 50%, ${c} 0 75%, #000 0)`, backgroundSize: "25% 50%", animation: "ledPulse 1s steps(2) infinite" }} />;
    case "plasma":
      return (
        <div className={base}>
          <div className="absolute -inset-1/2" style={{ backgroundImage: `conic-gradient(from 0deg, ${c}, #000, ${c}88, #000, ${c})`, animation: "ledSpin 4s linear infinite" }} />
        </div>
      );
    case "tunnel":
      return <div className={base} style={{ backgroundImage: `repeating-radial-gradient(circle, ${c} 0 6%, #000 6% 14%)`, animation: "ledPulse 0.9s ease-in-out infinite" }} />;
    case "scan":
      return (
        <div className={base}>
          <div className="absolute inset-y-0 w-1/4" style={{ backgroundImage: `linear-gradient(90deg, transparent, ${c}, transparent)`, animation: "ledScan 1.6s linear infinite" }} />
        </div>
      );
    case "bars":
      return (
        <div className={`${base} flex items-end gap-[2px] px-[3px]`}>
          {[0.1, 0.5, 0.2, 0.7, 0.35, 0.9, 0.15, 0.6].map((d, i) => (
            <div key={i} className="h-full flex-1 origin-bottom" style={{ backgroundImage: `linear-gradient(to top, ${c}, ${c}55)`, animation: `ledBars ${0.6 + d * 0.5}s ease-in-out ${-d}s infinite` }} />
          ))}
        </div>
      );
    case "stars":
      return (
        <div className={base}>
          {[
            [12, 20],
            [40, 60],
            [70, 25],
            [85, 70],
            [25, 75],
            [55, 40],
          ].map(([x, y], i) => (
            <span key={i} className="absolute h-[3px] w-[3px] rounded-full" style={{ left: `${x}%`, top: `${y}%`, backgroundColor: c, boxShadow: `0 0 4px ${c}`, animation: `ledTwinkle ${1 + i * 0.3}s ease-in-out ${-i * 0.4}s infinite` }} />
          ))}
        </div>
      );
  }
  return <div className={base} style={{ backgroundColor: c }} />;
}
