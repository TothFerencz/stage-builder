"use client";

import { create } from "zustand";
import { audio } from "./audio";
import { engine } from "./engine";
import { SHOWS } from "./shows";
import type { LedMode, LedProps } from "./types";
import { youtube, type YtState } from "./youtube";
import { useStage } from "@/store/useStage";

/**
 * Music → show: when the music starts (YouTube embed or a loaded file), the light show, the
 * LED walls and the sound-reactive effects start on the beat; pause or end stops them and
 * gives the LED walls back their own content. Tempo: the project BPM (type it or tap it).
 */
export interface SyncSettings {
  /** "auto" picks a show from the tempo. */
  showId: string;
  lights: boolean;
  leds: boolean;
  react: boolean;
}

const KEY = "stage-builder:music-sync";
const DEFAULTS: SyncSettings = { showId: "auto", lights: true, leds: true, react: true };

function load(): SyncSettings {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULTS;
  }
}

export const useSync = create<SyncSettings & { set: (p: Partial<SyncSettings>) => void }>((set) => ({
  ...load(),
  set: (p) =>
    set((s) => {
      const next = { ...s, ...p };
      try {
        localStorage.setItem(KEY, JSON.stringify({ showId: next.showId, lights: next.lights, leds: next.leds, react: next.react }));
      } catch {
        /* storage unavailable */
      }
      return next;
    }),
}));

/** A show that fits the tempo. */
export function showForBpm(bpm: number): string {
  if (bpm < 90) return "chill";
  if (bpm < 105) return "hiphop";
  if (bpm < 118) return "disco";
  if (bpm < 126) return "pop";
  if (bpm < 134) return "edm";
  if (bpm < 145) return "trance";
  return "tunnel";
}

const LED_FOR: Record<string, LedMode> = {
  chill: "wave",
  aurora: "wave",
  sunrise: "wave",
  hiphop: "bars",
  pop: "bars",
  disco: "checker",
  edm: "beat",
  trance: "plasma",
  tunnel: "tunnel",
  rock: "scan",
  metal: "scan",
  strobe: "beat",
  neon: "plasma",
  heartbeat: "pulse",
};

let ledBackup: Map<string, LedProps> | null = null;
let running = false;

function start() {
  if (running) return;
  running = true;
  const cfg = useSync.getState();
  const s = useStage.getState();
  const id = cfg.showId === "auto" || !SHOWS.some((x) => x.id === cfg.showId) ? showForBpm(s.bpm) : cfg.showId;
  // the first beat lands when the music starts
  engine.tap(performance.now(), true);
  if (cfg.react && !s.fx.audio) s.setFx({ audio: true });
  if (cfg.lights) engine.startShow(id);
  if (cfg.leds) {
    const mode = LED_FOR[id] ?? "beat";
    const cur = useStage.getState().objects;
    ledBackup = new Map(cur.filter((o) => o.led).map((o) => [o.id, o.led!]));
    if (ledBackup.size) {
      useStage.setState({
        objects: cur.map((o) => (o.led ? { ...o, led: { ...o.led, mode, brightness: Math.max(o.led.brightness, 0.8) } } : o)),
      });
    }
  }
}

function stop() {
  if (!running) return;
  running = false;
  if (useSync.getState().lights) engine.stopShow();
  if (ledBackup) {
    const back = ledBackup;
    ledBackup = null;
    const cur = useStage.getState().objects;
    useStage.setState({ objects: cur.map((o) => (o.led && back.has(o.id) ? { ...o, led: back.get(o.id)! } : o)) });
  }
}

let installed = false;
/** Starts following the players (call once from the UI). */
export function installMusicSync() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  youtube.subscribe((prev: YtState) => {
    if (youtube.state === "playing" && prev !== "playing") start();
    else if (prev === "playing" && youtube.state !== "playing" && !audio.playing) stop();
  });
  let was = audio.playing;
  audio.subscribe(() => {
    if (audio.playing === was) return;
    was = audio.playing;
    if (audio.playing) start();
    else if (!youtube.playing) stop();
  });
}

