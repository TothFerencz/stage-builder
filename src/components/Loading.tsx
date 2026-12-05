"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/** Spinner card: fills its positioned parent (`overlay`) or the whole window (`modal`). */
export function Loading({ label, modal = false }: { label: string; modal?: boolean }) {
  return (
    <div className={`${modal ? "fixed z-[60] bg-black/50" : "absolute z-20 bg-[#26282d]/80"} inset-0 flex items-center justify-center`} role="status" aria-live="polite">
      <div className="flex items-center gap-3 rounded-xl border border-white/[0.1] bg-[#1b1c20] px-4 py-3 text-[13px] font-semibold text-zinc-200 shadow-2xl">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-brand-400" />
        {label}
      </div>
    </div>
  );
}

/**
 * A part of the app that is only downloaded when it is first shown (consoles, dialogs, the cable
 * plan…), with a loading card meanwhile. Keeps the first load small and the idle app light.
 */
export function lazyPart<P extends object>(label: string, load: () => Promise<{ default: ComponentType<P> }>, modal = false) {
  return dynamic(load, { ssr: false, loading: () => <Loading label={label} modal={modal} /> });
}
