"use client";

import { Activity, Cpu, Eraser, HardDrive, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { engine } from "@/lib/engine";
import { monitor, type MonitorSnapshot, type QualitySetting } from "@/lib/monitor";
import { cx, Segmented } from "../ui";

function useSnapshot() {
  const [s, setS] = useState<MonitorSnapshot | null>(null);
  useEffect(() => monitor.subscribe(setS) as () => void, []);
  return s;
}

function Spark({ data, max, color, label, value }: { data: number[]; max: number; color: string; label: string; value: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const W = (c.width = 560);
    const H = (c.height = 110);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (H * i) / 4);
      ctx.lineTo(W, (H * i) / 4);
      ctx.stroke();
    }
    if (data.length < 2) return;
    const step = W / 119;
    const y = (v: number) => H - 4 - (Math.min(v, max) / max) * (H - 8);
    const x0 = W - (data.length - 1) * step;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, color + "55");
    grad.addColorStop(1, color + "00");
    ctx.beginPath();
    ctx.moveTo(x0, H);
    data.forEach((v, i) => ctx.lineTo(x0 + i * step, y(v)));
    ctx.lineTo(W, H);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.beginPath();
    data.forEach((v, i) => (i ? ctx.lineTo(x0 + i * step, y(v)) : ctx.moveTo(x0, y(v))));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [data, max, color]);
  return (
    <div className="rounded-xl border border-white/[0.06] bg-black/30 p-2.5">
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-zinc-500">{label}</span>
        <span className="font-mono text-sm font-semibold" style={{ color }}>
          {value}
        </span>
      </div>
      <canvas ref={ref} className="h-[55px] w-full" />
    </div>
  );
}

const fmtMB = (v: number | null) => (v === null ? "n/a" : `${v.toFixed(0)} MB`);

export function healthColor(s: MonitorSnapshot | null) {
  if (!s) return "#71717a";
  if (s.fps < 30 || (s.heapPct ?? 0) > 0.75) return "#f87171";
  if (s.fps < 50 || (s.heapPct ?? 0) > 0.55) return "#fbbf24";
  return "#34d399";
}

export function HealthChip({ onClick }: { onClick: () => void }) {
  const s = useSnapshot();
  const c = healthColor(s);
  return (
    <button
      type="button"
      onClick={onClick}
      title="Performance and memory monitor"
      className="mr-1 flex items-center gap-2 rounded-full border border-white/[0.08] bg-black/30 px-2.5 py-1 font-mono text-[10.5px] text-zinc-300 hover:border-white/20"
    >
      <span className="h-2 w-2 rounded-full" style={{ background: c, boxShadow: `0 0 8px ${c}` }} />
      {s ? `${Math.round(s.fps)} fps` : "– fps"}
      {s?.heapMB != null && <span className="text-zinc-500">{Math.round(s.heapMB)} MB</span>}
      {s && s.level !== "high" && <span className="rounded bg-amber-400/15 px-1 text-amber-300">{s.level === "medium" ? "MED" : "LOW"}</span>}
    </button>
  );
}

export default function MonitorPanel({ onClose }: { onClose: () => void }) {
  const s = useSnapshot();
  const [setting, setSetting] = useState<QualitySetting>(monitor.setting);
  const [eco, setEco] = useState(monitor.eco);

  const stat = (icon: React.ReactNode, label: string, value: string, warn?: boolean) => (
    <div className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-2.5 py-2">
      <span className="text-zinc-500 [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>
      <span className="flex-1 text-[11.5px] text-zinc-400">{label}</span>
      <span className={cx("font-mono text-[12px]", warn ? "text-amber-300" : "text-zinc-100")}>{value}</span>
    </div>
  );

  return (
    <div className="sb-pop absolute right-3 top-[58px] z-50 w-[min(400px,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-[#0c0c13]/95 p-4 shadow-2xl shadow-black backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Activity className="h-4 w-4 text-emerald-400" />
          System monitor
        </div>
        <button type="button" onClick={onClose} className="rounded-md p-1 text-zinc-500 hover:bg-white/5 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>
      {!s ? (
        <div className="py-6 text-center text-xs text-zinc-500">Starting measurement…</div>
      ) : (
        <div className="space-y-2.5">
          <Spark data={s.fpsHistory} max={70} color={s.fps < 30 ? "#f87171" : s.fps < 50 ? "#fbbf24" : "#34d399"} label="Frames / s · 2 min" value={`${Math.round(s.fps)} fps`} />
          {s.heapMB !== null ? (
            <Spark
              data={s.heapHistory}
              max={Math.max(256, ...s.heapHistory) * 1.2}
              color={(s.heapPct ?? 0) > 0.65 ? "#f87171" : "#60a5fa"}
              label={`JS memory · limit ${fmtMB(s.heapLimitMB)}`}
              value={fmtMB(s.heapMB)}
            />
          ) : (
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3 text-[11px] text-zinc-500">
              JS memory can only be measured in Chromium-based browsers. FPS and resource monitoring still work here.
            </div>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            {stat(<Cpu />, "Frame time", `${s.frameMs.toFixed(1)} ms`, s.frameMs > 25)}
            {stat(<Cpu />, "Slowest", `${s.worstMs.toFixed(0)} ms`, s.worstMs > 60)}
            {stat(<Sparkles />, "Particles", `${s.particles}`, s.particles > 4000)}
            {stat(<HardDrive />, "Objects", `${s.objects}`)}
            {stat(<HardDrive />, "Undo steps", `${s.history}`)}
            {stat(<Activity />, "Long tasks", `${s.longTasks}`, s.longTasks > 50)}
            {s.gpu && stat(<HardDrive />, "GPU geometries", `${s.gpu.geometries}`)}
            {s.gpu && stat(<HardDrive />, "GPU textures", `${s.gpu.textures}`)}
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11.5px] text-zinc-400">
              <span>Graphics quality</span>
              <span className="text-[10.5px] text-zinc-500">
                active: <b className="text-zinc-200">{s.level === "high" ? "high" : s.level === "medium" ? "medium" : "low"}</b>
              </span>
            </div>
            <Segmented<QualitySetting>
              value={setting}
              onChange={(v) => {
                setSetting(v);
                monitor.setSetting(v);
              }}
              options={[
                { id: "auto", label: "Auto", title: "Automatic, based on FPS" },
                { id: "high", label: "High" },
                { id: "medium", label: "Medium" },
                { id: "low", label: "Low" },
              ]}
            />
            <label className="mt-2 flex cursor-pointer items-center justify-between rounded-lg border border-white/[0.06] bg-black/20 px-2.5 py-2 text-[11.5px] text-zinc-300">
              <span>
                Eco mode
                <span className="block text-[10.5px] text-zinc-500">30 fps, 1× resolution, no bloom – less heat and battery</span>
              </span>
              <input
                type="checkbox"
                checked={eco}
                onChange={(e) => {
                  setEco(e.target.checked);
                  monitor.setEco(e.target.checked);
                }}
                className="h-4 w-4 accent-[#f2b13d]"
              />
            </label>
            <p className="mt-1.5 text-[10.5px] leading-4 text-zinc-500">
              In auto mode, sustained low FPS lowers quality (bloom, resolution, particles, real light sources); it recovers when performance is good. Above 65% memory the undo history is trimmed, above 85% an emergency cleanup runs.
            </p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => monitor.cleanup("soft")}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] py-2 text-xs text-zinc-200 hover:bg-white/[0.08]"
            >
              <Eraser className="h-3.5 w-3.5" />
              Free memory
            </button>
            <button
              type="button"
              onClick={() => engine.particles.clear()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.04] py-2 text-xs text-zinc-200 hover:bg-white/[0.08]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Clear particles
            </button>
          </div>
          <div className="flex justify-between text-[10.5px] text-zinc-500">
            <span>Uptime: {Math.floor(s.uptimeS / 60)} min</span>
            <span>Cleanups: {s.cleanups}</span>
          </div>
          {s.errors.length > 0 && (
            <div className="max-h-28 overflow-y-auto rounded-lg border border-red-500/20 bg-red-500/5 p-2">
              <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-red-300">Errors ({s.errors.length})</div>
              {s.errors
                .slice()
                .reverse()
                .map((e, i) => (
                  <div key={i} className="truncate font-mono text-[10.5px] text-red-200/80" title={e.msg}>
                    {new Date(e.time).toLocaleTimeString()} {e.msg}
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
