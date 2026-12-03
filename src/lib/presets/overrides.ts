import type { ProjectFile } from "@/lib/types";
import { DEFAULT_FX } from "@/store/useStage";
import { buildPreset, PRESETS, type Preset } from ".";

// User edits of the built-in presets, keyed by preset id. The built-in definition
// stays untouched; an override simply replaces it until it is reset.
const OVERRIDES_KEY = "stage-builder:preset-overrides";

export function listPresetOverrides(): Record<string, ProjectFile> {
  try {
    return JSON.parse(localStorage.getItem(OVERRIDES_KEY) || "{}");
  } catch {
    return {};
  }
}

export function savePresetOverride(id: string, p: ProjectFile) {
  const all = listPresetOverrides();
  all[id] = { ...p, presetId: id };
  localStorage.setItem(OVERRIDES_KEY, JSON.stringify(all));
}

export function resetPresetOverride(id: string) {
  const all = listPresetOverrides();
  delete all[id];
  localStorage.setItem(OVERRIDES_KEY, JSON.stringify(all));
}

export function findPreset(id: string | null | undefined): Preset | undefined {
  return id ? PRESETS.find((p) => p.id === id) : undefined;
}

/** The project a preset opens as: the user's saved version if any, else the built-in one. */
export function resolvePreset(p: Preset): ProjectFile {
  const saved = listPresetOverrides()[p.id];
  if (saved && Array.isArray(saved.objects)) return { ...saved, fx: { ...DEFAULT_FX, ...saved.fx }, presetId: p.id };
  const r = buildPreset(p);
  return {
    app: "stage-builder",
    version: 2,
    name: p.name,
    objects: r.objects,
    fx: { ...DEFAULT_FX, ...r.fx },
    cues: r.cues,
    bpm: r.bpm ?? 120,
    presetId: p.id,
  };
}
