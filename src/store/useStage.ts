"use client";

import { create } from "zustand";
import { createObject, uid } from "@/lib/catalog";
import type {
  Camera,
  Cue,
  Effects,
  ItemType,
  LightProps,
  ProjectFile,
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

// Undo snapshots share unchanged objects, but each one still pins an array and every
// changed object; 50 steps is plenty and halves the worst case.
const HISTORY_LIMIT = 50;
const AUTOSAVE_KEY = "stage-builder:autosave";
const PROJECTS_KEY = "stage-builder:projects";

interface StageState {
  objects: StageObject[];
  selected: string[];
  view: ViewMode;
  cameras: Record<View2D, Camera>;
  snap: boolean;
  showCrowd: boolean;
  fx: Effects;
  cues: Cue[];
  activeCue: string | null;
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
  projectName: string;
  /** Preset the current project came from, null for a free-standing project. */
  presetId: string | null;
  past: StageObject[][];
  future: StageObject[][];
  lastRecord: { key: string; time: number };

  record: (key?: string) => void;
  undo: () => void;
  redo: () => void;

  setView: (v: ViewMode) => void;
  setCamera: (v: View2D, cam: Partial<Camera>) => void;
  resetCamera: () => void;
  setSnap: (s: boolean) => void;
  setShowCrowd: (s: boolean) => void;

  addObject: (type: ItemType, x: number, y: number, z?: number) => void;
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

export const useStage = create<StageState>()((set, get) => ({
  objects: [],
  selected: [],
  view: "front",
  cameras: structuredClone(DEFAULT_CAMS),
  snap: true,
  showCrowd: true,
  fx: { ...DEFAULT_FX },
  cues: [],
  activeCue: null,
  cueList: null,
  cuePos: -1,
  dmxMode: "off",
  consoleMode: false,
  show: null,
  subs: {},
  flash: [],
  bpm: 120,
  beatFollow: false,
  projectName: "New stage",
  presetId: null,
  past: [],
  future: [],
  lastRecord: { key: "", time: 0 },

  record: (key = "") => {
    const now = performance.now();
    const { lastRecord, past, objects } = get();
    if (key && key === lastRecord.key && now - lastRecord.time < 800) {
      set({ lastRecord: { key, time: now } });
      return;
    }
    set({ past: [...past.slice(-HISTORY_LIMIT + 1), objects], future: [], lastRecord: { key, time: now } });
  },
  undo: () => {
    const { past, objects, future, selected } = get();
    if (!past.length) return;
    const prev = past[past.length - 1];
    const ids = new Set(prev.map((o) => o.id));
    set({
      objects: prev,
      past: past.slice(0, -1),
      future: [objects, ...future],
      selected: selected.filter((id) => ids.has(id)),
      lastRecord: { key: "", time: 0 },
    });
  },
  redo: () => {
    const { past, objects, future, selected } = get();
    if (!future.length) return;
    const next = future[0];
    const ids = new Set(next.map((o) => o.id));
    set({
      objects: next,
      past: [...past, objects],
      future: future.slice(1),
      selected: selected.filter((id) => ids.has(id)),
      lastRecord: { key: "", time: 0 },
    });
  },

  setView: (view) => set({ view }),
  setCamera: (v, cam) => set((s) => ({ cameras: { ...s.cameras, [v]: { ...s.cameras[v], ...cam } } })),
  resetCamera: () =>
    set((s) => (s.view === "3d" ? {} : { cameras: { ...s.cameras, [s.view]: { ...DEFAULT_CAMS[s.view] } } })),
  setSnap: (snap) => set({ snap }),
  setShowCrowd: (showCrowd) => set({ showCrowd }),

  addObject: (type, x, y, z) => {
    get().record();
    const o = createObject(type, x, y, z);
    set((s) => ({ objects: [...s.objects, o], selected: [o.id] }));
  },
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
    const { selected } = get();
    if (!selected.length) return;
    get().record();
    const del = new Set(selected);
    set((s) => ({ objects: s.objects.filter((o) => !del.has(o.id)), selected: [] }));
  },
  duplicateSelected: () => {
    const { selected, objects } = get();
    if (!selected.length) return;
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

  select: (ids) => set({ selected: ids }),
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
  setActiveCue: (activeCue) => set({ activeCue }),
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
    set({
      objects: p.objects,
      fx: { ...DEFAULT_FX, ...p.fx, audio: false },
      cues: p.cues ?? [],
      cueList: p.cueList ?? null,
      cuePos: -1,
      bpm: p.bpm ?? 120,
      activeCue: null,
      projectName: p.name || "Loaded project",
      presetId: p.presetId ?? null,
      selected: [],
      cameras: structuredClone(DEFAULT_CAMS),
    });
  },
  toProject: () => {
    const { objects, fx, projectName, cues, cueList, bpm, presetId } = get();
    return { app: "stage-builder", version: 2, name: projectName, objects, fx, cues, ...(cueList ? { cueList } : {}), bpm, ...(presetId ? { presetId } : {}) };
  },
}));

// ---------- persistence (localStorage) ----------

export function validateProject(data: unknown): ProjectFile {
  const p = data as ProjectFile;
  if (!p || typeof p !== "object" || !Array.isArray(p.objects)) {
    throw new Error("Invalid project file: the objects array is missing.");
  }
  for (const o of p.objects) {
    if (typeof o.id !== "string" || typeof o.type !== "string" || typeof o.x !== "number") {
      throw new Error("Invalid object in the project file.");
    }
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
  };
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
        fx: { ...DEFAULT_FX, ...p.fx, audio: false },
        cues: p.cues ?? [],
        cueList: p.cueList ?? null,
        bpm: p.bpm ?? 120,
        projectName: p.name,
        presetId: p.presetId ?? null,
      });
      restored = true;
    }
  } catch {
    /* corrupt autosave */
  }
  autosaveResult = restored;
  let timer: ReturnType<typeof setTimeout> | undefined;
  useStage.subscribe((s, prev) => {
    if (s.objects === prev.objects && s.fx === prev.fx && s.projectName === prev.projectName && s.cues === prev.cues && s.cueList === prev.cueList && s.bpm === prev.bpm && s.presetId === prev.presetId)
      return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(useStage.getState().toProject()));
    }, 600);
  });
  return restored;
}
