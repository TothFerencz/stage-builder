"use client";

import { Box, Grid3x3, Keyboard, LayoutTemplate, Maximize2, PanelTop, Redo2, SlidersVertical, Square, Store, Undo2, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import type { ViewMode } from "@/lib/types";
import { useStage } from "@/store/useStage";
import MonitorPanel, { HealthChip } from "../overlays/MonitorPanel";
import { Btn, cx, Segmented } from "../ui";
import StageMark from "../StageMark";
import ProjectMenu from "./ProjectMenu";
import VolumeControl from "./VolumeControl";

interface HeaderProps {
  notify: (m: string) => void;
  openPresets: () => void;
  openHelp: () => void;
  storeOpen: boolean;
  toggleStore: () => void;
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

export default function Header({ notify, openPresets, openHelp, storeOpen, toggleStore }: HeaderProps) {
  const view = useStage((s) => s.view);
  const setView = useStage((s) => s.setView);
  const snap = useStage((s) => s.snap);
  const setSnap = useStage((s) => s.setSnap);
  const showCrowd = useStage((s) => s.showCrowd);
  const setShowCrowd = useStage((s) => s.setShowCrowd);
  const canUndo = useStage((s) => s.past.length > 0);
  const canRedo = useStage((s) => s.future.length > 0);
  const dmxMode = useStage((s) => s.dmxMode);
  const consoleMode = useStage((s) => s.consoleMode);
  const setConsoleMode = useStage((s) => s.setConsoleMode);
  const { undo, redo } = useStage.getState();
  const [mon, setMon] = useState(false);

  return (
    <header className="relative z-30 flex h-[52px] shrink-0 items-center gap-1 rounded-2xl border border-white/[0.06] bg-[#09090f]/95 px-2 backdrop-blur sm:gap-1.5 sm:px-3">
      <Logo />
      <ProjectMenu notify={notify} openPresets={openPresets} />
      <Btn variant="ghost" active={storeOpen} onClick={toggleStore} title="Store – drag gear onto the stage (A)" disabled={consoleMode}>
        <Store />
        <span className="hidden lg:inline">Store</span>
      </Btn>

      <div className="mx-1 hidden h-6 w-px bg-white/[0.08] sm:block" />
      <Btn variant="ghost" onClick={undo} disabled={!canUndo} title="Undo (⌘Z)">
        <Undo2 />
      </Btn>
      <div className="hidden sm:block">
        <Btn variant="ghost" onClick={redo} disabled={!canRedo} title="Redo (⌘⇧Z)">
          <Redo2 />
        </Btn>
      </div>

      <div className="flex-1" />

      <Segmented<ViewMode>
        value={view}
        onChange={setView}
        options={[
          { id: "front", label: <><Square /><span className="hidden lg:inline">Front</span></>, title: "Front view (Tab)" },
          { id: "top", label: <><PanelTop /><span className="hidden lg:inline">Top</span></>, title: "Top view (Tab)" },
          { id: "3d", label: <><Box /><span className="hidden lg:inline">3D</span></>, title: "3D view (Tab)" },
        ]}
        className="shrink-0 lg:w-64"
      />

      <div className="flex-1" />

      <div className="hidden xl:block">
        <HealthChip onClick={() => setMon((v) => !v)} />
      </div>
      {mon && <MonitorPanel onClose={() => setMon(false)} />}
      {dmxMode !== "off" && (
        <span
          className={cx(
            "mr-1 hidden items-center sm:flex gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold tracking-wide",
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
      <div className="hidden items-center gap-1.5 lg:flex">
        <Btn variant="ghost" active={snap} onClick={() => setSnap(!snap)} title="Snap to grid (25 cm)">
          <Grid3x3 />
        </Btn>
        <Btn variant="ghost" active={showCrowd} onClick={() => setShowCrowd(!showCrowd)} title="Show audience">
          <Users />
        </Btn>
      </div>
      <div className="hidden items-center gap-1.5 md:flex">
        <Btn variant="ghost" onClick={() => rendererRef.current?.fitAll()} title="Fit all (F)">
          <Maximize2 />
        </Btn>
        <Btn variant="ghost" onClick={openHelp} title="Keyboard shortcuts (?)">
          <Keyboard />
        </Btn>
      </div>
      <div className="hidden sm:block">
        <Btn active={consoleMode} onClick={() => setConsoleMode(!consoleMode)} className="ml-1" title="Lighting console mode (P)">
          <SlidersVertical />
          <span className="hidden lg:inline">Console</span>
        </Btn>
      </div>
      <Btn variant="primary" onClick={openPresets} className="ml-1" title="Preset gallery">
        <LayoutTemplate />
        <span className="hidden lg:inline">Presets</span>
      </Btn>
    </header>
  );
}
