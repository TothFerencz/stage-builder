"use client";

import { ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Btn, Kbd } from "../ui";

/** Closes a popover when clicking outside of `ref`. */
export function useOutsideClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!open) return;
    const h = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeRef.current();
    };
    window.addEventListener("pointerdown", h);
    return () => window.removeEventListener("pointerdown", h);
  }, [open]);
  return ref;
}

/** Dropdown menu button. */
export function Menu({ label, icon, children }: { label: string; icon?: ReactNode; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <Btn variant="ghost" active={open} onClick={() => setOpen((v) => !v)}>
        {icon}
        <span className="hidden md:inline">{label}</span>
        <ChevronDown />
      </Btn>
      {open && (
        <div className="sb-pop absolute left-0 top-10 z-50 w-[min(16rem,calc(100vw-1.5rem))] sm:w-auto sm:min-w-64 rounded-xl border border-white/10 bg-zinc-900/95 p-1.5 shadow-2xl shadow-black/60 backdrop-blur-xl">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ icon, children, onClick, hint }: { icon: ReactNode; children: ReactNode; onClick: () => void; hint?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-zinc-200 hover:bg-white/[0.07] [&>svg]:h-4 [&>svg]:w-4 [&>svg]:text-zinc-400"
    >
      {icon}
      <span className="flex-1">{children}</span>
      {hint && <Kbd>{hint}</Kbd>}
    </button>
  );
}
