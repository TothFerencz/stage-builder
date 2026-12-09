"use client";

import { ArrowLeft, ArrowRight, Boxes, Cable, Flame, Hammer, MousePointerClick, PanelLeft, PanelRight, SlidersVertical, Sun, Tv, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { rendererRef } from "@/canvas3d/rendererRef";
import { useShortcuts } from "@/hooks/useShortcuts";
import { engine } from "@/lib/engine";
import { tr, useT } from "@/lib/i18n";
import { monitor } from "@/lib/monitor";
import { type Act, type Preset, PRESETS } from "@/lib/presets";
import { resolvePreset } from "@/lib/presets/overrides";
import { type Step, STEPS, stepMode } from "@/lib/shortcuts";
import { sfxAudio } from "@/lib/sfxAudio";
import { DEFAULT_FX, startAutosave, useStage } from "@/store/useStage";
import ErrorBoundary from "./ErrorBoundary";
import Header from "./header/Header";
import { okToReplace } from "./header/ProjectMenu";
import { lazyPart } from "./Loading";
import ConfirmModal from "./overlays/ConfirmModal";
import { tutorialSeen } from "./overlays/tutorialSeen";
import Inspector from "./panels/Inspector";
import LightDesk from "./panels/LightDesk";
import PresetPanel from "./panels/PresetPanel";
import SfxPanel from "./panels/SfxPanel";
import VideoPanel from "./panels/VideoPanel";
import SelectionInfo from "./SelectionInfo";
import CueColumn from "./show/CueColumn";
import StagePicker from "./steps/StagePicker";
import StoreDrawer from "./store/StoreDrawer";
import TooltipLayer from "./TooltipLayer";
import { cx, TOOL, TOOL_OFF, TOOL_ON } from "./ui";
import Viewport, { ViewTools } from "./viewport/Viewport";

// loaded the first time they are opened
const Desk = lazyPart("Loading the desk…", () => import("./desk/Desk"));
const HelpModal = lazyPart("Loading help…", () => import("./overlays/HelpModal"), true);
const Tutorial = lazyPart("Loading the tour…", () => import("./overlays/Tutorial"), true);
const DmxPanel = lazyPart("Loading DMX…", () => import("./panels/DmxPanel"));
const PatchPanel = lazyPart("Loading the cable plan…", () => import("./panels/PatchPanel"));

/** Department tabs of the Lights and Show steps. */
type Dept = "fx" | "video" | "sfx" | "dmx";
const DEPTS: { id: Dept; label: string; icon: React.ReactNode }[] = [
  { id: "fx", label: "Lights", icon: <Sun /> },
  { id: "video", label: "LED", icon: <Tv /> },
  { id: "sfx", label: "Effects", icon: <Flame /> },
  { id: "dmx", label: "DMX", icon: <Cable /> },
];

// layout preferences, remembered across reloads
const UI_KEY = "stage-builder:ui4";
interface UiPrefs {
  step: Step;
  dept: Dept;
  cables: boolean;
  left: boolean;
  right: boolean;
}
const UI_DEFAULT: UiPrefs = { step: "build", dept: "fx", cables: false, left: true, right: true };
function loadUi(): UiPrefs {
  try {
    const u: UiPrefs = { ...UI_DEFAULT, ...JSON.parse(localStorage.getItem(UI_KEY) || "{}") };
    return DEPTS.some((d) => d.id === u.dept) ? u : { ...u, dept: "fx" };
  } catch {
    return UI_DEFAULT;
  }
}

/** Wide screens dock both columns; narrow ones show them as drawers over the stage. */
function useWide() {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(min-width: 1024px)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
}

function DeptContent({ dept }: { dept: Dept }) {
  return (
    <ErrorBoundary label="Panel" compact>
      {dept === "fx" && (
        <>
          <LightDesk />
          <PresetPanel />
        </>
      )}
      {dept === "video" && <VideoPanel />}
      {dept === "sfx" && <SfxPanel />}
      {dept === "dmx" && <DmxPanel />}
    </ErrorBoundary>
  );
}

/** Department tabs: one row, icon over label. */
function DeptTabs({ dept, pick }: { dept: Dept; pick: (d: Dept) => void }) {
  const t = useT();
  return (
    <div className="mx-3 mb-2 grid grid-cols-4 gap-0.5 rounded-xl bg-black/30 p-0.5">
      {DEPTS.map((d) => (
        <button
          key={d.id}
          type="button"
          onClick={() => pick(d.id)}
          className={cx(
            "flex min-w-0 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10.5px] font-semibold leading-none transition-colors [&>svg]:h-4 [&>svg]:w-4",
            dept === d.id ? "bg-white/[0.12] text-white" : "text-zinc-500 hover:bg-white/[0.05] hover:text-zinc-200",
          )}
        >
          {d.icon}
          <span className="max-w-full truncate">{t(d.label)}</span>
        </button>
      ))}
    </div>
  );
}

/** Build step, nothing selected: what to do next. */
function BuildHint() {
  const t = useT();
  const count = useStage((s) => s.objects.length);
  return (
    <div className="space-y-3 px-4 py-6 text-center">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.05] text-zinc-400">
        <MousePointerClick className="h-5 w-5" />
      </span>
      <div className="text-[14px] font-semibold text-white">{t("Nothing selected")}</div>
      <p className="text-[12px] leading-5 text-zinc-400">
        {t("Click an item on the stage to change its size, colour and position here. Drag it to move it. Hold Shift to select more.")}
      </p>
      <p className="text-[11.5px] text-zinc-600">{t("{n} items on the stage", { n: count })}</p>
    </div>
  );
}

/** A side column: title + step tip on top, the content below. */
function Column({ side, title, tip, onClose, children, wide, tour }: { side: "left" | "right"; title: React.ReactNode; tip?: string; onClose: () => void; children: React.ReactNode; wide: boolean; tour?: string }) {
  const t = useT();
  return (
    <aside
      data-tour={tour}
      className={cx(
        "flex min-h-0 flex-col overflow-hidden bg-[#17181c]",
        wide
          ? cx("shrink-0", side === "left" ? "w-[300px] border-r" : "w-[340px] border-l", "border-white/[0.07]")
          : cx("fixed inset-y-0 z-50 w-[min(360px,calc(100vw-2rem))] shadow-2xl shadow-black", side === "left" ? "left-0" : "right-0"),
      )}
    >
      <div className="flex shrink-0 items-start gap-2 px-4 pb-2 pt-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white [&>svg]:h-4 [&>svg]:w-4 [&>svg]:text-brand-300">{title}</div>
          {tip && <p className="mt-1 text-[11.5px] leading-[1.45] text-zinc-500">{t(tip)}</p>}
        </div>
        <button type="button" onClick={onClose} title={t("Hide")} className="-mr-1.5 rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>
      {children}
    </aside>
  );
}

export default function Editor() {
  // read the query through Next: on client navigation window.location is not updated yet when we mount
  const params = useSearchParams();
  const t = useT();
  const wide = useWide();
  const [toast, setToast] = useState<string | null>(null);
  // /app?preset=<id> (landing page venue links) opens that venue
  const [linked] = useState(() => {
    const id = params.get("preset");
    return id ? PRESETS.find((p) => p.id === id) : undefined;
  });
  // /app?new=1: blank stage
  const [blank] = useState(() => params.get("new") === "1");
  // very first visit (nothing saved, nothing linked): start at step 1
  const [firstRun] = useState(() => !startAutosave() && !linked && !blank);
  const [help, setHelp] = useState(false);
  const [tour, setTour] = useState(() => !firstRun && !tutorialSeen());
  const [ui, setUi] = useState<UiPrefs>(() => {
    const u = loadUi();
    if (firstRun) return { ...u, step: "stage" };
    if (blank) return { ...u, step: "build" };
    // deep links into the show (?show=<id>, ?console=1)
    if (linked && (params.get("show") || params.get("console") === "1")) return { ...u, step: "show" };
    return u.step === "stage" ? { ...u, step: "build" } : u;
  });
  const patchUi = (p: Partial<UiPrefs>) =>
    setUi((u) => {
      const next = { ...u, ...p };
      localStorage.setItem(UI_KEY, JSON.stringify(next));
      return next;
    });
  // narrow screens: the columns are drawers, closed by default
  const [drawer, setDrawer] = useState<"left" | "right" | null>(null);
  const consoleMode = useStage((s) => s.consoleMode);
  const walk = useStage((s) => s.walk);
  const view = useStage((s) => s.view);
  const selectedCount = useStage((s) => s.selected.length);

  const step = ui.step;
  const cables = step === "build" && ui.cables;
  const mode = stepMode(step, cables);
  const at = STEPS.findIndex((x) => x.id === step);
  const info = STEPS[at];

  const [lastView, setLastView] = useState(view === "plan" ? "front" : view);
  if (view !== "plan" && view !== lastView) setLastView(view);

  const setStep = (next: Step, opts: { cables?: boolean } = {}) => {
    const s = useStage.getState();
    const nextCables = next === "build" && (opts.cables ?? ui.cables);
    if (nextCables) {
      s.setWalk(false);
      s.setConsoleMode(false);
      s.setView("plan");
    } else if (view === "plan") s.setView(lastView);
    if (next === "build" || next === "stage") s.setConsoleMode(false);
    // building wants the work light, lights and show want the dark (N toggles it any time)
    const building = next === "build" || next === "stage";
    if (building !== (step === "build" || step === "stage")) s.setWorkLight(building);
    setDrawer(null);
    patchUi({ step: next, cables: nextCables });
  };
  const nextStep = (dir: 1 | -1) => {
    const i = Math.min(STEPS.length - 1, Math.max(0, at + dir));
    if (i !== at) setStep(STEPS[i].id);
  };

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((x) => (x === msg ? null : x)), 2600);
  };
  const loadedMsg = (name: string) => tr("{name} loaded · next: build or change it", { name });
  const pickStage = async (p: Preset, act?: Act) => {
    if (!(await okToReplace(tr(p.name)))) return;
    engine.particles.clear();
    useStage.getState().loadProject(resolvePreset(p, act));
    setStep("build", { cables: false });
    if (!tutorialSeen()) setTour(true);
    notify(loadedMsg(tr(p.name)));
    setTimeout(() => rendererRef.current?.fitAll(), 150);
  };
  const pickBlank = async () => {
    if (!(await okToReplace(tr("Empty project")))) return;
    engine.particles.clear();
    useStage.getState().loadProject({ app: "stage-builder", version: 2, name: "New stage", objects: [], fx: DEFAULT_FX, cues: [] });
    setStep("build", { cables: false });
    patchUi({ left: true });
  };

  const toggleLibrary = () => {
    if (step !== "build" || cables) setStep("build", { cables: false });
    if (wide) patchUi({ left: step === "build" && !cables ? !ui.left : true });
    else setDrawer((d) => (d === "left" ? null : "left"));
  };

  useShortcuts({
    notify,
    mode,
    nextStep,
    closeOverlays: () => {
      setHelp(false);
      setDrawer(null);
    },
    toggleHelp: () => setHelp((v) => !v),
    toggleLibrary,
  });

  // gear can be picked and moved on the stage only while building (or in walk edit)
  const walkEdit = useStage((s) => s.walkEdit);
  useEffect(() => {
    useStage.getState().setBuildMode(mode === "build" && step === "build" || useStage.getState().walkEdit);
  }, [mode, step, walk, walkEdit]);

  useEffect(() => {
    if (blank) {
      engine.particles.clear();
      useStage.getState().loadProject({ app: "stage-builder", version: 2, name: "New stage", objects: [], fx: DEFAULT_FX, cues: [] });
      window.history.replaceState(null, "", "/app");
    } else if (linked) {
      engine.particles.clear();
      useStage.getState().loadProject(resolvePreset(linked));
      const v = params.get("view");
      if (v === "front" || v === "top" || v === "3d") useStage.getState().setView(v);
      if (params.get("console") === "1") useStage.getState().setConsoleMode(true);
      const show = params.get("show");
      if (show) setTimeout(() => engine.startShow(show), 200);
      window.history.replaceState(null, "", "/app");
      const msg = loadedMsg(tr(linked.name));
      setTimeout(() => notify(msg), 400);
    }
    // a reload in the cable plan: the plan view comes back with the step
    if (ui.cables && ui.step === "build") useStage.getState().setView("plan");
    else if (useStage.getState().view === "plan") useStage.getState().setView("front");
    setTimeout(() => rendererRef.current?.fitAll(), 300);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => engine.particles.clear(), []);

  // monitor notices + unlock audio on the first interaction (browser autoplay rule)
  useEffect(() => {
    const off = monitor.onNotice((m) => notify(tr(m)));
    const unlock = () => sfxAudio.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      off();
      window.removeEventListener("pointerdown", unlock);
    };
  }, []);

  // the open desk is a big live DOM: the stage behind it runs at 60 fps at most; refit the camera
  useEffect(() => {
    monitor.consoleOpen = consoleMode;
    const id = setTimeout(() => rendererRef.current?.fitAll(), 120);
    return () => clearTimeout(id);
  }, [consoleMode]);

  // columns: what each step shows on the left and on the right
  const hasLeft = (step === "build" && !cables) || step === "show";
  const leftOpen = hasLeft && !walk && (wide ? ui.left : drawer === "left");
  // an open console takes the place of the right panel (the same controls, on the desk)
  const rightOpen = !walk && !consoleMode && (wide ? ui.right : drawer === "right");
  const openSide = (side: "left" | "right") => (wide ? patchUi(side === "left" ? { left: true } : { right: true }) : setDrawer(side));
  const closeSide = (side: "left" | "right") => (wide ? patchUi(side === "left" ? { left: false } : { right: false }) : setDrawer(null));

  // the stage view changes size when a step opens or closes a column: frame the stage again
  useEffect(() => {
    const id = setTimeout(() => rendererRef.current?.fitAll(), 160);
    return () => clearTimeout(id);
  }, [step, cables, leftOpen, rightOpen, wide]);

  const rightTitle =
    step === "stage" ? (
      <>{t(info.title)}</>
    ) : step === "build" ? (
      cables ? (
        <>
          <Cable />
          {t("Cable plan")}
        </>
      ) : (
        <>
          <MousePointerClick />
          {selectedCount ? t("Selected · {n}", { n: selectedCount }) : t("Item settings")}
        </>
      )
    ) : (
      <>
        <SlidersVertical />
        {step === "lights" ? t("Lights and LED") : t("Live control")}
      </>
    );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#0f1013] text-zinc-100">
      <Header step={step} setStep={(s) => setStep(s)} notify={notify} openHelp={() => setHelp(true)} openTour={() => setTour(true)} />
      <div className="flex min-h-0 flex-1">
        {!wide && drawer && <div className="sb-backdrop fixed inset-0 z-40" onMouseDown={() => setDrawer(null)} />}
        {leftOpen &&
          (step === "show" ? (
            <Column side="left" wide={wide} title={t("Cues")} onClose={() => closeSide("left")}>
              <CueColumn notify={notify} />
            </Column>
          ) : (
            <StoreDrawer open docked={wide} drawer={!wide} onClose={() => closeSide("left")} />
          ))}

        <main className="relative flex min-w-0 flex-1 flex-col gap-2 p-2">
          {!walk && (
            <div className="relative z-20 flex shrink-0 flex-wrap items-center gap-1.5">
              {hasLeft && !leftOpen && (
                <button type="button" onClick={() => openSide("left")} className={cx(TOOL, step === "build" ? "border-brand-400/40 bg-brand-400 text-zinc-950 hover:bg-brand-300" : TOOL_OFF)} title={step === "build" ? `${t("Add gear and kits")} (A)` : t("Show the cues")}>
                  {step === "build" ? <Boxes /> : <PanelLeft />}
                  <span>{step === "build" ? t("Add gear") : t("Cues")}</span>
                </button>
              )}
              {step === "build" && (
                <div className="flex rounded-lg border border-white/[0.07] bg-white/[0.03] p-0.5">
                  {[
                    { on: false, label: "Stage", icon: <Hammer /> },
                    { on: true, label: "Cables", icon: <Cable /> },
                  ].map((x) => (
                    <button
                      key={x.label}
                      type="button"
                      onClick={() => cables !== x.on && setStep("build", { cables: x.on })}
                      className={cx(
                        "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold [&>svg]:h-3.5 [&>svg]:w-3.5",
                        cables === x.on ? "bg-white/[0.12] text-white" : "text-zinc-400 hover:text-white",
                      )}
                    >
                      {x.icon}
                      {t(x.label)}
                    </button>
                  ))}
                </div>
              )}
              {!cables && <ViewTools />}
              <div className="flex-1" />
              {(step === "lights" || step === "show") && (
                <button type="button" onClick={() => useStage.getState().setConsoleMode(!consoleMode)} title={t("Live desk: lights, LED and sound (P)")} className={cx(TOOL, consoleMode ? TOOL_ON : TOOL_OFF)}>
                  <SlidersVertical />
                  <span>{consoleMode ? t("Close desk") : t("Desk")}</span>
                </button>
              )}
              {!rightOpen && !consoleMode && (
                <button type="button" onClick={() => openSide("right")} title={t("Show the panel")} className={cx(TOOL, TOOL_OFF)}>
                  <PanelRight />
                  <span className="hidden sm:inline">{t("Panel")}</span>
                </button>
              )}
            </div>
          )}
          <div data-tour="viewport" className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/[0.07] bg-[#26282d]">
            <Viewport />
            {!walk && step === "build" && <SelectionInfo />}
            {toast && (
              <div className={cx("pointer-events-none absolute left-1/2 z-30 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-xl border border-white/15 bg-[#222328]/95 px-4 py-2 text-center text-sm text-zinc-100 shadow-2xl", cables ? "top-16" : "top-4")}>
                {toast}
              </div>
            )}
          </div>
          {/* the live desk: one low row under the stage (P) */}
          {consoleMode && <Desk />}
          {/* step footer: where you are, back and next */}
          {!walk && (
            <footer className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => nextStep(-1)}
                disabled={at === 0}
                className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold text-zinc-300 hover:bg-white/[0.06] hover:text-white disabled:invisible"
              >
                <ArrowLeft className="h-4 w-4" />
                {at > 0 && t(STEPS[at - 1].label)}
              </button>
              <div className="min-w-0 flex-1 truncate text-center text-[12px] text-zinc-500">
                <span className="font-semibold text-zinc-300">
                  {t("Step {n} of {m}", { n: at + 1, m: STEPS.length })} · {t(info.title)}
                </span>
                <span className="hidden xl:inline"> — {t(info.tip)}</span>
              </div>
              <button
                type="button"
                onClick={() => nextStep(1)}
                disabled={at === STEPS.length - 1}
                className="flex h-9 items-center gap-1.5 rounded-xl bg-white/[0.08] px-4 text-[13px] font-semibold text-white hover:bg-white/[0.14] disabled:invisible"
              >
                {at < STEPS.length - 1 && t("Next: {s}", { s: t(STEPS[at + 1].label) })}
                <ArrowRight className="h-4 w-4" />
              </button>
            </footer>
          )}
        </main>

        {rightOpen && (
          <Column side="right" wide={wide} title={rightTitle} tip={step === "build" && selectedCount ? undefined : cables ? "Cables run along the floor and the truss. Click a cable to see what it carries." : info.tip} onClose={() => closeSide("right")} tour="side">
            {step === "stage" && <StagePicker onPick={pickStage} onBlank={pickBlank} />}
            {step === "build" && (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <ErrorBoundary label="Panel" compact>
                  {cables ? <PatchPanel /> : selectedCount ? <Inspector /> : <BuildHint />}
                </ErrorBoundary>
              </div>
            )}
            {(step === "lights" || step === "show") && (
              <>
                <DeptTabs dept={ui.dept} pick={(d) => patchUi({ dept: d })} />
                <div className="min-h-0 flex-1 overflow-y-auto border-t border-white/[0.06]">
                  <DeptContent dept={ui.dept} />
                </div>
              </>
            )}
          </Column>
        )}
      </div>
      {help && (
        <HelpModal
          onClose={() => setHelp(false)}
          openTour={() => {
            setHelp(false);
            setTour(true);
          }}
        />
      )}
      {tour && <Tutorial onClose={() => setTour(false)} />}
      <ConfirmModal />
      <TooltipLayer />
    </div>
  );
}
