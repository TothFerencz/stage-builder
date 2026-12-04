"use client";

import { SlidersVertical, Tv } from "lucide-react";
import { useEffect, useState } from "react";
import ErrorBoundary from "../ErrorBoundary";
import { cx } from "../ui";
import Console from "./Console";
import LedConsole from "./LedConsole";

type Desk = "light" | "led";
const KEY = "stage-builder:desk";

/** Console mode: switch between the lighting console and the LED / video console. */
export default function ConsoleDock() {
  const [desk, setDesk] = useState<Desk>(() => {
    try {
      return localStorage.getItem(KEY) === "led" ? "led" : "light";
    } catch {
      return "light";
    }
  });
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
  const tabs: { id: Desk; label: string; icon: React.ReactNode }[] = [
    { id: "light", label: "Lighting console", icon: <SlidersVertical /> },
    { id: "led", label: "LED / video console", icon: <Tv /> },
  ];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => pick(t.id)}
            className={cx(
              "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors [&>svg]:h-3.5 [&>svg]:w-3.5",
              desk === t.id ? "bg-white/[0.1] text-white" : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-200",
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>
      <ErrorBoundary label={desk === "light" ? "Lighting console" : "LED console"} compact>
        {desk === "light" ? <Console /> : <LedConsole />}
      </ErrorBoundary>
    </div>
  );
}
