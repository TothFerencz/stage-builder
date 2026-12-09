"use client";

import { askConfirm } from "@/lib/confirm";
import { tr } from "@/lib/i18n";
import { AlertTriangle, ArrowRight, Box, Cable as CableIcon, Download, Plug, Trash2, Wand2, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import {
  analyze,
  CABLE_KINDS,
  cableBom,
  cableLength,
  cablesCsv,
  CIRCUIT_W,
  DMX_LINE_DEVICES,
  KIND_INFO,
  portsOf,
  wattsOf,
} from "@/lib/cabling";
import type { Cable, CableKind, StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { ALL_KINDS, runAutoWire } from "../plan/autoWire";
import { Btn, cx, Empty, NumField, Section } from "../ui";

const Dot = ({ kind }: { kind: CableKind }) => <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: KIND_INFO[kind].color }} />;

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: value > max ? "#ef4444" : color }} />
    </div>
  );
}

function CableRow({ c, byId, other }: { c: Cable; byId: Map<string, StageObject>; other?: string }) {
  const remove = useStage((s) => s.removeCables);
  const selectCables = useStage((s) => s.selectCables);
  const L = cableLength(c, byId);
  return (
    <div className="group flex items-center gap-2 rounded-lg px-1.5 py-1 text-[11.5px] hover:bg-white/[0.04]">
      <Dot kind={c.kind} />
      <button type="button" onClick={() => selectCables([c.id])} className="min-w-0 flex-1 truncate text-left text-zinc-300 hover:text-white">
        {other ?? (
          <>
            {byId.get(c.from)?.name} <ArrowRight className="inline h-3 w-3 text-zinc-600" /> {byId.get(c.to)?.name}
          </>
        )}
      </button>
      <span className="font-mono text-[10.5px] text-zinc-500">{L.length} m</span>
      <button type="button" onClick={() => remove([c.id])} title="Remove cable" className="text-zinc-600 opacity-0 hover:text-red-300 group-hover:opacity-100">
        <Trash2 className="h-3 w-3" />
      </button>
    </div>
  );
}

export default function PatchPanel() {
  const objects = useStage((s) => s.objects);
  const cables = useStage((s) => s.cables);
  const selected = useStage((s) => s.selected);
  const selectedCables = useStage((s) => s.selectedCables);
  const setView = useStage((s) => s.setView);
  const view = useStage((s) => s.view);
  const select = useStage((s) => s.select);
  const [msg, setMsg] = useState<string | null>(null);

  const A = useMemo(() => analyze(objects, cables), [objects, cables]);
  const bom = useMemo(() => cableBom(objects, cables), [objects, cables]);
  const byId = A.graph.byId;

  const devices = [...A.missing.entries()];
  const ready = devices.filter(([, m]) => !m.length).length;
  const errors = A.warnings.filter((w) => w.level === "error");
  const warns = A.warnings.filter((w) => w.level === "warn");

  const auto = (kinds: CableKind[] = ALL_KINDS) => {
    setMsg(runAutoWire(kinds));
    if (view !== "plan") setView("plan");
  };

  const exportCsv = () => {
    const blob = new Blob([cablesCsv(objects, cables)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${useStage.getState().projectName || "stage"} – cable list.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const clearKind = (k: CableKind | "all") => {
    const ids = cables.filter((c) => k === "all" || c.kind === k).map((c) => c.id);
    if (!ids.length) return;
    void askConfirm({
      title: tr("Remove {n} cables?", { n: ids.length }),
      body: k === "all" ? undefined : tr(KIND_INFO[k].label),
      ok: tr("Remove"),
      danger: true,
    }).then((yes) => yes && useStage.getState().removeCables(ids));
  };

  const sel = selected.length === 1 ? byId.get(selected[0]) : undefined;
  const selCable = selectedCables.length === 1 ? A.graph.cables.find((c) => c.id === selectedCables[0]) : undefined;

  if (!objects.length) {
    return (
      <Empty icon={<CableIcon />} title="No gear yet">
        Place fixtures, LED walls and speakers, then open the <b>Plan</b> view to wire power, DMX, audio and video.
      </Empty>
    );
  }

  return (
    <div className="pb-4">
      <Section title="Cable plan" icon={<CableIcon />} collapsible={false}>
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-lg bg-black/30 py-1.5">
            <div className={cx("font-mono text-base font-semibold", ready === devices.length ? "text-emerald-300" : "text-zinc-100")}>
              {ready}/{devices.length}
            </div>
            <div className="text-[10px] text-zinc-500">devices ready</div>
          </div>
          <div className="rounded-lg bg-black/30 py-1.5">
            <div className="font-mono text-base font-semibold text-zinc-100">{A.graph.cables.length}</div>
            <div className="text-[10px] text-zinc-500">cables</div>
          </div>
          <div className="rounded-lg bg-black/30 py-1.5">
            <div className="font-mono text-base font-semibold text-zinc-100">{Object.values(bom.total).reduce((a, b) => a + (b ?? 0), 0)}</div>
            <div className="text-[10px] text-zinc-500">metres</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Btn variant="primary" onClick={() => auto()} title="Wire everything that is not connected yet; places missing distros, consoles, stagebox, LED processors">
            <Wand2 /> Auto-wire all
          </Btn>
          {view !== "plan" && (
            <Btn onClick={() => setView("plan")}>
              <CableIcon /> Open plan
            </Btn>
          )}
          <Btn onClick={exportCsv} disabled={!cables.length} title="Cable list as CSV (spreadsheet)">
            <Download /> CSV
          </Btn>
        </div>
        <div className="flex flex-wrap gap-1">
          {CABLE_KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => auto([k.id])}
              title={`Auto-wire ${k.label} only`}
              className="flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.03] px-1.5 py-0.5 text-[10.5px] text-zinc-400 hover:text-white"
            >
              <Dot kind={k.id} /> {k.label}
            </button>
          ))}
        </div>
        {msg && <div className="rounded-lg bg-brand-400/10 px-2 py-1.5 text-[11px] text-brand-200">{msg}</div>}
      </Section>

      {selCable && (
        <Section title="Selected cable" icon={<CableIcon />} collapsible={false}>
          <SelectedCable c={selCable} byId={byId} />
        </Section>
      )}

      {sel && portsOf(sel) && (Object.keys(portsOf(sel).in).length > 0 || Object.keys(portsOf(sel).out).length > 0) && (
        <Section title={`Connections · ${sel.name}`} icon={<Plug />} collapsible={false}>
          <DeviceConnections o={sel} A={A} />
        </Section>
      )}

      {(errors.length > 0 || warns.length > 0) && (
        <Section title={`Check · ${errors.length + warns.length}`} icon={<AlertTriangle />}>
          <div className="max-h-[calc(100dvh-26rem)] min-h-40 space-y-0.5 overflow-y-auto">
            {[...errors, ...warns].map((w, i) => (
              <button
                key={i}
                type="button"
                onClick={() => select(w.ids)}
                className={cx(
                  "flex w-full items-start gap-1.5 rounded-md px-1.5 py-1 text-left text-[11px] hover:bg-white/[0.04]",
                  w.level === "error" ? "text-red-300" : "text-amber-200/90",
                )}
              >
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                {w.text}
              </button>
            ))}
          </div>
        </Section>
      )}

      {A.circuits.length > 0 && (
        <Section title={`Power circuits · ${A.circuits.length}`} icon={<Zap />}>
          <div className="space-y-2">
            {A.circuits.map((c, i) => (
              <button key={c.cable.id} type="button" onClick={() => select(c.devices)} className="block w-full text-left">
                <div className="mb-0.5 flex justify-between text-[11px]">
                  <span className="truncate text-zinc-300">
                    {byId.get(c.distro)?.name} · {i + 1} <span className="text-zinc-600">({c.devices.length} dev)</span>
                  </span>
                  <span className={cx("font-mono", c.watts > CIRCUIT_W ? "text-red-300" : "text-zinc-400")}>
                    {(c.watts / 1000).toFixed(2)} / {(CIRCUIT_W / 1000).toFixed(2)} kW
                  </span>
                </div>
                <Bar value={c.watts} max={CIRCUIT_W} color={KIND_INFO.power.color} />
              </button>
            ))}
          </div>
        </Section>
      )}

      {A.dmxLines.length > 0 && (
        <Section title={`DMX lines · ${A.dmxLines.length}`} icon={<CableIcon />}>
          <div className="space-y-2">
            {A.dmxLines.map((l) => (
              <button key={l.cable.id} type="button" onClick={() => select(l.devices)} className="block w-full text-left">
                <div className="mb-0.5 flex justify-between text-[11px]">
                  <span className="truncate text-zinc-300">
                    {byId.get(l.source)?.name} · {l.port}
                  </span>
                  <span className="font-mono text-zinc-400">
                    {l.devices.length}/{DMX_LINE_DEVICES} dev · {l.channels} ch
                  </span>
                </div>
                <Bar value={l.devices.length} max={DMX_LINE_DEVICES} color={KIND_INFO.dmx.color} />
              </button>
            ))}
          </div>
        </Section>
      )}

      {bom.rows.length > 0 && (
        <Section title="Cable list" icon={<Box />}>
          <table className="w-full text-[11px]">
            <tbody>
              {bom.rows.map((r) => (
                <tr key={`${r.kind}${r.length}`} className="border-b border-white/[0.04]">
                  <td className="py-1">
                    <span className="flex items-center gap-1.5 text-zinc-300">
                      <Dot kind={r.kind} /> {KIND_INFO[r.kind].label}
                    </span>
                  </td>
                  <td className="text-zinc-500">{KIND_INFO[r.kind].connector}</td>
                  <td className="text-right font-mono text-zinc-300">{r.length} m</td>
                  <td className="text-right font-mono font-semibold text-zinc-100">×{r.qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-zinc-500">
            {CABLE_KINDS.filter((k) => bom.total[k.id]).map((k) => (
              <span key={k.id}>
                {k.label}: <b className="font-mono text-zinc-300">{bom.total[k.id]} m</b>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {CABLE_KINDS.filter((k) => cables.some((c) => c.kind === k.id)).map((k) => (
              <Btn key={k.id} size="sm" variant="ghost" onClick={() => clearKind(k.id)}>
                <Trash2 /> {k.label}
              </Btn>
            ))}
            <Btn size="sm" variant="danger" onClick={() => clearKind("all")}>
              <Trash2 /> All cables
            </Btn>
          </div>
        </Section>
      )}
    </div>
  );
}

function SelectedCable({ c, byId }: { c: Cable; byId: Map<string, StageObject> }) {
  const update = useStage((s) => s.updateCable);
  const remove = useStage((s) => s.removeCables);
  const L = cableLength(c, byId);
  return (
    <>
      <div className="flex items-center gap-2 text-xs text-zinc-200">
        <Dot kind={c.kind} />
        <span className="font-semibold">{KIND_INFO[c.kind].label}</span>
        <span className="text-zinc-500">{KIND_INFO[c.kind].connector}</span>
      </div>
      <div className="text-[11.5px] text-zinc-300">
        {byId.get(c.from)?.name} <ArrowRight className="inline h-3 w-3 text-zinc-600" /> {byId.get(c.to)?.name}
      </div>
      <div className="text-[11px] text-zinc-500">
        Measured run {L.measured.toFixed(1)} m · stock {L.pieces.join(" + ")} m
      </div>
      <div className="flex items-center gap-1.5">
        <NumField label="Fixed length (m)" value={c.length ?? 0} min={0} step={1} onChange={(v) => update(c.id, { length: v > 0 ? v : undefined })} className="flex-1" />
        <Btn size="sm" variant="danger" onClick={() => remove([c.id])}>
          <Trash2 /> Remove
        </Btn>
      </div>
    </>
  );
}

function DeviceConnections({ o, A }: { o: StageObject; A: ReturnType<typeof analyze> }) {
  const p = portsOf(o);
  const ins = A.graph.into.get(o.id) ?? [];
  const outs = A.graph.outOf.get(o.id) ?? [];
  const byId = A.graph.byId;
  const w = wattsOf(o);
  return (
    <div className="space-y-2">
      {w > 0 && <div className="text-[11px] text-zinc-500">Draw ≈ {w >= 1000 ? `${(w / 1000).toFixed(1)} kW` : `${w} W`}</div>}
      {CABLE_KINDS.filter((k) => p.in[k.id] || p.out[k.id]).map((k) => {
        const i = ins.filter((c) => c.kind === k.id);
        const out = outs.filter((c) => c.kind === k.id);
        const fed = A.fed(o.id, k.id);
        return (
          <div key={k.id}>
            <div className="mb-0.5 flex items-center gap-1.5 text-[11px]">
              <Dot kind={k.id} />
              <span className="font-semibold text-zinc-200">{k.label}</span>
              <span className="font-mono text-zinc-500">
                {p.in[k.id] ? `in ${i.length}/${p.in[k.id]}` : ""} {p.out[k.id] ? `out ${out.length}/${p.out[k.id]}` : ""}
              </span>
              {p.in[k.id] ? (
                <span className={cx("ml-auto text-[10px] font-bold", fed ? "text-emerald-300" : "text-red-300")}>{fed ? "OK" : "NO SIGNAL"}</span>
              ) : null}
            </div>
            {i.map((c) => (
              <CableRow key={c.id} c={c} byId={byId} other={`from ${byId.get(c.from)?.name}`} />
            ))}
            {out.map((c) => (
              <CableRow key={c.id} c={c} byId={byId} other={`to ${byId.get(c.to)?.name}`} />
            ))}
          </div>
        );
      })}
    </div>
  );
}
