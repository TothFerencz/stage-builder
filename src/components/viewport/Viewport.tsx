"use client";

import { useEffect, useRef, useState } from "react";
import { rendererRef, type ViewRenderer } from "@/canvas/rendererRef";
import type { ItemType } from "@/lib/types";
import { useStage } from "@/store/useStage";
import ErrorBoundary from "../ErrorBoundary";
import { STORE_DND_MIME } from "../store/dnd";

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

const VIEW_LABEL = { front: "Front view", top: "Top view", "3d": "3D view" };

export default function Viewport() {
  const view = useStage((s) => s.view);
  const [dragOver, setDragOver] = useState(false);
  const [gen, setGen] = useState(0);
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
      className="relative h-full w-full overflow-hidden bg-[#05050a]"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(STORE_DND_MIME)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setDragOver(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
      }}
      onDrop={(e) => {
        setDragOver(false);
        const type = e.dataTransfer.getData(STORE_DND_MIME) as ItemType;
        if (type) {
          e.preventDefault();
          rendererRef.current?.dropItem(type, e.clientX, e.clientY);
        }
      }}
    >
      <ErrorBoundary label="Stage view">
        <RendererHost key={`${is3d ? "3d" : "2d"}-${gen}`} mount={is3d ? mount3D : mount2D} onLost={() => setLost(true)} />
      </ErrorBoundary>
      {lost && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80 text-center backdrop-blur">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
          <div className="text-sm font-semibold text-white">The graphics context was lost</div>
          <div className="text-xs text-zinc-400">The view restarts automatically…</div>
          <button
            type="button"
            onClick={() => {
              setLost(false);
              setGen((g) => g + 1);
            }}
            className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-zinc-950"
          >
            Restart now
          </button>
        </div>
      )}
      <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-2 rounded-lg border border-white/[0.06] bg-black/50 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-zinc-400 backdrop-blur">
        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
        {VIEW_LABEL[view]}
      </div>
      {dragOver && (
        <div className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-xl border-2 border-dashed border-cyan-400/60 bg-cyan-400/5">
          <span className="rounded-lg bg-black/60 px-3 py-1.5 text-xs font-semibold text-cyan-200">Drop to place on stage</span>
        </div>
      )}
    </div>
  );
}
