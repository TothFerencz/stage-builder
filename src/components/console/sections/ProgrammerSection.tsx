"use client";

import { useState } from "react";
import type { LightProps, StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { Encoder, Key, Module, Oled } from "../parts";
import { clamp, parseSelection } from "../shared";

/** Section 2: command line keypad (`1 THRU 6 @ 75 ENTER`) and endless encoders. */
export default function ProgrammerSection({ fixtures, msg, say }: { fixtures: StageObject[]; msg: string; say: (m: string) => void }) {
  const [tokens, setTokens] = useState<string[]>([]);
  const objects = useStage((s) => s.objects);
  const selected = useStage((s) => s.selected);
  const { select, mapLights } = useStage.getState();
  const lights = objects.filter((o) => o.light && selected.includes(o.id));
  const first = lights[0]?.light;
  const ids = lights.map((l) => l.id);

  const enc = (key: string, fn: (l: LightProps) => Partial<LightProps>) => {
    if (!ids.length) return say("NO LIGHTS SELECTED");
    mapLights(ids, fn, `enc-${key}`);
  };

  const execute = (tk: string[]) => {
    const at = tk.indexOf("@");
    const selPart = at >= 0 ? tk.slice(0, at) : tk;
    let target = selected.filter((id) => fixtures.some((f) => f.id === id));
    if (selPart.length) {
      const idx = parseSelection(selPart, fixtures.length);
      if (!idx) return say("INVALID COMMAND");
      target = idx.map((i) => fixtures[i].id);
      select(target);
    }
    if (at >= 0) {
      const v = parseInt(tk[at + 1] ?? "");
      if (!Number.isFinite(v)) return say("MISSING VALUE");
      const k = clamp(v, 0, 100) / 100;
      mapLights(target, () => ({ intensity: k, on: k > 0 }));
      say(`${target.length} LIGHTS @ ${Math.round(k * 100)}%`);
    } else say(`${target.length} LIGHTS SELECTED`);
    setTokens([]);
  };

  const press = (k: string) => {
    if (/^\d$/.test(k)) {
      const last = tokens[tokens.length - 1];
      if (last && /^\d+$/.test(last)) setTokens([...tokens.slice(0, -1), (last + k).slice(0, 3)]);
      else setTokens([...tokens, k]);
      return;
    }
    switch (k) {
      case "CLR":
        if (tokens.length) setTokens([]);
        else {
          select([]);
          say("SELECTION CLEARED");
        }
        return;
      case "FULL":
        execute(tokens.includes("@") ? [...tokens.slice(0, tokens.indexOf("@") + 1), "100"] : [...tokens, "@", "100"]);
        return;
      case "OUT":
        execute(tokens.includes("@") ? [...tokens.slice(0, tokens.indexOf("@") + 1), "0"] : [...tokens, "@", "0"]);
        return;
      case "ENTER":
        execute(tokens);
        return;
      case "HIGH":
        mapLights(useStage.getState().selected, () => ({ intensity: 1, on: true, color: "#ffffff" }), "highlight");
        say("HIGHLIGHT");
        return;
      default:
        setTokens([...tokens, k]);
    }
  };

  const keys = ["7", "8", "9", "THRU", "CLR", "4", "5", "6", "+", "@", "1", "2", "3", "-", "FULL", "0", "OUT", "HIGH", "ENTER"];

  return (
    <Module title="Command line · encoders" style={{ width: 372 }} accent="#a78bfa">
      <Oled className="mb-2.5 h-[44px] px-2.5 py-1.5">
        <div className="truncate text-[13px]">
          <span className="text-violet-300">CMD ›</span> {tokens.join(" ")}
          <span className="animate-pulse text-cyan-300">▍</span>
        </div>
        <div className="truncate text-[10.5px] text-amber-200">{msg || `${selected.length} selected · ${fixtures.length} fixtures`}</div>
      </Oled>
      <div className="mb-2.5 grid grid-cols-4 gap-1.5">
        <Encoder
          label="DIMMER"
          color="#fbbf24"
          ring={first ? first.intensity : null}
          value={first ? `${Math.round(first.intensity * 100)}%` : "—"}
          onDelta={(d) => enc("dim", (l) => ({ intensity: clamp(l.intensity + d * 0.004, 0, 1), on: l.intensity + d * 0.004 > 0 }))}
        />
        <Encoder
          label="PAN"
          ring={first ? (first.pan + 180) / 360 : null}
          value={first ? `${Math.round(first.pan)}°` : "—"}
          onDelta={(d) => enc("pan", (l) => ({ pan: clamp(l.pan + d * 0.5, -180, 180) }))}
        />
        <Encoder
          label="TILT"
          ring={first ? (first.tilt + 80) / 160 : null}
          value={first ? `${Math.round(first.tilt)}°` : "—"}
          onDelta={(d) => enc("tilt", (l) => ({ tilt: clamp(l.tilt + d * 0.4, -80, 80) }))}
        />
        <Encoder
          label="ZOOM"
          color="#a78bfa"
          ring={first ? (first.beam - 2) / 58 : null}
          value={first ? `${Math.round(first.beam)}°` : "—"}
          onDelta={(d) => enc("zoom", (l) => ({ beam: clamp(l.beam + d * 0.15, 2, 60) }))}
        />
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {keys.map((k) => (
          <Key
            key={k}
            w={k === "ENTER" ? 130 : 63}
            h={33}
            className={k === "ENTER" ? "col-span-2" : undefined}
            led={k === "ENTER" ? "#4ade80" : k === "CLR" || k === "OUT" ? "#f87171" : /^\d$/.test(k) ? "#94a3b8" : "#a78bfa"}
            lit={k === "ENTER" && tokens.length > 0}
            onClick={() => press(k)}
          >
            {k === "HIGH" ? "Highlt" : k}
          </Key>
        ))}
      </div>
    </Module>
  );
}
