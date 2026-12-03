"use client";

import { useEffect, useRef } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import { recallCue } from "@/lib/cues";
import { engine } from "@/lib/engine";
import type { ViewMode } from "@/lib/types";
import { saveProjectLocal, useStage } from "@/store/useStage";
import { keyCapture } from "@/components/panels/CuePanel";

const VIEWS: ViewMode[] = ["front", "top", "3d"];

export interface ShortcutActions {
  notify: (msg: string) => void;
  /** Escape: close every overlay. */
  closeOverlays: () => void;
  toggleHelp: () => void;
  toggleStore: () => void;
}

/** Global keyboard shortcuts of the editor. Keys assigned to cues take precedence. */
export function useShortcuts(actions: ShortcutActions) {
  const ref = useRef(actions);
  useEffect(() => {
    ref.current = actions;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (keyCapture.active) return;
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") {
        if ((t as HTMLInputElement).type !== "range") return;
      }
      const a = ref.current;
      const s = useStage.getState();
      const mod = e.metaKey || e.ctrlKey;

      if (!mod && !e.altKey) {
        const cue = s.cues.find((c) => c.key === e.code);
        if (cue) {
          e.preventDefault();
          if (!e.repeat) recallCue(cue);
          return;
        }
      }

      const k = e.key.toLowerCase();
      if (mod) {
        if (k === "z") {
          e.preventDefault();
          if (e.shiftKey) s.redo();
          else s.undo();
        } else if (k === "y") {
          e.preventDefault();
          s.redo();
        } else if (k === "d") {
          e.preventDefault();
          s.duplicateSelected();
        } else if (k === "a") {
          e.preventDefault();
          s.selectAll();
        } else if (k === "s") {
          e.preventDefault();
          saveProjectLocal(s.toProject());
          a.notify(`Saved: “${s.projectName}”`);
        }
        return;
      }

      switch (k) {
        case "delete":
        case "backspace":
          e.preventDefault();
          s.deleteSelected();
          return;
        case "escape":
          s.select([]);
          a.closeOverlays();
          return;
        case "tab":
          e.preventDefault();
          s.setView(VIEWS[(VIEWS.indexOf(s.view) + (e.shiftKey ? 2 : 1)) % 3]);
          return;
        case "?":
          a.toggleHelp();
          return;
        case "a":
          a.toggleStore();
          return;
        case "p":
          s.setConsoleMode(!s.consoleMode);
          return;
        case "f":
          rendererRef.current?.fitAll();
          return;
        case "b":
          s.setFx({ blackout: !s.fx.blackout });
          return;
        case "s":
          s.setFx({ strobe: !s.fx.strobe });
          return;
        case "c":
          s.setFx({ chase: !s.fx.chase });
          return;
        case "t":
          if (e.repeat) return;
          if (e.shiftKey) {
            s.setBeatFollow(!s.beatFollow);
            a.notify(s.beatFollow ? "Follow mode off – free-running tempo" : "Follow mode on – the lights move when you tap");
          } else engine.tap();
          return;
        case "r":
          if (s.selected.length) {
            const key = s.view === "top" ? "yaw" : "rot";
            const sel = new Set(s.selected);
            s.record();
            s.patchMany(
              Object.fromEntries(
                s.objects.filter((o) => sel.has(o.id)).map((o) => [o.id, { [key]: ((o[key] + (e.shiftKey ? -15 : 15) + 540) % 360) - 180 }]),
              ),
            );
          } else s.setFx({ rainbow: !s.fx.rainbow });
          return;
      }

      if (k.startsWith("arrow") && s.selected.length) {
        e.preventDefault();
        const step = e.shiftKey ? 1 : 0.05;
        const dx = k === "arrowleft" ? -step : k === "arrowright" ? step : 0;
        const dv = k === "arrowup" ? -step : k === "arrowdown" ? step : 0;
        const sel = new Set(s.selected);
        s.record("nudge");
        s.patchMany(
          Object.fromEntries(
            s.objects
              .filter((o) => sel.has(o.id))
              .map((o) => [o.id, s.view === "front" ? { x: +(o.x + dx).toFixed(3), z: +(o.z - dv).toFixed(3) } : { x: +(o.x + dx).toFixed(3), y: +(o.y + dv).toFixed(3) }]),
          ),
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
