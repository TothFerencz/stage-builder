import { PRESETS } from "./presets";
import type { SceneKind, SceneSetting } from "./types";

export const SCENE_OPTIONS: { id: SceneSetting; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "festival", label: "Festival field" },
  { id: "arena", label: "Arena" },
  { id: "club", label: "Club" },
  { id: "theatre", label: "Theatre" },
  { id: "studio", label: "Studio grid" },
];

const BY_CATEGORY: Record<string, SceneKind> = {
  festival: "festival",
  concert: "arena",
  club: "club",
  theatre: "theatre",
  event: "studio",
};

/** Venue to build: the explicit choice, or the one that fits the preset the project came from. */
export function resolveScene(setting: SceneSetting, presetId: string | null): SceneKind {
  if (setting !== "auto") return setting;
  const p = presetId ? PRESETS.find((x) => x.id === presetId) : undefined;
  return p ? BY_CATEGORY[p.category] ?? "studio" : "studio";
}
