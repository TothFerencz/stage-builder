"use client";

import { Eye, EyeOff, Link2, Loader2, Music, Pause, Play, X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { create } from "zustand";
import { audio } from "@/lib/audio";
import { engine } from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { showForBpm, useSync } from "@/lib/musicSync";
import { SHOWS } from "@/lib/shows";
import { parseYouTubeId, youtube } from "@/lib/youtube";
import { useStage } from "@/store/useStage";
import { BeatLamp, TapButton } from "../TapPad";
import { cx, NumField, Toggle } from "../ui";

/** Which video the dock should show (the dock owns the embed, see YouTubeDock). */
export const useVideo = create<{ videoId: string; shown: boolean; setVideo: (id: string) => void; setShown: (v: boolean) => void }>((set) => ({
  videoId: "",
  shown: true,
  setVideo: (videoId) => set({ videoId, shown: true }),
  setShown: (shown) => set({ shown }),
}));

export function useYouTube() {
  const state = useSyncExternalStore(
    (cb) => youtube.subscribe(cb),
    () => youtube.state,
    () => "idle" as const,
  );
  return { state, title: youtube.title, error: youtube.error };
}

/** Music input: a YouTube link (played in a visible embed) plus the show sync settings. */
export default function MusicSource({ compact }: { compact?: boolean }) {
  const t = useT();
  const [url, setUrl] = useState("");
  const [bad, setBad] = useState(false);
  const videoId = useVideo((s) => s.videoId);
  const setVideo = useVideo((s) => s.setVideo);
  const shown = useVideo((s) => s.shown);
  const setShown = useVideo((s) => s.setShown);
  const { state, title, error } = useYouTube();
  const filePlaying = useSyncExternalStore(
    (cb) => audio.subscribe(cb),
    () => audio.playing,
    () => false,
  );
  const bpm = useStage((s) => s.bpm);
  const setBpm = useStage((s) => s.setBpm);
  const sync = useSync();

  const load = () => {
    const id = parseYouTubeId(url);
    setBad(!id);
    if (!id) return;
    if (audio.playing) audio.toggle();
    setVideo(id);
  };
  const playing = state === "playing";
  const autoShow = SHOWS.find((s) => s.id === showForBpm(bpm));

  return (
    <div className={cx("space-y-2 rounded-xl border border-white/[0.06] bg-white/[0.03] p-2.5", !compact && "max-w-xl")}>
      <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
        <Music className="h-3.5 w-3.5" />
        {t("Music")}
        {(playing || filePlaying) && <BeatLamp className="ml-auto" />}
      </div>
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
      >
        <label className={cx("flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border bg-black/30 px-2 py-1.5", bad ? "border-red-400/60" : "border-white/[0.08] focus-within:border-brand-400/50")}>
          <Link2 className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
          <input
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setBad(false);
            }}
            placeholder={t("Paste a YouTube link")}
            className="w-full min-w-0 bg-transparent text-xs text-zinc-100 outline-none placeholder:text-zinc-500"
          />
        </label>
        <button type="submit" className="shrink-0 rounded-lg bg-brand-400 px-3 text-xs font-bold text-zinc-950 hover:bg-brand-300">
          {t("Load")}
        </button>
      </form>
      {bad && <p className="text-[11px] text-red-300">{t("This is not a YouTube video link")}</p>}

      {videoId && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={state === "loading" || state === "error"}
            onClick={() => youtube.toggle()}
            title={playing ? t("Pause: the show stops") : t("Play: the show starts on the beat")}
            className={cx(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40",
              playing ? "bg-white text-zinc-950" : "bg-brand-400 text-zinc-950 hover:bg-brand-300",
            )}
          >
            {state === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="h-4 w-4" fill="currentColor" />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-zinc-100">{title || t("YouTube video")}</div>
            <div className={cx("text-[10.5px]", state === "error" ? "text-red-300" : "text-zinc-500")}>
              {state === "error" ? t(error) : playing ? t("Playing · the show runs") : t("Press play to start the show")}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShown(!shown)}
            title={shown ? t("Hide the video window") : t("Show the video window")}
            className="rounded-md p-1 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            {shown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
          <button type="button" onClick={() => setVideo("")} title={t("Remove the video")} className="rounded-md p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <NumField label="BPM" value={bpm} step={1} min={20} max={300} onChange={setBpm} className="w-24" />
        <TapButton className="flex-1" />
        <button
          type="button"
          onClick={() => engine.tap(performance.now(), true)}
          title={t("Press on a downbeat of the song: the lights jump onto the beat")}
          className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-white/[0.08]"
        >
          {t("Sync")}
        </button>
      </div>

      <label className="flex items-center gap-2 text-[11px] text-zinc-400">
        <span className="shrink-0">{t("Show")}</span>
        <select
          value={sync.showId}
          onChange={(e) => sync.set({ showId: e.target.value })}
          className="min-w-0 flex-1 rounded-lg border border-white/[0.08] bg-black/40 px-2 py-1 text-xs text-zinc-100 outline-none"
        >
          <option value="auto">
            {t("Automatic (by tempo)")}
            {autoShow ? ` · ${t(autoShow.name)}` : ""}
          </option>
          {SHOWS.map((s) => (
            <option key={s.id} value={s.id}>
              {t(s.name)}
            </option>
          ))}
        </select>
      </label>
      <div className={cx("grid gap-1.5", compact ? "grid-cols-1" : "grid-cols-3")}>
        <Toggle on={sync.lights} onChange={(lights) => sync.set({ lights })} label={t("Lights")} />
        <Toggle on={sync.leds} onChange={(leds) => sync.set({ leds })} label={t("LED walls")} />
        <Toggle on={sync.react} onChange={(react) => sync.set({ react })} label={t("Sound-reactive")} />
      </div>
    </div>
  );
}
