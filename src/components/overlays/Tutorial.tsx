"use client";

import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { cx, Kbd } from "../ui";
import { FEATURES } from "@/lib/features";

const DONE_KEY = "stage-builder:tutorial-done";

/** Has the user finished or skipped the tour already? */
export function tutorialSeen(): boolean {
  try {
    return localStorage.getItem(DONE_KEY) === "1";
  } catch {
    return true;
  }
}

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
  title: string;
  body: ReactNode;
}

const STEPS: Step[] = [
  {
    title: "Welcome to Stage Builder",
    body: (
      <>
        A one-minute tour of the studio. Skip it any time – you can start it again from the <b className="text-zinc-200">Tour</b> button in the header.
      </>
    ),
  },
  {
    target: "presets",
    title: "Start from a stage",
    body: "Festival main stages, clubs, theatres, TV studios and more – each with a complete rig, effects and cues. Fixture presets (movements, chases, colors) are on the Presets tab of the side panel.",
  },
  {
    target: "store",
    title: "Add gear from the store",
    body: (
      <>
        Drag stage decks, truss, speakers, LED walls, arches, lasers, effect machines and festival decor onto the stage. Shortcut: <Kbd>A</Kbd>
      </>
    ),
  },
  {
    target: "views",
    title: "Three views",
    body: (
      <>
        Front and top views for precise layout, 3D to see the show. Switch with <Kbd>Tab</Kbd>.
      </>
    ),
  },
  {
    target: "viewport",
    title: "Edit right on the stage",
    body: (
      <>
        Click to select, drag to move, use the handles to rotate, resize and aim lights. Arrows nudge, <Kbd>⌘D</Kbd> duplicates, <Kbd>Del</Kbd> deletes.
      </>
    ),
  },
  {
    target: "worklight",
    title: "Work light",
    body: (
      <>
        Too dark to build? The work light lights up the whole stage in every view, show lights keep running on top. Toggle it any time with <Kbd>N</Kbd>.
      </>
    ),
  },
  {
    target: "lock",
    title: "Lock the layout",
    body: (
      <>
        Done placing? Lock it with <Kbd>L</Kbd> so nothing moves by accident. Single items can be locked on the Item tab. Lights stay playable.
      </>
    ),
  },
  {
    target: "walk",
    title: "Stand where it happens",
    body: (
      <>
        In 3D, jump onto the stage, into the crowd or behind the FOH desk (<Kbd>V</Kbd> cycles) and drag to look around. At FOH you play the show on the console:
        faders, flash buttons, cue keys, GO and blackout.
      </>
    ),
  },
  {
    target: "side",
    title: "Panels",
    body: (
      <>
        Item settings, lighting desk, shows, SFX, cues and DMX. Collapse the panel with <Kbd>]</Kbd>, and fold any section by clicking its title.
      </>
    ),
  },
  {
    target: "cues",
    title: "Cues on your keyboard",
    body: (
      <>
        Every look sits on a key – press <Kbd>1</Kbd> <Kbd>2</Kbd> <Kbd>3</Kbd>… Tap the tempo with <Kbd>T</Kbd>. Fold this rail with <Kbd>[</Kbd>.
      </>
    ),
  },
  {
    target: "console",
    title: "Console mode",
    body: (
      <>
        A full lighting desk with faders, executors and a programmer. Toggle with <Kbd>P</Kbd>.
      </>
    ),
  },
  {
    target: "tour",
    title: "That's it",
    body: (
      <>
        Press <Kbd>?</Kbd> for all shortcuts. This tour is always one click away here.
      </>
    ),
  },
].filter((st) => st.target !== "walk" || FEATURES.viewpoints || FEATURES.walk);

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
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Tour">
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
            Step {i + 1} / {STEPS.length}
          </span>
          <button type="button" onClick={close} title="Skip the tour (Esc)" className="rounded-md p-1 text-zinc-500 hover:bg-white/5 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <h2 className="text-[15px] font-semibold text-white">{step.title}</h2>
        <p className="mt-1.5 text-[13px] leading-5 text-zinc-400">{step.body}</p>
        <div className="mt-4 flex items-center gap-2">
          <div className="flex flex-1 gap-1">
            {STEPS.map((_, k) => (
              <span key={k} className={cx("h-1 flex-1 rounded-full", k <= i ? "bg-brand-400" : "bg-white/10")} />
            ))}
          </div>
          {i === 0 ? (
            <button type="button" onClick={close} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white">
              Skip
            </button>
          ) : (
            <button type="button" onClick={() => setI(i - 1)} className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? close() : setI(i + 1))}
            className="flex items-center gap-1 rounded-lg bg-brand-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-brand-300"
          >
            {last ? "Done" : i === 0 ? "Start tour" : "Next"}
            {!last && <ArrowRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
