"use client";

import { useMemo } from "react";
import type { StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Fixture numbering (DMX address, then position), like a real patch list. */
export function useFixtures() {
  const objects = useStage((s) => s.objects);
  return useMemo(
    () => objects.filter((o) => o.light).sort((a, b) => (a.dmx?.address ?? 9999) - (b.dmx?.address ?? 9999) || a.x - b.x),
    [objects],
  );
}

/** Parses a command line selection such as `1 THRU 6 + 9 - 3` into 0-based fixture indices. */
export function parseSelection(tokens: string[], count: number): number[] | null {
  const out = new Set<number>();
  let op: "+" | "-" = "+";
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t === "+" || t === "-") {
      op = t;
      i++;
      continue;
    }
    const a = parseInt(t);
    if (!Number.isFinite(a)) return null;
    let b = a;
    if (tokens[i + 1] === "THRU") {
      b = parseInt(tokens[i + 2]);
      if (!Number.isFinite(b)) return null;
      i += 3;
    } else i++;
    for (let n = Math.min(a, b); n <= Math.max(a, b); n++) {
      if (n < 1 || n > count) continue;
      if (op === "+") out.add(n - 1);
      else out.delete(n - 1);
    }
  }
  return [...out];
}

/** Selected lights, or all of them when nothing is selected. */
export function targetIds(fixtures: StageObject[]) {
  const sel = new Set(useStage.getState().selected);
  const ids = fixtures.filter((f) => sel.has(f.id)).map((f) => f.id);
  return ids.length ? ids : fixtures.map((f) => f.id);
}

/** Pan fan: spread out / close in by index. */
export function fanPan(fixtures: StageObject[], dir: 1 | -1) {
  const ids = targetIds(fixtures);
  const n = ids.length;
  const idx = new Map(ids.map((id, i) => [id, i]));
  const s = useStage.getState();
  s.record("fan");
  useStage.setState({
    objects: s.objects.map((o) =>
      idx.has(o.id) && o.light && o.light.kind !== "bar"
        ? { ...o, light: { ...o.light, pan: clamp(o.light.pan + dir * (idx.get(o.id)! - (n - 1) / 2) * 4, -180, 180) } }
        : o,
    ),
  });
}
