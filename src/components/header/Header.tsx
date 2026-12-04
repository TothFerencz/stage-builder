"use client";

import {
  Box,
  Cable,
  Ellipsis,
  GraduationCap,
  Grid3x3,
  Keyboard,
  LayoutTemplate,
  Maximize2,
  Redo2,
  SlidersVertical,
  Square,
  Undo2,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import type { View2D } from "@/lib/types";
import { useStage } from "@/store/useStage";
import MonitorPanel, { HealthChip } from "../overlays/MonitorPanel";
import { Btn, cx, Kbd, Segmented } from "../ui";
import StageMark from "../StageMark";
import { useOutsideClose } from "./Menu";
import ProjectMenu from "./ProjectMenu";
import VolumeControl from "./VolumeControl";

interface HeaderProps {
  notify: (m: string) => void;
  openPresets: () => void;
  openHelp: () => void;
  openTour: () => void;
}

function Logo() {
  const name = useStage((s) => s.projectName);
  const setName = useStage((s) => s.setProjectName);
  return (
    <div className="mr-1 flex shrink-0 items-center gap-2.5 sm:mr-2">
      <Link href="/" aria-label="Home" title="Home" className="relative h-7 w-7">
        <StageMark />
      </Link>
      <div className="hidden leading-tight lg:block">
        <div className="text-[13px] font-semibold tracking-tight text-white">Stage Builder</div>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-40 bg-transparent text-[11px] text-zinc-500 outline-none hover:text-zinc-300 focus:text-zinc-100"
          title="Project name"
        />
      </div>
    </div>
  );
}

/** Overflow menu: view toggles and help, so the header stays calm. */
function MoreMenu({ openHelp, openTour }: { openHelp: () => void; openTour: () => void }) {
  const snap = useStage((s) => s.snap);
  const setSnap = useStage((s) => s.setSnap);
  const showCrowd = useStage((s) => s.showCrowd);
  const setShowCrowd = useStage((s) => s.setShowCrowd);
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  const item = (icon: React.ReactNode, label: string, onClick: () => void, opts: { on?: boolean; hint?: string } = {}) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        onClick();
        if (opts.on === undefined) setOpen(false);
      }}
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-zinc-200 hover:bg-white/[0.07] [&>svg]:h-4 [&>svg]:w-4 [&>svg]:text-zinc-400"
    >
      {icon}
      <span className="flex-1">{label}</span>
      {opts.on !== undefined && (
        <span className={cx("h-4 w-7 rounded-full p-0.5 transition-colors", opts.on ? "bg-brand-400" : "bg-white/15")}>
          <span className={cx("block h-3 w-3 rounded-full bg-white transition-transform", opts.on && "translate-x-3")} />
        </span>
      )}
      {opts.hint && <Kbd>{opts.hint}</Kbd>}
    </button>
  );
  return (
    <div ref={ref} className="relative" data-tour="tour">
      <Btn variant="ghost" active={open} onClick={() => setOpen((v) => !v)} title="More: view options, shortcuts, tour">
        <Ellipsis />
      </Btn>
      {open && (
        <div role="menu" className="sb-pop absolute right-0 top-10 z-50 w-64 rounded-xl border border-white/10 bg-zinc-900/95 p-1.5 shadow-2xl shadow-black/60 backdrop-blur-xl">
          <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">View</div>
          {item(<Grid3x3 />, "Snap to grid", () => setSnap(!snap), { on: snap })}
          {item(<Users />, "Show audience", () => setShowCrowd(!showCrowd), { on: showCrowd })}
          {item(<Maximize2 />, "Fit everything in view", () => rendererRef.current?.fitAll(), { hint: "F" })}
          <div className="my-1 h-px bg-white/[0.06]" />
          <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Help</div>
          {item(<Keyboard />, "Keyboard shortcuts", openHelp, { hint: "?" })}
          {item(<GraduationCap />, "Take the tour", openTour)}
        </div>
      )}
    </div>
  );
}

export default function Header({ notify, openPresets, openHelp, openTour }: HeaderProps) {
  const view = useStage((s) => s.view);
  const setView = useStage((s) => s.setView);
  const canUndo = useStage((s) => s.past.length > 0);
  const canRedo = useStage((s) => s.future.length > 0);
  const dmxMode = useStage((s) => s.dmxMode);
  const consoleMode = useStage((s) => s.consoleMode);
  const setConsoleMode = useStage((s) => s.setConsoleMode);
  const { undo, redo } = useStage.getState();
  const [mon, setMon] = useState(false);
  // the 2D button returns to the 2D view you used last (front or top)
  const last2d = useRef<View2D>("front");
  useEffect(() => {
    if (view === "front" || view === "top") last2d.current = view;
  }, [view]);

  return (
    <header className="relative z-30 grid h-12 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl border border-white/[0.06] bg-[#0c0c0d]/95 px-2 backdrop-blur sm:px-3">
      {/* project */}
      <div className="flex min-w-0 items-center gap-1">
        <Logo />
        <ProjectMenu notify={notify} openPresets={openPresets} />
        <div className="mx-1 hidden h-5 w-px bg-white/[0.08] sm:block" />
        <Btn variant="ghost" onClick={undo} disabled={!canUndo} title="Undo (⌘Z)">
          <Undo2 />
        </Btn>
        <div className="hidden sm:block">
          <Btn variant="ghost" onClick={redo} disabled={!canRedo} title="Redo (⌘⇧Z)">
            <Redo2 />
          </Btn>
        </div>
      </div>

      {/* views */}
      <div data-tour="views" className="justify-self-center">
        <Segmented<"2d" | "3d" | "plan">
          value={view === "front" || view === "top" ? "2d" : view}
          onChange={(v) => setView(v === "2d" ? last2d.current : v)}
          options={[
            { id: "2d", label: <><Square /><span className="hidden sm:inline">2D</span></>, title: "2D drawing: front or top view (Tab)" },
            { id: "3d", label: <><Box /><span className="hidden sm:inline">3D</span></>, title: "3D view – walk the stage with V (Tab)" },
            { id: "plan", label: <><Cable /><span className="hidden sm:inline">Plan</span></>, title: "Cable plan: power, DMX, audio, video and network (Tab)" },
          ]}
          className="sm:w-60"
        />
      </div>

      {/* status + modes */}
      <div className="flex min-w-0 items-center justify-end gap-1">
        <div className="hidden xl:block">
          <HealthChip onClick={() => setMon((v) => !v)} />
        </div>
        {mon && <MonitorPanel onClose={() => setMon(false)} />}
        {dmxMode !== "off" && (
          <span
            className={cx(
              "mr-1 hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold tracking-wide sm:flex",
              dmxMode === "out" ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300" : "border-amber-400/30 bg-amber-400/10 text-amber-300",
            )}
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
            DMX {dmxMode === "out" ? "OUT" : "IN"}
          </span>
        )}
        <div className="hidden sm:block">
          <VolumeControl />
        </div>
        <MoreMenu openHelp={openHelp} openTour={openTour} />
        <div className="mx-1 hidden h-5 w-px bg-white/[0.08] sm:block" />
        <div className="hidden sm:block" data-tour="console">
          <Btn active={consoleMode} onClick={() => setConsoleMode(!consoleMode)} title="Lighting console mode (P)">
            <SlidersVertical />
            <span className="hidden lg:inline">Console</span>
          </Btn>
        </div>
        <span data-tour="presets">
          <Btn variant="primary" onClick={openPresets} title="Browse stages">
            <LayoutTemplate />
            <span className="hidden lg:inline">Stages</span>
          </Btn>
        </span>
      </div>
    </header>
  );
}
