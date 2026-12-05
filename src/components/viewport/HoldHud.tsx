"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { HOLD_MS, useHold } from "@/lib/hold";

/**
 * Shows the keys held down right now: a quick tap latches, holding is a flash that ends on
 * release. The bar fills up to the hold threshold, then the timer counts the flash.
 */
export default function HoldHud() {
  const t = useT();
  const held = useHold((s) => s.held);
  const cueCard = useHold((s) => s.cueCard);
  const otherHeld = held.filter((h) => !cueCard || h.label !== cueCard.label);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!held.length && !cueCard) return;
    let raf = 0;
    const loop = () => {
      setNow(performance.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [held.length, cueCard]);
  if (!held.length && !cueCard) return null;
  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-30 flex -translate-x-1/2 flex-col gap-1.5">
      {cueCard && (
        <div className="min-w-[220px] rounded-xl border border-white/[0.12] bg-black/75 px-3 py-2 shadow-xl backdrop-blur">
          <div className="flex items-center gap-2 text-[12.5px] font-semibold text-white">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: cueCard.color, boxShadow: `0 0 10px ${cueCard.color}` }} />
            {cueCard.label}
            <span className="ml-auto font-mono text-[11px] text-zinc-400">{((now - cueCard.since) / 1000).toFixed(1)} s</span>
          </div>
          <div className="mt-1 text-[10.5px] text-zinc-400">{t("Cue playing · press another key to dismiss")}</div>
        </div>
      )}
      {otherHeld.map((h) => {
        const ms = Math.max(0, now - h.since);
        const flash = ms >= HOLD_MS;
        return (
          <div key={h.code} className="min-w-[220px] rounded-xl border border-white/[0.12] bg-black/75 px-3 py-2 shadow-xl backdrop-blur">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-white">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: h.color, boxShadow: `0 0 10px ${h.color}` }} />
              {h.label}
              <span className="ml-auto font-mono text-[11px] text-zinc-400">{(ms / 1000).toFixed(1)} s</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full transition-[width] duration-75" style={{ width: `${Math.min(100, (ms / HOLD_MS) * 100)}%`, background: flash ? h.color : "#71717a" }} />
            </div>
            <div className="mt-1 text-[10.5px] text-zinc-400">{flash ? t("Flash: lasts while you hold the key") : t("Let go now and it stays on")}</div>
          </div>
        );
      })}
    </div>
  );
}
