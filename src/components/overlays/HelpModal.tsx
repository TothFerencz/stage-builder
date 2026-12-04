"use client";

import { GraduationCap, Keyboard, X } from "lucide-react";
import { FEATURES } from "@/lib/features";
import { Btn, Kbd } from "../ui";

type HelpRow = [section: string, shortcut: string, description: string];

const ROWS: HelpRow[] = [
  ["Cues", "0–9", "Play cues 1–10 (preset cue order)"],
  ["Cues", "⇧ + any key", "Play a cue assigned to that shifted key"],
  ["Cues", "Cue key button", "Assign / clear a cue shortcut in the Cues panel"],
  ["Editor", "A", "Open / close the store"],
  ["Editor", "Tab", "Switch view: front → top → 3D"],
  ["Editor", "Delete / Backspace", "Delete selection"],
  ["Editor", "⌘/Ctrl + D", "Duplicate"],
  ["Editor", "⌘/Ctrl + Z · ⌘/Ctrl + ⇧ + Z", "Undo · redo"],
  ["Editor", "⌘/Ctrl + A · Esc", "Select all · clear selection"],
  ["Editor", "⌘/Ctrl + S", "Save to browser"],
  ["Editor", "Arrows (+ ⇧)", "Nudge (5 cm / 1 m)"],
  ["Editor", "R / ⇧ + R", "Rotate selection ±15°"],
  ["Editor", "L", "Lock / unlock the layout"],
  ["Editor", "N", "Work light on / off"],
  ...(FEATURES.viewpoints
    ? ([
        ["Console", "P", "Open / close console mode"],
        ["Console", "⇧ + P", "Open LED / video console"],
        ["Console", "V", "3D viewpoint: free → stage → crowd → FOH desk"],
        ["Console", "FOH viewpoint", "Click / drag the console: faders, flash, cue keys, GO, B.O."],
      ] as HelpRow[])
    : FEATURES.walk
      ? ([
        ["Editor", "V", "Walk the stage (first person)"],
        ["Editor", "W A S D · ⇧ · Space", "Walk · run · jump (walk mode)"],
        ] as HelpRow[])
      : []),
  ["Editor", "] · [", "Collapse side panel · cue rail"],
  ["Editor", "F", "Fit all"],
  ["Editor", "B", "Blackout"],
  ["Editor", "S · C", "Strobe · Chase"],
  ["Editor", "T", "Tap tempo · ⇧ + T follow mode"],
  ["Editor", "Space + drag / right button", "Pan the view (2D)"],
  ["Editor", "Drag gear", "Snap gear to nearby edges and decks"],
  ["Editor", "⇧ / Alt while dragging", "Lift / free placement"],
  ["Editor", "?", "This window"],
];

export default function HelpModal({ onClose, openTour }: { onClose: () => void; openTour: () => void }) {
  return (
    <div className="sb-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" onMouseDown={onClose}>
      <div className="sb-modal max-h-full w-full max-w-lg overflow-y-auto p-4 sm:p-7" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Keyboard className="h-5 w-5 text-brand-300" />
            Keyboard shortcuts
          </h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="divide-y divide-white/[0.05]">
          {ROWS.map(([section, k, v], i) => (
            <div key={`${section}-${k}`}>
            {(i === 0 || ROWS[i - 1][0] !== section) && <h3 className="pt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-300">{section}</h3>}
            <div className="flex items-center justify-between gap-4 py-2 text-sm">
              <Kbd className="text-[11px]">{k}</Kbd>
              <span className="text-right text-zinc-300">{v}</span>
            </div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-xs leading-5 text-zinc-500">
          Assign shortcuts to cues from the Cues panel. A cue assignment takes precedence over an editor or console shortcut using the same key.
        </p>
        <Btn onClick={openTour} className="mt-4 w-full py-2">
          <GraduationCap />
          Restart the tour
        </Btn>
      </div>
    </div>
  );
}
