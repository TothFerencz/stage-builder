"use client";

import { useRef } from "react";
import { cx } from "./ui";

/**
 * A vertical fader made for fingers as much as for the mouse: grab anywhere on the track and
 * slide; double-tap sets it to full. Value 0…1.
 */
export function TouchFader({
  value,
  onChange,
  label,
  color = "#f2b13d",
  height = 120,
  active = true,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
  color?: string;
  height?: number;
  active?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const set = (clientY: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r) return;
    onChange(Math.round(Math.min(1, Math.max(0, 1 - (clientY - r.top) / r.height)) * 100) / 100);
  };
  return (
    <div className="flex w-10 shrink-0 flex-col items-center gap-1.5">
      <span className="font-mono text-[10.5px] tabular-nums text-zinc-300">{Math.round(value * 100)}</span>
      <div
        ref={track}
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          set(e.clientY);
        }}
        onPointerMove={(e) => e.buttons && set(e.clientY)}
        onDoubleClick={() => onChange(1)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") onChange(Math.min(1, value + 0.05));
          else if (e.key === "ArrowDown") onChange(Math.max(0, value - 0.05));
          else return;
          e.preventDefault();
        }}
        className="relative w-8 cursor-ns-resize touch-none rounded-xl bg-black/40 ring-1 ring-white/[0.08] focus-visible:ring-brand-400"
        style={{ height }}
      >
        <div
          className={cx("absolute inset-x-0 bottom-0 rounded-xl transition-[height] duration-75", !active && "opacity-40")}
          style={{ height: `${value * 100}%`, background: `linear-gradient(to top, ${color}55, ${color}bb)` }}
        />
        <div className="absolute inset-x-0.5 h-2.5 rounded-md bg-zinc-100 shadow-md" style={{ bottom: `calc(${value} * (100% - 10px))` }} />
      </div>
      <span className="max-w-full truncate text-center text-[10.5px] font-semibold text-zinc-300">{label}</span>
    </div>
  );
}
