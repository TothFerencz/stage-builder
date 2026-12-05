"use client";

import { create } from "zustand";

/**
 * Key hold detection, as on a real console: a short tap latches (the cue / effect stays on),
 * holding the key longer is a flash: it only lasts while the key is down and the previous look
 * comes back on release. The HUD shows what is held and for how long.
 */
export const HOLD_MS = 320;

export interface Held {
  /** KeyboardEvent.code of the held key. */
  code: string;
  label: string;
  color: string;
  since: number;
}

export const useHold = create<{
  held: Held[];
  cueCard: Held | null;
  press: (h: Held) => void;
  release: (code: string) => void;
  showCueCard: (h: Held) => void;
  clearCueCard: () => void;
}>((set) => ({
  held: [],
  cueCard: null,
  press: (h) => set((s) => ({ held: [...s.held.filter((x) => x.code !== h.code), h] })),
  release: (code) => set((s) => ({ held: s.held.filter((x) => x.code !== code) })),
  showCueCard: (cueCard) => set({ cueCard }),
  clearCueCard: () => set({ cueCard: null }),
}));

/**
 * Pointer handlers for an on-screen button that behaves like a console key: `press` acts at
 * once and returns the undo for a flash; a hold longer than HOLD_MS is undone on release.
 */
const pending = new Map<string, { at: number; undo: () => void }>();

export function holdHandlers(id: string, label: string, color: string, press: () => () => void, cue = false) {
  // the press survives re-renders (the press itself changes the store): kept outside React
  const end = () => {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    useHold.getState().release(id);
    if (performance.now() - p.at >= HOLD_MS) p.undo();
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      if (pending.has(id)) return;
      const at = performance.now();
      pending.set(id, { at, undo: press() });
      useHold.getState().press({ code: id, label, color, since: at });
      if (cue) useHold.getState().showCueCard({ code: id, label, color, since: at });
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
  };
}
