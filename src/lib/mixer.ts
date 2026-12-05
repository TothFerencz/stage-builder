"use client";

import { create } from "zustand";
import { audio } from "./audio";
import { sfxAudio } from "./sfxAudio";
import { youtube } from "./youtube";

/**
 * Sound desk state. Playback channels: "music" (YouTube or a loaded file) and "sfx" (effect
 * machines) are real: their faders, mutes and the master change what you hear. The other
 * channels come from the stage (mics, drums, amps, keys, DJ booth wired to the stagebox, see
 * stageChannels.ts); they play a simulated band that follows the music tempo.
 */
export type Instrument = "music" | "sfx" | "vox" | "kick" | "snare" | "toms" | "oh" | "gtr" | "bass" | "keys" | "dj";

export interface ChannelDef {
  id: string;
  label: string;
  color: string;
  inst: Instrument;
  /** Real audio (playback) or the simulated band. */
  real: boolean;
  /** Has a cable into a stagebox input. */
  patched: boolean;
  /** Signal reaches the desk (stagebox powered and linked to the console, source powered). */
  live: boolean;
  /** Desk input number (stage channels). */
  num?: number;
}

export interface Strip {
  fader: number; // 0..1
  mute: boolean;
  solo: boolean;
  pan: number; // -1..1
  lo: number; // dB -12..12
  mid: number;
  hi: number;
}

export const PLAYBACK: ChannelDef[] = [
  { id: "music", label: "Music", color: "#60a5fa", inst: "music", real: true, patched: true, live: true },
  { id: "sfx", label: "SFX", color: "#f97316", inst: "sfx", real: true, patched: true, live: true },
];

export const STRIP: Strip = { fader: 0.8, mute: false, solo: false, pan: 0, lo: 0, mid: 0, hi: 0 };
const KEY = "stage-builder:mixer2";

export interface MixerState {
  strips: Record<string, Strip>;
  master: number;
  setStrip: (id: string, patch: Partial<Strip>) => void;
  setMaster: (v: number) => void;
  reset: () => void;
  /** Drops the settings of channels that no longer exist (deleted gear). */
  prune: (ids: string[]) => void;
}

function load(): Pick<MixerState, "strips" | "master"> {
  const base = { strips: {} as Record<string, Strip>, master: 0.85 };
  if (typeof window === "undefined") return base;
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (s.strips && typeof s.strips === "object") for (const [id, v] of Object.entries(s.strips)) base.strips[id] = { ...STRIP, ...(v as Partial<Strip>) };
    if (typeof s.master === "number") base.master = s.master;
  } catch {
    /* corrupt settings */
  }
  return base;
}

export const useMixer = create<MixerState>((set) => ({
  ...load(),
  setStrip: (id, patch) => set((s) => ({ strips: { ...s.strips, [id]: { ...(s.strips[id] ?? STRIP), ...patch } } })),
  setMaster: (master) => set({ master: Math.max(0, Math.min(1, master)) }),
  reset: () => set({ strips: {}, master: 0.85 }),
  prune: (ids) =>
    set((s) => {
      const keep = new Set([...ids, ...PLAYBACK.map((c) => c.id)]);
      const gone = Object.keys(s.strips).filter((id) => !keep.has(id));
      if (!gone.length) return s;
      const strips = { ...s.strips };
      for (const id of gone) delete strips[id];
      return { strips };
    }),
}));

/** Settings of a channel (defaults until it is touched). */
export const stripOf = (st: Pick<MixerState, "strips">, id: string): Strip => st.strips[id] ?? STRIP;

/** Effective gain of a channel after mute, solo and the master fader. */
export function channelGain(id: string, st: Pick<MixerState, "strips" | "master"> = useMixer.getState()): number {
  const s = stripOf(st, id);
  const anySolo = Object.values(st.strips).some((x) => x.solo);
  if (s.mute || (anySolo && !s.solo)) return 0;
  return s.fader * st.master;
}

/** Pushes the desk to the real audio outputs (and saves it). */
function apply(st: MixerState) {
  const m = stripOf(st, "music");
  const g = channelGain("music", st);
  audio.setMix({ gain: g, lo: m.lo, mid: m.mid, hi: m.hi, pan: m.pan });
  youtube.setVolume(g * audio.volume);
  sfxAudio.setMix(channelGain("sfx", st));
  try {
    localStorage.setItem(KEY, JSON.stringify({ strips: st.strips, master: st.master }));
  } catch {
    /* storage unavailable */
  }
}

if (typeof window !== "undefined") {
  apply(useMixer.getState());
  useMixer.subscribe(apply);
  // the header music volume scales the YouTube player too
  audio.subscribe(() => youtube.setVolume(channelGain("music") * audio.volume));
}

/** Is any music playing (YouTube or a loaded file)? */
export function musicPlaying() {
  return youtube.playing || audio.playing;
}

/**
 * Meter levels 0..1 per channel id and "master". The YouTube audio cannot be measured (the
 * browser does not allow it), so its meter follows the beat clock; a loaded file is measured.
 * Stage channels play a simulated band on the beat while music runs.
 */
export function meterLevels(defs: ChannelDef[], beat: number, t: number, sfxActive: boolean): Record<string, number> {
  const st = useMixer.getState();
  const playing = musicPlaying();
  const f = beat - Math.floor(beat);
  const kick = Math.exp(-f * 7);
  const snare = Math.floor(beat) % 2 === 1 ? Math.exp(-f * 8) : 0;
  const off = Math.exp(-((f + 0.5) % 1) * 5);
  const wobble = (k: number) => 0.5 + 0.5 * Math.sin(t * k);
  const raw = (c: ChannelDef): number => {
    if (c.inst === "music") return !playing ? 0 : audio.playing ? Math.min(1, audio.level * 1.2) : 0.45 + 0.4 * kick;
    if (c.inst === "sfx") return sfxActive ? 0.55 + 0.25 * wobble(17) : 0;
    if (!playing || !c.live) return 0;
    switch (c.inst) {
      case "kick":
        return 0.1 + 0.85 * kick;
      case "snare":
        return 0.1 + 0.8 * snare;
      case "toms":
        return 0.08 + 0.5 * (Math.floor(beat) % 8 === 7 ? 1 - f : 0);
      case "oh":
        return 0.3 + 0.25 * kick + 0.25 * snare;
      case "bass":
        return 0.35 + 0.3 * off + 0.15 * kick;
      case "gtr":
        return 0.4 + 0.25 * wobble(2.3);
      case "keys":
        return 0.35 + 0.2 * wobble(1.7);
      case "dj":
        return 0.45 + 0.4 * kick;
      default:
        return 0.2 + 0.45 * wobble(0.9) * wobble(5.3);
    }
  };
  const out: Record<string, number> = {};
  let sum = 0;
  for (const c of defs) {
    const g = channelGain(c.id, st);
    const v = Math.min(1, raw(c) * (st.master > 0 ? g / st.master : 0));
    out[c.id] = v;
    sum += v * v;
  }
  out.master = Math.min(1, Math.sqrt(sum / Math.max(2, defs.length / 2)) * st.master * 1.3);
  return out;
}

/** Light reactivity level while YouTube plays (no audio access): a kick envelope on the beat. */
export function youtubeLevel(beat: number): number {
  const f = beat - Math.floor(beat);
  return channelGain("music") * (0.3 + 0.7 * Math.exp(-f * 6));
}
