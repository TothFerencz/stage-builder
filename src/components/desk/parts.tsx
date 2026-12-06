"use client";

import { useRef } from "react";
import { cx } from "../ui";

/**
 * Building blocks of the software consoles (in the spirit of onPC lighting software and VJ
 * software): windows with a title bar, pool tiles, touch faders and value bars. Flat and dark,
 * one accent colour, nothing imitates hardware.
 */

/** A console window: title bar (with optional tools on the right) and its content. */
export function Pane({ title, tools, children, className }: { title: string; tools?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-white/[0.07] bg-[#16171b]", className)}>
      <header className="flex h-7 shrink-0 items-center gap-2 border-b border-white/[0.06] bg-[#1d1f24] px-2.5">
        <span className="text-[11px] font-semibold text-zinc-300">{title}</span>
        <div className="ml-auto flex items-center gap-1">{tools}</div>
      </header>
      <div className="min-h-0 flex-1 overflow-auto p-1.5">{children}</div>
    </section>
  );
}

/** Small tab buttons in a pane's title bar. */
export function PaneTabs<T extends string>({ tabs, tab, onTab }: { tabs: { id: T; label: string }[]; tab: T; onTab: (t: T) => void }) {
  return (
    <div className="flex gap-0.5">
      {tabs.map((x) => (
        <button
          key={x.id}
          type="button"
          onClick={() => onTab(x.id)}
          className={cx("whitespace-nowrap rounded px-2 py-0.5 text-[10.5px] font-semibold", tab === x.id ? "bg-brand-400 text-zinc-950" : "text-zinc-400 hover:bg-white/[0.06] hover:text-white")}
        >
          {x.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A pool object: number in the corner, name, a colour bar. Selected = accent outline,
 * active (running) = green dot.
 */
export function PoolTile({
  n,
  name,
  sub,
  color,
  selected,
  active,
  onClick,
  title,
  swatch,
}: {
  n?: number | string;
  name: string;
  sub?: string;
  color?: string;
  selected?: boolean;
  active?: boolean;
  onClick: () => void;
  title?: string;
  /** Fill the tile with the colour (colour presets). */
  swatch?: boolean;
}) {
  return (
    <button
      type="button"
      title={title ?? name}
      onClick={onClick}
      className={cx(
        "relative flex h-[52px] min-w-0 flex-col justify-end overflow-hidden rounded-md border p-1.5 text-left transition-colors",
        selected ? "border-brand-400 bg-brand-400/[0.12]" : active ? "border-white/25 bg-white/[0.1]" : "border-white/[0.06] bg-[#202227] hover:bg-[#272a30]",
      )}
      style={swatch && color ? { background: `linear-gradient(160deg, ${color}, ${color}99)` } : undefined}
    >
      {n !== undefined && <span className={cx("absolute left-1.5 top-1 font-mono text-[9px]", swatch ? "text-black/55" : "text-zinc-500")}>{n}</span>}
      {active && <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />}
      <span className={cx("truncate text-[11px] font-semibold leading-tight", swatch ? "text-black/80" : "text-zinc-100")}>{name}</span>
      {sub && <span className={cx("truncate text-[9.5px] leading-tight", swatch ? "text-black/55" : "text-zinc-500")}>{sub}</span>}
      {color && !swatch && <span className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: color }} />}
    </button>
  );
}

/** Pointer drag on an element mapped to 0…1 along one axis (fader / value bar). */
function useDrag(axis: "x" | "y", onChange: (v: number) => void) {
  const el = useRef<HTMLDivElement>(null);
  const set = (e: React.PointerEvent) => {
    const r = el.current?.getBoundingClientRect();
    if (!r) return;
    const v = axis === "y" ? 1 - (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
    onChange(Math.round(Math.min(1, Math.max(0, v)) * 100) / 100);
  };
  return {
    ref: el,
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      set(e);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (e.buttons) set(e);
    },
  };
}

/** Touch fader: the whole column is the handle, the fill shows the level. Double-click = full. */
export function TouchFader({ value, onChange, color = "#f2b13d", label, top, dim }: { value: number; onChange: (v: number) => void; color?: string; label: string; top?: string; dim?: boolean }) {
  const drag = useDrag("y", onChange);
  return (
    <div className="flex h-full min-h-0 w-[54px] shrink-0 grow-0 flex-col gap-1">
      <div className="truncate rounded bg-black/30 px-1 py-0.5 text-center text-[10px] font-semibold" style={{ color: dim ? "#71717a" : color }}>
        {top ?? label}
      </div>
      <div
        {...drag}
        role="slider"
        aria-label={label}
        aria-valuenow={Math.round(value * 100)}
        tabIndex={0}
        onDoubleClick={() => onChange(1)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") onChange(Math.min(1, value + 0.05));
          else if (e.key === "ArrowDown") onChange(Math.max(0, value - 0.05));
        }}
        className="relative min-h-0 flex-1 cursor-ns-resize touch-none overflow-hidden rounded-md border border-white/[0.07] bg-[#0f1013]"
      >
        <div className="absolute inset-x-0 bottom-0" style={{ height: `${value * 100}%`, background: `linear-gradient(to top, ${color}40, ${color}${dim ? "40" : "a0"})` }} />
        <div className="absolute inset-x-0 h-[2px]" style={{ bottom: `calc(${value * 100}% - 1px)`, background: color }} />
        <span className="absolute inset-x-0 bottom-1 text-center font-mono text-[10px] font-semibold text-white/85">{Math.round(value * 100)}</span>
      </div>
      <div className="truncate text-center text-[10px] font-medium text-zinc-400">{label}</div>
    </div>
  );
}

/** Horizontal value bar (an encoder in software): drag or scroll; shows the value. */
export function ValueBar({ label, value, readout, onChange, onStep, color = "#f2b13d" }: { label: string; value: number; readout: string; onChange: (v: number) => void; onStep: (d: number) => void; color?: string }) {
  const drag = useDrag("x", onChange);
  return (
    <div
      {...drag}
      role="slider"
      aria-label={label}
      aria-valuenow={Math.round(value * 100)}
      tabIndex={0}
      onWheel={(e) => onStep(-Math.sign(e.deltaY))}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowUp") onStep(1);
        else if (e.key === "ArrowLeft" || e.key === "ArrowDown") onStep(-1);
      }}
      className="relative h-9 cursor-ew-resize touch-none overflow-hidden rounded-md border border-white/[0.07] bg-[#0f1013]"
    >
      <div className="absolute inset-y-0 left-0" style={{ width: `${value * 100}%`, background: `linear-gradient(90deg, ${color}25, ${color}70)` }} />
      <div className="relative flex h-full items-center justify-between px-2.5">
        <span className="text-[11px] font-semibold text-zinc-200">{label}</span>
        <span className="font-mono text-[11px] text-white">{readout}</span>
      </div>
    </div>
  );
}

/** Command button of the toolbar / playback. */
export function Cmd({
  children,
  onClick,
  on,
  color = "#f2b13d",
  title,
  onDown,
  onUp,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  on?: boolean;
  color?: string;
  title?: string;
  onDown?: () => void;
  onUp?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      className={cx(
        "flex h-8 shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[11px] font-semibold transition-colors [&>svg]:h-3.5 [&>svg]:w-3.5",
        on ? "text-zinc-950" : "bg-[#25272d] text-zinc-200 hover:bg-[#2e3138]",
        className,
      )}
      style={on ? { background: color } : undefined}
    >
      {children}
    </button>
  );
}
