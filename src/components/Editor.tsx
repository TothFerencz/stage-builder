"use client";

import { Cable, ChevronsRight, Clapperboard, Flame, Layers, PanelRight, Plug, SlidersHorizontal, Sparkles, Store, Sun, Tv } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import { useShortcuts } from "@/hooks/useShortcuts";
import { engine } from "@/lib/engine";
import { monitor } from "@/lib/monitor";
import { type Preset, PRESETS } from "@/lib/presets";
import { resolvePreset } from "@/lib/presets/overrides";
import { sfxAudio } from "@/lib/sfxAudio";
import { DEFAULT_FX, startAutosave, useStage } from "@/store/useStage";
import ConsoleDock from "./console/ConsoleDock";
import CuePad from "./CuePad";
import ErrorBoundary from "./ErrorBoundary";
import Header from "./header/Header";
import HelpModal from "./overlays/HelpModal";
import StagesModal from "./overlays/StagesModal";
import Tutorial, { tutorialSeen } from "./overlays/Tutorial";
import CuePanel from "./panels/CuePanel";
import DmxPanel from "./panels/DmxPanel";
import Inspector from "./panels/Inspector";
import LightDesk from "./panels/LightDesk";
import SfxPanel from "./panels/SfxPanel";
import PatchPanel from "./panels/PatchPanel";
import PresetPanel from "./panels/PresetPanel";
import VideoPanel from "./panels/VideoPanel";
import ShowPanel from "./panels/ShowPanel";
import StoreDrawer from "./store/StoreDrawer";
import TooltipLayer from "./TooltipLayer";
import { cx, TOOL, TOOL_ON } from "./ui";
import Viewport, { ViewTools } from "./viewport/Viewport";

type Tab = "props" | "presets" | "desk" | "show" | "sfx" | "video" | "cues" | "dmx" | "patch";

type Group = "build" | "show" | "output";
const GROUPS: { id: Group; label: string }[] = [
  { id: "build", label: "Build" },
  { id: "show", label: "Show" },
  { id: "output", label: "Output" },
];

const TABS: { id: Tab; label: string; title: string; group: Group; icon: React.ReactNode }[] = [
  { id: "props", label: "Item", title: "Selected item", group: "build", icon: <SlidersHorizontal /> },
  { id: "presets", label: "Presets", title: "Fixture presets", group: "build", icon: <Layers /> },
  { id: "patch", label: "Cables", title: "Cable plan", group: "build", icon: <Plug /> },
  { id: "desk", label: "Desk", title: "Lighting desk", group: "show", icon: <Sun /> },
  { id: "show", label: "Show", title: "Auto shows", group: "show", icon: <Sparkles /> },
  { id: "sfx", label: "SFX", title: "Special effects", group: "show", icon: <Flame /> },
  { id: "video", label: "Video", title: "LED screens", group: "show", icon: <Tv /> },
  { id: "cues", label: "Cues", title: "Cue list", group: "show", icon: <Clapperboard /> },
  { id: "dmx", label: "DMX", title: "DMX patch & I/O", group: "output", icon: <Cable /> },
];

// layout preferences (collapsed side panel / cue rail), remembered across reloads
const UI_KEY = "stage-builder:ui";
interface UiPrefs {
  side: boolean;
  cues: boolean;
}
function loadUi(): UiPrefs {
  try {
    return { side: true, cues: true, ...JSON.parse(localStorage.getItem(UI_KEY) || "{}") };
  } catch {
    return { side: true, cues: true };
  }
}

/** Vertical tab rail on the right edge, grouped Build / Show / Output; the active tab toggles the panel. */
function TabRail({ tab, panelOpen, pick, selectedCount }: { tab: Tab; panelOpen: boolean; pick: (t: Tab) => void; selectedCount: number }) {
  return (
    <nav className="flex w-14 shrink-0 flex-col items-stretch gap-0.5 overflow-y-auto border-l border-white/[0.06] p-1.5">
      {GROUPS.map((g, gi) => (
        <div key={g.id} className={cx("flex flex-col gap-0.5", gi > 0 && "mt-1.5 border-t border-white/[0.06] pt-1.5")}>
          <span className="pb-0.5 text-center text-[8.5px] font-semibold uppercase tracking-[0.14em] text-zinc-600">{g.label}</span>
          {TABS.filter((t) => t.group === g.id).map((t) => {
            const on = panelOpen && tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => pick(t.id)}
                title={on ? `${t.title} – click to collapse ( ] )` : t.title}
                className={cx(
                  "relative flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[9.5px] font-medium transition-colors [&>svg]:h-4 [&>svg]:w-4",
                  on ? "bg-white/[0.09] text-white" : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200",
                )}
              >
                {on && <span className="absolute -left-1.5 top-1.5 bottom-1.5 w-0.5 rounded-full bg-brand-400" />}
                {t.icon}
                <span className="max-w-full truncate">{t.label}</span>
                {t.id === "props" && selectedCount > 0 && (
                  <span className="absolute right-0.5 top-0.5 rounded-full bg-brand-400 px-1 text-[9px] font-bold leading-[14px] text-zinc-950">{selectedCount}</span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Content of the open tab, with its title and a collapse button. */
function TabPanel({ tab, collapse }: { tab: Tab; collapse: () => void }) {
  const t = TABS.find((x) => x.id === tab)!;
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-white/[0.06] pl-3.5 pr-1.5">
        <span className="text-zinc-500 [&>svg]:h-3.5 [&>svg]:w-3.5">{t.icon}</span>
        <span className="flex-1 truncate text-[12.5px] font-semibold text-zinc-100">{t.title}</span>
        <button
          type="button"
          onClick={collapse}
          title="Collapse the panel ( ] )"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-500 hover:bg-white/[0.06] hover:text-white"
        >
          <ChevronsRight className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ErrorBoundary label="Panel" compact>
          {tab === "props" && <Inspector />}
          {tab === "presets" && <PresetPanel />}
          {tab === "show" && <ShowPanel />}
          {tab === "desk" && <LightDesk />}
          {tab === "sfx" && <SfxPanel />}
          {tab === "cues" && <CuePanel />}
          {tab === "dmx" && <DmxPanel />}
          {tab === "video" && <VideoPanel />}
          {tab === "patch" && <PatchPanel />}
        </ErrorBoundary>
      </div>
    </div>
  );
}

export default function Editor() {
  // read the query through Next: on client navigation window.location is not updated yet when we mount
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => {
    const t = params.get("tab");
    return TABS.some((x) => x.id === t) ? (t as Tab) : "props";
  });
  const [toast, setToast] = useState<string | null>(null);
  // /app?preset=<id> (presets page, landing page venue links) opens that venue
  const [linked] = useState(() => {
    const id = params.get("preset");
    return id ? PRESETS.find((p) => p.id === id) : undefined;
  });
  // /app?new=1: blank stage
  const [blank] = useState(() => params.get("new") === "1");
  // very first visit (nothing saved, nothing linked): pick a preset on the presets page first
  const [firstRun] = useState(() => !startAutosave() && !linked && !blank);
  const [help, setHelp] = useState(false);
  const [tour, setTour] = useState(() => !firstRun && !tutorialSeen());
  const [ui, setUi] = useState(loadUi);
  const patchUi = (p: Partial<UiPrefs>) =>
    setUi((u) => {
      const next = { ...u, ...p };
      localStorage.setItem(UI_KEY, JSON.stringify(next));
      return next;
    });
  // below the lg breakpoint the side panel is a slide-in drawer instead of a column
  const [panelOpen, setPanelOpen] = useState(false);
  const [store, setStore] = useState(() => params.get("store") === "1");
  const selectedCount = useStage((s) => s.selected.length);
  const consoleMode = useStage((s) => s.consoleMode);
  const walk = useStage((s) => s.walk);
  const view = useStage((s) => s.view);
  // the plan view works with the cables panel: open it alongside
  const [prevView, setPrevView] = useState(view);
  if (view !== prevView) {
    setPrevView(view);
    if (view === "plan") setTab("patch");
  }
  // stage picker modal: opens by itself on the very first visit
  const [stages, setStages] = useState(firstRun);
  const openPresets = () => setStages(true);
  const closeStages = () => {
    setStages(false);
    if (firstRun && !tutorialSeen()) setTour(true);
  };
  const pickStage = (p: Preset) => {
    engine.particles.clear();
    useStage.getState().loadProject(resolvePreset(p));
    closeStages();
    notify(`${p.name} loaded · ${useStage.getState().cues.length} cues on keys · tap T for tempo`);
    setTimeout(() => rendererRef.current?.fitAll(), 150);
  };
  const pickBlank = () => {
    engine.particles.clear();
    useStage.getState().loadProject({ app: "stage-builder", version: 2, name: "New stage", objects: [], fx: DEFAULT_FX, cues: [] });
    closeStages();
  };
  const toggleSide = () => {
    // below lg the panel is a drawer: toggle that instead
    if (window.matchMedia("(min-width: 1024px)").matches) patchUi({ side: !ui.side });
    else setPanelOpen((v) => !v);
  };

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
  };

  useShortcuts({
    notify,
    closeOverlays: () => {
      setHelp(false);
      setStore(false);
      setPanelOpen(false);
    },
    toggleHelp: () => setHelp((v) => !v),
    toggleStore: () => setStore((v) => !v),
    toggleSidePanel: toggleSide,
    toggleCueBar: () => {
      setTab("cues");
      patchUi({ side: true });
    },
  });

  useEffect(() => {
    if (blank) {
      engine.particles.clear();
      useStage.getState().loadProject({ app: "stage-builder", version: 2, name: "New stage", objects: [], fx: DEFAULT_FX, cues: [] });
      window.history.replaceState(null, "", "/app");
    } else if (linked) {
      engine.particles.clear();
      useStage.getState().loadProject(resolvePreset(linked));
      // optional view / console deep link (?view=3d&console=1)
      const q = params;
      const view = q.get("view");
      if (view === "front" || view === "top" || view === "3d" || view === "plan") useStage.getState().setView(view);
      if (q.get("console") === "1") useStage.getState().setConsoleMode(true);
      const show = q.get("show");
      if (show) setTimeout(() => engine.startShow(show), 200);
      window.history.replaceState(null, "", "/app");
      const msg = `${linked.name} loaded · ${useStage.getState().cues.length} cues on keys · tap T for tempo`;
      setTimeout(() => notify(msg), 400);
    }
    setTimeout(() => rendererRef.current?.fitAll(), 300);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => engine.particles.clear(), []);

  // monitor notices + unlock audio on the first interaction (browser autoplay rule)
  useEffect(() => {
    const off = monitor.onNotice((m) => notify(m));
    const unlock = () => sfxAudio.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      off();
      window.removeEventListener("pointerdown", unlock);
    };
  }, []);

  // switching console mode resizes the view: refit the camera
  useEffect(() => {
    const t = setTimeout(() => rendererRef.current?.fitAll(), 120);
    return () => clearTimeout(t);
  }, [consoleMode]);

  const openCues = () => {
    setTab("cues");
    setPanelOpen(true);
    patchUi({ side: true });
  };
  const pickTab = (t: Tab) => {
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    if (wide) {
      // clicking the open tab collapses the panel
      if (ui.side && t === tab) patchUi({ side: false });
      else patchUi({ side: true });
    }
    setTab(t);
  };
  const panelVisible = ui.side || panelOpen;

  return (
    <div className="flex h-dvh flex-col gap-1.5 overflow-hidden bg-[#050505] p-1.5 text-zinc-200 sm:gap-2 sm:p-2">
      <Header notify={notify} openPresets={openPresets} openHelp={() => setHelp(true)} openTour={() => setTour(true)} />
      <div className="flex min-h-0 flex-1 gap-1.5 sm:gap-2">
        <main className="relative flex min-w-0 flex-1 flex-col gap-1.5 sm:gap-2">
          {!consoleMode && (
            <div className="relative z-20 flex shrink-0 flex-wrap items-center gap-1.5">
              {!walk && (
                <button
                  type="button"
                  onClick={() => setStore(!store)}
                  title="Open the store (A)"
                  data-tour="store"
                  className={cx(TOOL, store ? TOOL_ON : "border-brand-400/40 bg-brand-400 text-zinc-950 hover:bg-brand-300")}
                >
                  <Store />
                  <span className="hidden sm:inline">Store</span>
                </button>
              )}
              {view !== "plan" && <CuePad onOpenCues={openCues} />}
              <div className="flex-1" />
              <ViewTools />
            </div>
          )}
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#09090a]">
            <Viewport />
            <StoreDrawer open={store && !consoleMode && !walk} onClose={() => setStore(false)} />
            <button
              type="button"
              onClick={() => setPanelOpen(true)}
              title="Open the side panel"
              className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/60 px-2.5 py-1.5 text-xs font-semibold text-zinc-100 shadow-lg shadow-black/50 backdrop-blur hover:border-brand-400/50 lg:hidden"
            >
              <PanelRight className="h-4 w-4" />
              <span className="hidden sm:inline">Panels</span>
              {selectedCount > 0 && <span className="rounded-full bg-brand-400 px-1.5 text-[10px] font-bold leading-4 text-zinc-950">{selectedCount}</span>}
            </button>
            {toast && (
              <div className="pointer-events-none absolute left-1/2 top-4 z-30 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-xl border border-white/10 bg-zinc-900/90 px-4 py-2 text-center text-sm text-zinc-100 shadow-2xl backdrop-blur">
                {toast}
              </div>
            )}
          </div>
          {consoleMode && (
            <div className="shrink-0 overflow-hidden rounded-2xl border border-white/[0.06] bg-black p-2">
              <ConsoleDock />
            </div>
          )}
        </main>
        {panelOpen && <div className="sb-backdrop fixed inset-0 z-40 lg:hidden" onMouseDown={() => setPanelOpen(false)} />}
        <aside
          data-tour="side"
          className={cx(
            "flex-row overflow-hidden rounded-2xl border border-white/[0.06] bg-[#0c0c0d]",
            // drawer below lg, fixed column from lg up
            "fixed inset-y-1.5 right-1.5 z-50 w-[min(376px,calc(100vw-0.75rem))] shadow-2xl shadow-black lg:static lg:z-auto lg:shrink-0 lg:shadow-none",
            panelVisible ? "lg:w-[376px]" : "lg:w-14",
            consoleMode ? (panelOpen ? "flex lg:hidden" : "hidden") : panelOpen ? "flex" : "hidden lg:flex",
          )}
        >
          {panelVisible && (
            <TabPanel
              tab={tab}
              collapse={() => {
                if (panelOpen) setPanelOpen(false);
                else patchUi({ side: false });
              }}
            />
          )}
          <TabRail tab={tab} panelOpen={panelVisible} pick={pickTab} selectedCount={selectedCount} />
        </aside>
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
      {stages && <StagesModal onPick={pickStage} onBlank={pickBlank} onClose={closeStages} />}
      <TooltipLayer />
    </div>
  );
}
