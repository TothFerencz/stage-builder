"use client";

import { X } from "lucide-react";
import { CATALOG_BY_TYPE } from "@/lib/catalog";
import { footprint } from "@/lib/dmx";
import { useT } from "@/lib/i18n";
import { ITEM_INFO } from "@/lib/itemInfo";
import type { StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { ITEM_ICONS } from "./icons";

const CARD = "absolute bottom-3 left-3 z-20 flex max-w-[min(400px,calc(100%-1.5rem))] gap-2.5 rounded-xl border border-white/[0.1] bg-[#1b1c20]/94 p-2.5 shadow-xl";

/** Context and controls for the selected item. */
export default function SelectionInfo() {
  const t = useT();
  const o = useStage((s) => (s.selected.length === 1 ? s.objects.find((x) => x.id === s.selected[0]) : undefined));
  const n = useStage((s) => s.selected.length);
  if (!n) return null;
  if (!o)
    return (
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-xl border border-white/[0.1] bg-[#1b1c20]/92 px-3 py-2 text-[12px] text-zinc-300 shadow-xl">
        {t("{n} items selected · drag to move them together, Del deletes", { n })}
      </div>
    );
  return <ItemCard o={o} />;
}

function ItemCard({ o }: { o: StageObject }) {
  const t = useT();
  const info = ITEM_INFO[o.type];
  const Icon = ITEM_ICONS[o.type];
  const ch = o.dmx ? footprint(o) : 0;
  return (
    <div className={CARD}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-400/10 text-brand-300">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold text-white">
          {o.name} <span className="font-normal text-zinc-400">· {t(CATALOG_BY_TYPE[o.type]?.label ?? o.type)}</span>
        </div>
        {info && (
          <>
            <p className="text-[12px] leading-[17px] text-zinc-200">{t(info.what)}</p>
            <p className="mt-0.5 text-[11.5px] leading-[16px] text-zinc-400">{t(info.how)}</p>
          </>
        )}
        {o.dmx && ch > 0 && (
          <p className="mt-1 text-[11.5px] text-zinc-300">
            {t("DMX address {a} · {n} channels", { a: o.dmx.address, n: ch })}
          </p>
        )}
      </div>
    </div>
  );
}
