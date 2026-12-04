import { applyPreset, LIGHT_PRESET_BY_ID } from "@/lib/lightPresets";
import { useStage } from "@/store/useStage";

/**
 * Applies a fixture preset. A drop on a selected light hits the whole selection,
 * a drop on any other light hits only that light (and selects it).
 * Returns the number of lights changed.
 */
export function applyLightPreset(presetId: string, target: string | null): number {
  const p = LIGHT_PRESET_BY_ID.get(presetId);
  if (!p) return 0;
  const s = useStage.getState();
  const lights = new Set(s.objects.filter((o) => o.light).map((o) => o.id));
  let ids: string[];
  if (target && lights.has(target)) {
    ids = s.selected.includes(target) ? s.selected.filter((id) => lights.has(id)) : [target];
    if (!s.selected.includes(target)) s.select([target]);
  } else ids = s.selected.filter((id) => lights.has(id));
  if (!ids.length) return 0;
  s.mapLights(ids, (l) => applyPreset(l, p));
  return ids.length;
}
