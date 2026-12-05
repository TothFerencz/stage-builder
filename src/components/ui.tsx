"use client";

import { ChevronDown } from "lucide-react";
import { Children, type ReactNode, useState } from "react";
import { tr } from "@/lib/i18n";

/** Translates plain-text children (English keys, see i18n); elements pass through. */
export function tx(node: ReactNode): ReactNode {
  if (typeof node === "string") return tr(node);
  if (Array.isArray(node)) return Children.map(node, (c) => (typeof c === "string" ? tr(c) : c));
  return node;
}

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

// collapsed panel sections, remembered across reloads (keyed by section title)
const SECTIONS_KEY = "stage-builder:collapsed-sections";
let collapsedCache: Set<string> | null = null;
function collapsedSet(): Set<string> {
  if (!collapsedCache) {
    try {
      collapsedCache = new Set(JSON.parse(localStorage.getItem(SECTIONS_KEY) || "[]"));
    } catch {
      collapsedCache = new Set();
    }
  }
  return collapsedCache;
}
function setCollapsed(id: string, v: boolean) {
  const s = collapsedSet();
  if (v) s.add(id);
  else s.delete(id);
  try {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify([...s]));
  } catch {
    /* storage full / disabled */
  }
}

export function Section({
  title,
  children,
  right,
  icon,
  collapsible = true,
  defaultOpen = true,
}: {
  title: string;
  children: ReactNode;
  right?: ReactNode;
  icon?: ReactNode;
  collapsible?: boolean;
  /** Closed until the user opens it (remembered like every section). */
  defaultOpen?: boolean;
}) {
  // counts in titles ("Devices · 4") must not change the key
  const key = title.replace(/\d+/g, "#");
  const [open, setOpen] = useState(() => !collapsible || (defaultOpen ? !collapsedSet().has(key) : collapsedSet().has(`+${key}`)));
  const toggle = () => {
    // open-by-default sections remember being closed, closed-by-default ones being opened
    if (defaultOpen) setCollapsed(key, open);
    else setCollapsed(`+${key}`, !open);
    setOpen(!open);
  };
  return (
    <section className="mx-2 my-2 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
      <div className={cx("flex items-center justify-between gap-2", open && "mb-2.5")}>
        {collapsible ? (
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            title={tr(open ? "Collapse" : "Expand")}
            className="-m-1 flex min-w-0 flex-1 items-center gap-1.5 rounded-md p-1 text-left text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-400 hover:text-zinc-200"
          >
            <ChevronDown className={cx("h-3.5 w-3.5 shrink-0 text-zinc-600 transition-transform", !open && "-rotate-90")} />
            {icon && <span className="text-zinc-500 [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>}
            <span className="truncate">{tr(title)}</span>
          </button>
        ) : (
          <h3 className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
            {icon && <span className="text-zinc-500 [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>}
            {tr(title)}
          </h3>
        )}
        {open && right}
      </div>
      {open && <div className="space-y-2.5">{children}</div>}
    </section>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  format,
  accent = "brand",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  accent?: "brand" | "cool" | "amber";
}) {
  const pct = ((value - min) / (max - min)) * 100;
  const color = { brand: "#f2b13d", cool: "#93c5fd", amber: "#fbbf24" }[accent];
  return (
    <label className="block">
      <div className="mb-1 flex justify-between text-[11.5px] text-zinc-400">
        <span>{tx(label)}</span>
        <span className="font-mono text-[11px] tabular-nums text-zinc-200">
          {format ? format(value) : `${+value.toFixed(2)}${unit}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="sb-range w-full"
        style={{ background: `linear-gradient(90deg, ${color} ${pct}%, rgba(255,255,255,0.08) ${pct}%)`, color }}
      />
    </label>
  );
}

export function NumField({
  label,
  value,
  onChange,
  step = 0.1,
  min,
  max,
  className,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  className?: string;
}) {
  return (
    <label
      className={cx(
        "flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-black/30 px-2 py-1 text-xs focus-within:border-brand-400/50",
        className,
      )}
    >
      <span className="shrink-0 text-[10px] font-semibold text-zinc-500">{label}</span>
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={Number.isFinite(value) ? +value.toFixed(3) : 0}
        onChange={(e) => {
          let v = parseFloat(e.target.value);
          if (!Number.isFinite(v)) return;
          if (min !== undefined) v = Math.max(min, v);
          if (max !== undefined) v = Math.min(max, v);
          onChange(v);
        }}
        className="w-full min-w-0 bg-transparent font-mono tabular-nums text-zinc-100 outline-none"
      />
    </label>
  );
}

type BtnVariant = "default" | "ghost" | "danger" | "primary";

export function Btn({
  children,
  onClick,
  active,
  title,
  className = "",
  disabled,
  variant = "default",
  size = "md",
}: {
  children: ReactNode;
  onClick?: () => void;
  active?: boolean;
  title?: string;
  className?: string;
  disabled?: boolean;
  variant?: BtnVariant;
  size?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      title={title && tr(title)}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all disabled:pointer-events-none disabled:opacity-35 [&>svg]:h-3.5 [&>svg]:w-3.5 [&>svg]:shrink-0",
        size === "sm" ? "px-2 py-1 text-[11px]" : "px-2.5 py-1.5 text-xs",
        active
          ? "bg-brand-400 text-zinc-950 shadow-[0_0_16px_-4px_rgba(242,177,61,0.55)]"
          : variant === "primary"
            ? "bg-brand-400 text-zinc-950 hover:bg-brand-300"
            : variant === "danger"
              ? "bg-red-500/10 text-red-300 hover:bg-red-500/20"
              : variant === "ghost"
                ? "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                : "border border-white/[0.06] bg-white/[0.04] text-zinc-300 hover:border-white/[0.12] hover:bg-white/[0.08] hover:text-white",
        className,
      )}
    >
      {tx(children)}
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { id: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div className={cx("flex rounded-lg border border-white/[0.06] bg-black/30 p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          title={o.title && tr(o.title)}
          onClick={() => onChange(o.id)}
          className={cx(
            "flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all [&>svg]:h-3.5 [&>svg]:w-3.5",
            value === o.id ? "bg-white/[0.12] text-white shadow-inner" : "text-zinc-400 hover:text-zinc-100",
          )}
        >
          {tx(o.label)}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: ReactNode }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-2 text-xs text-zinc-300">
      {tx(label)}
      <span className={cx("relative h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-brand-400" : "bg-white/10")}>
        <span className={cx("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} />
      </span>
    </button>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cx(
        "inline-flex min-w-[20px] items-center justify-center rounded-md border border-white/15 bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-200 shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export const SWATCHES = [
  "#ffffff",
  "#fff2cc",
  "#ef4444",
  "#f97316",
  "#facc15",
  "#22c55e",
  "#22d3ee",
  "#3b82f6",
  "#8b5cf6",
  "#e879f9",
  "#f43f5e",
];

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          title={c}
          onClick={() => onChange(c)}
          className={cx(
            "h-[18px] w-[18px] rounded-full transition-transform hover:scale-125",
            value.toLowerCase() === c ? "ring-2 ring-white ring-offset-2 ring-offset-zinc-950" : "ring-1 ring-white/15",
          )}
          style={{ background: c, boxShadow: `0 0 10px ${c}80` }}
        />
      ))}
      <label
        className="relative h-[18px] w-[18px] cursor-pointer overflow-hidden rounded-full ring-1 ring-white/30"
        style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}
        title={tr("Custom color")}
      >
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.03] text-zinc-500 [&>svg]:h-5 [&>svg]:w-5">
        {icon}
      </div>
      <div className="mb-1 text-sm font-medium text-zinc-200">{tr(title)}</div>
      <div className="text-xs leading-5 text-zinc-500">{tx(children)}</div>
    </div>
  );
}

/** Toolbar button look (the strip above the stage view). */
export const TOOL = "flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors [&>svg]:h-3.5 [&>svg]:w-3.5";
export const TOOL_ON = "border-brand-400/40 bg-brand-400/10 text-brand-200";
export const TOOL_OFF = "border-white/[0.07] bg-white/[0.03] text-zinc-400 hover:border-white/15 hover:text-white";
