"use client";

import { useSyncExternalStore } from "react";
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
