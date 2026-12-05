"use client";

import { GripHorizontal, Maximize2, Minus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { installMusicSync } from "@/lib/musicSync";
import { youtube } from "@/lib/youtube";
import { cx } from "../ui";
import { useVideo, useYouTube } from "./MusicSource";

const POS_KEY = "stage-builder:yt-window";
const W = 480;
const MINI_W = 240;

function loadPos(): { x: number; y: number } {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) || "null");
    if (p && typeof p.x === "number" && typeof p.y === "number") return p;
  } catch {
    /* corrupt */
  }
  return { x: window.innerWidth - W - 380, y: 120 };
}

/**
 * The YouTube player as a floating, draggable window. It lives once in the editor so playback
 * survives panel and mode switches. "Hide" shrinks it to a small corner player: the YouTube
 * terms require the player to stay visible (at least 200 × 200 px) while it plays.
 */
export default function YouTubeDock() {
  const t = useT();
  const host = useRef<HTMLDivElement>(null);
  const videoId = useVideo((s) => s.videoId);
  const shown = useVideo((s) => s.shown);
  const setShown = useVideo((s) => s.setShown);
  const setVideo = useVideo((s) => s.setVideo);
  const { state, title } = useYouTube();
  const [pos, setPos] = useState(loadPos);
  const [drag, setDrag] = useState(false);

  useEffect(() => installMusicSync(), []);

  useEffect(() => {
    if (!videoId) {
      youtube.unload();
      return;
    }
    if (host.current) void youtube.mount(host.current, videoId);
  }, [videoId]);

  useEffect(() => () => youtube.unload(), []);

  // keep the window on screen when the browser window shrinks
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.max(8, Math.min(window.innerWidth - W - 8, p.x)),
    y: Math.max(8, Math.min(window.innerHeight - 330, p.y)),
  });
  useEffect(() => {
    const onResize = () => setPos((p) => clamp(p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const startDrag = (e: React.PointerEvent) => {
    if (!shown || (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    const dx = e.clientX - pos.x;
    const dy = e.clientY - pos.y;
    setDrag(true);
    let last = pos;
    const move = (ev: PointerEvent) => {
      last = clamp({ x: ev.clientX - dx, y: ev.clientY - dy });
      setPos(last);
    };
    const up = () => {
      setDrag(false);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      try {
        localStorage.setItem(POS_KEY, JSON.stringify(last));
      } catch {
        /* storage unavailable */
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const mini = !shown;
  return (
    <div
      className={cx(
        "fixed z-40 overflow-hidden rounded-xl border border-white/15 bg-black shadow-2xl shadow-black/80",
        !videoId && "hidden",
        mini && "bottom-3 right-3",
      )}
      style={mini ? { width: MINI_W } : { left: pos.x, top: pos.y, width: W }}
    >
      <div
        onPointerDown={startDrag}
        className={cx("flex h-8 select-none items-center gap-2 bg-[#1b1c20] px-2 text-[11px] text-zinc-300", !mini && "cursor-grab", drag && "cursor-grabbing")}
      >
        {!mini && <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-zinc-500" />}
        <span className={cx("h-1.5 w-1.5 shrink-0 rounded-full", state === "playing" ? "animate-pulse bg-red-500" : "bg-zinc-600")} />
        <span className="min-w-0 flex-1 truncate">{title || "YouTube"}</span>
        <button
          type="button"
          onClick={() => setShown(mini)}
          title={mini ? t("Show the video window") : t("Hide the video window")}
          className="rounded p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
        >
          {mini ? <Maximize2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
        </button>
        <button type="button" onClick={() => setVideo("")} title={t("Remove the video")} className="rounded p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {/* the iframe would swallow the pointer while dragging */}
      <div ref={host} className={cx("w-full overflow-hidden [&_iframe]:block [&_iframe]:h-full [&_iframe]:w-full", drag && "pointer-events-none")} style={{ height: mini ? 200 : 270 }} />
    </div>
  );
}
