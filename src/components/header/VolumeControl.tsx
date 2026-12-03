"use client";

import { Music, Volume1, Volume2, VolumeX } from "lucide-react";
import { useState } from "react";
import { useMusicAudio, useSfxAudio } from "@/hooks/useAudioSettings";
import { cx, Slider, Toggle } from "../ui";
import { useOutsideClose } from "./Menu";

/** Header button + popover for the volume of the site's sound effects (and the music player). */
export default function VolumeControl() {
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  const sfx = useSfxAudio();
  const music = useMusicAudio();
  const silent = sfx.muted || sfx.volume <= 0;
  const Icon = silent ? VolumeX : sfx.volume < 0.5 ? Volume1 : Volume2;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onWheel={(e) => sfx.setVolume(sfx.volume - Math.sign(e.deltaY) * 0.05)}
        title={`Sound effects volume: ${silent ? "muted" : `${Math.round(sfx.volume * 100)}%`} (scroll to adjust)`}
        className={cx(
          "flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-all",
          open ? "bg-white/[0.1] text-white" : "text-zinc-400 hover:bg-white/[0.06] hover:text-white",
          silent && "text-red-300",
        )}
      >
        <Icon className="h-4 w-4" />
        <span className="w-8 text-left font-mono text-[10.5px] tabular-nums">{silent ? "off" : `${Math.round(sfx.volume * 100)}%`}</span>
      </button>
      {open && (
        <div className="absolute right-0 top-10 z-50 w-72 space-y-3 rounded-xl border border-white/10 bg-zinc-900/95 p-3.5 shadow-2xl shadow-black/60 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
            <Volume2 className="h-3.5 w-3.5" />
            Sound effects
          </div>
          <Toggle on={!sfx.muted} onChange={(on) => sfx.setMuted(!on)} label={<span>Fog, CO2, confetti, sparks, flames</span>} />
          <Slider label="Effects volume" value={sfx.volume} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={sfx.setVolume} />
          <div className="h-px bg-white/[0.06]" />
          <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
            <Music className="h-3.5 w-3.5" />
            Music {music.playing && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />}
          </div>
          <Slider label="Music volume" value={music.volume} min={0} max={1} step={0.01} accent="fuchsia" format={(v) => `${Math.round(v * 100)}%`} onChange={music.setVolume} />
          <p className="text-[10.5px] leading-4 text-zinc-500">Load a track on the Desk tab. Settings are remembered in this browser.</p>
        </div>
      )}
    </div>
  );
}
