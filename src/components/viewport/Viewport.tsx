"use client";

import { Box, Footprints, MicVocal, Orbit, Users, Gauge, Lightbulb, LightbulbOff, Lock, LockOpen, LogOut, Maximize2, Square, Pencil, Check, SlidersHorizontal } from "lucide-react";
import { useOutsideClose } from "../header/Menu";
import { useEffect, useRef, useState } from "react";
import type { Spawn, WalkKey } from "@/canvas3d/WalkControls";
import { rendererRef, type ViewRenderer } from "@/canvas3d/rendererRef";
import { monitor, type QualitySetting } from "@/lib/monitor";
import { useT } from "@/lib/i18n";
import { KIT_BY_ID } from "@/lib/kits";
import type { CamSpot, ItemType } from "@/lib/types";
import { useStage } from "@/store/useStage";
import ErrorBoundary from "../ErrorBoundary";
import { Loading, lazyPart } from "../Loading";

const PlanView = lazyPart("Loading the cable plan…", () => import("../plan/PlanView"));
import Inspector from "../panels/Inspector";
import SelectionInfo from "../SelectionInfo";
import { PRESET_DND_MIME } from "@/lib/lightPresets";
import { applyLightPreset } from "../presets/applyLightPreset";
import { KIT_DND_MIME, STORE_DND_MIME } from "../store/dnd";
import { placeKit } from "../store/StoreDrawer";
import { cx, Kbd, TOOL, TOOL_OFF, TOOL_ON } from "../ui";

/** 3D camera viewpoints: the free overview for building, two fixed eyes for watching the show. */
const CAMS: { id: CamSpot; label: string; title: string; icon: React.ReactNode }[] = [
  { id: "orbit", label: "Overview", title: "Free camera: drag to turn, wheel to zoom. Best for building", icon: <Orbit /> },
  { id: "crowd", label: "Audience", title: "Watch the show from the crowd (drag to look around)", icon: <Users /> },
  { id: "stage", label: "On stage", title: "Stand on the stage and look at the audience (drag to look around)", icon: <MicVocal /> },
];

type Mount = (host: HTMLElement, onLost: () => void) => Promise<ViewRenderer & { destroy(): void }>;

/**
 * Renderers are imported on demand: three.js is only downloaded and parsed when the
 * 3D view is opened, and PixiJS only for the 2D views. Keeps the idle JS heap smaller.
 */
const mount2D: Mount = async (host, onLost) => {
  const { StageRenderer } = await import("@/canvas/StageRenderer");
  const r = new StageRenderer(host);
  r.onLost = onLost;
  void r.init();
  return r;
};

const mount3D: Mount = async (host, onLost) => {
  const { Stage3D } = await import("@/canvas3d/Stage3D");
  return new Stage3D(host, onLost);
};

function RendererHost({ mount, onLost, label }: { mount: Mount; onLost: () => void; label: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const lostRef = useRef(onLost);
  useEffect(() => {
    lostRef.current = onLost;
  }, [onLost]);
  useEffect(() => {
    let r: (ViewRenderer & { destroy(): void }) | null = null;
    let cancelled = false;
    void mount(host.current!, () => lostRef.current()).then((created) => {
      // the view may have been switched while the module was loading
      if (cancelled) return created.destroy();
      r = created;
      rendererRef.current = created;
      // the first frames build the scene: keep the card up for two frames more
      requestAnimationFrame(() => requestAnimationFrame(() => !cancelled && setReady(true)));
    }).catch((e) => {
      // no WebGL context at all (blocked by the browser, GPU gone): counts as a loss
      if (cancelled) return;
      console.warn("3D view could not start:", e);
      lostRef.current();
    });
    return () => {
      cancelled = true;
      if (!r) return;
      if (rendererRef.current === r) rendererRef.current = null;
      r.destroy();
    };
  }, [mount]);
  return (
    <>
      <div ref={host} className="absolute inset-0" />
      {!ready && <Loading label={label} />}
    </>
  );
}


const SPAWNS: { id: Spawn; label: string }[] = [
  { id: "stage", label: "On stage" },
  { id: "booth", label: "DJ booth" },
  { id: "crowd", label: "Audience area" },
  { id: "foh", label: "FOH position" },
];

/** Hold-to-move button of the on-screen pad (touch devices). */
function PadKey({ k, children, className }: { k: WalkKey; children: React.ReactNode; className?: string }) {
  const press = (down: boolean) => rendererRef.current?.walkKey?.(k, down);
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        press(true);
      }}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
      className={cx("flex h-11 w-11 select-none items-center justify-center rounded-xl border border-white/15 bg-black/60 text-sm font-semibold text-zinc-200 backdrop-blur active:bg-brand-400 active:text-zinc-950", className)}
    >
      {children}
    </button>
  );
}

/** First-person HUD: crosshair, controls, spawn points, exit. */
function WalkHud() {
  const t = useT();
  const setWalk = useStage((s) => s.setWalk);
  const walkEdit = useStage((s) => s.walkEdit);
  const setWalkEdit = useStage((s) => s.setWalkEdit);
  const hasBooth = useStage((s) => s.objects.some((o) => o.type === "booth"));
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    const on = () => setLocked(!!document.pointerLockElement);
    document.addEventListener("pointerlockchange", on);
    return () => document.removeEventListener("pointerlockchange", on);
  }, []);
  return (
    <>
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2">
        <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/70" />
        <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white/70" />
      </div>
      <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setWalk(false)}
          className="flex items-center gap-1.5 rounded-xl bg-brand-400 px-2.5 py-1.5 text-xs font-semibold text-zinc-950 shadow-lg shadow-black/50 hover:bg-brand-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          {t("Exit walk")}
          <Kbd className="border-black/20 bg-black/10 text-zinc-900">Esc</Kbd>
        </button>
        <button
          type="button"
          onClick={() => setWalkEdit(!walkEdit)}
          className={cx("flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-lg shadow-black/50", walkEdit ? "border-emerald-300/40 bg-emerald-300 text-zinc-950" : "border-white/15 bg-black/60 text-zinc-200 backdrop-blur hover:border-brand-400/50 hover:text-white")}
        >
          {walkEdit ? <Check className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
          {t(walkEdit ? "Done editing" : "Edit objects")}
        </button>
        {SPAWNS.filter((s) => s.id !== "booth" || hasBooth).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => rendererRef.current?.spawn?.(s.id)}
            className="rounded-xl border border-white/10 bg-black/60 px-2.5 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur hover:border-brand-400/50 hover:text-white"
          >
            {t(s.label)}
          </button>
        ))}
      </div>
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-3 rounded-xl border border-white/10 bg-black/60 px-3 py-1.5 text-[11px] text-zinc-300 backdrop-blur pointer-fine:flex">
        <span>
          <Kbd>W</Kbd> <Kbd>A</Kbd> <Kbd>S</Kbd> <Kbd>D</Kbd> {t("move")}
        </span>
        <span>
          <Kbd>⇧</Kbd> {t("run")}
        </span>
        <span>
          <Kbd>Space</Kbd> {t("jump")}
        </span>
        <span className="text-zinc-400">{t(walkEdit ? "Drag to move · change settings in the panel" : locked ? "Aim at an object and click to edit · Esc releases the mouse" : "Click an object to edit it · click empty space to look around")}</span>
        <span className="text-zinc-500">· {t("cue keys still work")}</span>
      </div>
      <div className="absolute bottom-4 left-4 z-10 hidden grid-cols-3 gap-1.5 pointer-coarse:grid">
        <span />
        <PadKey k="forward">▲</PadKey>
        <span />
        <PadKey k="left">◀</PadKey>
        <PadKey k="back">▼</PadKey>
        <PadKey k="right">▶</PadKey>
      </div>
      <div className="absolute bottom-4 right-4 z-10 hidden flex-col gap-1.5 pointer-coarse:flex">
        <PadKey k="jump" className="w-16">{t("Jump")}</PadKey>
        <PadKey k="run" className="w-16">{t("Run")}</PadKey>
      </div>
    </>
  );
}

const VIEWS: { id: "front" | "top" | "3d"; label: string; title: string }[] = [
  { id: "front", label: "Front", title: "Front view: heights, truss and beams" },
  { id: "top", label: "Top", title: "Top view: floor plan" },
  { id: "3d", label: "3D", title: "3D view: see the whole rig" },
];

/** View controls over the stage: front / top / 3D, work light, lock, fit, walk, cable runs. */
const QUALITY: { id: QualitySetting; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "minimal", label: "Min" },
  { id: "low", label: "Low" },
  { id: "medium", label: "Mid" },
  { id: "high", label: "High" },
  { id: "ultra", label: "Ultra" },
];

/** 3D render quality: fewer real lights, no bloom and a lower resolution make the 3D view lighter. */
/** One toggle row of the View menu. */
function MenuRow({ icon, label, hint, on, onClick }: { icon: React.ReactNode; label: string; hint?: string; on?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-zinc-200 hover:bg-white/[0.07] [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0 [&>svg]:text-zinc-400"
    >
      {icon}
      <span className="flex-1">{label}</span>
      {hint && <Kbd>{hint}</Kbd>}
      {on !== undefined && <span className={cx("h-2 w-2 rounded-full", on ? "bg-brand-400" : "bg-white/15")} />}
    </button>
  );
}

/** Everything about the view that is not the camera: one menu instead of a row of buttons. */
function ViewMenu({ is3d }: { is3d: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  const locked = useStage((s) => s.layoutLocked);
  const work = useStage((s) => s.workLight);
  const [q, setQ] = useState<QualitySetting>(() => monitor.setting);
  const s = useStage.getState();
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} className={cx(TOOL, open ? TOOL_ON : TOOL_OFF)} title={t("View options")}>
        <SlidersHorizontal />
        <span className="hidden sm:inline">{t("View")}</span>
        {locked && <Lock className="text-brand-300" />}
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-10 z-50 w-64 rounded-xl border border-white/[0.1] bg-[#1e1f24] p-1.5 shadow-2xl shadow-black/60">
          <MenuRow icon={work ? <Lightbulb /> : <LightbulbOff />} label={t("Work light")} hint="N" on={work} onClick={() => s.setWorkLight(!work)} />
          <MenuRow icon={locked ? <Lock /> : <LockOpen />} label={t("Lock layout")} hint="L" on={locked} onClick={() => s.setLayoutLocked(!locked)} />
          <MenuRow
            icon={<Maximize2 />}
            label={t("Fit everything in view")}
            hint="F"
            onClick={() => {
              rendererRef.current?.fitAll();
              setOpen(false);
            }}
          />
          {is3d && (
            <MenuRow
              icon={<Footprints />}
              label={t("Walk on the stage")}
              onClick={() => {
                s.setWalk(true);
                setOpen(false);
              }}
            />
          )}
          <div className="mt-1 border-t border-white/[0.07] px-2.5 pb-1 pt-2">
            <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              <Gauge className="h-3.5 w-3.5" />
              {t("Quality")}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {QUALITY.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setQ(o.id);
                    monitor.setSetting(o.id);
                  }}
                  className={cx("rounded-md py-1 text-[11.5px] font-semibold", q === o.id ? "bg-brand-400 text-zinc-950" : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]")}
                >
                  {t(o.label)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function ViewTools() {
  const t = useT();
  const view = useStage((s) => s.view);
  const walk = useStage((s) => s.walk);
  const consoleMode = useStage((s) => s.consoleMode);
  const spot = useStage((s) => s.camSpot);
  if (walk || view === "plan") return null;
  const is3d = view === "3d";
  const seg = "flex h-8 shrink-0 rounded-lg border border-white/[0.1] bg-white/[0.04] p-0.5";
  const btn = (on: boolean) => cx("flex items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors [&>svg]:h-3.5 [&>svg]:w-3.5", on ? "bg-white/[0.16] text-white" : "text-zinc-400 hover:text-white");
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <div data-tour="views" className={seg}>
        {VIEWS.map((v) => (
          <button key={v.id} type="button" onClick={() => useStage.getState().setView(v.id)} title={`${t(v.title)} (V)`} className={btn(view === v.id)}>
            {v.id === "3d" ? <Box /> : <Square />}
            {t(v.label)}
          </button>
        ))}
      </div>
      {is3d && !consoleMode && (
        <div className={seg}>
          {CAMS.map((c) => (
            <button key={c.id} type="button" onClick={() => useStage.getState().setCamSpot(c.id)} title={t(c.title)} className={btn(spot === c.id)}>
              {c.icon}
              <span className="hidden xl:inline">{t(c.label)}</span>
            </button>
          ))}
        </div>
      )}
      {!consoleMode && <ViewMenu is3d={is3d} />}
    </div>
  );
}

export default function Viewport() {
  const t = useT();
  const view = useStage((s) => s.view);
  const walk = useStage((s) => s.walk);
  const walkEdit = useStage((s) => s.walkEdit);
  const [dragOver, setDragOver] = useState<"item" | "preset" | null>(null);
  const [gen, setGen] = useState(0);
  const [dropMsg, setDropMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!dropMsg) return;
    const t = setTimeout(() => setDropMsg(null), 2500);
    return () => clearTimeout(t);
  }, [dropMsg]);
  const [lost, setLost] = useState(false);
  /** Lost several times in a row: the browser has probably blocked WebGL for the page. */
  const [blocked, setBlocked] = useState(false);
  const losses = useRef<number[]>([]);
  const is3d = view === "3d";

  // lost GPU context: restart automatically after a short delay, but only twice a minute.
  // Chrome blocks WebGL for a page that keeps losing it, and endless restarts only make that worse.
  useEffect(() => {
    if (!lost) return;
    const now = Date.now();
    losses.current = [...losses.current.filter((x) => now - x < 60000), now];
    if (losses.current.length > 2) {
      setLost(false);
      setBlocked(true);
      if (useStage.getState().view === "3d") useStage.getState().setView("front");
      return;
    }
    const t = setTimeout(() => {
      setLost(false);
      setGen((g) => g + 1);
    }, 2500);
    return () => clearTimeout(t);
  }, [lost]);

  return (
    <div
      data-tour="viewport"
      className="relative h-full w-full overflow-hidden bg-[#26282d]"
      onDragOver={(e) => {
        const ty = e.dataTransfer.types;
        const kind = ty.includes(STORE_DND_MIME) || ty.includes(KIT_DND_MIME) ? "item" : ty.includes(PRESET_DND_MIME) ? "preset" : null;
        if (kind) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          if (dragOver !== kind) setDragOver(kind);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(null);
      }}
      onDrop={(e) => {
        setDragOver(null);
        const kit = KIT_BY_ID[e.dataTransfer.getData(KIT_DND_MIME)];
        if (kit) {
          e.preventDefault();
          placeKit(kit, e.clientX, e.clientY);
          return;
        }
        const preset = e.dataTransfer.getData(PRESET_DND_MIME);
        if (preset) {
          e.preventDefault();
          const target = rendererRef.current?.pickLight(e.clientX, e.clientY) ?? null;
          setDropMsg(applyLightPreset(preset, target) ? null : t("Drop the preset onto a light (or select lights first)"));
          return;
        }
        const type = e.dataTransfer.getData(STORE_DND_MIME) as ItemType;
        if (type) {
          e.preventDefault();
          rendererRef.current?.dropItem(type, e.clientX, e.clientY);
        }
      }}
    >
      <ErrorBoundary label="Stage view">
        {view === "plan" ? (
          <PlanView />
        ) : (
          <RendererHost key={`${is3d ? "3d" : "2d"}-${gen}`} label={is3d ? "Loading the 3D view…" : "Loading the stage…"} mount={is3d ? mount3D : mount2D} onLost={() => {
              monitor.gpuLost();
              setLost(true);
            }}
          />
        )}
      </ErrorBoundary>
      {lost && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80 text-center backdrop-blur">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-400 border-t-transparent" />
          <div className="text-sm font-semibold text-white">{t("The graphics context was lost")}</div>
          <div className="text-xs text-zinc-400">{t("The view restarts automatically…")}</div>
          <button
            type="button"
            onClick={() => {
              setLost(false);
              setGen((g) => g + 1);
            }}
            className="rounded-lg bg-brand-400 px-3 py-1.5 text-xs font-semibold text-zinc-950"
          >
            {t("Restart now")}
          </button>
        </div>
      )}
      {blocked && (
        <div className="absolute inset-x-4 top-4 z-20 mx-auto max-w-lg rounded-xl border border-amber-400/40 bg-[#1b1c20]/95 p-4 text-[12.5px] leading-5 text-zinc-200 shadow-2xl">
          <div className="mb-1 font-semibold text-amber-300">{t("The 3D graphics keep crashing")}</div>
          <p>{t("The browser has probably blocked 3D for this page. Quit the browser completely (⌘Q) and open it again – a page refresh is not enough. Set the 3D quality to Low or Minimal before opening 3D again. Until then the 2D views work.")}</p>
          <button
            type="button"
            onClick={() => {
              setBlocked(false);
              losses.current = [];
            }}
            className="mt-2 rounded-lg bg-brand-400 px-3 py-1 text-xs font-semibold text-zinc-950"
          >
            {t("OK")}
          </button>
        </div>
      )}
      {walk && <WalkHud />}
      {walk && walkEdit && (
        <div className="absolute right-3 top-3 z-20 max-h-[calc(100%-5rem)] w-[min(340px,calc(100%-1.5rem))] overflow-y-auto rounded-2xl border border-white/10 bg-[#1b1c20]/95 shadow-2xl backdrop-blur">
          <Inspector />
        </div>
      )}
      {walk && <SelectionInfo />}
      {dragOver && (
        <div className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-xl border-2 border-dashed border-brand-400/60 bg-brand-400/5">
          <span className="rounded-lg bg-black/60 px-3 py-1.5 text-xs font-semibold text-brand-200">
            {t(dragOver === "preset" ? "Drop onto a light · a selected light applies to the whole selection" : "Drop to place on stage")}
          </span>
        </div>
      )}
      {dropMsg && (
        <div className="pointer-events-none absolute inset-x-0 top-14 flex justify-center">
          <span className="rounded-lg bg-black/75 px-3 py-1.5 text-xs font-medium text-amber-200">{dropMsg}</span>
        </div>
      )}
    </div>
  );
}
