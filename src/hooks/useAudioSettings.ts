"use client";

import { useSyncExternalStore } from "react";
import { audio } from "@/lib/audio";
import { sfxAudio } from "@/lib/sfxAudio";

/** Live sound effect volume / mute state (shared by the header and the SFX panel). */
export function useSfxAudio() {
  const volume = useSyncExternalStore(
    (cb) => sfxAudio.subscribe(cb),
    () => sfxAudio.volume,
    () => 0.6,
  );
  const muted = useSyncExternalStore(
    (cb) => sfxAudio.subscribe(cb),
    () => sfxAudio.muted,
    () => false,
  );
  return { volume, muted, setVolume: (v: number) => sfxAudio.setVolume(v), setMuted: (m: boolean) => sfxAudio.setMuted(m) };
}

/** Live music player state. */
export function useMusicAudio() {
  const volume = useSyncExternalStore(
    (cb) => audio.subscribe(cb),
    () => audio.volume,
    () => 0.8,
  );
  const playing = useSyncExternalStore(
    (cb) => audio.subscribe(cb),
    () => audio.playing,
    () => false,
  );
  return { volume, playing, setVolume: (v: number) => audio.setVolume(v) };
}
