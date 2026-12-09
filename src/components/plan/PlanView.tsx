"use client";

import { Eye, EyeOff, Maximize2, MousePointer2, Wand2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { rendererRef } from "@/canvas3d/rendererRef";
import {
  analyze,
  CABLE_KINDS,
  cableLength,
  canConnect,
  freeIn,
  freeOut,
  hasPorts,
  INFRA,
  KIND_INFO,
  portsOf,
  usesKind,
} from "@/lib/cabling";
import { CATALOG_BY_TYPE } from "@/lib/catalog";
import { dropPlacement } from "@/lib/placement";
import type { Cable, CableKind, ItemType, StageObject } from "@/lib/types";
import { canMove, useStage } from "@/store/useStage";
import { ITEM_ICONS } from "../icons";
import { cx } from "../ui";
import { runAutoWire } from "./autoWire";

type Tool = "select" | CableKind;

interface Cam {
  x: number;
  y: number;
  /** px per m */
  s: number;
}

/** Structure drawn underneath the gear. */
const STRUCTURE = new Set<ItemType>(["stage", "riser", "stairs", "barrier", "roof", "truss", "truss-tower", "deco-tower", "deco-pyramid", "deco-tree"]);
const CATEGORY_COLOR: Record<string, string> = {
  stage: "#94a3b8",
  truss: "#d4d4d8",
  audio: "#34d399",
  video: "#60a5fa",
  lighting: "#facc15",
  effects: "#fb923c",
  decor: "#a3e635",
  control: "#f472b6",
};
const OK = "#4ade80";
const BAD = "#f87171";
const PART = "#fbbf24";

/** Drawn size (m) of a device symbol: small fixtures are drawn larger so they stay clickable. */
const symbolSize = (o: StageObject) => ({ w: Math.max(o.w, hasPorts(o) ? 0.5 : 0.1), d: Math.max(o.d, hasPorts(o) ? 0.5 : 0.1) });

/**
 * Cable run drawn like real cable dressing: straight along a row (truss, deck edge), otherwise
 * an L — first along the depth from the source, then across to the device — with a rounded
 * corner. Kinds and parallel runs keep their own lane, so bundles stay side by side.
 */
function cablePath(a: StageObject, b: StageObject, kindIdx: number, dup: number) {
  const lane = (kindIdx - 2) * 0.09 + dup * 0.07;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dy) < 0.35 || Math.abs(dx) < 0.35) {
    // same row or column: a straight run, nudged into its lane
    const ox = Math.abs(dy) < 0.35 ? 0 : lane;
    const oy = Math.abs(dy) < 0.35 ? lane : 0;
    const d = `M${a.x},${a.y} L${a.x + ox},${a.y + oy} L${b.x + ox},${b.y + oy} L${b.x},${b.y}`;
    return { d, mx: (a.x + b.x) / 2 + ox, my: (a.y + b.y) / 2 + oy };
  }
  const cx_ = a.x + lane;
  const cy_ = b.y + lane;
  const r = Math.min(0.45, Math.abs(dx) / 2, Math.abs(dy) / 2);
  const sy = Math.sign(cy_ - a.y) || 1;
  const sx = Math.sign(b.x - cx_) || 1;
  const d = `M${a.x},${a.y} L${cx_},${a.y} L${cx_},${cy_ - sy * r} Q${cx_},${cy_} ${cx_ + sx * r},${cy_} L${b.x},${cy_} L${b.x},${b.y}`;
  return { d, mx: cx_, my: cy_ };
}

export default function PlanView() {
  const objects = useStage((s) => s.objects);
  const cables = useStage((s) => s.cables);
  const selected = useStage((s) => s.selected);
  const selectedCables = useStage((s) => s.selectedCables);
  const layers = useStage((s) => s.cableLayers);
  const setLayers = useStage((s) => s.setCableLayers);

  const host = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [cam, setCam] = useState<Cam>({ x: 0, y: 0, s: 32 });
  const camRef = useRef(cam);
  const sizeRef = useRef(size);
  useEffect(() => {
    camRef.current = cam;
    sizeRef.current = size;
  }, [cam, size]);
  const [tool, setTool] = useState<Tool>("select");
  const [pending, setPending] = useState<string | null>(null);
  const [mouse, setMouse] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const drag = useRef<
    | { mode: "pan"; sx: number; sy: number; cam: Cam; moved: boolean }
    | { mode: "move"; ids: string[]; start: { x: number; y: number }; orig: Map<string, { x: number; y: number }>; moved: boolean }
    | null
  >(null);

  const flash = useCallback((text: string, bad = false) => setMsg({ text, bad }), []);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2800);
    return () => clearTimeout(t);
  }, [msg]);

  const A = useMemo(() => analyze(objects, cables), [objects, cables]);
  const byId = A.graph.byId;

  // ---------- camera
  useEffect(() => {
    const el = host.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const toWorld = useCallback((clientX: number, clientY: number) => {
    const r = svg.current!.getBoundingClientRect();
    const c = camRef.current;
    return { x: (clientX - r.left - r.width / 2) / c.s + c.x, y: (clientY - r.top - r.height / 2) / c.s + c.y };
  }, []);

  const fitAll = useCallback(() => {
    const objs = useStage.getState().objects;
    const { w, h } = sizeRef.current;
    if (!objs.length) return setCam({ x: 0, y: 0, s: 32 });
    const minX = Math.min(...objs.map((o) => o.x - o.w / 2));
    const maxX = Math.max(...objs.map((o) => o.x + o.w / 2));
    const minY = Math.min(...objs.map((o) => o.y - o.d / 2));
    const maxY = Math.max(...objs.map((o) => o.y + o.d / 2));
    const s = Math.min((w - 120) / Math.max(4, maxX - minX), (h - 160) / Math.max(4, maxY - minY));
    const scale = Math.max(4, Math.min(140, s));
    // shift down a little so the toolbar does not cover the back of the plan
    setCam({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 - 24 / scale, s: scale });
  }, []);

  // the plan view takes over the renderer hooks (store drops, fit)
  useEffect(() => {
    const add = (type: ItemType, x: number, y: number) => {
      const p = dropPlacement(type, x, y, useStage.getState().objects);
      useStage.getState().addObject(type, p.x, p.y, p.z);
    };
    const r = {
      dropItem: (type: ItemType, cx_: number, cy_: number) => {
        const w = toWorld(cx_, cy_);
        add(type, w.x, w.y);
      },
      addAtCenter: (type: ItemType) => add(type, camRef.current.x, camRef.current.y),
      floorPoint: (cx_?: number, cy_?: number) => (cx_ === undefined || cy_ === undefined ? { x: camRef.current.x, y: camRef.current.y } : toWorld(cx_, cy_)),
      fitAll,
      pickLight: () => null,
    };
    rendererRef.current = r;
    const t = setTimeout(fitAll, 30);
    return () => {
      clearTimeout(t);
      if (rendererRef.current === r) rendererRef.current = null;
    };
  }, [fitAll, toWorld]);

  // wheel zoom around the cursor (non-passive so the page does not scroll)
  useEffect(() => {
    const el = svg.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = camRef.current;
      const w = toWorld(e.clientX, e.clientY);
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      const s = Math.max(4, Math.min(200, c.s * k));
      setCam({ s, x: w.x - (w.x - c.x) * (c.s / s), y: w.y - (w.y - c.y) * (c.s / s) });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [toWorld]);

  // ---------- keys: Esc ends a chain, Delete removes selected cables
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "Escape") {
        if (pending) setPending(null);
        else setTool("select");
      }
      if ((e.key === "Delete" || e.key === "Backspace") && useStage.getState().selectedCables.length) {
        useStage.getState().removeCables(useStage.getState().selectedCables);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending]);

  const pickTool = (t: Tool) => {
    setTool(t);
    setPending(null);
    if (t !== "select" && !layers.includes(t)) setLayers([...layers, t]);
  };

  // ---------- device clicks
  const clickDevice = (o: StageObject, e: React.PointerEvent) => {
    const s = useStage.getState();
    if (tool === "select") {
      s.selectCables([]);
      if (e.shiftKey || e.metaKey || e.ctrlKey) s.toggleSelect(o.id);
      else if (!s.selected.includes(o.id)) s.select([o.id]);
      const ids = (s.selected.includes(o.id) ? s.selected : [o.id]).filter((id) => canMove(byId.get(id)));
      if (ids.length && !e.shiftKey) {
        const st = useStage.getState();
        drag.current = {
          mode: "move",
          ids,
          start: toWorld(e.clientX, e.clientY),
          orig: new Map(ids.map((id) => [id, { x: st.objects.find((x) => x.id === id)!.x, y: st.objects.find((x) => x.id === id)!.y }])),
          moved: false,
        };
      }
      return;
    }
    const kind = tool;
    if (!usesKind(o, kind)) return flash(`${o.name} takes no ${KIND_INFO[kind].label} cable`, true);
    if (!pending) {
      setPending(o.id);
      s.select([o.id]);
      return;
    }
    if (pending === o.id) return setPending(null);
    const r = canConnect(s.objects, s.cables, kind, pending, o.id);
    if (!r.ok) return flash(r.reason, true);
    const id = s.addCable({ kind, from: r.from, to: r.to });
    const st = useStage.getState();
    const c = st.cables.find((x) => x.id === id)!;
    const L = cableLength(c, new Map(st.objects.map((x) => [x.id, x])));
    flash(`${KIND_INFO[kind].label}: ${byId.get(r.from)?.name} → ${byId.get(r.to)?.name} · ${L.length} m`);
    // keep chaining from the downstream end when it can pass the signal on
    const g = analyze(st.objects, st.cables).graph;
    const to = g.byId.get(r.to)!;
    const from = g.byId.get(r.from)!;
    const next = freeOut(g, to, kind) > 0 ? to : freeOut(g, from, kind) > 0 ? from : null;
    setPending(next?.id ?? null);
    s.select(next ? [next.id] : []);
  };

  const onBgDown = (e: React.PointerEvent) => {
    svg.current!.setPointerCapture(e.pointerId);
    drag.current = { mode: "pan", sx: e.clientX, sy: e.clientY, cam, moved: false };
  };

  const onMove = (e: React.PointerEvent) => {
    const w = toWorld(e.clientX, e.clientY);
    if (pending) setMouse(w);
    const d = drag.current;
    if (!d) return;
    if (d.mode === "pan") {
      const dx = e.clientX - d.sx;
      const dy = e.clientY - d.sy;
      if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
      setCam({ ...d.cam, x: d.cam.x - dx / d.cam.s, y: d.cam.y - dy / d.cam.s });
    } else {
      const dx = w.x - d.start.x;
      const dy = w.y - d.start.y;
      if (!d.moved && Math.hypot(dx, dy) * camRef.current.s < 4) return;
      if (!d.moved) useStage.getState().record();
      d.moved = true;
      const snap = useStage.getState().snap ? 0.1 : 0.001;
      const r = (v: number) => Math.round(v / snap) * snap;
      const patches: Record<string, Partial<StageObject>> = {};
      for (const id of d.ids) {
        const o = d.orig.get(id)!;
        patches[id] = { x: +r(o.x + dx).toFixed(3), y: +r(o.y + dy).toFixed(3) };
      }
      useStage.getState().patchMany(patches);
    }
  };

  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.mode === "pan" && !d.moved) {
      // click on empty floor
      setPending(null);
      useStage.getState().select([]);
      useStage.getState().selectCables([]);
    }
  };

  const clickCable = (c: Cable, e: React.PointerEvent) => {
    e.stopPropagation();
    if (tool !== "select") return;
    const s = useStage.getState();
    s.select([]);
    s.selectCables(e.shiftKey ? (s.selectedCables.includes(c.id) ? s.selectedCables.filter((x) => x !== c.id) : [...s.selectedCables, c.id]) : [c.id]);
  };

  // ---------- drawing
  const sorted = useMemo(
    () =>
      [...objects].sort(
        (a, b) => Number(!STRUCTURE.has(a.type)) - Number(!STRUCTURE.has(b.type)) || Number(INFRA.has(a.type)) - Number(INFRA.has(b.type)) || a.z - b.z,
      ),
    [objects],
  );
  const kindIdx = (k: CableKind) => CABLE_KINDS.findIndex((x) => x.id === k);
  const selSet = new Set(selected);
  const selCab = new Set(selectedCables);
  const px = 1 / cam.s;
  const showLabels = cam.s > 26;

  const status = (o: StageObject): string | null => {
    const miss = A.missing.get(o.id);
    if (tool !== "select") {
      if (!usesKind(o, tool)) return null;
      if (!portsOf(o).in[tool]) return null;
      if (!A.fed(o.id, tool)) return BAD;
      const f = A.feeds(o.id, tool);
      return f.have < f.need && (tool === "video" || tool === "power") ? PART : OK;
    }
    if (!miss) return null;
    return miss.length ? BAD : OK;
  };

  // parallel cables between the same pair fan out
  const dupIndex = useMemo(() => {
    const m = new Map<string, number>();
    const seen = new Map<string, number>();
    for (const c of A.graph.cables) {
      const key = `${c.kind}:${[c.from, c.to].sort().join("|")}`;
      const n = seen.get(key) ?? 0;
      seen.set(key, n + 1);
      m.set(c.id, n);
    }
    return m;
  }, [A]);

  const hoverObj = hover ? byId.get(hover) : null;
  const pendingObj = pending ? byId.get(pending) : null;
  const toolKind = tool === "select" ? null : tool;

  return (
    <div ref={host} className="absolute inset-0 select-none bg-[#0a0b0d]">
      <svg
        ref={svg}
        width={size.w}
        height={size.h}
        className={cx("block touch-none", toolKind ? "cursor-crosshair" : "cursor-default")}
        onPointerDown={onBgDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={() => setMouse(null)}
        onContextMenu={(e) => {
          e.preventDefault();
          setPending(null);
        }}
      >
        <defs>
          <pattern id="plan-grid" width={1} height={1} patternUnits="userSpaceOnUse">
            <path d="M1 0H0V1" fill="none" stroke="#ffffff" strokeOpacity={0.045} strokeWidth={px} />
          </pattern>
          <pattern id="plan-grid5" width={5} height={5} patternUnits="userSpaceOnUse">
            <path d="M5 0H0V5" fill="none" stroke="#ffffff" strokeOpacity={0.08} strokeWidth={px} />
          </pattern>
        </defs>
        <g transform={`translate(${size.w / 2} ${size.h / 2}) scale(${cam.s}) translate(${-cam.x} ${-cam.y})`}>
          <rect x={cam.x - size.w / cam.s} y={cam.y - size.h / cam.s} width={(size.w / cam.s) * 2} height={(size.h / cam.s) * 2} fill="url(#plan-grid)" />
          <rect x={cam.x - size.w / cam.s} y={cam.y - size.h / cam.s} width={(size.w / cam.s) * 2} height={(size.h / cam.s) * 2} fill="url(#plan-grid5)" />

          {/* devices */}
          {sorted.map((o) => {
            const cat = CATALOG_BY_TYPE[o.type]?.category ?? "stage";
            const color = CATEGORY_COLOR[cat];
            const struct = STRUCTURE.has(o.type);
            const { w, d } = symbolSize(o);
            const dim = toolKind && !struct && !usesKind(o, toolKind);
            const st = status(o);
            const sel = selSet.has(o.id);
            const Icon = ITEM_ICONS[o.type];
            const r = Math.min(w, d);
            const isTruss = o.type === "truss" || o.type === "truss-tower";
            return (
              <g
                key={o.id}
                transform={`translate(${o.x} ${o.y}) rotate(${o.yaw})`}
                opacity={dim ? 0.22 : 1}
                onPointerDown={(e) => {
                  if (struct && toolKind) return; // let the click pan
                  if (struct && tool === "select" && !selSet.has(o.id)) {
                    // decks and trusses select on click, but only move when already selected
                    e.stopPropagation();
                    svg.current!.setPointerCapture(e.pointerId);
                    useStage.getState().selectCables([]);
                    useStage.getState().select([o.id]);
                    return;
                  }
                  e.stopPropagation();
                  svg.current!.setPointerCapture(e.pointerId);
                  clickDevice(o, e);
                }}
                onPointerEnter={() => setHover(o.id)}
                onPointerLeave={() => setHover((h) => (h === o.id ? null : h))}
                className={struct && !sel ? "" : "cursor-pointer"}
              >
                {isTruss ? (
                  <>
                    <rect x={-w / 2} y={-d / 2} width={w} height={d} fill="#d4d4d8" fillOpacity={0.08} stroke="#d4d4d8" strokeOpacity={0.55} strokeWidth={1.2 * px} />
                    <line x1={-w / 2} y1={0} x2={w / 2} y2={0} stroke="#d4d4d8" strokeOpacity={0.25} strokeWidth={px} strokeDasharray={`${4 * px} ${3 * px}`} />
                  </>
                ) : struct ? (
                  <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={0.05} fill={o.color} fillOpacity={0.55} stroke="#ffffff" strokeOpacity={0.14} strokeWidth={px} />
                ) : (
                  <>
                    <rect
                      x={-w / 2}
                      y={-d / 2}
                      width={w}
                      height={d}
                      rx={Math.min(w, d) * 0.18}
                      fill="#141418"
                      stroke={color}
                      strokeOpacity={0.75}
                      strokeWidth={1.3 * px}
                    />
                    <Icon x={-r * 0.32} y={-r * 0.32} width={r * 0.64} height={r * 0.64} color={color} strokeWidth={2} />
                  </>
                )}
                {st && !struct && (
                  <circle
                    cx={w / 2 - 0.02}
                    cy={-d / 2 + 0.02}
                    r={Math.max(4 * px, 0.06)}
                    fill={st}
                    stroke="#0a0b0d"
                    strokeWidth={1.5 * px}
                  />
                )}
                {sel && (
                  <rect
                    x={-w / 2 - 4 * px}
                    y={-d / 2 - 4 * px}
                    width={w + 8 * px}
                    height={d + 8 * px}
                    rx={4 * px}
                    fill="none"
                    stroke="#f2b13d"
                    strokeWidth={1.5 * px}
                    strokeDasharray={`${5 * px} ${3 * px}`}
                  />
                )}
                {pending === o.id && (
                  <circle r={Math.max(w, d) * 0.75} fill="none" stroke={KIND_INFO[toolKind ?? "power"].color} strokeWidth={2 * px} strokeDasharray={`${4 * px} ${3 * px}`} />
                )}
              </g>
            );
          })}

          {/* cables */}
          {A.graph.cables.map((c) => {
            if (!layers.includes(c.kind)) return null;
            const a = byId.get(c.from)!;
            const b = byId.get(c.to)!;
            const { d, mx, my } = cablePath(a, b, kindIdx(c.kind), dupIndex.get(c.id) ?? 0);
            const col = KIND_INFO[c.kind].color;
            const sel = selCab.has(c.id);
            const faded = toolKind && toolKind !== c.kind;
            return (
              <g key={c.id} opacity={faded ? 0.15 : 1} onPointerDown={(e) => clickCable(c, e)} className={tool === "select" ? "cursor-pointer" : ""}>
                <path d={d} fill="none" stroke="transparent" strokeWidth={12 * px} />
                {sel && <path d={d} fill="none" stroke={col} strokeOpacity={0.3} strokeWidth={7 * px} />}
                <path d={d} fill="none" stroke={col} strokeWidth={(sel ? 2.4 : 1.6) * px} strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={b.x} cy={b.y} r={2.6 * px} fill={col} />
                {sel && (
                  <text x={mx} y={my - 6 * px} fontSize={11 * px} fill="#fff" textAnchor="middle" className="pointer-events-none font-mono" paintOrder="stroke" stroke="#000" strokeWidth={3 * px}>
                    {cableLength(c, byId).length} m
                  </text>
                )}
              </g>
            );
          })}

          {/* labels on top */}
          {showLabels &&
            sorted.map((o) => {
              if (STRUCTURE.has(o.type)) return null;
              if (!INFRA.has(o.type) && cam.s < 44 && !selSet.has(o.id)) return null;
              const { d } = symbolSize(o);
              return (
                <text
                  key={o.id}
                  x={o.x}
                  y={o.y + d / 2 + 11 * px}
                  fontSize={(INFRA.has(o.type) ? 10.5 : 9) * px}
                  fill={INFRA.has(o.type) ? "#f4f4f5" : "#a1a1aa"}
                  textAnchor="middle"
                  className="pointer-events-none"
                  paintOrder="stroke"
                  stroke="#0a0b0d"
                  strokeWidth={3 * px}
                >
                  {o.name}
                </text>
              );
            })}

          {/* cable being drawn */}
          {pendingObj && mouse && toolKind && (
            <line
              x1={pendingObj.x}
              y1={pendingObj.y}
              x2={mouse.x}
              y2={mouse.y}
              stroke={KIND_INFO[toolKind].color}
              strokeWidth={1.6 * px}
              strokeDasharray={`${6 * px} ${4 * px}`}
              className="pointer-events-none"
            />
          )}
        </g>
      </svg>

      {/* toolbar */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-28">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-black/70 p-1 shadow-lg shadow-black/50 backdrop-blur">
          <button
            type="button"
            onClick={() => pickTool("select")}
            title="Select and move (Esc)"
            className={cx("flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold", tool === "select" ? "bg-white/15 text-white" : "text-zinc-400 hover:text-white")}
          >
            <MousePointer2 className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Select</span>
          </button>
          <span className="mx-0.5 h-5 w-px bg-white/10" />
          {CABLE_KINDS.map((k) => {
            const on = tool === k.id;
            const visible = layers.includes(k.id);
            return (
              <div key={k.id} className={cx("flex items-center rounded-lg", on && "bg-white/10")}>
                <button
                  type="button"
                  onClick={() => pickTool(k.id)}
                  title={`Draw ${k.label} cables (${k.connector}) – click a source, then the next device; keep clicking to daisy-chain`}
                  className={cx("flex items-center gap-1.5 rounded-lg py-1.5 pl-2.5 pr-1 text-xs font-semibold", on ? "text-white" : "text-zinc-400 hover:text-white")}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: k.color, boxShadow: on ? `0 0 8px ${k.color}` : undefined }} />
                  {k.label}
                </button>
                <button
                  type="button"
                  onClick={() => setLayers(visible ? layers.filter((x) => x !== k.id) : [...layers, k.id])}
                  title={visible ? `Hide ${k.label} cables` : `Show ${k.label} cables`}
                  className="rounded-md p-1 pr-1.5 text-zinc-500 hover:text-white"
                >
                  {visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                </button>
              </div>
            );
          })}
          <span className="mx-0.5 h-5 w-px bg-white/10" />
          <button
            type="button"
            onClick={() => flash(runAutoWire(toolKind ? [toolKind] : undefined))}
            title={toolKind ? `Auto-wire everything that has no ${KIND_INFO[toolKind].label} yet` : "Auto-wire everything: power, DMX, audio, video, network (places missing distros, consoles, stagebox, processors)"}
            className="flex items-center gap-1.5 rounded-lg bg-brand-400 px-2.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-brand-300"
          >
            <Wand2 className="h-3.5 w-3.5" />
            Auto-wire{toolKind ? ` ${KIND_INFO[toolKind].label}` : ""}
          </button>
          <button type="button" onClick={fitAll} title="Fit the plan" className="rounded-lg p-1.5 text-zinc-400 hover:text-white">
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* hint / status */}
      <div className="pointer-events-none absolute inset-x-0 bottom-14 z-10 flex justify-center">
        {msg ? (
          <span className={cx("rounded-lg px-3 py-1.5 text-xs font-medium backdrop-blur", msg.bad ? "bg-red-950/80 text-red-200" : "bg-black/75 text-zinc-100")}>{msg.text}</span>
        ) : toolKind ? (
          <span className="rounded-lg bg-black/60 px-3 py-1.5 text-[11px] text-zinc-400 backdrop-blur">
            {pendingObj ? (
              <>
                From <b className="text-zinc-100">{pendingObj.name}</b> – click the next device · Esc / right-click ends the chain
              </>
            ) : (
              <>Click a device to start a {KIND_INFO[toolKind].label} cable · green = receiving signal, red = missing</>
            )}
          </span>
        ) : (
          <span className="rounded-lg bg-black/60 px-3 py-1.5 text-[11px] text-zinc-400 backdrop-blur">
            Pick a cable type to wire · wheel to zoom · drag the floor to pan
          </span>
        )}
      </div>

      {/* hover card */}
      {hoverObj && hasPorts(hoverObj) && (
        <PortCard o={hoverObj} A={A} kind={toolKind} />
      )}
    </div>
  );
}

function PortCard({ o, A, kind }: { o: StageObject; A: ReturnType<typeof analyze>; kind: CableKind | null }) {
  const p = portsOf(o);
  const kinds = CABLE_KINDS.filter((k) => (p.in[k.id] || p.out[k.id]) && (!kind || kind === k.id));
  const miss = A.missing.get(o.id) ?? [];
  return (
    <div className="pointer-events-none absolute right-3 top-14 z-10 w-56 rounded-xl border border-white/10 bg-black/80 p-2.5 text-[11px] shadow-xl backdrop-blur">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="truncate font-semibold text-zinc-100">{o.name}</span>
        {A.missing.has(o.id) && (
          <span className={cx("shrink-0 rounded px-1.5 text-[10px] font-bold", miss.length ? "bg-red-500/20 text-red-300" : "bg-emerald-500/20 text-emerald-300")}>
            {miss.length ? "NOT READY" : "READY"}
          </span>
        )}
      </div>
      {kinds.map((k) => (
        <div key={k.id} className="flex items-center gap-2 py-0.5">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: k.color }} />
          <span className="w-14 text-zinc-300">{k.label}</span>
          <span className="font-mono text-zinc-400">
            {p.in[k.id] ? `in ${p.in[k.id]! - freeIn(A.graph, o, k.id)}/${p.in[k.id]}` : ""}
            {p.in[k.id] && p.out[k.id] ? " · " : ""}
            {p.out[k.id] ? `out ${p.out[k.id]! - freeOut(A.graph, o, k.id)}/${p.out[k.id]}` : ""}
          </span>
          {p.in[k.id] ? <span className="ml-auto" style={{ color: A.fed(o.id, k.id) ? OK : BAD }}>{A.fed(o.id, k.id) ? "●" : "○"}</span> : null}
        </div>
      ))}
    </div>
  );
}
