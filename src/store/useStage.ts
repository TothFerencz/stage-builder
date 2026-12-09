"use client";

import { create } from "zustand";
import { pruneCables } from "@/lib/cabling";
import { rigLayout, supportTop, trussFrame } from "@/lib/placement";
import { createObject, uid } from "@/lib/catalog";
import { sanitizeLayers } from "@/lib/lightPresets";
import type {
  Cable,
  CableKind,
  Camera,
  Cue,
  Effects,
  ItemType,
  LightProps,
  CamSpot,
  ProjectFile,
  SceneSetting,
  SfxProps,
  StageObject,
  View2D,
  ViewMode,
} from "@/lib/types";

export const DEFAULT_FX: Effects = {
  master: 1,
  blackout: false,
  haze: 0.55,
  strobe: false,
  strobeRate: 8,
  rainbow: false,
  chase: false,
  movement: "none",
  dimmerFx: "none",
  colorFx: "none",
  colorA: "#ef4444",
  colorB: "#3b82f6",
  speed: 1,
  target: "all",
  audio: false,
};

export const DEFAULT_CAMS: Record<View2D, Camera> = {
  front: { x: 0, y: -4, zoom: 0.5 },
  top: { x: 0, y: 0, zoom: 0.5 },
};

export type DmxMode = "off" | "out" | "in";

/** Undo step: the layout and its cable plan. */
export interface Snapshot {
  objects: StageObject[];
  cables: Cable[];
}

// Undo snapshots share unchanged objects, but each one still pins an array and every
// changed object; 50 steps is plenty and halves the worst case.
const HISTORY_LIMIT = 50;
const AUTOSAVE_KEY = "stage-builder:autosave";
const PROJECTS_KEY = "stage-builder:projects";
const WORKLIGHT_KEY = "stage-builder:worklight";

/** Work light defaults to on, so a new stage is never pitch dark. */
function readWorkLight(): boolean {
  try {
    return typeof localStorage === "undefined" || localStorage.getItem(WORKLIGHT_KEY) !== "0";
  } catch {
    return true;
  }
}

interface StageState {
  objects: StageObject[];
  /** Cable plan (plan view). */
  cables: Cable[];
  /** Selected cables (plan view). */
  selectedCables: string[];
  /** Plan view: cable kinds drawn. */
  cableLayers: CableKind[];
  /** Show cable runs in the 3D view. */
  selected: string[];
  view: ViewMode;
  cameras: Record<View2D, Camera>;
  snap: boolean;
  fx: Effects;
  cues: Cue[];
  activeCue: string | null;
  /** Wall-clock time of the latest cue recall; runtime display only. */
  activeCueSince: number;
  /** GO order as cue ids (repeats allowed); null follows the order of `cues`. */
  cueList: string[] | null;
  /** Position in the GO order of the last cue played from it, -1 when none. */
  cuePos: number;
  dmxMode: DmxMode;
  consoleMode: boolean;
  /** Running automatic show. */
  show: { id: string; step: number } | null;
  /** Group submaster levels (0..1). */
  subs: Record<string, number>;
  /** Held flash buttons (groups). */
  flash: string[];
  /** Tempo (BPM); taps and the audio beat detector set it. */
  bpm: number;
  /** Follow mode: the effects advance only when you tap. */
  beatFollow: boolean;
  /** Layout lock: nothing can be moved, resized or deleted (light settings stay editable). */
  layoutLocked: boolean;
  /** When the last project / stage was loaded (performance.now), see canPick. */
  loadedAt: number;
  /** Build mode is on: the only mode where gear can be added, moved, resized or deleted. */
  buildMode: boolean;
  setBuildMode: (on: boolean) => void;
  /** First-person walk mode in the 3D view. */
  walk: boolean;
  /** Pauses first-person controls so the rig can be edited without leaving the walk view. */
  walkEdit: boolean;
  /** Work light: neutral house light so the stage is visible while building. */
  workLight: boolean;
  projectName: string;
  /** Preset the current project came from, null for a free-standing project. */
  presetId: string | null;
  /** Music style the generated cues follow (null: none chosen). */
  genre: string | null;
  setGenre: (genre: string) => void;
  /** 3D venue around the rig. */
  scene: SceneSetting;
  /** 3D viewpoint: free orbit or a fixed eye point (stage, crowd, FOH desk). */
  camSpot: CamSpot;
  past: Snapshot[];
  future: Snapshot[];
  lastRecord: { key: string; time: number };

  record: (key?: string) => void;
  undo: () => void;
  redo: () => void;

  setView: (v: ViewMode) => void;
  setCamera: (v: View2D, cam: Partial<Camera>) => void;
  resetCamera: () => void;
  setSnap: (s: boolean) => void;
  setLayoutLocked: (v: boolean) => void;
  setWalk: (v: boolean) => void;
  setWalkEdit: (v: boolean) => void;
  setWorkLight: (v: boolean) => void;
  setScene: (v: SceneSetting) => void;
  /** Jumps to a 3D viewpoint (switches to the 3D view). */
  setCamSpot: (v: CamSpot) => void;
  /** Locks or unlocks the selected objects. */
  lockSelected: (locked: boolean) => void;

  addObject: (type: ItemType, x: number, y: number, z?: number) => void;
  /** Adds several objects in one undo step and selects them (kits). */
  addObjects: (objs: StageObject[]) => void;
  addCable: (c: Omit<Cable, "id">) => string;
  updateCable: (id: string, patch: Partial<Cable>) => void;
  removeCables: (ids: string[]) => void;
  /** Replaces layout and cables in one undo step (auto-wiring). */
  setPlan: (objects: StageObject[], cables: Cable[]) => void;
  selectCables: (ids: string[]) => void;
  setCableLayers: (kinds: CableKind[]) => void;
  updateObjects: (ids: string[], patch: Partial<StageObject>, recordKey?: string) => void;
  patchMany: (patches: Record<string, Partial<StageObject>>) => void;
  setObjects: (objs: StageObject[]) => void;
  updateLights: (ids: string[], patch: Partial<LightProps>, recordKey?: string) => void;
  updateSfx: (ids: string[], patch: Partial<SfxProps>, recordKey?: string) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  bringToFront: () => void;
  sendToBack: () => void;

  select: (ids: string[]) => void;
  toggleSelect: (id: string) => void;
  selectAll: () => void;
  selectGroup: (group: string) => void;

  setFx: (patch: Partial<Effects>) => void;

  setCues: (cues: Cue[]) => void;
  updateCue: (id: string, patch: Partial<Cue>) => void;
  setActiveCue: (id: string | null) => void;
  setCueList: (list: string[] | null) => void;
  setDmxMode: (m: DmxMode) => void;
  setConsoleMode: (v: boolean) => void;
  setSub: (group: string, v: number) => void;
  setFlash: (group: string, down: boolean) => void;
  setBpm: (bpm: number) => void;
  setBeatFollow: (v: boolean) => void;
  /** Updates the given lights through a function (encoders). */
  mapLights: (ids: string[], fn: (l: LightProps) => Partial<LightProps>, recordKey?: string) => void;

  setProjectName: (n: string) => void;
  loadProject: (p: ProjectFile) => void;
  toProject: () => ProjectFile;
}

/** Layout, cables and cues as last loaded or saved: compared by reference (immutable state). */
let clean: { objects: unknown; cables: unknown; cues: unknown } | null = null;

/** The stage was changed since it was loaded or saved (worth asking before replacing it). */
export function hasChanges(): boolean {
  const { objects, cables, cues } = useStage.getState();
  if (!clean) return objects.length > 0;
  return objects !== clean.objects || cables !== clean.cables || cues !== clean.cues;
}

/** Marks the current state as saved. */
export function markClean() {
  const { objects, cables, cues } = useStage.getState();
  clean = { objects, cables, cues };
}

export const useStage = create<StageState>()((set, get) => ({
  objects: [],
  cables: [],
  selectedCables: [],
  cableLayers: ["power", "dmx", "audio", "video", "network"],
  selected: [],
  view: "front",
  cameras: structuredClone(DEFAULT_CAMS),
  snap: true,
  fx: { ...DEFAULT_FX },
  cues: [],
  activeCue: null,
  activeCueSince: 0,
  cueList: null,
  cuePos: -1,
  dmxMode: "off",
  consoleMode: false,
  show: null,
  subs: {},
  flash: [],
  bpm: 120,
  beatFollow: false,
  layoutLocked: false,
  loadedAt: 0,
  buildMode: true,
  walk: false,
  walkEdit: false,
  workLight: readWorkLight(),
  projectName: "New stage",
  presetId: null,
  genre: null,
  setGenre: (genre) => set({ genre }),
  scene: "auto",
  camSpot: "orbit",
  past: [],
  future: [],
  lastRecord: { key: "", time: 0 },

  record: (key = "") => {
    const now = performance.now();
    const { lastRecord, past, objects, cables } = get();
    if (key && key === lastRecord.key && now - lastRecord.time < 800) {
      set({ lastRecord: { key, time: now } });
      return;
    }
    set({ past: [...past.slice(-HISTORY_LIMIT + 1), { objects, cables }], future: [], lastRecord: { key, time: now } });
  },
  undo: () => {
    const { past, objects, cables, future, selected } = get();
    if (!past.length) return;
    const prev = past[past.length - 1];
    const ids = new Set(prev.objects.map((o) => o.id));
    set({
      objects: prev.objects,
      cables: prev.cables,
      selectedCables: [],
      past: past.slice(0, -1),
      future: [{ objects, cables }, ...future],
      selected: selected.filter((id) => ids.has(id)),
      lastRecord: { key: "", time: 0 },
    });
  },
  redo: () => {
    const { past, objects, cables, future, selected } = get();
    if (!future.length) return;
    const next = future[0];
    const ids = new Set(next.objects.map((o) => o.id));
    set({
      objects: next.objects,
      cables: next.cables,
      selectedCables: [],
      past: [...past, { objects, cables }],
      future: future.slice(1),
      selected: selected.filter((id) => ids.has(id)),
      lastRecord: { key: "", time: 0 },
    });
  },

  setView: (view) => set(view === "3d" ? { view } : { view, walk: false, selectedCables: [] }),
  setCamera: (v, cam) => set((s) => ({ cameras: { ...s.cameras, [v]: { ...s.cameras[v], ...cam } } })),
  resetCamera: () =>
    set((s) => (s.view === "3d" || s.view === "plan" ? {} : { cameras: { ...s.cameras, [s.view]: { ...DEFAULT_CAMS[s.view] } } })),
  setSnap: (snap) => set({ snap }),
  setLayoutLocked: (layoutLocked) => set({ layoutLocked }),
  // gear is only selected in Build: leaving it drops the selection
  setBuildMode: (buildMode) => set(buildMode ? { buildMode } : { buildMode, selected: [], selectedCables: [] }),

  setWorkLight: (workLight) => {
    try {
      localStorage.setItem(WORKLIGHT_KEY, workLight ? "1" : "0");
    } catch {
      /* storage disabled */
    }
    set({ workLight });
  },
  setScene: (scene) => set({ scene }),
  setCamSpot: (camSpot) => {
    set(camSpot === "orbit" ? { camSpot } : { camSpot, view: "3d", walk: false });
  },
  setWalk: (walk) => set(walk ? { walk, walkEdit: false, view: "3d", selected: [] } : { walk, walkEdit: false }),
  setWalkEdit: (walkEdit) => set((s) => ({ walkEdit: s.walk && walkEdit, selected: walkEdit ? s.selected : [] })),
  lockSelected: (locked) => {
    const sel = new Set(get().selected);
    if (!sel.size) return;
    get().record();
    set((s) => ({ objects: s.objects.map((o) => (sel.has(o.id) ? { ...o, locked: locked || undefined } : o)) }));
  },

  addObject: (type, x, y, z) => {
    get().record();
    const o = createObject(type, x, y, z);
    // a truss under a roof hangs from the roof grid on chain hoists
    const roof = type === "truss" ? get().objects.find((r) => r.type === "roof" && Math.abs(x - r.x) < r.w / 2 && Math.abs(y - r.y) < r.d / 2) : undefined;
    if (roof) {
      o.z = Math.max(1, Math.round((roof.h - 1.6 - o.h) * 100) / 100);
      o.hoist = Math.round((roof.h - 0.76 - o.z - o.h) * 100) / 100;
    }
    // a truss never floats: one without towers under it comes with a pair
    if (type === "truss" && !roof && o.z > 0.5 && !get().objects.some((t) => t.type === "truss-tower" && Math.abs(t.y - y) < 0.5 && Math.abs(t.x - x) < o.w / 2 + 0.3)) {
      const base = supportTop(x, y, get().objects, new Set());
      const frame = trussFrame(x - o.w / 2, x + o.w / 2, y, o.z, base);
      set((s) => ({ objects: [...s.objects, ...frame], selected: [frame[frame.length - 1].id] }));
      return;
    }
    set((s) => ({ objects: [...s.objects, o], selected: [o.id] }));
  },
  addObjects: (objs) => {
    if (!objs.length) return;
    get().record();
    set((s) => ({ objects: [...s.objects, ...objs], selected: objs.map((o) => o.id) }));
  },
  addCable: (c) => {
    get().record();
    const cable = { ...c, id: uid() };
    set((s) => ({ cables: [...s.cables, cable] }));
    return cable.id;
  },
  updateCable: (id, patch) => {
    get().record(`cable:${id}`);
    set((s) => ({ cables: s.cables.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  },
  removeCables: (ids) => {
    const del = new Set(ids);
    if (!get().cables.some((c) => del.has(c.id))) return;
    get().record();
    set((s) => ({ cables: s.cables.filter((c) => !del.has(c.id)), selectedCables: s.selectedCables.filter((id) => !del.has(id)) }));
  },
  setPlan: (objects, cables) => {
    get().record();
    set({ objects, cables: pruneCables(objects, cables) });
  },
  selectCables: (selectedCables) => set({ selectedCables }),
  setCableLayers: (cableLayers) => set({ cableLayers }),
  updateObjects: (ids, patch, recordKey) => {
    get().record(recordKey);
    const set_ = new Set(ids);
    set((s) => ({ objects: s.objects.map((o) => (set_.has(o.id) ? { ...o, ...patch } : o)) }));
  },
  patchMany: (patches) =>
    set((s) => ({ objects: s.objects.map((o) => (patches[o.id] ? { ...o, ...patches[o.id] } : o)) })),
  setObjects: (objects) => {
    get().record();
    set({ objects });
  },
  updateLights: (ids, patch, recordKey) => {
    get().record(recordKey);
    const set_ = new Set(ids);
    set((s) => ({
      objects: s.objects.map((o) => (set_.has(o.id) && o.light ? { ...o, light: { ...o.light, ...patch } } : o)),
    }));
  },
  updateSfx: (ids, patch, recordKey) => {
    get().record(recordKey);
    const set_ = new Set(ids);
    set((s) => ({
      objects: s.objects.map((o) => (set_.has(o.id) && o.sfx ? { ...o, sfx: { ...o.sfx, ...patch } } : o)),
    }));
  },
  deleteSelected: () => {
    const { selected, objects } = get();
    const del = new Set(selected.filter((id) => canMove(objects.find((o) => o.id === id))));
    if (!del.size) return;
    get().record();
    set((s) => ({
      objects: s.objects.filter((o) => !del.has(o.id)),
      cables: s.cables.filter((c) => !del.has(c.from) && !del.has(c.to)),
      selected: [],
    }));
  },
  duplicateSelected: () => {
    const { selected, objects, buildMode } = get();
    if (!selected.length || !buildMode) return;
    get().record();
    const sel = new Set(selected);
    const copies = objects
      .filter((o) => sel.has(o.id))
      .map((o) => ({ ...structuredClone(o), id: uid(), x: o.x + 0.5, y: o.y + 0.5, dmx: undefined }));
    set({ objects: [...objects, ...copies], selected: copies.map((c) => c.id) });
  },
  bringToFront: () => {
    const { selected, objects } = get();
    get().record();
    const sel = new Set(selected);
    set({ objects: [...objects.filter((o) => !sel.has(o.id)), ...objects.filter((o) => sel.has(o.id))] });
  },
  sendToBack: () => {
    const { selected, objects } = get();
    get().record();
    const sel = new Set(selected);
    set({ objects: [...objects.filter((o) => sel.has(o.id)), ...objects.filter((o) => !sel.has(o.id))] });
  },

  select: (ids) => set(ids.length ? { selected: ids, selectedCables: [] } : { selected: ids }),
  toggleSelect: (id) =>
    set((s) => ({ selected: s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id] })),
  selectAll: () => set((s) => ({ selected: s.objects.map((o) => o.id) })),
  selectGroup: (group) =>
    set((s) => ({
      selected: s.objects.filter((o) => o.light && (group === "all" || o.light.group === group)).map((o) => o.id),
    })),

  setFx: (patch) => set((s) => ({ fx: { ...s.fx, ...patch } })),

  setCues: (cues) =>
    set((s) => {
      if (!s.cueList) return { cues };
      // keep the custom GO order in step: drop deleted cues, append new ones
      const ids = new Set(cues.map((c) => c.id));
      const known = new Set(s.cues.map((c) => c.id));
      const list = [...s.cueList.filter((id) => ids.has(id)), ...cues.filter((c) => !known.has(c.id)).map((c) => c.id)];
      return { cues, cueList: list, cuePos: -1 };
    }),
  updateCue: (id, patch) => set((s) => ({ cues: s.cues.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),
  setActiveCue: (activeCue) => set({ activeCue, activeCueSince: activeCue ? Date.now() : 0 }),
  setCueList: (cueList) => set({ cueList, cuePos: -1 }),
  setDmxMode: (dmxMode) => set({ dmxMode }),
  setConsoleMode: (consoleMode) => set({ consoleMode }),
  setSub: (group, v) => set((s) => ({ subs: { ...s.subs, [group]: v } })),
  setFlash: (group, down) =>
    set((s) => ({ flash: down ? [...s.flash.filter((g) => g !== group), group] : s.flash.filter((g) => g !== group) })),
  setBpm: (bpm) => set({ bpm: Math.max(20, Math.min(300, Math.round(bpm))) }),
  setBeatFollow: (beatFollow) => set({ beatFollow }),
  mapLights: (ids, fn, recordKey) => {
    get().record(recordKey);
    const set_ = new Set(ids);
    set((s) => ({
      objects: s.objects.map((o) => (set_.has(o.id) && o.light ? { ...o, light: { ...o.light, ...fn(o.light) } } : o)),
    }));
  },

  setProjectName: (projectName) => set({ projectName }),
  loadProject: (p) => {
    get().record();
    // real stages only: no scenery, nothing floating (see rigLayout)
    // older files / generators may miss light numbers: a missing one crashed the inspector
    const objects = rigLayout(p.objects).map((o) =>
      o.light && [o.light.pan, o.light.tilt, o.light.beam, o.light.intensity].some((v) => typeof v !== "number")
        ? { ...o, light: { ...o.light, pan: o.light.pan ?? 0, tilt: o.light.tilt ?? 0, beam: o.light.beam ?? 20, intensity: o.light.intensity ?? 1 } }
        : o,
    );
    set({
      objects,
      cables: pruneCables(objects, p.cables ?? []),
      selectedCables: [],
      fx: { ...DEFAULT_FX, ...p.fx, audio: false },
      cues: p.cues ?? [],
      cueList: p.cueList ?? null,
      cuePos: -1,
      bpm: p.bpm ?? 120,
      activeCue: null,
      projectName: p.name || "Loaded project",
      presetId: p.presetId ?? null,
      genre: p.genre ?? null,
      scene: p.scene ?? "auto",
      selected: [],
      loadedAt: typeof performance === "undefined" ? 0 : performance.now(),
      cameras: structuredClone(DEFAULT_CAMS),
    });
    markClean();
  },
  toProject: () => {
    const { objects, cables, fx, projectName, cues, cueList, bpm, presetId, genre, scene } = get();
    return {
      app: "stage-builder",
      version: 2,
      name: projectName,
      objects,
      fx,
      cues,
      ...(cueList ? { cueList } : {}),
      bpm,
      ...(presetId ? { presetId } : {}),
      ...(genre ? { genre } : {}),
      ...(scene !== "auto" ? { scene } : {}),
      ...(cables.length ? { cables } : {}),
    };
  },
}));

/**
 * May a click on the stage select gear? Only in Build mode, and never right after a stage loads
 * (the click that picked it must not land on gear).
 */
export function canPick(): boolean {
  const s = useStage.getState();
  return s.buildMode && performance.now() - s.loadedAt >= 600;
}

/** Can the object be moved / resized / deleted (not locked, layout not locked)? */
export function canMove(o: StageObject | undefined): boolean {
  const s = useStage.getState();
  return !!o && !o.locked && s.buildMode && !s.layoutLocked && (!s.walk || s.walkEdit);
}

// ---------- persistence (localStorage) ----------

const SCENES: SceneSetting[] = ["auto", "studio", "festival", "arena", "club", "theatre"];

export function validateProject(data: unknown): ProjectFile {
  const p = data as ProjectFile;
  if (!p || typeof p !== "object" || !Array.isArray(p.objects)) {
    throw new Error("Invalid project file: the objects array is missing.");
  }
  for (const o of p.objects) {
    if (typeof o.id !== "string" || typeof o.type !== "string" || typeof o.x !== "number") {
      throw new Error("Invalid object in the project file.");
    }
    if (o.light?.layers !== undefined) o.light.layers = sanitizeLayers(o.light.layers);
  }
  return {
    app: "stage-builder",
    version: 2,
    name: p.name ?? "Imported",
    objects: p.objects,
    fx: p.fx,
    cues: Array.isArray(p.cues) ? p.cues : [],
    cueList: Array.isArray(p.cueList) && p.cueList.every((id) => typeof id === "string") ? p.cueList : undefined,
    bpm: typeof p.bpm === "number" ? p.bpm : undefined,
    presetId: typeof p.presetId === "string" ? p.presetId : undefined,
    genre: typeof p.genre === "string" ? p.genre : undefined,
    scene: SCENES.includes(p.scene as SceneSetting) ? p.scene : undefined,
    cables: Array.isArray(p.cables) ? p.cables.filter(validCable) : undefined,
  };
}

const CABLE_KIND_IDS = new Set(["power", "dmx", "audio", "video", "network"]);
function validCable(c: unknown): c is Cable {
  const x = c as Cable;
  return !!x && typeof x.id === "string" && typeof x.from === "string" && typeof x.to === "string" && CABLE_KIND_IDS.has(x.kind) && (x.length === undefined || typeof x.length === "number");
}

export function listSavedProjects(): Record<string, ProjectFile> {
  try {
    return JSON.parse(localStorage.getItem(PROJECTS_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveProjectLocal(p: ProjectFile) {
  const all = listSavedProjects();
  all[p.name] = p;
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(all));
}

export function deleteProjectLocal(name: string) {
  const all = listSavedProjects();
  delete all[name];
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(all));
}

/** Restores the autosave; false when there is none. */
let autosaveResult: boolean | null = null;
export function startAutosave(): boolean {
  if (autosaveResult !== null) return autosaveResult;
  let restored = false;
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (raw) {
      const p = validateProject(JSON.parse(raw));
      useStage.setState({
        objects: p.objects,
        cables: pruneCables(p.objects, p.cables ?? []),
        fx: { ...DEFAULT_FX, ...p.fx, audio: false },
        cues: p.cues ?? [],
        cueList: p.cueList ?? null,
        bpm: p.bpm ?? 120,
        projectName: p.name,
        presetId: p.presetId ?? null,
        genre: p.genre ?? null,
        scene: p.scene ?? "auto",
      });
      restored = true;
    }
  } catch {
    /* corrupt autosave */
  }
  autosaveResult = restored;
  let timer: ReturnType<typeof setTimeout> | undefined;
  useStage.subscribe((s, prev) => {
    if (s.objects === prev.objects && s.cables === prev.cables && s.fx === prev.fx && s.projectName === prev.projectName && s.cues === prev.cues && s.cueList === prev.cueList && s.bpm === prev.bpm && s.presetId === prev.presetId && s.scene === prev.scene)
      return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(useStage.getState().toProject()));
    }, 600);
  });
  return restored;
}

// dev only: lets screenshot scripts drive the store
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") (window as unknown as { __stage: typeof useStage }).__stage = useStage;
