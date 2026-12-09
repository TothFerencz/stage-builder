import { autoWire } from "@/lib/cabling";
import type { CableKind } from "@/lib/types";
import { useStage } from "@/store/useStage";

export const ALL_KINDS: CableKind[] = ["power", "dmx", "audio", "video", "network"];

/** Runs auto-wiring on the current project as one undo step; returns a status message. */
export function runAutoWire(kinds: CableKind[] = ALL_KINDS): string {
  const s = useStage.getState();
  const r = autoWire(s.objects, s.cables, kinds);
  if (!r.added && !r.placed.length) return "Nothing left to wire";
  s.setPlan(r.objects, r.cables);
  const counts = new Map<string, number>();
  for (const n of r.placed) counts.set(n, (counts.get(n) ?? 0) + 1);
  const placed = [...counts].map(([n, k]) => (k > 1 ? `${k}× ${n}` : n)).join(", ");
  return `${r.added} cable${r.added === 1 ? "" : "s"} run${placed ? ` · added ${placed}` : ""}`;
}
