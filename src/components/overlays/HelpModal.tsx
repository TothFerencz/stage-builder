"use client";

import { Keyboard, X } from "lucide-react";
import { Kbd } from "../ui";

const ROWS: [string, string][] = [
  ["1–0 · Q W E Y U I O … · any assigned key", "Play a cue"],
  ["A", "Open / close the store"],
  ["Tab", "Switch view: front → top → 3D"],
  ["Delete / Backspace", "Delete selection"],
  ["⌘/Ctrl + D", "Duplicate"],
  ["⌘/Ctrl + Z · ⌘/Ctrl + ⇧ + Z", "Undo · redo"],
  ["⌘/Ctrl + A · Esc", "Select all · clear selection"],
  ["⌘/Ctrl + S", "Save to browser"],
  ["Arrows (+ ⇧)", "Nudge (5 cm / 1 m)"],
  ["R / ⇧ + R", "Rotate selection ±15°"],
  ["P", "Lighting console mode on/off"],
  ["F", "Fit all"],
  ["B", "Blackout"],
  ["S · C", "Strobe · Chase"],
  ["T", "Tap tempo – effects lock to your taps"],
  ["⇧ + T", "Follow mode: lights move only when you tap"],
  ["Space + drag / right button", "Pan the view (2D)"],
  ["Alt while dragging", "Disable snapping"],
  ["?", "This window"],
];

export default function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="sb-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" onMouseDown={onClose}>
      <div className="sb-modal max-h-full w-full max-w-lg overflow-y-auto p-4 sm:p-7" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Keyboard className="h-5 w-5 text-cyan-300" />
            Keyboard shortcuts
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="divide-y divide-white/[0.05]">
          {ROWS.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 py-2 text-sm">
              <Kbd className="text-[11px]">{k}</Kbd>
              <span className="text-right text-zinc-300">{v}</span>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-5 text-zinc-500">
          Assign your own key to any stored cue on the Cues tab. Assigned keys take precedence over the shortcuts above.
        </p>
      </div>
    </div>
  );
}
