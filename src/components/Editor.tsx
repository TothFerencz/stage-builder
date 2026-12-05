"use client";

import { Boxes, Cable, ChevronsRight, Clapperboard, Flame, Headphones, MousePointerClick, PanelRight, Plug, Sun, Tv, MonitorPlay } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import { useShortcuts } from "@/hooks/useShortcuts";
import { engine } from "@/lib/engine";
import ConfirmModal from "./overlays/ConfirmModal";
import { okToReplace } from "./header/ProjectMenu";
import { tr, useT } from "@/lib/i18n";
import { monitor } from "@/lib/monitor";
import { type Act, type Preset, PRESETS } from "@/lib/presets";
import { resolvePreset } from "@/lib/presets/overrides";
import type { WorkMode } from "@/lib/shortcuts";
import { MixerSync } from "@/lib/stageChannels";
import { sfxAudio } from "@/lib/sfxAudio";
import type { ViewMode } from "@/lib/types";
import { DEFAULT_FX, startAutosave, useStage } from "@/store/useStage";
import ErrorBoundary from "./ErrorBoundary";
import Header from "./header/Header";
import { tutorialSeen } from "./overlays/tutorialSeen";
import CueDeck from "./panels/CueDeck";
import Inspector from "./panels/Inspector";
import LightDesk from "./panels/LightDesk";
import PresetPanel from "./panels/PresetPanel";
import SfxPanel from "./panels/SfxPanel";
import VideoPanel from "./panels/VideoPanel";
import SelectionInfo from "./SelectionInfo";
import HoldHud from "./viewport/HoldHud";
import MusicSource, { useVideo } from "./sound/MusicSource";
import SoundDesk from "./sound/SoundDesk";
import YouTubeDock from "./sound/YouTubeDock";
import PlayBox from "./viewport/PlayBox";
import StoreDrawer from "./store/StoreDrawer";
import TooltipLayer from "./TooltipLayer";
import { cx, TOOL, TOOL_OFF, TOOL_ON } from "./ui";
import Viewport, { ViewTools } from "./viewport/Viewport";
import { lazyPart } from "./Loading";

// loaded the first time they are opened
const ConsoleDock = lazyPart("Loading the consoles…", () => import("./console/ConsoleDock"));
const HelpModal = lazyPart("Loading help…", () => import("./overlays/HelpModal"), true);
const StagesModal = lazyPart("Loading stages…", () => import("./overlays/StagesModal"), true);
const Tutorial = lazyPart("Loading the tour…", () => import("./overlays/Tutorial"), true);
const Guide = lazyPart("Loading the guide…", () => import("./overlays/Guide"));
const DmxPanel = lazyPart("Loading DMX…", () => import("./panels/DmxPanel"));
const PatchPanel = lazyPart("Loading the cable plan…", () => import("./panels/PatchPanel"));

type Tab = "item" | "fx" | "cues" | "sfx" | "video" | "dmx" | "cables" | "sound";

const TABS: Record<Tab, { label: string; icon: React.ReactNode }> = {
  item: { label: "Selection", icon: <MousePointerClick /> },
  fx: { label: "Lights", icon: <Sun /> },
  cues: { label: "Cues", icon: <Clapperboard /> },
  sfx: { label: "Effects", icon: <Flame /> },
  video: { label: "LED", icon: <Tv /> },
  dmx: { label: "DMX", icon: <Cable /> },
  cables: { label: "Cables", icon: <Plug /> },
  sound: { label: "Sound", icon: <Headphones /> },
};

/** Show mode tabs: the main ones in constant use, the others in a smaller "More" row. */
/** Show mode, one tab per department as on a real show (lights, LED, sound, effects), then the cues. */
const SHOW_TABS: { main: Tab[]; more: Tab[] } = { main: ["fx", "video", "sound", "sfx", "cues", "item"], more: ["dmx"] };

/** Side panel tabs per work mode, in workflow order. */
function modeTabs(mode: WorkMode): { main: Tab[]; more: Tab[] } {
  if (mode === "build") return { main: ["item"], more: [] };
  if (mode === "cables") return { main: ["cables"], more: [] };
  return SHOW_TABS;
}

// layout preferences, remembered across reloads
const UI_KEY = "stage-builder:ui2";
interface UiPrefs {
  side: boolean;
  library: boolean;
  mode: "build" | "show";
  showTab: Tab;
}
const UI_DEFAULT: UiPrefs = { side: true, library: false, mode: "build", showTab: "fx" };
function loadUi(): UiPrefs {
  try {
    return { ...UI_DEFAULT, ...JSON.parse(localStorage.getItem(UI_KEY) || "{}") };
  } catch {
    return UI_DEFAULT;
  }
}

/** Wide screens dock the library and the side panel; narrow ones show them as drawers. */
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

function PanelContent({ tab }: { tab: Tab }) {
  return (
    <ErrorBoundary label="Panel" compact>
      {tab === "item" && <Inspector />}
      {tab === "fx" && (
        <>
          <LightDesk />
          <PresetPanel />
        </>
      )}
      {tab === "cues" && (
        <>
          <CueDeck />
        </>
      )}
      {tab === "sfx" && <SfxPanel />}
      {tab === "video" && <VideoPanel />}
      {tab === "dmx" && <DmxPanel />}
      {tab === "cables" && <PatchPanel />}
      {tab === "sound" && (
        <>
          <div className="p-2.5">
            <MusicSource compact />
          </div>
          <SoundDesk />
        </>
      )}
    </ErrorBoundary>
  );
}

/** Side panel: the tabs of the current mode on top (labelled, two rows at most), content below. */
function SidePanel({ mode, tab, pick, collapse }: { mode: WorkMode; tab: Tab; pick: (t: Tab) => void; collapse: () => void }) {
  const t = useT();
  const { main, more } = modeTabs(mode);
  const tabs = [...main, ...more];
  const selectedCount = useStage((s) => s.selected.length);
  const title = mode === "build" ? t("Selected item") : mode === "cables" ? t("Cable plan") : null;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex shrink-0 items-start gap-1 border-b border-white/[0.08] p-1.5">
        {tabs.length > 1 ? (
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {/* the three tabs used all the time */}
            <div className="grid gap-1 rounded-xl bg-black/25 p-1" style={{ gridTemplateColumns: `repeat(${Math.min(3, main.length)}, minmax(0, 1fr))` }}>
              {main.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => pick(id)}
                  className={cx(
                    "relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11.5px] font-semibold leading-tight transition-colors [&>svg]:h-4 [&>svg]:w-4",
                    tab === id ? "bg-brand-400 text-zinc-950" : "text-zinc-300 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  {TABS[id].icon}
                  <span className="max-w-full break-words text-center">{t(TABS[id].label)}</span>
                  {mode === "show" && id !== "item" && (
                    <span className={cx("absolute left-1.5 top-1 text-[9.5px] font-bold", tab === id ? "text-zinc-900/60" : "text-zinc-600")}>{main.indexOf(id) + 1}</span>
                  )}
                  {id === "item" && selectedCount > 0 && (
                    <span className="absolute right-1 top-1 rounded-full bg-zinc-950/80 px-1 text-[9px] font-bold leading-[14px] text-brand-200">{selectedCount}</span>
                  )}
                </button>
              ))}
            </div>
            {/* the rest: smaller, one row */}
            <div className="flex flex-wrap items-center gap-1 px-0.5">
              {more.length > 0 && <span className="mr-0.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-zinc-500">{t("More")}</span>}
              {more.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => pick(id)}
                    className={cx(
                      "flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium [&>svg]:h-3.5 [&>svg]:w-3.5",
                      tab === id ? "bg-white/15 text-white" : "text-zinc-400 hover:bg-white/[0.06] hover:text-white",
                    )}
                  >
                    {TABS[id].icon}
                    {t(TABS[id].label)}
                  </button>
                ))}
            </div>
          </div>
        ) : (
          <div className="flex h-8 flex-1 items-center gap-2 pl-2 text-[13px] font-semibold text-white [&>svg]:h-4 [&>svg]:w-4 [&>svg]:text-brand-300">
            {TABS[tabs[0]].icon}
            {title}
          </div>
        )}
        <button
          type="button"
          onClick={collapse}
          title={t("Hide the panel")}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white"
        >
          <ChevronsRight className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <PanelContent tab={tab} />
      </div>
    </div>
  );
}


export default function Editor() {
  // read the query through Next: on client navigation window.location is not updated yet when we mount
  const params = useSearchParams();
  const t = useT();
  const wide = useWide();
  const [toast, setToast] = useState<string | null>(null);
  // /app?preset=<id> (presets page, landing page venue links) opens that venue
  const [linked] = useState(() => {
    const id = params.get("preset");
    return id ? PRESETS.find((p) => p.id === id) : undefined;
  });
  // /app?new=1: blank stage
  const [blank] = useState(() => params.get("new") === "1");
  // very first visit (nothing saved, nothing linked): pick a stage first
  const [firstRun] = useState(() => !startAutosave() && !linked && !blank);
  const [help, setHelp] = useState(false);
  const [guide, setGuide] = useState(blank);
  const [tour, setTour] = useState(() => !firstRun && !tutorialSeen());
  const [ui, setUi] = useState<UiPrefs>(() => {
    const u = loadUi();
    // deep links into the show (?console=1, ?show=<id>) open the Light show mode
    if (params.get("preset") && params.get("show")) return { ...u, mode: "show", showTab: "cues" };
    if (params.get("preset") && params.get("console") === "1") return { ...u, mode: "show" };
    return u;
  });
  const patchUi = (p: Partial<UiPrefs>) =>
    setUi((u) => {
      const next = { ...u, ...p };
      localStorage.setItem(UI_KEY, JSON.stringify(next));
      return next;
    });
  // narrow screens: side panel / library are drawers
  const [panelOpen, setPanelOpen] = useState(false);
  const [libOpen, setLibOpen] = useState(false);
  const consoleMode = useStage((s) => s.consoleMode);
  const videoId = useVideo((s) => s.videoId);
  const videoShown = useVideo((s) => s.shown);
  const setVideoShown = useVideo((s) => s.setShown);
  const walk = useStage((s) => s.walk);
  const walkEdit = useStage((s) => s.walkEdit);
  const view = useStage((s) => s.view);

  // the work mode: the cable plan is its own mode, otherwise the remembered build / show choice
  const mode: WorkMode = view === "plan" ? "cables" : ui.mode;
  const [lastView, setLastView] = useState<ViewMode>(view === "plan" ? "front" : view);
  if (view !== "plan" && view !== lastView) setLastView(view);
  const setMode = (m: WorkMode) => {
    const s = useStage.getState();
    if (m === "cables") {
      s.setWalk(false);
      s.setConsoleMode(false);
      s.setView("plan");
      return;
    }
    if (view === "plan") s.setView(lastView);
    if (m === "build") s.setConsoleMode(false);
    // building wants the work light, the show wants the dark (N toggles it any time)
    if (m !== ui.mode) s.setWorkLight(m === "build");
    patchUi({ mode: m });
  };
  const tab: Tab =
    mode === "build" ? "item" : mode === "cables" ? "cables" : [...SHOW_TABS.main, ...SHOW_TABS.more].includes(ui.showTab) ? ui.showTab : SHOW_TABS.main[0];

  // stage picker modal: opens by itself on the very first visit
  const [stages, setStages] = useState(firstRun);
  const closeStages = () => {
    setStages(false);
    if (firstRun && !tutorialSeen()) setTour(true);
  };
  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((x) => (x === msg ? null : x)), 2600);
  };
  const loadedMsg = (name: string) => tr("{name} loaded · {n} cues on keys · switch to Light show to play them", { name, n: useStage.getState().cues.length });
  const pickStage = async (p: Preset, act?: Act) => {
    if (!(await okToReplace(tr(p.name)))) return;
    engine.particles.clear();
    useStage.getState().loadProject(resolvePreset(p, act));
    closeStages();
    notify(loadedMsg(tr(p.name)));
    setTimeout(() => rendererRef.current?.fitAll(), 150);
  };
  const pickBlank = async () => {
    if (!(await okToReplace(tr("Empty project")))) return;
    engine.particles.clear();
    useStage.getState().loadProject({ app: "stage-builder", version: 2, name: "New stage", objects: [], fx: DEFAULT_FX, cues: [] });
    closeStages();
    setMode("build");
    setGuide(true);
  };

  const toggleLibrary = () => {
    if (mode !== "build") setMode("build");
    if (wide) patchUi({ library: mode !== "build" ? true : !ui.library });
    else setLibOpen((v) => !v);
  };

  useShortcuts({
    notify,
    mode,
    setMode,
    closeOverlays: () => {
      setHelp(false);
      setLibOpen(false);
      setPanelOpen(false);
    },
    toggleHelp: () => setHelp((v) => !v),
    toggleLibrary,
  });

  const rootRef = useRef<HTMLDivElement>(null);

  // Walk edit temporarily enables the same object tools while the first-person camera is paused.
  useEffect(() => {
    useStage.getState().setBuildMode(mode === "build" || useStage.getState().walkEdit);
  }, [mode, walk, walkEdit]);

  useEffect(() => {
    if (blank) {
      engine.particles.clear();
      useStage.getState().loadProject({ app: "stage-builder", version: 2, name: "New stage", objects: [], fx: DEFAULT_FX, cues: [] });
      window.history.replaceState(null, "", "/app");
    } else if (linked) {
      engine.particles.clear();
      useStage.getState().loadProject(resolvePreset(linked));
      // optional view / console deep link (?view=3d&console=1)
      const v = params.get("view");
      if (v === "front" || v === "top" || v === "3d" || v === "plan") useStage.getState().setView(v);
      if (params.get("console") === "1") useStage.getState().setConsoleMode(true);
      const show = params.get("show");
      if (show) setTimeout(() => engine.startShow(show), 200);
      window.history.replaceState(null, "", "/app");
      const msg = loadedMsg(tr(linked.name));
      setTimeout(() => notify(msg), 400);
    }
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

  // switching console mode or panels resizes the view: refit the camera
  useEffect(() => {
    // the open desk is a big live DOM: the stage behind it runs at 60 fps at most
    monitor.consoleOpen = consoleMode;
    const id = setTimeout(() => rendererRef.current?.fitAll(), 120);
    return () => clearTimeout(id);
  }, [consoleMode]);

  const pickTab = (x: Tab) => {
    if (mode === "show") patchUi({ showTab: x, side: true });
    if (!wide) setPanelOpen(true);
  };

  const libraryVisible = mode === "build" && !walk && !consoleMode && (wide ? ui.library : libOpen);
  const selectedCount = useStage((s) => s.selected.length);
  // build mode: the selection panel only takes space while something is selected
  const panelVisible = mode === "build" && selectedCount === 0 ? false : wide ? ui.side : panelOpen;

  return (
    <div ref={rootRef} className="flex h-dvh flex-col gap-2 overflow-hidden bg-[#121316] p-2 text-zinc-100">
      <Header
        mode={mode}
        setMode={setMode}
        notify={notify}
        openPresets={() => setStages(true)}
        openHelp={() => setHelp(true)}
        openTour={() => setTour(true)}
        openGuide={() => setGuide((v) => !v)}
      />
      <div className="flex min-h-0 flex-1 gap-2">
        {wide && libraryVisible && <StoreDrawer open docked onClose={() => patchUi({ library: false })} />}

        <main className="relative flex min-w-0 flex-1 flex-col gap-2">
          {!walk && (
            <div className="relative z-20 flex shrink-0 flex-wrap items-center gap-1.5">
              {mode === "build" && (!wide || !ui.library) && (
                <button
                  type="button"
                  onClick={toggleLibrary}
                  title={`${t("Add gear and kits")} (A)`}
                  data-tour="store"
                  className={cx(TOOL, libOpen ? TOOL_ON : "border-brand-400/40 bg-brand-400 text-zinc-950 hover:bg-brand-300")}
                >
                  <Boxes />
                  <span>{t("Add")}</span>
                </button>
              )}
              <ViewTools />
              {videoId && (
                <button
                  type="button"
                  onClick={() => setVideoShown(!videoShown)}
                  title={videoShown ? t("Hide the video window") : t("Show the video window")}
                  className={cx(TOOL, videoShown ? TOOL_ON : TOOL_OFF)}
                >
                  <MonitorPlay />
                  <span className="hidden sm:inline">YouTube</span>
                </button>
              )}
              <div className="flex-1" />
              {(!wide || !ui.side) && !(mode === "build" && selectedCount === 0) && (
                <button
                  type="button"
                  onClick={() => (wide ? patchUi({ side: true }) : setPanelOpen(true))}
                  title={t("Show the panel")}
                  className={cx(TOOL, TOOL_OFF)}
                >
                  <PanelRight />
                  <span className="hidden sm:inline">{t("Panel")}</span>
                </button>
              )}
            </div>
          )}
          <div data-tour="viewport" className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#26282d]">
            <Viewport />
            {!wide && mode === "build" && <StoreDrawer open={libOpen && !walk} docked={false} onClose={() => setLibOpen(false)} />}
            {!walk && <SelectionInfo />}
            <HoldHud />
            {mode === "show" && !walk && !consoleMode && <PlayBox />}
            {guide && (
              <Guide
                onClose={() => setGuide(false)}
                actions={{
                  openPresets: () => setStages(true),
                  openLibrary: () => {
                    if (mode !== "build") setMode("build");
                    if (wide) patchUi({ library: true });
                    else setLibOpen(true);
                  },
                  setMode,
                }}
              />
            )}
            {toast && (
              <div className={cx("pointer-events-none absolute left-1/2 z-30", mode === "cables" ? "top-16" : "top-4", " w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-xl border border-white/15 bg-[#222328]/95 px-4 py-2 text-center text-sm text-zinc-100 shadow-2xl")}>
                {toast}
              </div>
            )}
          </div>
        </main>

        {panelOpen && !wide && <div className="sb-backdrop fixed inset-0 z-40" onMouseDown={() => setPanelOpen(false)} />}
        {panelVisible && (
          <aside
           
            data-tour="side"
            className={cx(
              "flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#1b1c20]",
              wide ? "w-[340px] shrink-0" : "fixed inset-y-2 right-2 z-50 w-[min(380px,calc(100vw-1rem))] shadow-2xl shadow-black",
            )}
          >
            <SidePanel
              mode={mode}
              tab={tab}
              pick={pickTab}
              collapse={() => (wide ? patchUi({ side: false }) : setPanelOpen(false))}
            />
          </aside>
        )}
      </div>
      {/* console mode: the desk runs under the stage and the side panel, edge to edge */}
      {consoleMode && (
        <div className="shrink-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-black p-2">
          <ConsoleDock />
        </div>
      )}
      <MixerSync />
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
      {stages && <StagesModal onPick={pickStage} onBlank={pickBlank} onClose={closeStages} />}
      <YouTubeDock />
      <ConfirmModal />
      <TooltipLayer />
    </div>
  );
}
