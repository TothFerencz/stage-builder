"use client";

import { ArrowRight, Cable as CableIcon, X } from "lucide-react";
import { cableLength, cableRole, connectionsOf, KIND_INFO, KIND_PURPOSE } from "@/lib/cabling";
import { CATALOG_BY_TYPE } from "@/lib/catalog";
import { footprint } from "@/lib/dmx";
import { useT } from "@/lib/i18n";
import { ITEM_INFO } from "@/lib/itemInfo";
import type { Cable, StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { ITEM_ICONS } from "./icons";

const CARD = "absolute bottom-3 left-3 z-20 flex max-w-[min(400px,calc(100%-1.5rem))] gap-2.5 rounded-xl border border-white/[0.1] bg-[#1b1c20]/94 p-2.5 shadow-xl";

/**
 * Clicked item or cable, at the bottom left of the stage view: what it is, what it does in the
 * show, and what it is connected to (each link clickable).
 */
export default function SelectionInfo() {
  const t = useT();
  const o = useStage((s) => (s.selected.length === 1 ? s.objects.find((x) => x.id === s.selected[0]) : undefined));
  const n = useStage((s) => s.selected.length);
  const cable = useStage((s) => (s.selectedCables.length === 1 ? s.cables.find((c) => c.id === s.selectedCables[0]) : undefined));
  if (cable) return <CableCard c={cable} />;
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
  const objects = useStage((s) => s.objects);
  const cables = useStage((s) => s.cables);
  const info = ITEM_INFO[o.type];
  const Icon = ITEM_ICONS[o.type];
  const con = connectionsOf(o, objects, cables);
  const ch = o.dmx ? footprint(o) : 0;
  const pick = (c: Cable) => {
    const s = useStage.getState();
    s.select([]);
    s.selectCables([c.id]);
  };
  const links = [...con.into.map((x) => ({ ...x, dir: "in" as const })), ...con.out.map((x) => ({ ...x, dir: "out" as const }))];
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
        {(links.length > 0 || con.missing.length > 0) && (
          <div className="mt-1.5 max-h-28 space-y-0.5 overflow-y-auto border-t border-white/[0.06] pt-1.5">
            {links.slice(0, 8).map(({ c, other, dir }) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pick(c)}
                className="flex w-full items-center gap-1.5 rounded px-1 py-0.5 text-left text-[11.5px] text-zinc-300 hover:bg-white/[0.06] hover:text-white"
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: KIND_INFO[c.kind].color }} />
                <span className="shrink-0 text-zinc-500">{t(KIND_INFO[c.kind].label)}</span>
                <span className="shrink-0 text-zinc-500">{dir === "in" ? t("from") : t("to")}</span>
                <span className="truncate">{other.name}</span>
              </button>
            ))}
            {links.length > 8 && <div className="px-1 text-[11px] text-zinc-500">+{links.length - 8}</div>}
            {con.missing.map((k) => (
              <div key={k} className="flex items-center gap-1.5 px-1 text-[11.5px] text-amber-300">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: KIND_INFO[k].color }} />
                {t("No {k} cable yet: the Cables mode can wire it automatically", { k: t(KIND_INFO[k].label) })}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CableCard({ c }: { c: Cable }) {
  const t = useT();
  const objects = useStage((s) => s.objects);
  const byId = new Map(objects.map((x) => [x.id, x]));
  const a = byId.get(c.from);
  const b = byId.get(c.to);
  if (!a || !b) return null;
  const k = KIND_INFO[c.kind];
  const role = cableRole(c, a, b);
  const L = cableLength(c, byId);
  const jump = (id: string) => {
    const s = useStage.getState();
    s.selectCables([]);
    s.select([id]);
  };
  return (
    <div className={CARD}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `${k.color}22`, color: k.color }}>
        <CableIcon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
          {t(k.label)} {t("cable")}
          <span className="font-normal text-zinc-500">
            {k.connector} · {L.length} m
          </span>
          <button
            type="button"
            onClick={() => useStage.getState().selectCables([])}
            className="ml-auto rounded p-0.5 text-zinc-500 hover:bg-white/[0.08] hover:text-white"
            aria-label={t("Close")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[12px]">
          <button type="button" onClick={() => jump(a.id)} className="rounded bg-white/[0.06] px-1.5 py-0.5 text-zinc-100 hover:bg-white/[0.12]">
            {a.name}
          </button>
          <ArrowRight className="h-3 w-3 text-zinc-500" />
          <button type="button" onClick={() => jump(b.id)} className="rounded bg-white/[0.06] px-1.5 py-0.5 text-zinc-100 hover:bg-white/[0.12]">
            {b.name}
          </button>
        </div>
        <p className="mt-1 text-[12px] leading-[17px] text-zinc-200">{t(role.text, role.p)}</p>
        <p className="mt-0.5 text-[11.5px] leading-[16px] text-zinc-400">{t(KIND_PURPOSE[c.kind])}</p>
      </div>
    </div>
  );
}
