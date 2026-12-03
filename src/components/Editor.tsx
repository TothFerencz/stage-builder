"use client";

import { Cable, Clapperboard, Flame, PanelRight, SlidersHorizontal, Sparkles, Store, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import { useShortcuts } from "@/hooks/useShortcuts";
import { engine } from "@/lib/engine";
import { monitor } from "@/lib/monitor";
import { PRESETS } from "@/lib/presets";
import { resolvePreset } from "@/lib/presets/overrides";
import { sfxAudio } from "@/lib/sfxAudio";
import { startAutosave, useStage } from "@/store/useStage";
import Console from "./console/Console";
import CueBar from "./CueBar";
import ErrorBoundary from "./ErrorBoundary";
import Header from "./header/Header";
import HelpModal from "./overlays/HelpModal";
import PresetGallery from "./overlays/PresetGallery";
import CuePanel from "./panels/CuePanel";
import DmxPanel from "./panels/DmxPanel";
import Inspector from "./panels/Inspector";
import LightDesk from "./panels/LightDesk";
import SfxPanel from "./panels/SfxPanel";
import ShowPanel from "./panels/ShowPanel";
import StoreDrawer from "./store/StoreDrawer";
import TooltipLayer from "./TooltipLayer";
import { cx, Kbd } from "./ui";
import Viewport from "./viewport/Viewport";

type Tab = "props" | "desk" | "show" | "sfx" | "cues" | "dmx";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "props", label: "Item", icon: <SlidersHorizontal /> },
  { id: "desk", label: "Desk", icon: <Sun /> },
  { id: "show", label: "Show", icon: <Sparkles /> },
  { id: "sfx", label: "SFX", icon: <Flame /> },
  { id: "cues", label: "Cues", icon: <Clapperboard /> },
  { id: "dmx", label: "DMX", icon: <Cable /> },
];

/** Panel tabs and their content: the side column and the mobile drawer. */
function SidePanels({ tab, setTab, selectedCount }: { tab: Tab; setTab: (t: Tab) => void; selectedCount: number }) {
  return (
    <>
      <nav className="grid shrink-0 grid-cols-6 gap-0.5 border-b border-white/[0.06] p-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cx(
              "relative flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10.5px] font-medium transition-all [&>svg]:h-4 [&>svg]:w-4",
              tab === t.id ? "bg-white/[0.08] text-white" : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200",
            )}
          >
            {t.icon}
            {t.label}
            {t.id === "props" && selectedCount > 0 && (
              <span className="absolute right-1.5 top-1 rounded-full bg-cyan-400 px-1 text-[9px] font-bold leading-[14px] text-zinc-950">{selectedCount}</span>
            )}
            {tab === t.id && <span className="absolute -bottom-1.5 h-0.5 w-6 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />}
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ErrorBoundary label="Panel" compact>
          {tab === "props" && <Inspector />}
          {tab === "show" && <ShowPanel />}
          {tab === "desk" && <LightDesk />}
          {tab === "sfx" && <SfxPanel />}
          {tab === "cues" && <CuePanel />}
          {tab === "dmx" && <DmxPanel />}
        </ErrorBoundary>
      </div>
    </>
  );
}

export default function Editor() {
  const [tab, setTab] = useState<Tab>(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    return TABS.some((x) => x.id === t) ? (t as Tab) : "props";
  });
  const [toast, setToast] = useState<string | null>(null);
  // /app?preset=<id> (landing page venue links) opens that venue directly, skipping the gallery
  const [linked] = useState(() => {
    const id = new URLSearchParams(window.location.search).get("preset");
    return id ? PRESETS.find((p) => p.id === id) : undefined;
  });
  const [presets, setPresets] = useState(() => !startAutosave() && !linked);
  const [help, setHelp] = useState(false);
  // below the lg breakpoint the side panel is a slide-in drawer instead of a column
  const [panelOpen, setPanelOpen] = useState(false);
  const [store, setStore] = useState(() => new URLSearchParams(window.location.search).get("store") === "1");
  const selectedCount = useStage((s) => s.selected.length);
  const consoleMode = useStage((s) => s.consoleMode);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 2600);
  };

  useShortcuts({
    notify,
    closeOverlays: () => {
      setPresets(false);
      setHelp(false);
      setStore(false);
      setPanelOpen(false);
    },
    toggleHelp: () => setHelp((v) => !v),
    toggleStore: () => setStore((v) => !v),
  });

  useEffect(() => {
    if (linked) {
      engine.particles.clear();
      useStage.getState().loadProject(resolvePreset(linked));
      // optional view / console deep link (?view=3d&console=1)
      const q = new URLSearchParams(window.location.search);
      const view = q.get("view");
      if (view === "front" || view === "top" || view === "3d") useStage.getState().setView(view);
      if (q.get("console") === "1") useStage.getState().setConsoleMode(true);
      const show = q.get("show");
      if (show) setTimeout(() => engine.startShow(show), 200);
      window.history.replaceState(null, "", window.location.pathname);
    } else if (presets && !useStage.getState().objects.length) {
      // first launch: festival preset behind the gallery
      const p = resolvePreset(PRESETS[0]);
      useStage.setState({
        objects: p.objects,
        cues: p.cues ?? [],
        cueList: p.cueList ?? null,
        cuePos: -1,
        fx: p.fx,
        bpm: p.bpm ?? 120,
        projectName: p.name,
        presetId: PRESETS[0].id,
        past: [],
      });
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

  return (
    <div className="flex h-dvh flex-col gap-1.5 overflow-hidden bg-[#030305] p-1.5 text-zinc-200 sm:gap-2 sm:p-2">
      <Header notify={notify} openPresets={() => setPresets(true)} openHelp={() => setHelp(true)} storeOpen={store} toggleStore={() => setStore((v) => !v)} />
      <div className="flex min-h-0 flex-1 gap-2">
        <main className="relative flex min-w-0 flex-1 flex-col gap-1.5 sm:gap-2">
          <div className="flex min-h-0 flex-1 gap-1.5 sm:gap-2">
            <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-2xl border border-white/[0.06] bg-[#07070b]">
              <Viewport />
              <StoreDrawer open={store && !consoleMode} onClose={() => setStore(false)} />
              {!store && !consoleMode && (
                <button
                  type="button"
                  onClick={() => setStore(true)}
                  title="Open the store (A)"
                  className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-xl border border-white/10 bg-black/60 py-1.5 pl-2 pr-2.5 text-xs font-semibold text-zinc-100 shadow-lg shadow-black/50 backdrop-blur transition-all hover:border-cyan-400/50 hover:text-white"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-500 to-cyan-400">
                    <Store className="h-3.5 w-3.5 text-white" />
                  </span>
                  <span className="hidden sm:inline">Store</span>
                  <span className="hidden sm:inline-flex">
                    <Kbd>A</Kbd>
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPanelOpen(true)}
                title="Open the side panel"
                className="absolute right-3 top-12 z-10 flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/60 px-2.5 py-1.5 text-xs font-semibold text-zinc-100 shadow-lg shadow-black/50 backdrop-blur hover:border-cyan-400/50 lg:hidden"
              >
                <PanelRight className="h-4 w-4" />
                <span className="hidden sm:inline">Panels</span>
                {selectedCount > 0 && <span className="rounded-full bg-cyan-400 px-1.5 text-[10px] font-bold leading-4 text-zinc-950">{selectedCount}</span>}
              </button>
              {toast && (
                <div className="pointer-events-none absolute left-1/2 top-4 z-30 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 text-center rounded-xl border border-white/10 bg-zinc-900/90 px-4 py-2 text-sm text-zinc-100 shadow-2xl backdrop-blur">
                  {toast}
                </div>
              )}
            </div>
            {!consoleMode && (
              <CueBar
                onOpenCues={() => {
                  setTab("cues");
                  setPanelOpen(true);
                }}
              />
            )}
          </div>
          {consoleMode && (
            <div className="shrink-0 overflow-hidden rounded-2xl border border-white/[0.06] bg-black p-2">
              <ErrorBoundary label="Lighting console" compact>
                <Console />
              </ErrorBoundary>
            </div>
          )}
        </main>
        {panelOpen && <div className="sb-backdrop fixed inset-0 z-40 lg:hidden" onMouseDown={() => setPanelOpen(false)} />}
        <aside
          className={cx(
            "flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-[#09090f]",
            // drawer below lg, fixed column from lg up
            "fixed inset-y-1.5 right-1.5 z-50 w-[min(330px,calc(100vw-0.75rem))] shadow-2xl shadow-black lg:static lg:z-auto lg:w-[330px] lg:shrink-0 lg:shadow-none",
            consoleMode ? (panelOpen ? "flex lg:hidden" : "hidden") : panelOpen ? "flex" : "hidden lg:flex",
          )}
        >
          <SidePanels tab={tab} setTab={setTab} selectedCount={selectedCount} />
        </aside>
      </div>
      {presets && <PresetGallery onClose={() => setPresets(false)} notify={notify} />}
      {help && <HelpModal onClose={() => setHelp(false)} />}
      <TooltipLayer />
    </div>
  );
}
