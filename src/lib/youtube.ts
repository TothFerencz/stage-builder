"use client";

/**
 * Embedded YouTube player (official IFrame Player API). The video plays in a visible embed on
 * the page; nothing is downloaded and the audio is not analysed. The show only follows the
 * player state (play / pause / end) and the tempo set by the user (BPM or tap).
 */

interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  setVolume(v: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
  getVideoData?(): { title?: string };
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export type YtState = "idle" | "loading" | "ready" | "playing" | "paused" | "ended" | "error";

/** Video id from the usual link shapes (watch, youtu.be, shorts, embed, music), or a bare id. */
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s.startsWith("http") ? s : `https://${s}`);
    const host = u.hostname.replace(/^(www|m|music)\./, "");
    if (host === "youtu.be") return u.pathname.slice(1, 12) || null;
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      const v = u.searchParams.get("v");
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/);
      if (m) return m[1];
    }
  } catch {
    /* not a URL */
  }
  return null;
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => {
      apiPromise = null;
      reject(new Error("YouTube player could not be loaded"));
    };
    document.head.appendChild(tag);
  });
  return apiPromise;
}

const ERRORS: Record<number, string> = {
  2: "Invalid video link",
  5: "This video cannot be played in an embedded player",
  100: "Video not found or private",
  101: "The owner does not allow embedding this video",
  150: "The owner does not allow embedding this video",
};

class YouTubeEngine {
  player: YTPlayer | null = null;
  videoId = "";
  title = "";
  state: YtState = "idle";
  error = "";
  private volume = 80;
  private listeners = new Set<(prev: YtState) => void>();

  subscribe(fn: (prev: YtState) => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private set(state: YtState) {
    const prev = this.state;
    this.state = state;
    for (const l of this.listeners) l(prev);
  }

  get playing() {
    return this.state === "playing";
  }

  /** Creates the embed inside `el` (replaces whatever was there). */
  async mount(el: HTMLElement, videoId: string) {
    this.unload();
    this.videoId = videoId;
    this.title = "";
    this.error = "";
    this.set("loading");
    let YT: YTNamespace;
    try {
      YT = await loadApi();
    } catch (e) {
      this.error = e instanceof Error ? e.message : String(e);
      this.set("error");
      return;
    }
    if (this.videoId !== videoId) return; // replaced meanwhile
    const host = document.createElement("div");
    el.replaceChildren(host);
    this.player = new YT.Player(host, {
      videoId,
      width: "100%",
      height: "100%",
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
      events: {
        onReady: () => {
          this.player?.setVolume(this.volume);
          this.title = this.player?.getVideoData?.().title ?? "";
          this.set("ready");
        },
        onStateChange: (e) => {
          // -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued
          if (e.data === 1) {
            if (!this.title) this.title = this.player?.getVideoData?.().title ?? "";
            this.set("playing");
          } else if (e.data === 2) this.set("paused");
          else if (e.data === 0) this.set("ended");
        },
        onError: (e) => {
          this.error = ERRORS[e.data] ?? `YouTube error ${e.data}`;
          this.set("error");
        },
      },
    });
  }

  play() {
    this.player?.playVideo();
  }

  pause() {
    this.player?.pauseVideo();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  unload() {
    if (this.player) {
      try {
        this.player.destroy();
      } catch {
        /* already gone */
      }
    }
    this.player = null;
    this.videoId = "";
    this.title = "";
    if (this.state !== "idle") this.set("idle");
  }

  /** 0..1, set by the sound desk. */
  setVolume(k: number) {
    const v = Math.round(Math.max(0, Math.min(1, k)) * 100);
    if (v === this.volume) return;
    this.volume = v;
    this.player?.setVolume(v);
  }
}

export const youtube = new YouTubeEngine();
