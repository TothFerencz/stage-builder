"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { cx } from "../ui";

// ---------------------------------------------------------------- housing

/** Matte anodized module with a thin accent stripe (modern desk look). */
export function Module({ title, children, className, style, accent = "#f2b13d" }: { title: string; children: ReactNode; className?: string; style?: CSSProperties; accent?: string }) {
  return (
    <div
      className={cx("relative rounded-[14px] px-3 pb-3 pt-7", className)}
      style={{
        // live meters / tiles inside repaint only this module, not the whole desk
        contain: "layout paint",
        background: "linear-gradient(180deg, #16171c 0%, #101115 100%)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06), 0 0 0 1px rgba(0,0,0,0.9), 0 10px 24px -12px rgba(0,0,0,0.9)",
        ...style,
      }}
    >
      <div className="absolute left-3 right-3 top-2.5 flex items-center gap-2">
        <span className="h-[3px] w-4 rounded-full" style={{ background: accent, boxShadow: `0 0 8px ${accent}` }} />
        <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-zinc-400">{title}</span>
        <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent" />
      </div>
      {children}
    </div>
  );
}

export function Silk({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("select-none text-center text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-500", className)}>{children}</div>;
}

/** OLED display (black background, crisp white/cyan text). */
export function Oled({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={cx("relative overflow-hidden rounded-[6px] font-mono text-[11px] leading-[14px] text-zinc-100", className)}
      style={{ background: "#020203", boxShadow: "inset 0 0 0 1px #000, 0 0 0 1px rgba(255,255,255,0.05)", ...style }}
    >
      {children}
    </div>
  );
}

/** Touchscreen with a glass bezel and reflection. */
export function TouchScreen({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={cx("relative rounded-[10px] p-[6px]", className)}
      style={{ background: "linear-gradient(180deg,#050506,#0b0b0e)", boxShadow: "0 0 0 1px #000, inset 0 0 0 1px rgba(255,255,255,0.06)", ...style }}
    >
      <div className="relative h-full overflow-hidden rounded-[6px] bg-[#0a0c12]" style={{ boxShadow: "inset 0 0 30px rgba(0,0,0,0.8)" }}>
        {children}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: "linear-gradient(155deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0) 35%)" }}
        />
      </div>
    </div>
  );
}

/** Touchscreen tab bar. */
export function ScreenTabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string }[] }) {
  return (
    <div className="flex border-b border-white/[0.07] bg-[#0f121a]">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={cx(
            "relative flex-1 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors",
            value === t.id ? "text-white" : "text-zinc-500 hover:text-zinc-300",
          )}
        >
          {t.label}
          {value === t.id && <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-brand-400 shadow-[0_0_8px_#f2b13d]" />}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- RGB key

export function Key({
  children,
  lit,
  led = "#f2b13d",
  onDown,
  onUp,
  onClick,
  w = 52,
  h = 34,
  big,
  blink,
  title,
  className,
  idle = true,
}: {
  children: ReactNode;
  lit?: boolean;
  led?: string;
  onDown?: () => void;
  onUp?: () => void;
  onClick?: () => void;
  w?: number;
  h?: number;
  big?: boolean;
  blink?: boolean;
  title?: string;
  className?: string;
  /** Faint backlight in the key color while off. */
  idle?: boolean;
}) {
  const [pressed, setPressed] = useState(false);
  const release = () => {
    if (!pressed) return;
    setPressed(false);
    onUp?.();
  };
  return (
    <button
      type="button"
      title={title}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setPressed(true);
        onDown?.();
      }}
      onPointerUp={() => {
        if (pressed) onClick?.();
        release();
      }}
      onPointerCancel={release}
      onLostPointerCapture={release}
      className={cx("relative shrink-0 select-none overflow-hidden rounded-[7px] transition-[transform,box-shadow,background] duration-75", blink && lit && "animate-pulse", className)}
      style={{
        width: w,
        height: h,
        transform: pressed ? "scale(0.95)" : undefined,
        background: lit ? `linear-gradient(180deg, ${led}55, ${led}26)` : "linear-gradient(180deg, #24262c, #1a1b20)",
        boxShadow: lit
          ? `0 0 0 1px ${led}, 0 0 16px -3px ${led}, inset 0 1px 0 rgba(255,255,255,0.25)`
          : `0 0 0 1px #000, inset 0 0 0 1px ${idle ? led + "30" : "rgba(255,255,255,0.05)"}, inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 0 #000`,
      }}
    >
      <span
        className={cx("relative flex h-full flex-col items-center justify-center px-0.5 text-center font-semibold uppercase leading-[10px] [overflow-wrap:anywhere] [hyphens:auto]", big ? "text-[15px] tracking-[0.18em]" : "text-[9px] tracking-[0.02em]")}
        style={{ color: lit ? "#fff" : "#b6b8c2", textShadow: lit ? `0 0 8px ${led}` : undefined }}
      >
        {children}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------- motorized fader with LED meter

export function Fader({ value, onChange, height = 170, color = "#f2b13d" }: { value: number; onChange: (v: number) => void; height?: number; color?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const CAP = 30;
  const set = (clientY: number) => {
    const r = ref.current!.getBoundingClientRect();
    const k = r.height / height; // console scaling
    const y = (clientY - r.top) / k;
    onChange(Math.max(0, Math.min(1, 1 - (y - CAP / 2) / (height - CAP))));
  };
  const SEG = 14;
  return (
    <div className="flex items-stretch gap-1.5">
      {/* LED meter */}
      <div className="flex w-[5px] flex-col-reverse justify-between py-[14px]" style={{ height }}>
        {Array.from({ length: SEG }, (_, i) => {
          const on = value > i / SEG + 0.001;
          return <span key={i} className="h-[6px] w-full rounded-[1px]" style={{ background: on ? (i > SEG * 0.85 ? "#f87171" : color) : "#16171b", boxShadow: on ? `0 0 4px ${color}` : undefined }} />;
        })}
      </div>
      <div
        ref={ref}
        className="relative w-[38px] cursor-ns-resize touch-none"
        style={{ height }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          set(e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) set(e.clientY);
        }}
        onWheel={(e) => onChange(Math.max(0, Math.min(1, value - e.deltaY * 0.0008)))}
      >
        <div className="absolute bottom-2 left-1/2 top-2 w-[4px] -translate-x-1/2 rounded-full bg-black" style={{ boxShadow: "0 0 0 1px rgba(255,255,255,0.05)" }} />
        <div
          className="absolute left-0 right-0 rounded-[6px]"
          style={{
            height: CAP,
            top: (1 - value) * (height - CAP),
            transition: "top 50ms linear",
            background: "linear-gradient(180deg, #2c2e35 0%, #191a1f 48%, #101115 52%, #22242a 100%)",
            boxShadow: "0 4px 8px rgba(0,0,0,0.9), 0 0 0 1px #000, inset 0 1px 0 rgba(255,255,255,0.14)",
          }}
        >
          <div className="absolute left-1.5 right-1.5 top-1/2 h-[3px] -translate-y-1/2 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- encoder with LED ring

export function Encoder({
  onDelta,
  label,
  value,
  ring,
  color = "#f2b13d",
  size = 58,
}: {
  onDelta: (d: number) => void;
  label: string;
  value: string;
  /** 0..1 for the LED ring. */
  ring: number | null;
  color?: string;
  size?: number;
}) {
  const [angle, setAngle] = useState(0);
  const last = useRef(0);
  const turn = (d: number, fine: boolean) => {
    const k = fine ? 0.25 : 1;
    setAngle((a) => a + d * 3 * k);
    onDelta(d * k);
  };
  const SEG = 27;
  const outer = size + 22;
  return (
    <div className="flex flex-col items-center gap-1.5">
      <Oled className="w-full px-1.5 py-1 text-center">
        <div className="text-[8.5px] tracking-[0.14em]" style={{ color }}>
          {label}
        </div>
        <div className="text-[12px] font-semibold">{value}</div>
      </Oled>
      <div
        className="relative cursor-ns-resize touch-none"
        title="Drag up/down or scroll (Shift: fine)"
        style={{ width: outer, height: outer }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = e.clientY;
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const dy = last.current - e.clientY;
          last.current = e.clientY;
          if (dy) turn(dy, e.shiftKey);
        }}
        onWheel={(e) => turn(-Math.sign(e.deltaY) * 3, e.shiftKey)}
      >
        {/* LED ring (270°) */}
        {Array.from({ length: SEG }, (_, i) => {
          const a = -135 + (270 / (SEG - 1)) * i;
          const on = ring !== null && i / (SEG - 1) <= ring + 0.001;
          return (
            <span
              key={i}
              className="absolute left-1/2 top-1/2 h-[6px] w-[3px] rounded-full"
              style={{
                transform: `translate(-50%,-50%) rotate(${a}deg) translateY(-${outer / 2 - 4}px)`,
                background: on ? color : "#1c1d22",
                boxShadow: on ? `0 0 5px ${color}` : undefined,
              }}
            />
          );
        })}
        <div
          className="absolute rounded-full"
          style={{
            inset: 11,
            transform: `rotate(${angle}deg)`,
            background: "radial-gradient(circle at 50% 40%, #2b2d33 0 45%, #17181c 46%), repeating-conic-gradient(#202126 0deg 4deg, #2d2f35 4deg 8deg)",
            boxShadow: "0 5px 10px rgba(0,0,0,0.9), 0 0 0 1px #000, inset 0 1px 1px rgba(255,255,255,0.15)",
          }}
        >
          <div className="absolute left-1/2 top-[4px] h-[30%] w-[2px] -translate-x-1/2 rounded-full bg-white" />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- safety switch

export function CoverSwitch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open || on) return;
    const t = setTimeout(() => setOpen(false), 4000);
    return () => clearTimeout(t);
  }, [open, on]);
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative h-[60px] w-[48px]" style={{ perspective: 220 }}>
        <div className="absolute inset-0 rounded-[7px]" style={{ background: "linear-gradient(180deg,#1d1e23,#121317)", boxShadow: "0 0 0 1px #000, inset 0 1px 0 rgba(255,255,255,0.06)" }} />
        <button
          type="button"
          disabled={!open}
          onClick={() => {
            if (on) {
              onChange(false);
              setOpen(false);
            } else onChange(true);
          }}
          className="absolute left-1/2 top-1/2 h-[30px] w-[12px] rounded-full transition-transform"
          style={{
            transform: `translate(-50%, -50%) translateY(${on ? -6 : 6}px)`,
            background: on ? "linear-gradient(90deg,#b91c1c,#f87171 45%,#991b1b)" : "linear-gradient(90deg,#5b5e66,#9a9da5 45%,#4b4e56)",
            boxShadow: on ? "0 0 10px #ef4444" : "0 2px 3px rgba(0,0,0,0.8)",
          }}
        />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="absolute inset-0 flex origin-top items-center justify-center rounded-[7px] transition-transform duration-300"
          style={{
            pointerEvents: open ? "none" : "auto",
            transform: open ? "rotateX(-112deg)" : "rotateX(0deg)",
            background: "linear-gradient(180deg, rgba(248,113,113,0.55), rgba(185,28,28,0.75))",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4), 0 0 0 1px rgba(0,0,0,0.6)",
            backfaceVisibility: "hidden",
          }}
          title="Lift the cover"
        >
          <span className="text-[7.5px] font-bold tracking-[0.14em] text-white/90">SAFETY</span>
        </button>
      </div>
      <div className="flex items-center gap-1">
        <span className={cx("h-[6px] w-[6px] rounded-full", on && "animate-pulse")} style={{ background: on ? "#ef4444" : "#2a0b0b", boxShadow: on ? "0 0 6px #ef4444" : undefined }} />
        <Silk>{label}</Silk>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- color wheel and XY pad

function hsvToHex(h: number, s: number, v: number) {
  const f = (n: number) => {
    const k = (n + h * 6) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  const c = (x: number) => Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${c(f(5))}${c(f(3))}${c(f(1))}`;
}

export function hexToHs(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: ((h / 6) % 1 + 1) % 1, s: max ? d / max : 0 };
}

export function ColorWheel({ size, value, onPick }: { size: number; value: string | null; onPick: (hex: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    c.width = c.height = size * 2;
    const ctx = c.getContext("2d")!;
    const r = size;
    const img = ctx.createImageData(size * 2, size * 2);
    for (let y = 0; y < size * 2; y++) {
      for (let x = 0; x < size * 2; x++) {
        const dx = x - r;
        const dy = y - r;
        const d = Math.hypot(dx, dy) / r;
        if (d > 1) continue;
        const h = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1;
        const hex = hsvToHex(h, d, 1);
        const n = parseInt(hex.slice(1), 16);
        const i = (y * size * 2 + x) * 4;
        img.data[i] = (n >> 16) & 255;
        img.data[i + 1] = (n >> 8) & 255;
        img.data[i + 2] = n & 255;
        img.data[i + 3] = d > 0.985 ? 120 : 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [size]);
  const pick = (e: React.PointerEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dx = (e.clientX - rect.left) / rect.width - 0.5;
    const dy = (e.clientY - rect.top) / rect.height - 0.5;
    const d = Math.min(1, Math.hypot(dx, dy) * 2);
    const h = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1;
    onPick(hsvToHex(h, d, 1));
  };
  const hs = value ? hexToHs(value) : null;
  return (
    <div
      className="relative cursor-crosshair touch-none rounded-full"
      style={{ width: size, height: size, boxShadow: "0 0 0 2px #000, 0 0 24px rgba(0,0,0,0.8)" }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e);
      }}
    >
      <canvas ref={ref} className="h-full w-full rounded-full" />
      {hs && (
        <span
          className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white"
          style={{
            left: size / 2 + Math.cos(hs.h * Math.PI * 2) * hs.s * (size / 2),
            top: size / 2 + Math.sin(hs.h * Math.PI * 2) * hs.s * (size / 2),
            background: value!,
            boxShadow: "0 0 0 1px #000, 0 0 8px rgba(0,0,0,0.8)",
          }}
        />
      )}
    </div>
  );
}

/** XY pad for relative movement (pan / tilt). */
export function XYPad({ size, x, y, onMove, onStart }: { size: number; x: number; y: number; onMove: (dx: number, dy: number) => void; onStart: () => void }) {
  const start = useRef<{ x: number; y: number; k: number } | null>(null);
  return (
    <div
      className="relative cursor-move touch-none overflow-hidden rounded-[8px]"
      style={{
        width: size,
        height: size,
        background:
          "linear-gradient(rgba(242,177,61,0.12) 1px, transparent 1px) 0 0 / 25% 25%, linear-gradient(90deg, rgba(242,177,61,0.12) 1px, transparent 1px) 0 0 / 25% 25%, radial-gradient(circle, #0f1a24, #070a10)",
        boxShadow: "inset 0 0 0 1px rgba(242,177,61,0.25)",
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        start.current = { x: e.clientX, y: e.clientY, k: r.width / size };
        onStart();
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        onMove((e.clientX - s.x) / s.k / size, (e.clientY - s.y) / s.k / size);
      }}
      onPointerUp={() => (start.current = null)}
    >
      <span className="absolute left-1/2 top-0 h-full w-px bg-brand-400/25" />
      <span className="absolute left-0 top-1/2 h-px w-full bg-brand-400/25" />
      <span
        className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand-300"
        style={{ left: `${50 + x * 50}%`, top: `${50 + y * 50}%`, boxShadow: "0 0 12px #f2b13d", background: "rgba(242,177,61,0.25)" }}
      />
      <span className="absolute bottom-1 right-2 text-[9px] font-semibold tracking-[0.14em] text-brand-300/60">PAN ↔ · TILT ↕</span>
    </div>
  );
}

// ---------------------------------------------------------------- touchscreen chip

export function Chip({ on, onClick, children, color = "#f2b13d" }: { on: boolean; onClick: () => void; children: ReactNode; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx("rounded-md px-2 py-1.5 text-[11px] font-semibold transition-all active:scale-95", on ? "text-zinc-950" : "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]")}
      style={on ? { background: color, boxShadow: `0 0 12px -2px ${color}` } : undefined}
    >
      {children}
    </button>
  );
}
