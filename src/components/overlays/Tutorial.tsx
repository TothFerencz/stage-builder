"use client";

import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { cx, Kbd } from "../ui";
import { useT } from "@/lib/i18n";

import { DONE_KEY } from "./tutorialSeen";

/** Has the user finished or skipped the tour already? */

function markSeen() {
  try {
    localStorage.setItem(DONE_KEY, "1");
  } catch {
    /* storage disabled */
  }
}

interface Step {
  /** `data-tour` value of the element to highlight; none = centered card. */
  target?: string;
  /** English text; translated when shown. */
  title: string;
  body: string;
  /** Keys shown under the text. */
  keys?: string[];
}

const STEPS: Step[] = [
  {
    title: "Welcome to Stage Builder",
    body: "A one-minute tour. Skip it any time – it is always in the settings menu (top right).",
  },
  {
    target: "modes",
    title: "Four steps",
    body: "Choose a stage, build it, set up lights, LED and sound, then play the show. Each step shows only the tools it needs. Back and Next are at the bottom.",
    keys: ["Tab"],
  },
  {
    target: "store",
    title: "Gear library",
    body: "In the Build step: drag decks, truss, lights, LED walls and speakers onto the stage, or click to drop them in the middle. Kits build a whole light row or PA together with its truss.",
    keys: ["A"],
  },
  {
    target: "viewport",
    title: "Nothing floats",
    body: "Lights, LED walls and line arrays hang from the nearest truss; everything else stands on the deck or the floor. Move a deck or a truss and the gear on it moves too.",
    keys: ["R", "Del", "⌘D"],
  },
  {
    target: "views",
    title: "Three views",
    body: "Front and top views for precise layout, 3D to see the whole rig.",
    keys: ["V"],
  },
  {
    target: "worklight",
    title: "Work light",
    body: "The stage stays lit while you build. Turn it off to see only the show lights.",
    keys: ["N"],
  },
  {
    target: "lock",
    title: "Lock the layout",
    body: "Done placing? Lock it so nothing moves by accident. Lights stay playable.",
    keys: ["L"],
  },
  {
    target: "side",
    title: "Step panel",
    body: "What to do in this step, and the settings: the selected item while building, lights, LED and sound later.",
  },
  {
    target: "showbar",
    title: "Play the show",
    body: "In the Show step the cue column on the left plays the cues: drag looks onto the pads, tap a pad to play, GO steps to the next one. Every pad is also a key.",
    keys: ["Space", "1 … 0", "B"],
  },
  {
    target: "help",
    title: "That's it",
    body: "All shortcuts and this tour are in the settings menu.",
    keys: ["?"],
  },
];

const CARD_W = 340;
const GAP = 12;

/** Visible box of a tour target, or null when it is missing or hidden. */
function targetRect(id?: string): DOMRect | null {
  if (!id) return null;
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return r;
  }
  return null;
}

/** Step-by-step coach marks over the editor. Esc skips, arrows / Enter navigate. */
export default function Tutorial({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  const close = useCallback(() => {
    markSeen();
    onClose();
  }, [onClose]);

  // follow the target while the layout settles / the window resizes
  useLayoutEffect(() => {
    let raf = 0;
    const measure = () => {
      const r = targetRect(step.target);
      setRect((prev) =>
        prev && r && prev.x === r.x && prev.y === r.y && prev.width === r.width && prev.height === r.height ? prev : r,
      );
      raf = requestAnimationFrame(measure);
    };
    measure();
    return () => cancelAnimationFrame(raf);
  }, [step.target]);

  // the tour owns the keyboard while it is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        if (last) close();
        else setI((v) => v + 1);
      } else if (e.key === "ArrowLeft") setI((v) => Math.max(0, v - 1));
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [close, last]);

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(CARD_W, vw - 24);
  let style: React.CSSProperties;
  if (rect) {
    const below = rect.bottom + GAP + 200 < vh || rect.top < 220;
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - w / 2), vw - w - 12);
    // big targets (the stage view): put the card inside, near the top
    if (rect.height > vh * 0.5) style = { left, top: Math.max(12, rect.top + 64), width: w };
    else style = below ? { left, top: rect.bottom + GAP, width: w } : { left, bottom: vh - rect.top + GAP, width: w };
  } else {
    style = { left: (vw - w) / 2, top: Math.max(12, vh / 2 - 120), width: w };
  }

  const pad = 6;
  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={t("Tour")}>
      {rect ? (
        <div
          className="pointer-events-none absolute rounded-xl border-2 border-brand-400 transition-all duration-300"
          style={{
            left: rect.left - pad,
            top: rect.top - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.62)",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/65" />
      )}
      {/* clicks outside the card do nothing (the tour is skipped explicitly) */}
      <div className="absolute inset-0" />
      <div className="sb-pop absolute rounded-2xl border border-white/10 bg-[#111112] p-4 shadow-2xl shadow-black" style={style}>
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand-300">
            {t("Step {i} / {n}", { i: i + 1, n: STEPS.length })}
          </span>
          <button type="button" onClick={close} title={`${t("Skip the tour")} (Esc)`} className="rounded-md p-1 text-zinc-500 hover:bg-white/5 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <h2 className="text-[15px] font-semibold text-white">{t(step.title)}</h2>
        <p className="mt-1.5 text-[13px] leading-5 text-zinc-400">{t(step.body)}</p>
        {step.keys && (
          <div className="mt-2 flex flex-wrap gap-1">
            {step.keys.map((k) => (
              <Kbd key={k}>{k}</Kbd>
            ))}
          </div>
        )}
        <div className="mt-4 flex items-center gap-2">
          <div className="flex flex-1 gap-1">
            {STEPS.map((_, k) => (
              <span key={k} className={cx("h-1 flex-1 rounded-full", k <= i ? "bg-brand-400" : "bg-white/10")} />
            ))}
          </div>
          {i === 0 ? (
            <button type="button" onClick={close} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white">
              {t("Skip")}
            </button>
          ) : (
            <button type="button" onClick={() => setI(i - 1)} className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" />
              {t("Back")}
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? close() : setI(i + 1))}
            className="flex items-center gap-1 rounded-lg bg-brand-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-brand-300"
          >
            {t(last ? "Done" : i === 0 ? "Start tour" : "Next")}
            {!last && <ArrowRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
