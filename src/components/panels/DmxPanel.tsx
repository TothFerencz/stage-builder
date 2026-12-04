"use client";

import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Cable, Plug, Unplug, Wand2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { autoPatch, footprint, patchConflicts, profileFor, serialSupported } from "@/lib/dmx";
import { engine } from "@/lib/engine";
import type { StageObject } from "@/lib/types";
import { type DmxMode, useStage } from "@/store/useStage";
import { ITEM_ICONS } from "../icons";
import { Btn, cx, Section, Segmented } from "../ui";

/** Live 512-channel monitor (canvas, rAF). */
function Monitor({ highlight }: { highlight: Set<number> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hl = useRef(highlight);
  useEffect(() => {
    hl.current = highlight;
  }, [highlight]);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    const COLS = 32;
    const S = 9;
    const G = 1;
    c.width = COLS * (S + G);
    c.height = 16 * (S + G);
    let raf = 0;
    let frame = 0;
    const prev = new Int16Array(512).fill(-1);
    const draw = () => {
      raf = requestAnimationFrame(draw);
      // ~20 updates a second is plenty for a channel overview; only changed cells are repainted
      if (frame++ % 3) return;
      for (let i = 0; i < 512; i++) {
        const raw = engine.universe[i];
        const hi = hl.current.has(i);
        const key = hi ? raw + 256 : raw;
        if (prev[i] === key) continue;
        prev[i] = key;
        const v = raw / 255;
        const x = (i % COLS) * (S + G);
        const y = Math.floor(i / COLS) * (S + G);
        ctx.fillStyle = hl.current.has(i) ? `rgba(242,177,61,${0.18 + v * 0.82})` : `rgba(226,232,240,${0.06 + v * 0.9})`;
        ctx.clearRect(x, y, S, S);
        ctx.fillRect(x, y, S, S);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="w-full rounded-lg bg-black/40 [image-rendering:pixelated]" />;
}

/** Virtual faders for the channels of the selected fixture. */
function Faders({ o, editable }: { o: StageObject; editable: boolean }) {
  const names = profileFor(o);
  const base = o.dmx!.address - 1;
  const [, force] = useState(0);
  useEffect(() => {
    const id = setInterval(() => force((x) => x + 1), 80);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex gap-1 overflow-x-auto pb-1">
      {names.map((n, i) => {
        const ch = base + i;
        const v = engine.universe[ch] ?? 0;
        return (
          <div key={n} className="flex w-9 shrink-0 flex-col items-center gap-1">
            <span className="font-mono text-[10px] tabular-nums text-zinc-300">{v}</span>
            <div className="relative h-28 w-6 rounded-md bg-black/50">
              <div
                className={cx("absolute bottom-0 left-0 right-0 rounded-md", editable ? "bg-gradient-to-t from-amber-500 to-amber-300" : "bg-gradient-to-t from-emerald-600 to-emerald-300")}
                style={{ height: `${(v / 255) * 100}%` }}
              />
              {editable && (
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={v}
                  onChange={(e) => {
                    engine.universe[ch] = +e.target.value;
                    force((x) => x + 1);
                  }}
                  className="absolute inset-0 h-full w-full cursor-ns-resize opacity-0 [writing-mode:vertical-lr] [direction:rtl]"
                />
              )}
            </div>
            <span className="w-full truncate text-center text-[9px] text-zinc-500" title={n}>
              {n.slice(0, 5)}
            </span>
            <span className="font-mono text-[9px] text-zinc-600">{ch + 1}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function DmxPanel() {
  const mode = useStage((s) => s.dmxMode);
  const setMode = useStage((s) => s.setDmxMode);
  const objects = useStage((s) => s.objects);
  const selected = useStage((s) => s.selected);
  const select = useStage((s) => s.select);
  const setObjects = useStage((s) => s.setObjects);
  const [conn, setConn] = useState(engine.dmxDevice.connected);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    engine.dmxDevice.onStatus = (c, msg) => {
      setConn(c);
      if (msg) setErr(msg);
    };
    return () => {
      engine.dmxDevice.onStatus = null;
    };
  }, []);

  const patchable = objects.filter((o) => footprint(o) > 0);
  const patched = patchable.filter((o) => o.dmx);
  const conflicts = useMemo(() => patchConflicts(objects), [objects]);
  const sel = objects.find((o) => o.id === selected[0] && o.dmx);
  const highlight = useMemo(() => {
    const s = new Set<number>();
    if (sel?.dmx) for (let i = 0; i < footprint(sel); i++) s.add(sel.dmx.address - 1 + i);
    return s;
  }, [sel]);
  const used = patched.reduce((a, o) => a + footprint(o), 0);

  const connect = async () => {
    setErr(null);
    try {
      await engine.dmxDevice.connect();
      if (useStage.getState().dmxMode === "in") engine.dmxDevice.enableReceive();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  const changeMode = (m: DmxMode) => {
    if (m === "in" && mode !== "in") {
      // input starts from the current output values so the picture does not jump
      if (mode === "off") engine.universe.fill(0);
      if (engine.dmxDevice.connected) engine.dmxDevice.enableReceive();
    }
    setMode(m);
  };

  return (
    <div className="pb-4">
      <Section title="DMX512 mode" icon={<Cable />}>
        <Segmented<DmxMode>
          value={mode}
          onChange={changeMode}
          options={[
            { id: "off", label: "Off" },
            { id: "out", label: <><ArrowUpFromLine />Output</>, title: "The app drives the DMX universe" },
            { id: "in", label: <><ArrowDownToLine />Input</>, title: "An external desk / the faders drive the lights" },
          ]}
        />
        <p className="text-[11px] leading-5 text-zinc-500">
          {mode === "out" && "The virtual lights (including effects) are converted to DMX values – drive real fixtures through a USB interface."}
          {mode === "in" && "The lights follow the DMX input: a connected desk (via USB interface) or the virtual faders below."}
          {mode === "off" && "Turn DMX on to control the patched devices. 1 universe, 512 channels."}
        </p>
      </Section>

      <Section
        title="USB interface"
        right={<span className={cx("h-2 w-2 rounded-full", conn ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-zinc-600")} />}
      >
        {serialSupported() ? (
          <>
            <div className="text-[11px] leading-5 text-zinc-500">Enttec DMX USB Pro or compatible (Web Serial, Chrome / Edge).</div>
            {conn ? (
              <Btn className="w-full" onClick={() => engine.dmxDevice.disconnect()}>
                <Unplug />
                Disconnect
              </Btn>
            ) : (
              <Btn className="w-full" onClick={connect}>
                <Plug />
                Connect interface…
              </Btn>
            )}
          </>
        ) : (
          <div className="flex gap-2 rounded-lg bg-amber-400/10 p-2 text-[11px] leading-5 text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0" />This browser does not support the Web Serial API. Use Chrome or Edge for USB DMX; patching and the virtual desk still work.
          </div>
        )}
        {err && <div className="text-[11px] text-red-300">{err}</div>}
      </Section>

      <Section title={`Universe · ${used}/512`}>
        <Monitor highlight={highlight} />
        {sel && (
          <div>
            <div className="mb-1.5 text-[11px] text-zinc-400">
              {sel.name} · address {sel.dmx!.address} {mode === "in" ? "· drag the faders" : ""}
            </div>
            <Faders o={sel} editable={mode === "in"} />
          </div>
        )}
        {!sel && <div className="text-[11px] text-zinc-500">Select a patched device to see its channels{mode === "in" ? " and control them with faders" : ""}.</div>}
      </Section>

      <Section
        title={`Patch · ${patched.length}/${patchable.length}`}
        right={
          <Btn size="sm" onClick={() => setObjects(autoPatch(useStage.getState().objects))} title="Assign addresses automatically from 1">
            <Wand2 />
            Auto patch
          </Btn>
        }
      >
        {conflicts.size > 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-2 text-[11px] text-red-300">
            <AlertTriangle className="h-4 w-4" /> {conflicts.size} devices have overlapping addresses.
          </div>
        )}
        <div className="max-h-72 space-y-0.5 overflow-y-auto">
          {patchable.map((o) => {
            const Icon = ITEM_ICONS[o.type];
            const fp = footprint(o);
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => select([o.id])}
                className={cx(
                  "flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs hover:bg-white/[0.05]",
                  selected.includes(o.id) && "bg-brand-400/10",
                )}
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <span className="flex-1 truncate text-zinc-300">{o.name}</span>
                <span className={cx("font-mono text-[10.5px]", conflicts.has(o.id) ? "text-red-400" : o.dmx ? "text-brand-300" : "text-zinc-600")}>
                  {o.dmx ? `${o.dmx.address}–${o.dmx.address + fp - 1}` : "—"}
                </span>
              </button>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
