"use client";

import { tr } from "@/lib/i18n";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const DELAY = 280;
const GAP = 8;
const MARGIN = 8;

interface Tip {
  text: string;
  x: number;
  top: number;
  bottom: number;
}

/**
 * Replaces the slow native `title` tooltips with a styled one.
 * Hovering any element with a `title` moves the text to `data-tip`, so the browser
 * tooltip never shows, and this layer draws it instead.
 */
export default function TooltipLayer() {
  const [tip, setTip] = useState<Tip | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cur: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const hide = () => {
      clearTimeout(timer);
      cur = null;
      setTip(null);
    };

    const over = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[title], [data-tip]") ?? null;
      if (el?.hasAttribute("title")) {
        // React may set a new title on re-render: always take the latest one
        if (el.title) el.dataset.tip = tr(el.title);
        el.removeAttribute("title");
      }
      if (el === cur) return;
      hide();
      if (!el?.dataset.tip) return;
      cur = el;
      timer = setTimeout(() => {
        if (cur !== el || !el.isConnected || !el.dataset.tip) return;
        const r = el.getBoundingClientRect();
        setTip({
          text: el.dataset.tip,
          x: r.left + r.width / 2,
          top: r.top,
          bottom: r.bottom,
        });
      }, DELAY);
    };

    const out = (e: PointerEvent) => {
      if (cur && !(e.relatedTarget instanceof Node && cur.contains(e.relatedTarget))) hide();
    };

    document.addEventListener("pointerover", over, true);
    document.addEventListener("pointerout", out, true);
    window.addEventListener("pointerdown", hide, true);
    window.addEventListener("keydown", hide, true);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("blur", hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over, true);
      document.removeEventListener("pointerout", out, true);
      window.removeEventListener("pointerdown", hide, true);
      window.removeEventListener("keydown", hide, true);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("blur", hide);
    };
  }, []);

  // place above the element, below when there is no room; keep inside the window
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !tip) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = Math.min(Math.max(MARGIN, tip.x - w / 2), window.innerWidth - w - MARGIN);
    const above = tip.top - GAP - h >= MARGIN;
    el.style.left = `${left}px`;
    el.style.top = `${above ? tip.top - GAP - h : Math.min(tip.bottom + GAP, window.innerHeight - h - MARGIN)}px`;
    el.style.opacity = "1";
  }, [tip]);

  if (!tip) return null;
  return (
    <div
      ref={box}
      role="tooltip"
      className="pointer-events-none fixed left-0 top-0 z-[100] max-w-[260px] rounded-lg border border-white/10 bg-zinc-900/95 px-2.5 py-1.5 text-[11.5px] leading-4 text-zinc-100 opacity-0 shadow-xl shadow-black/60 backdrop-blur transition-opacity duration-100"
    >
      {tip.text}
    </div>
  );
}
