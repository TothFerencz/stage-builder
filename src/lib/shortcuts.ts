/**
 * The editor's keyboard shortcuts, by work mode. One list drives the help window and the hint
 * bar under the stage, so what is shown is always what works. Implemented in useShortcuts.
 */
export type WorkMode = "build" | "show" | "cables";

export interface Shortcut {
  keys: string;
  label: string;
  /** Shown in the hint bar under the stage. */
  bar?: boolean;
}

export const MODES: { id: WorkMode; label: string; hint: string }[] = [
  { id: "build", label: "Build", hint: "Build the stage: decks, truss, lights, screens, sound" },
  { id: "show", label: "Light show", hint: "Program and play the light show: effects, presets, cues" },
  { id: "cables", label: "Cables", hint: "Cable plan: power, DMX, audio, video, network" },
];

export const GLOBAL_KEYS: Shortcut[] = [
  { keys: "Tab", label: "Next mode: Build → Light show → Cables", bar: true },
  { keys: "V", label: "Next view: front → top → 3D", bar: true },
  { keys: "F", label: "Fit everything in view" },
  { keys: "N", label: "Work light on / off" },
  { keys: "⌘Z · ⌘⇧Z", label: "Undo · redo", bar: true },
  { keys: "⌘S", label: "Save in the browser" },
  { keys: "Esc", label: "Clear the selection, close windows, leave walk mode" },
  { keys: "?", label: "All shortcuts", bar: true },
];

export const MODE_KEYS: Record<WorkMode, Shortcut[]> = {
  build: [
    { keys: "A", label: "Show / hide the library", bar: true },
    { keys: "Drag", label: "Move · gear on a deck or truss moves with it", bar: true },
    { keys: "R · ⇧R", label: "Rotate the selection ±15°", bar: true },
    { keys: "Del", label: "Delete the selection", bar: true },
    { keys: "⌘D", label: "Duplicate the selection", bar: true },
    { keys: "⌘A", label: "Select everything" },
    { keys: "← ↑ → ↓", label: "Nudge 5 cm (⇧: 1 m)" },
    { keys: "L", label: "Lock / unlock the layout" },
    { keys: "⇧L", label: "Lock / unlock the selected items" },
    { keys: "Alt + drag", label: "Free placement (no snapping, no gravity)" },
    { keys: "⇧ + drag (3D)", label: "Lift up / down" },
    { keys: "Space + drag", label: "Pan the 2D view (or right mouse button)" },
  ],
  show: [
    { keys: "1 … 0", label: "Play the cue on that key", bar: true },
    { keys: "⇧1 … ⇧0", label: "Extra cues (recorded or added patterns)" },
    { keys: "R", label: "REC: store the current lights as a new cue", bar: true },
    { keys: "Space · ⇧Space", label: "GO: next cue · previous cue", bar: true },
    { keys: "B", label: "Blackout", bar: true },
    { keys: "S · C", label: "Strobe · chase", bar: true },
    { keys: "T · ⇧T", label: "Tap the tempo · follow my taps", bar: true },
    { keys: "P", label: "Full lighting console" },
  ],
  cables: [
    { keys: "Click · click", label: "Pick a cable type, then click two devices to connect them", bar: true },
    { keys: "Esc", label: "End the cable chain", bar: true },
    { keys: "Del", label: "Delete the selected cable", bar: true },
  ],
};
