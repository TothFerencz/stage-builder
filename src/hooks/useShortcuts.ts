"use client";

import { useEffect, useRef } from "react";
import { rendererRef } from "@/canvas/rendererRef";
import { recallCue } from "@/lib/cues";
import { engine } from "@/lib/engine";
import type { ViewMode } from "@/lib/types";
import { canMove, saveProjectLocal, useStage } from "@/store/useStage";
import { keyCapture } from "@/components/panels/CuePanel";
import { FEATURES } from "@/lib/features";

const VIEWS: ViewMode[] = ["front", "top", "3d", "plan"];

export interface ShortcutActions {
  notify: (msg: string) => void;
  /** Escape: close every overlay. */
  closeOverlays: () => void;
  toggleHelp: () => void;
  toggleStore: () => void;
  toggleSidePanel: () => void;
  toggleCueBar: () => void;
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
        const cue = s.cues.find((c) => c.key === `${e.shiftKey ? "Shift+" : ""}${e.code}`);
        if (cue) {
          e.preventDefault();
          if (!e.repeat) recallCue(cue);
          return;
        }
      }

      if (!mod && !e.altKey && e.shiftKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("stage-builder:console-desk", { detail: "led" }));
        s.setConsoleMode(true);
        return;
      }

      const k = e.key.toLowerCase();
      // walk mode owns the movement keys (handled by the 3D view)
      if (s.walk && !mod && ["w", "a", "s", "d", " ", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) return;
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
          if (s.walk && !document.pointerLockElement) {
            s.setWalk(false);
            return;
          }
          s.select([]);
          a.closeOverlays();
          return;
        case "tab":
          e.preventDefault();
          s.setView(VIEWS[(VIEWS.indexOf(s.view) + (e.shiftKey ? VIEWS.length - 1 : 1)) % VIEWS.length]);
          return;
        case "?":
          a.toggleHelp();
          return;
        case "a":
          a.toggleStore();
          return;
        case "v": {
          if (!FEATURES.viewpoints) {
            if (FEATURES.walk) s.setWalk(!s.walk);
            return;
          }
          // V cycles the 3D viewpoints: free → stage → crowd → FOH
          const spots = ["orbit", "stage", "crowd", "foh"] as const;
          const next = s.view === "3d" ? spots[(spots.indexOf(s.camSpot) + 1) % spots.length] : s.camSpot;
          s.setCamSpot(next);
          if (s.view !== "3d") s.setView("3d");
          return;
        }
        case "n":
          s.setWorkLight(!s.workLight);
          a.notify(s.workLight ? "Work light off – show lights only" : "Work light on");
          return;
        case "l":
          s.setLayoutLocked(!s.layoutLocked);
          a.notify(s.layoutLocked ? "Layout unlocked" : "Layout locked – nothing can be moved");
          return;
        case "]":
          a.toggleSidePanel();
          return;
        case "[":
          a.toggleCueBar();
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
            // front view rolls the object, top and 3D views turn it around the vertical axis
            const key = s.view === "front" ? "rot" : "yaw";
            const sel = new Set(s.selected.filter((id) => canMove(s.objects.find((o) => o.id === id))));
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
        const sel = new Set(s.selected.filter((id) => canMove(s.objects.find((o) => o.id === id))));
        if (!sel.size) return;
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
