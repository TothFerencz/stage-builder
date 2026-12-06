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

/** The four steps of the app, in workflow order: each step shows only the tools it needs. */
export type Step = "stage" | "build" | "lights" | "show";

export const STEPS: { id: Step; label: string; title: string; tip: string }[] = [
  { id: "stage", label: "Stage", title: "Choose a stage", tip: "Pick a ready-made stage and who plays, or start blank. You can change everything in the next steps." },
  { id: "build", label: "Build", title: "Build the stage", tip: "Drag gear from the library onto the stage. Click an item to change it, drag to move it. Nothing floats: lights snap to truss." },
  { id: "lights", label: "Lights", title: "Set up lights and LED", tip: "Set colours, effects and groups, the LED wall content and the effect machines." },
  { id: "show", label: "Show", title: "Play the show", tip: "Drag looks onto the cue pads, then play: tap a pad, hold it to flash, GO steps through the cues." },
];

/** The work mode behind a step (decides which keys work). */
export function stepMode(step: Step, cables: boolean): WorkMode {
  if (step === "build") return cables ? "cables" : "build";
  return step === "stage" ? "build" : "show";
}

export const MODES: { id: WorkMode; label: string; hint: string }[] = [
  { id: "build", label: "Build", hint: "Build the stage: decks, truss, lights, screens, sound" },
  { id: "show", label: "Light show", hint: "Program and play the light show: effects, presets, cues" },
  { id: "cables", label: "Cables", hint: "Cable plan: power, DMX, audio, video, network" },
];

export const GLOBAL_KEYS: Shortcut[] = [
  { keys: "Tab", label: "Next step: Stage → Build → Lights → Show", bar: true },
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
    { keys: "P", label: "Live desk under the stage: lights, LED, sound" },
  ],
  cables: [
    { keys: "Click · click", label: "Pick a cable type, then click two devices to connect them", bar: true },
    { keys: "Esc", label: "End the cable chain", bar: true },
    { keys: "Del", label: "Delete the selected cable", bar: true },
  ],
};
