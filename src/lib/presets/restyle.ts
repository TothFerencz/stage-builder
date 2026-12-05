import { CUE_KEYS } from "./builder";
import { PRESETS, palette } from "./index";
import { GENRES, stageCues } from "./showCues";
import type { Cue, StageObject } from "../types";

/**
 * The cue set of a music style for the rig as it stands now: the style's 30 cues and tempo.
 * Your own cues (no style tag) are kept, and keep their keys; generated cues give those keys up.
 */
export function restyleCues(objects: StageObject[], cues: Cue[], genre: string, presetId: string | null): { cues: Cue[]; bpm: number } {
  const p = PRESETS.find((x) => x.id === presetId);
  const pal = p ? palette(p) : rigPalette(objects);
  const mine = cues.filter((c) => !c.tag);
  const taken = new Set(mine.map((c) => c.key).filter(Boolean));
  const fresh = stageCues(objects, genre, pal, presetId ?? "custom").map((c) => (c.key && taken.has(c.key) ? { ...c, key: null } : c));
  // a key freed by one of your cues goes to the next generated cue without one
  const free = CUE_KEYS.filter((k) => !taken.has(k) && !fresh.some((c) => c.key === k));
  for (const c of fresh) if (!c.key && free.length) c.key = free.shift()!;
  return { cues: [...fresh, ...mine], bpm: GENRES.find((g) => g.id === genre)?.bpm ?? 120 };
}

/** Show colours of a free-standing rig: the most common light colours. */
function rigPalette(objects: StageObject[]) {
  const n = new Map<string, number>();
  for (const o of objects) if (o.light && o.light.color.toLowerCase() !== "#ffffff") n.set(o.light.color, (n.get(o.light.color) ?? 0) + 1);
  const col = [...n.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  return { a: col[0] ?? "#3b82f6", b: col[1] ?? "#a855f7", c: col[2] ?? "#ffffff" };
}
