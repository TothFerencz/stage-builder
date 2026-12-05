"use client";

import { Circle, Headphones, SlidersVertical, Tv, X } from "lucide-react";
import { keyLabel, recordCue } from "@/lib/cues";
import { useStage } from "@/store/useStage";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import SoundConsole from "./SoundConsole";
import ErrorBoundary from "../ErrorBoundary";
import { cx } from "../ui";
import Console from "./Console";
import LedConsole from "./LedConsole";

type Desk = "light" | "led" | "sound";

const KEY = "stage-builder:desk";

/** Console mode: the lighting console, the LED / video console and the sound desk. */
export default function ConsoleDock() {
  const t = useT();
  const [stored, setDesk] = useState<Desk>(() => {
    try {
      const d = localStorage.getItem(KEY);
      return d === "led" || d === "sound" ? d : "light";
    } catch {
      return "light";
    }
  });
  const allowed = ["light", "led", "sound"] as const;
  const desk = allowed.includes(stored) ? stored : allowed[0];
  const pick = (d: Desk) => {
    setDesk(d);
    try {
      localStorage.setItem(KEY, d);
    } catch {
      /* storage disabled */
    }
  };
  useEffect(() => {
    const onDesk = (e: Event) => pick((e as CustomEvent<Desk>).detail);
    window.addEventListener("stage-builder:console-desk", onDesk);
    return () => window.removeEventListener("stage-builder:console-desk", onDesk);
  }, []);
  const [msg, setMsg] = useState<string | null>(null);
  // every desk can store what it shows right now as a new cue (lights, LED, effects)
  const rec = () => {
    const c = recordCue();
    if (!c) return;
    setMsg(c.key ? `${c.name} stored on key ${keyLabel(c.key)}` : `${c.name} stored in the cue library`);
    window.setTimeout(() => setMsg(null), 2500);
  };
  const tabs: { id: Desk; label: string; icon: React.ReactNode }[] = [
    { id: "light" as const, label: "Lighting console", icon: <SlidersVertical /> },
    { id: "led" as const, label: "LED / video console", icon: <Tv /> },
    { id: "sound" as const, label: "Sound desk", icon: <Headphones /> },
  ].filter((x) => allowed.includes(x.id));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => pick(x.id)}
            className={cx(
              "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors [&>svg]:h-3.5 [&>svg]:w-3.5",
              desk === x.id ? "bg-white/[0.1] text-white" : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200",
            )}
          >
            {x.icon}
            {t(x.label)}
          </button>
        ))}
        <div className="flex-1" />
        {msg && <span className="text-[11.5px] text-emerald-300">{msg}</span>}
        <button
          type="button"
          onClick={rec}
          title="Store the current look (lights, LED, effects) as a new cue (R)"
          className="flex items-center gap-1.5 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/25"
        >
          <Circle className="h-3 w-3" fill="currentColor" />
          {t("New cue")}
        </button>
        <button
          type="button"
          onClick={() => useStage.getState().setConsoleMode(false)}
          title={`${t("Close the console")} (P)`}
          className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-zinc-400 hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
          {t("Close")}
        </button>
      </div>
      <ErrorBoundary label={desk === "light" ? "Lighting console" : desk === "led" ? "LED console" : "Sound desk"} compact>
        {desk === "light" ? <Console /> : desk === "led" ? <LedConsole /> : <SoundConsole />}
      </ErrorBoundary>
    </div>
  );
}
