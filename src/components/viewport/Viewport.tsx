"use client";

import { Cable, Footprints, Lightbulb, LightbulbOff, Lock, LockOpen, LogOut, Mountain, Music2, Users, UserX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Spawn, WalkKey } from "@/canvas3d/WalkControls";
import { rendererRef, type ViewRenderer } from "@/canvas/rendererRef";
import { FEATURES } from "@/lib/features";
import { resolveScene, SCENE_OPTIONS } from "@/lib/scene";
import type { CamSpot, ItemType, SceneSetting } from "@/lib/types";
import { useStage } from "@/store/useStage";
import ErrorBoundary from "../ErrorBoundary";
import { Select } from "../Select";
import PlanView from "../plan/PlanView";
import { PRESET_DND_MIME } from "@/lib/lightPresets";
import { applyLightPreset } from "../presets/applyLightPreset";
import { STORE_DND_MIME } from "../store/dnd";
import { cx, Kbd, TOOL, TOOL_OFF, TOOL_ON } from "../ui";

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

function RendererHost({ mount, onLost }: { mount: Mount; onLost: () => void }) {
  const host = useRef<HTMLDivElement>(null);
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
    });
    return () => {
      cancelled = true;
      if (!r) return;
      if (rendererRef.current === r) rendererRef.current = null;
      r.destroy();
    };
  }, [mount]);
  return <div ref={host} className="absolute inset-0" />;
}


/** Fixed 3D viewpoints (free walking is a later feature). */
const VIEWPOINTS: { id: CamSpot; label: string; title: string }[] = [
  { id: "orbit", label: "Free", title: "Free camera: orbit, pan and zoom around the rig" },
  { id: "stage", label: "Stage", title: "Stand on the stage, looking at the crowd" },
  { id: "crowd", label: "Crowd", title: "Stand in the crowd, looking at the stage" },
  { id: "foh", label: "FOH", title: "Stand at the FOH lighting desk – play the show from the console" },
];

const SPAWNS: { id: Spawn; label: string }[] = [
  { id: "stage", label: "On stage" },
  { id: "booth", label: "DJ booth" },
  { id: "crowd", label: "In the crowd" },
  { id: "foh", label: "FOH desk" },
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
  const setWalk = useStage((s) => s.setWalk);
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
          Exit walk
          <Kbd className="border-black/20 bg-black/10 text-zinc-900">V</Kbd>
        </button>
        {SPAWNS.filter((s) => s.id !== "booth" || hasBooth).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => rendererRef.current?.spawn?.(s.id)}
            className="rounded-xl border border-white/10 bg-black/60 px-2.5 py-1.5 text-xs font-medium text-zinc-200 backdrop-blur hover:border-brand-400/50 hover:text-white"
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-3 rounded-xl border border-white/10 bg-black/60 px-3 py-1.5 text-[11px] text-zinc-300 backdrop-blur pointer-fine:flex">
        <span>
          <Kbd>W</Kbd> <Kbd>A</Kbd> <Kbd>S</Kbd> <Kbd>D</Kbd> move
        </span>
        <span>
          <Kbd>⇧</Kbd> run
        </span>
        <span>
          <Kbd>Space</Kbd> jump
        </span>
        <span className="text-zinc-400">{locked ? "Esc releases the mouse" : "Click the view to look around"}</span>
        <span className="text-zinc-500">· cue keys still work</span>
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
        <PadKey k="jump" className="w-16">Jump</PadKey>
        <PadKey k="run" className="w-16">Run</PadKey>
      </div>
    </>
  );
}

/** View controls for the toolbar above the stage: 2D front/top, work light, lock, 3D venue, crowd, cables, walk. */
export function ViewTools() {
  const view = useStage((s) => s.view);
  const walk = useStage((s) => s.walk);
  const locked = useStage((s) => s.layoutLocked);
  const setLocked = useStage((s) => s.setLayoutLocked);
  const consoleMode = useStage((s) => s.consoleMode);
  const work = useStage((s) => s.workLight);
  const setWork = useStage((s) => s.setWorkLight);
  const is3d = useStage((s) => s.view === "3d");
  const scene = useStage((s) => s.scene);
  const setScene = useStage((s) => s.setScene);
  const presetId = useStage((s) => s.presetId);
  const camSpot = useStage((s) => s.camSpot);
  const setCamSpot = useStage((s) => s.setCamSpot);
  const setWalk = useStage((s) => s.setWalk);
  const crowdMotion = useStage((s) => s.crowdMotion);
  const showCrowd = useStage((s) => s.showCrowd);
  const setShowCrowd = useStage((s) => s.setShowCrowd);
  const isFront = useStage((s) => s.view === "front");
  const setCrowdMotion = useStage((s) => s.setCrowdMotion);
  const cables3d = useStage((s) => s.cables3d);
  const setCables3d = useStage((s) => s.setCables3d);
  const hasCables = useStage((s) => s.cables.length > 0);
  if (walk || consoleMode) return null;
  const autoLabel = SCENE_OPTIONS.find((o) => o.id === resolveScene("auto", presetId))?.label;
  const btn = TOOL;
  const on = TOOL_ON;
  const off = TOOL_OFF;
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {(view === "front" || view === "top") && (
        <div className="flex h-8 shrink-0 rounded-lg border border-white/[0.07] bg-white/[0.03] p-0.5">
          {(["front", "top"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => useStage.getState().setView(v)}
              title={v === "front" ? "Front view: heights, truss and beams" : "Top view: floor plan and depth"}
              className={cx("rounded-md px-2.5 text-xs font-semibold transition-colors", view === v ? "bg-white/[0.12] text-white" : "text-zinc-400 hover:text-white")}
            >
              {v === "front" ? "Front" : "Top"}
            </button>
          ))}
        </div>
      )}
      {(view === "front" || view === "top") && <span className="mx-0.5 h-5 w-px shrink-0 bg-white/[0.08]" />}
      <button
        type="button"
        data-tour="worklight"
        onClick={() => setWork(!work)}
        title={work ? "Work light off: show lights only (N)" : "Work light on: light up the stage while building (N)"}
        className={cx(btn, work ? on : off)}
      >
        {work ? <Lightbulb className="h-3.5 w-3.5" /> : <LightbulbOff className="h-3.5 w-3.5" />}
        <span className="hidden sm:inline">Work light</span>
      </button>
      <button
        type="button"
        data-tour="lock"
        onClick={() => setLocked(!locked)}
        title={locked ? "Unlock the layout (L)" : "Lock the layout: nothing can be moved (L)"}
        className={cx(btn, locked ? on : off)}
      >
        {locked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
        <span className="hidden sm:inline">{locked ? "Locked" : "Lock"}</span>
      </button>
      {is3d && (
        <Select<SceneSetting>
          className="!w-auto max-w-[200px] shrink-0 bg-white/[0.03]"
          icon={<Mountain />}
          title="Venue around the stage in the 3D view"
          value={scene}
          onChange={setScene}
          options={SCENE_OPTIONS.map((o) => ({ value: o.id, label: o.id === "auto" ? `Auto (${autoLabel})` : o.label }))}
        />
      )}
      {(is3d || isFront) && (
        <div className="flex h-8 shrink-0 overflow-hidden rounded-lg border border-white/[0.07] bg-white/[0.03]">
          <button
            type="button"
            onClick={() => setShowCrowd(!showCrowd)}
            title={showCrowd ? "Hide the audience" : "Show the audience"}
            className={cx(
              "flex items-center gap-1.5 px-2.5 text-xs font-semibold transition-colors",
              showCrowd ? "bg-brand-400/10 text-brand-200" : "text-zinc-400 hover:text-white",
            )}
          >
            {showCrowd ? <Users className="h-3.5 w-3.5" /> : <UserX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">Crowd</span>
          </button>
          {is3d && showCrowd && (
            <button
              type="button"
              onClick={() => setCrowdMotion(!crowdMotion)}
              title={crowdMotion ? "Crowd motion off: the audience stands still" : "Crowd motion on: the audience dances to the show"}
              className={cx(
                "flex items-center gap-1.5 border-l border-white/[0.07] px-2.5 text-xs font-semibold transition-colors",
                crowdMotion ? "bg-brand-400/10 text-brand-200" : "text-zinc-400 hover:text-white",
              )}
            >
              <Music2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dance</span>
            </button>
          )}
        </div>
      )}
      {is3d && hasCables && (
        <button
          type="button"
          onClick={() => setCables3d(!cables3d)}
          title={cables3d ? "Hide the cable runs" : "Show the cable runs of the plan"}
          className={cx(btn, cables3d ? on : off)}
        >
          <Cable className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Cables</span>
        </button>
      )}
      {FEATURES.viewpoints && (
      <div data-tour="walk" className="flex overflow-hidden rounded-xl border border-white/10 bg-black/60 shadow-lg shadow-black/50 backdrop-blur">
        {VIEWPOINTS.map((v) => {
          const on = is3d && camSpot === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                setCamSpot(v.id);
                if (!is3d) useStage.getState().setView("3d");
              }}
              title={`${v.title} (V cycles)`}
              className={cx("px-2.5 py-1.5 text-xs font-semibold transition-colors", on ? "bg-brand-400 text-zinc-950" : "text-zinc-300 hover:bg-white/5 hover:text-white")}
            >
              {v.label}
            </button>
          );
        })}
      </div>
      )}
      {FEATURES.walk && (
        <button
          type="button"
          data-tour={FEATURES.viewpoints ? undefined : "walk"}
          onClick={() => setWalk(true)}
          title="Walk on the stage in first person (V)"
          className={cx(btn, off)}
        >
          <Footprints />
          <span className="hidden sm:inline">Walk the stage</span>
        </button>
      )}
    </div>
  );
}

export default function Viewport() {
  const view = useStage((s) => s.view);
  const walk = useStage((s) => s.walk);
  const [dragOver, setDragOver] = useState<"item" | "preset" | null>(null);
  const [gen, setGen] = useState(0);
  const [dropMsg, setDropMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!dropMsg) return;
    const t = setTimeout(() => setDropMsg(null), 2500);
    return () => clearTimeout(t);
  }, [dropMsg]);
  const [lost, setLost] = useState(false);
  const is3d = view === "3d";

  // lost GPU context: restart automatically after a short delay
  useEffect(() => {
    if (!lost) return;
    const t = setTimeout(() => {
      setLost(false);
      setGen((g) => g + 1);
    }, 2500);
    return () => clearTimeout(t);
  }, [lost]);

  return (
    <div
      data-tour="viewport"
      className="relative h-full w-full overflow-hidden bg-[#070708]"
      onDragOver={(e) => {
        const kind = e.dataTransfer.types.includes(STORE_DND_MIME) ? "item" : e.dataTransfer.types.includes(PRESET_DND_MIME) ? "preset" : null;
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
        const preset = e.dataTransfer.getData(PRESET_DND_MIME);
        if (preset) {
          e.preventDefault();
          const target = rendererRef.current?.pickLight(e.clientX, e.clientY) ?? null;
          setDropMsg(applyLightPreset(preset, target) ? null : "Drop the preset onto a light (or select lights first)");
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
          <RendererHost key={`${is3d ? "3d" : "2d"}-${gen}`} mount={is3d ? mount3D : mount2D} onLost={() => setLost(true)} />
        )}
      </ErrorBoundary>
      {lost && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80 text-center backdrop-blur">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-400 border-t-transparent" />
          <div className="text-sm font-semibold text-white">The graphics context was lost</div>
          <div className="text-xs text-zinc-400">The view restarts automatically…</div>
          <button
            type="button"
            onClick={() => {
              setLost(false);
              setGen((g) => g + 1);
            }}
            className="rounded-lg bg-brand-400 px-3 py-1.5 text-xs font-semibold text-zinc-950"
          >
            Restart now
          </button>
        </div>
      )}
      {walk && <WalkHud />}
      {dragOver && (
        <div className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-xl border-2 border-dashed border-brand-400/60 bg-brand-400/5">
          <span className="rounded-lg bg-black/60 px-3 py-1.5 text-xs font-semibold text-brand-200">
            {dragOver === "preset" ? "Drop onto a light · a selected light applies to the whole selection" : "Drop to place on stage"}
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
