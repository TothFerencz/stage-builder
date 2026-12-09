"use client";

import { useEffect, useRef } from "react";
import { rendererRef } from "@/canvas3d/rendererRef";
import { cueFlash, cueGo, keyLabel, recordCue } from "@/lib/cues";
import { HOLD_MS } from "@/lib/hold";
import { engine } from "@/lib/engine";
import { tr } from "@/lib/i18n";
import type { WorkMode } from "@/lib/shortcuts";
import type { ViewMode } from "@/lib/types";
import { canMove, markClean, saveProjectLocal, useStage } from "@/store/useStage";
import { keyCapture } from "@/components/panels/CuePanel";

const VIEWS: ViewMode[] = ["front", "top", "3d"];

export interface ShortcutActions {
  notify: (msg: string) => void;
  /** Current work mode. */
  mode: WorkMode;
  /** Tab / Shift+Tab: next or previous step. */
  nextStep: (dir: 1 | -1) => void;
  /** Escape: close every overlay. */
  closeOverlays: () => void;
  toggleHelp: () => void;
  toggleLibrary: () => void;
}

/**
 * Global keyboard shortcuts (listed in lib/shortcuts.ts). A few keys work everywhere, the rest
 * belong to the current work mode, so a key never does two unrelated things. Keys assigned to
 * cues take precedence everywhere.
 */
export function useShortcuts(actions: ShortcutActions) {
  const ref = useRef(actions);
  useEffect(() => {
    ref.current = actions;
  });

  useEffect(() => {
    /** Keys currently held down that act differently on a long hold (see lib/hold.ts). */
    const downs = new Map<string, { at: number; release: () => void }>();
    const onKey = (e: KeyboardEvent) => {
      if (keyCapture.active) return;
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable) {
        if ((t as HTMLInputElement).type !== "range") return;
      }
      const a = ref.current;
      const s = useStage.getState();
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();

      // cue keys first (every mode)
      if (!mod && !e.altKey) {
        const cue = s.cues.find((c) => c.key === `${e.shiftKey ? "Shift+" : ""}${e.code}`);
        if (cue) {
          e.preventDefault();
          if (e.repeat || downs.has(e.code)) return;
          const release = cueFlash(cue);
          downs.set(e.code, { at: performance.now(), release });
          return;
        }
      }

      // walk mode owns the movement keys (handled by the 3D view)
      if (s.walk && !mod && ["w", "a", "s", "d", " ", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) return;

      // ---- everywhere
      if (mod) {
        if (k === "z") {
          e.preventDefault();
          if (e.shiftKey) s.redo();
          else s.undo();
        } else if (k === "y") {
          e.preventDefault();
          s.redo();
        } else if (k === "s") {
          e.preventDefault();
          saveProjectLocal(s.toProject());
          markClean();
          a.notify(tr("Saved: “{name}”", { name: s.projectName }));
        } else if (a.mode === "build" && k === "d") {
          e.preventDefault();
          s.duplicateSelected();
        } else if (a.mode !== "cables" && k === "a") {
          e.preventDefault();
          s.selectAll();
        }
        return;
      }
      if (e.altKey) return;

      switch (k) {
        case "escape":
          if (s.walk && !document.pointerLockElement) {
            s.setWalk(false);
            return;
          }
          s.select([]);
          a.closeOverlays();
          return;
        case "tab": {
          e.preventDefault();
          a.nextStep(e.shiftKey ? -1 : 1);
          return;
        }
        case "?":
          a.toggleHelp();
          return;
        case "v":
          if (a.mode === "cables" || s.walk) return;
          s.setView(VIEWS[(VIEWS.indexOf(s.view) + 1) % VIEWS.length]);
          return;
        case "f":
          rendererRef.current?.fitAll();
          return;
        case "n":
          s.setWorkLight(!s.workLight);
          a.notify(tr(s.workLight ? "Work light off – show lights only" : "Work light on"));
          return;
      }

      // ---- Build
      if (a.mode === "build") {
        switch (k) {
          case "a":
            a.toggleLibrary();
            return;
          case "delete":
          case "backspace":
            e.preventDefault();
            s.deleteSelected();
            return;
          case "l":
            if (e.shiftKey) {
              // ⇧L: lock / unlock just the selected items
              if (!s.selected.length) return;
              const all = s.objects.filter((o) => s.selected.includes(o.id)).every((o) => o.locked);
              s.lockSelected(!all);
              a.notify(tr(all ? "Selection unlocked" : "Selection locked in place"));
              return;
            }
            s.setLayoutLocked(!s.layoutLocked);
            a.notify(tr(s.layoutLocked ? "Layout unlocked" : "Layout locked – nothing can be moved"));
            return;
          case "r": {
            if (!s.selected.length) return;
            // front view rolls the object, top and 3D views turn it around the vertical axis
            const key = s.view === "front" ? "rot" : "yaw";
            const sel = new Set(s.selected.filter((id) => canMove(s.objects.find((o) => o.id === id))));
            s.record();
            s.patchMany(
              Object.fromEntries(
                s.objects.filter((o) => sel.has(o.id)).map((o) => [o.id, { [key]: ((o[key] + (e.shiftKey ? -15 : 15) + 540) % 360) - 180 }]),
              ),
            );
            return;
          }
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
                .map((o) => [o.id, s.view === "front" ? { x: +(o.x + dx).toFixed(3), z: +Math.max(0, o.z - dv).toFixed(3) } : { x: +(o.x + dx).toFixed(3), y: +(o.y + dv).toFixed(3) }]),
            ),
          );
        }
        return;
      }

      // ---- Light show
      if (a.mode === "show") {
        switch (k) {
          case " ":
            e.preventDefault();
            if (e.repeat) return;
            if (!cueGo(e.shiftKey ? -1 : 1)) a.notify(tr("No cues yet: drop a look on a key above the stage"));
            return;
          case "b":
          case "s":
          case "c": {
            if (e.repeat || downs.has(e.code)) return;
            const f = ({ b: "blackout", s: "strobe", c: "chase" } as const)[k];
            const was = s.fx[f];
            s.setFx({ [f]: !was });
            // held: momentary, back to how it was on release
            downs.set(e.code, { at: performance.now(), release: () => useStage.getState().setFx({ [f]: was }) });
            return;
          }
          case "p":
            s.setConsoleMode(!s.consoleMode);
            return;
          case "r": {
            if (e.repeat) return;
            const c = recordCue();
            if (c) a.notify(tr("Recorded on key {k} · rename or delete it on the Looks tab", { k: keyLabel(c.key) }));
            return;
          }
          case "t":
            if (e.repeat) return;
            if (e.shiftKey) {
              s.setBeatFollow(!s.beatFollow);
              a.notify(tr(s.beatFollow ? "Follow mode off – free-running tempo" : "Follow mode on – the lights move when you tap"));
            } else engine.tap();
            return;
        }
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const d = downs.get(e.code);
      if (!d) return;
      downs.delete(e.code);
      if (performance.now() - d.at >= HOLD_MS) d.release();
    };
    // a key let go while the window was in the background counts as released
    const onBlur = () => {
      for (const code of [...downs.keys()]) onUp(new KeyboardEvent("keyup", { code }));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
