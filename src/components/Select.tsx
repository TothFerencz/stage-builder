"use client";

import { Check, ChevronDown } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "./ui";

export interface SelectOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Plain text for type-ahead and the button when `label` is not a string. */
  text?: string;
  hint?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
}

/**
 * The app's dropdown (instead of the native <select>): styled list in a portal, so it is never
 * clipped by scrolling panels; opens upwards when there is no room below; full keyboard control.
 */
export function Select<T extends string>({
  value,
  options,
  onChange,
  placeholder = "Select…",
  icon,
  className,
  menuClassName,
  title,
  size = "md",
  variant = "field",
}: {
  value: T | null;
  options: SelectOption<T>[];
  onChange: (v: T) => void;
  placeholder?: ReactNode;
  icon?: ReactNode;
  className?: string;
  menuClassName?: string;
  title?: string;
  size?: "sm" | "md";
  /** field: bordered input look; chip: floating toolbar button. */
  variant?: "field" | "chip";
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; up: boolean; maxH: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ s: "", t: 0 });
  const id = useId();
  const current = options.find((o) => o.value === value);

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 8;
    const above = r.top - 8;
    const want = Math.min(320, options.length * 34 + 10);
    const up = below < want && above > below;
    setPos({ left: r.left, top: up ? r.top - 4 : r.bottom + 4, width: r.width, up, maxH: Math.max(120, Math.min(320, up ? above : below)) });
  }, [options.length]);

  const openMenu = () => {
    place();
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = (focus = true) => {
    setOpen(false);
    if (focus) btn.current?.focus();
  };
  const pick = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    onChange(o.value);
    close();
  };

  // follow the button while scrolling / resizing; close on outside click
  useLayoutEffect(() => {
    if (!open) return;
    const on = () => place();
    window.addEventListener("resize", on);
    window.addEventListener("scroll", on, true);
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!btn.current?.contains(t) && !list.current?.contains(t)) close(false);
    };
    window.addEventListener("pointerdown", down);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("pointerdown", down);
    };
  }, [open, place]);

  useEffect(() => {
    if (open) list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const step = (d: number) => {
    if (!options.length) return;
    let i = active;
    for (let n = 0; n < options.length; n++) {
      i = (i + d + options.length) % options.length;
      if (!options[i].disabled) break;
    }
    setActive(i);
  };

  const onKey = (e: React.KeyboardEvent) => {
    // the app's global shortcuts must not see keys meant for the list
    e.stopPropagation();
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    if (e.key === "ArrowDown") step(1);
    else if (e.key === "ArrowUp") step(-1);
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(options.length - 1);
    else if (e.key === "Enter" || e.key === " ") pick(active);
    else if (e.key === "Escape" || e.key === "Tab") return close(e.key === "Escape");
    else if (e.key.length === 1) {
      const now = performance.now();
      typed.current = { s: (now - typed.current.t < 700 ? typed.current.s : "") + e.key.toLowerCase(), t: now };
      const i = options.findIndex((o) => (o.text ?? (typeof o.label === "string" ? o.label : "")).toLowerCase().startsWith(typed.current.s));
      if (i >= 0) setActive(i);
    } else return;
    e.preventDefault();
  };

  const label = current ? current.label : <span className="text-zinc-500">{placeholder}</span>;

  return (
    <>
      <button
        ref={btn}
        type="button"
        title={title}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKey}
        className={cx(
          "flex min-w-0 items-center gap-1.5 text-left transition-colors [&>svg]:shrink-0",
          variant === "field"
            ? cx(
                "w-full rounded-lg border bg-black/30 text-zinc-200",
                size === "sm" ? "h-7 px-2 text-[11.5px]" : "h-8 px-2.5 text-xs",
                open ? "border-brand-400/60" : "border-white/[0.08] hover:border-white/[0.16]",
              )
            : cx(
                "rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-lg shadow-black/50 backdrop-blur",
                open ? "border-brand-400/60 bg-black/70 text-white" : "border-white/10 bg-black/60 text-zinc-300 hover:text-white",
              ),
          className,
        )}
      >
        {icon && <span className="shrink-0 text-zinc-400 [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronDown className={cx("h-3.5 w-3.5 text-zinc-500 transition-transform", open && "rotate-180")} />
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={list}
            id={id}
            role="listbox"
            tabIndex={-1}
            onKeyDown={onKey}
            style={{
              left: Math.min(pos.left, window.innerWidth - Math.max(pos.width, 180) - 8),
              top: pos.up ? undefined : pos.top,
              bottom: pos.up ? window.innerHeight - pos.top : undefined,
              minWidth: Math.max(pos.width, 180),
              maxHeight: pos.maxH,
            }}
            className={cx(
              "sb-pop fixed z-[100] overflow-y-auto rounded-xl border border-white/10 bg-zinc-900/95 p-1 shadow-2xl shadow-black/60 backdrop-blur-xl",
              pos.up && "origin-bottom",
              menuClassName,
            )}
          >
            {options.map((o, i) => {
              const sel = o.value === value;
              return (
                <div
                  key={o.value}
                  role="option"
                  aria-selected={sel}
                  aria-disabled={o.disabled}
                  data-i={i}
                  onPointerEnter={() => !o.disabled && setActive(i)}
                  onClick={() => pick(i)}
                  className={cx(
                    "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px]",
                    o.disabled ? "cursor-not-allowed opacity-40" : "",
                    i === active && !o.disabled ? "bg-white/[0.08] text-white" : "text-zinc-300",
                  )}
                >
                  {o.icon && <span className="shrink-0 text-zinc-400 [&>svg]:h-3.5 [&>svg]:w-3.5">{o.icon}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{o.label}</span>
                    {o.hint && <span className="block truncate text-[10.5px] text-zinc-500">{o.hint}</span>}
                  </span>
                  <Check className={cx("h-3.5 w-3.5 shrink-0 text-brand-300", !sel && "invisible")} />
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
