"use client";

import { Cable, Compass, Gauge, GraduationCap, Grid3x3, Hammer, Keyboard, LayoutTemplate, Redo2, Settings, Sparkles, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { MODES, type WorkMode } from "@/lib/shortcuts";
import { useStage } from "@/store/useStage";
import MonitorPanel from "../overlays/MonitorPanel";
import StageMark from "../StageMark";
import { Btn, cx, Kbd } from "../ui";
import { useOutsideClose } from "./Menu";
import ProjectMenu from "./ProjectMenu";
import VolumeControl from "./VolumeControl";

interface HeaderProps {
  mode: WorkMode;
  setMode: (m: WorkMode) => void;
  notify: (m: string) => void;
  openPresets: () => void;
  openHelp: () => void;
  openTour: () => void;
  openGuide: () => void;
}

const MODE_ICON: Record<WorkMode, React.ReactNode> = {
  build: <Hammer />,
  show: <Sparkles />,
  cables: <Cable />,
};

function Logo() {
  const t = useT();
  const name = useStage((s) => s.projectName);
  const setName = useStage((s) => s.setProjectName);
  return (
    <div className="mr-1 flex shrink-0 items-center gap-2.5">
      <Link href="/" aria-label="Home" title={t("Home")} className="relative h-7 w-7">
        <StageMark />
      </Link>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="hidden w-40 min-w-16 max-w-56 rounded-md bg-transparent [field-sizing:content] px-1 py-0.5 text-[13px] font-semibold text-white outline-none hover:bg-white/[0.05] focus:bg-black/30 xl:block"
        title={t("Project name")}
      />
    </div>
  );
}

/** The three work modes: what you are doing decides which panels and keys are active. */
function ModeSwitch({ mode, setMode }: { mode: WorkMode; setMode: (m: WorkMode) => void }) {
  const t = useT();
  const modes = MODES;
  return (
    <div data-tour="modes" className="flex shrink-0 rounded-xl border border-white/[0.1] bg-black/25 p-1">
      {modes.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => setMode(m.id)}
          title={`${t(m.hint)} (Tab)`}
          className={cx(
            "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition-colors sm:px-3.5 [&>svg]:h-4 [&>svg]:w-4",
            mode === m.id ? "bg-brand-400 text-zinc-950 shadow-[0_0_16px_-4px_rgba(242,177,61,0.7)]" : "text-zinc-300 hover:bg-white/[0.07] hover:text-white",
          )}
        >
          {MODE_ICON[m.id]}
          <span className="hidden sm:inline">{t(m.label)}</span>
        </button>
      ))}
    </div>
  );
}

/** Settings: snapping, performance, help. */
function SettingsMenu({ openHelp, openTour, openGuide, openMonitor }: { openHelp: () => void; openTour: () => void; openGuide: () => void; openMonitor: () => void }) {
  const t = useT();
  const snap = useStage((s) => s.snap);
  const setSnap = useStage((s) => s.setSnap);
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
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-zinc-100 hover:bg-white/[0.08] [&>svg]:h-4 [&>svg]:w-4 [&>svg]:text-zinc-400"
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
    <div ref={ref} className="relative" data-tour="help">
      <Btn variant="ghost" active={open} onClick={() => setOpen((v) => !v)} title={t("Settings and help")}>
        <Settings />
      </Btn>
      {open && (
        <div role="menu" className="sb-pop absolute right-0 top-10 z-50 w-72 rounded-xl border border-white/10 bg-[#222328] p-1.5 shadow-2xl shadow-black/60">
          {item(<Grid3x3 />, t("Snap and gravity"), () => setSnap(!snap), { on: snap })}
          {item(<Gauge />, t("Performance"), openMonitor)}
          <div className="my-1 h-px bg-white/[0.08]" />
          {item(<Keyboard />, t("Keyboard shortcuts"), openHelp, { hint: "?" })}
          {item(<Compass />, t("Step-by-step guide"), openGuide)}
          {item(<GraduationCap />, t("Take the tour"), openTour)}
        </div>
      )}
    </div>
  );
}

export default function Header({ mode, setMode, notify, openPresets, openHelp, openTour, openGuide }: HeaderProps) {
  const t = useT();
  const canUndo = useStage((s) => s.past.length > 0);
  const canRedo = useStage((s) => s.future.length > 0);
  const dmxMode = useStage((s) => s.dmxMode);
  const { undo, redo } = useStage.getState();
  const [mon, setMon] = useState(false);

  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#1b1c20] px-2 sm:px-3">
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <Logo />
        <ProjectMenu notify={notify} openPresets={openPresets} />
        <div className="mx-1 hidden h-5 w-px bg-white/[0.1] sm:block" />
        <Btn variant="ghost" onClick={undo} disabled={!canUndo} title={`${t("Undo")} (⌘Z)`}>
          <Undo2 />
        </Btn>
        <div className="hidden sm:block">
          <Btn variant="ghost" onClick={redo} disabled={!canRedo} title={`${t("Redo")} (⌘⇧Z)`}>
            <Redo2 />
          </Btn>
        </div>
      </div>

      <ModeSwitch mode={mode} setMode={setMode} />

      <div className="flex shrink-0 items-center justify-end gap-1.5">
        {mon && <MonitorPanel onClose={() => setMon(false)} />}
        {dmxMode !== "off" && (
          <span
            className={cx(
              "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold tracking-wide sm:flex",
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
        <SettingsMenu openHelp={openHelp} openTour={openTour} openGuide={openGuide} openMonitor={() => setMon(true)} />
        <span data-tour="presets">
          <Btn variant="primary" onClick={openPresets} title={t("Start from a ready-made stage design")}>
            <LayoutTemplate />
            <span className="hidden lg:inline">{t("Stages")}</span>
          </Btn>
        </span>
      </div>
    </header>
  );
}

