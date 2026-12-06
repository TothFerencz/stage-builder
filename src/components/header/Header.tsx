"use client";

import { Check, Gauge, GraduationCap, Grid3x3, Keyboard, Redo2, Settings, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { type Step, STEPS } from "@/lib/shortcuts";
import { useStage } from "@/store/useStage";
import MonitorPanel from "../overlays/MonitorPanel";
import StageMark from "../StageMark";
import { Btn, cx, Kbd } from "../ui";
import { useOutsideClose } from "./Menu";
import ProjectMenu from "./ProjectMenu";
import VolumeControl from "./VolumeControl";

interface HeaderProps {
  step: Step;
  setStep: (s: Step) => void;
  notify: (m: string) => void;
  openHelp: () => void;
  openTour: () => void;
}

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

/** The four steps: numbered, done steps get a tick, the current one glows. */
function Stepper({ step, setStep }: { step: Step; setStep: (s: Step) => void }) {
  const t = useT();
  const at = STEPS.findIndex((x) => x.id === step);
  return (
    <nav data-tour="modes" className="flex shrink-0 items-center">
      {STEPS.map((x, i) => (
        <div key={x.id} className="flex items-center">
          {i > 0 && <span className={cx("mx-1 hidden h-px w-5 sm:block lg:w-8", i <= at ? "bg-brand-400/60" : "bg-white/[0.12]")} />}
          <button
            type="button"
            onClick={() => setStep(x.id)}
            title={`${t(x.title)} (Tab)`}
            className={cx(
              "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13px] font-semibold transition-colors",
              i === at ? "bg-brand-400 text-zinc-950 shadow-[0_0_18px_-4px_rgba(242,177,61,0.75)]" : "text-zinc-300 hover:bg-white/[0.07] hover:text-white",
            )}
          >
            <span
              className={cx(
                "flex h-6 w-6 items-center justify-center rounded-full text-[11.5px] font-bold",
                i === at ? "bg-zinc-950/15" : i < at ? "bg-brand-400/20 text-brand-300" : "bg-white/[0.08] text-zinc-400",
              )}
            >
              {i < at ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className="hidden md:inline">{t(x.label)}</span>
          </button>
        </div>
      ))}
    </nav>
  );
}

/** Settings: snapping, performance, help. */
function SettingsMenu({ openHelp, openTour, openMonitor }: { openHelp: () => void; openTour: () => void; openMonitor: () => void }) {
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
          {item(<GraduationCap />, t("Take the tour"), openTour)}
        </div>
      )}
    </div>
  );
}

export default function Header({ step, setStep, notify, openHelp, openTour }: HeaderProps) {
  const t = useT();
  const canUndo = useStage((s) => s.past.length > 0);
  const canRedo = useStage((s) => s.future.length > 0);
  const dmxMode = useStage((s) => s.dmxMode);
  const { undo, redo } = useStage.getState();
  const [mon, setMon] = useState(false);

  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center gap-2 border-b border-white/[0.07] bg-[#141518] px-2 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <Logo />
        <ProjectMenu notify={notify} openPresets={() => setStep("stage")} />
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

      <Stepper step={step} setStep={setStep} />

      <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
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
        <SettingsMenu openHelp={openHelp} openTour={openTour} openMonitor={() => setMon(true)} />
      </div>
    </header>
  );
}

