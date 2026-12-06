"use client";

import { SlidersVertical, Tv, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useStage } from "@/store/useStage";
import ErrorBoundary from "../ErrorBoundary";
import { cx } from "../ui";
import LedConsole from "./LedConsole";
import LightConsole from "./LightConsole";

type DeskId = "light" | "led";
const KEY = "stage-builder:desk";

/**
 * The consoles under the stage (P): the lighting console and the LED / video console, one at a
 * time, about a quarter of the window high so the stage stays in view.
 */
export default function Desk() {
  const [desk, setDeskState] = useState<DeskId>(() => {
    try {
      return localStorage.getItem(KEY) === "led" ? "led" : "light";
    } catch {
      return "light";
    }
  });
  const setDesk = (d: DeskId) => {
    setDeskState(d);
    try {
      localStorage.setItem(KEY, d);
    } catch {
      /* storage disabled */
    }
  };
  const [msg, setMsg] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = (m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(""), 2500);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  const tabs: { id: DeskId; label: string; icon: React.ReactNode }[] = [
    { id: "light", label: "Lighting console", icon: <SlidersVertical /> },
    { id: "led", label: "LED / video console", icon: <Tv /> },
  ];
  return (
    <div
      className="flex shrink-0 flex-col gap-1.5 rounded-2xl border border-white/[0.07] bg-[#111215] p-2 pt-1.5"
      style={{ contain: "layout paint" }}
    >
      <div className="flex items-center gap-1">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setDesk(x.id)}
            className={cx(
              "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold [&>svg]:h-3.5 [&>svg]:w-3.5",
              desk === x.id ? "bg-white/[0.1] text-white" : "text-zinc-500 hover:text-zinc-200",
            )}
          >
            {x.icon}
            {x.label}
          </button>
        ))}
        <span className="ml-2 truncate text-[11px] text-emerald-300">{msg}</span>
        <div className="flex-1" />
        <button type="button" onClick={() => useStage.getState().setConsoleMode(false)} title="Close the console (P)" className="rounded-md p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="h-[236px] overflow-x-auto overflow-y-hidden">
        <ErrorBoundary label="Console" compact>
          {desk === "light" ? <LightConsole say={say} /> : <LedConsole say={say} />}
        </ErrorBoundary>
      </div>
    </div>
  );
}
