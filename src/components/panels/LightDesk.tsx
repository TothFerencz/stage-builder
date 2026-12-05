"use client";

import { Activity, Drum, Layers, Power, Rainbow, Repeat, Siren, Users } from "lucide-react";
import { useT } from "@/lib/i18n";
import { COLOR_FX as COLORS, DIMMER_FX as DIMMERS, GROUPS, MOVEMENTS as MOVES } from "@/lib/constants";
import { useStage } from "@/store/useStage";
import { TempoPanel } from "../TapPad";
import { TouchFader } from "../TouchFader";
import { cx, Section, Segmented, Slider } from "../ui";

function FxPad({ on, onClick, icon, label, color }: { on: boolean; onClick: () => void; icon: React.ReactNode; label: string; color: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-semibold transition-all [&>svg]:h-4 [&>svg]:w-4",
        on ? "border-transparent text-zinc-950" : "border-white/[0.06] bg-white/[0.03] text-zinc-400 hover:bg-white/[0.07] hover:text-white",
      )}
      style={on ? { background: color, boxShadow: `0 0 22px -4px ${color}` } : undefined}
    >
      {icon}
      {label}
    </button>
  );
}

export default function LightDesk() {
  const t = useT();
  const fx = useStage((s) => s.fx);
  const objects = useStage((s) => s.objects);
  const setFx = useStage((s) => s.setFx);
  const subs = useStage((s) => s.subs);
  const setSub = useStage((s) => s.setSub);
  const selectGroup = useStage((s) => s.selectGroup);
  const updateLights = useStage((s) => s.updateLights);
  const cue = useStage((s) => s.cues.find((c) => c.id === s.activeCue));

  const lights = objects.filter((o) => o.light);
  const count = (g: string) => lights.filter((o) => g === "all" || o.light!.group === g).length;
  const usedGroups = GROUPS.filter((g) => count(g) > 0);
  const groupIds = (g: string) => lights.filter((o) => g === "all" || o.light!.group === g).map((o) => o.id);
  const groupOn = (g: string) => lights.some((o) => (g === "all" || o.light!.group === g) && o.light!.on);
  const running = [
    fx.strobe && "Strobe",
    fx.rainbow && "Rainbow",
    fx.chase && "Chase",
    fx.movement !== "none" && MOVES.find((m) => m.id === fx.movement)?.label,
    (fx.dimmerFx ?? "none") !== "none" && DIMMERS.find((m) => m.id === fx.dimmerFx)?.label,
    (fx.colorFx ?? "none") !== "none" && COLORS.find((m) => m.id === fx.colorFx)?.label,
  ].filter(Boolean) as string[];
  const stopFx = () => setFx({ strobe: false, rainbow: false, chase: false, movement: "none", dimmerFx: "none", colorFx: "none" });

  return (
    <div className="pb-4">
      {/* the layer stack, top wins, like a real console: base look, effects, groups, master */}
      <Section title="Layers" icon={<Layers />}>
        <p className="-mt-1 text-[11.5px] leading-4 text-zinc-400">{t("Like a real desk: the cue is the base look, the effects go on top, the group faders and the master scale everything.")}</p>
        <div className="flex items-end justify-between gap-0.5 overflow-x-auto rounded-xl bg-black/25 p-1.5">
          <TouchFader label={t("Master")} value={fx.blackout ? 0 : fx.master} onChange={(master) => setFx({ master, blackout: false })} color="#f8fafc" />
          <div className="w-px self-stretch bg-white/10" />
          <TouchFader label={t("Effects")} value={fx.fxSize ?? 1} onChange={(fxSize) => setFx({ fxSize })} color="#e879f9" active={running.length > 0} />
          <div className="w-px self-stretch bg-white/10" />
          {usedGroups.map((g) => (
            <TouchFader key={g} label={g} value={subs[g] ?? 1} onChange={(v) => setSub(g, v)} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[11.5px]">
          <div className="rounded-lg bg-white/[0.04] px-2 py-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">{t("Base look")}</div>
            <div className="truncate font-semibold text-zinc-100">{cue ? t(cue.name) : t("Manual (no cue)")}</div>
          </div>
          <button type="button" onClick={stopFx} disabled={!running.length} className="rounded-lg bg-white/[0.04] px-2 py-1.5 text-left hover:bg-white/[0.08] disabled:hover:bg-white/[0.04]">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">{t("Effect layer")}</div>
            <div className="truncate font-semibold text-zinc-100">{running.length ? running.map((r) => t(r)).join(" + ") : t("none")}</div>
            {running.length > 0 && <div className="text-[10px] text-zinc-500">{t("tap to clear")}</div>}
          </button>
        </div>
        <button
          type="button"
          onClick={() => setFx({ blackout: !fx.blackout })}
          className={cx(
            "flex h-11 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold tracking-[0.2em] transition-all",
            fx.blackout ? "bg-red-500 text-white shadow-[0_0_24px_-2px_rgba(239,68,68,0.8)]" : "border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20",
          )}
        >
          <Power className="h-4 w-4" />
          BLACKOUT
        </button>
        <Slider label="Haze" value={fx.haze} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} accent="cool" onChange={(haze) => setFx({ haze })} />
      </Section>

      <Section title="Groups" icon={<Users />}>
        <div className="grid grid-cols-2 gap-1.5">
          {["all", ...usedGroups].map((g) => (
            <div key={g} className="flex items-center gap-1 rounded-xl bg-white/[0.03] p-1">
              <button
                type="button"
                onClick={() => updateLights(groupIds(g), { on: !groupOn(g) })}
                className={cx(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[13px] font-bold transition-all",
                  groupOn(g) ? "bg-brand-400 text-zinc-950 shadow-[0_0_12px_-2px_#f2b13d]" : "bg-white/[0.06] text-zinc-500",
                )}
                title={t("On / off")}
              >
                {g === "all" ? "∗" : g}
              </button>
              <button type="button" onClick={() => selectGroup(g)} className="h-10 min-w-0 flex-1 rounded-lg px-1.5 text-left text-[11.5px] text-zinc-300 hover:bg-white/[0.06]">
                <span className="block truncate font-semibold text-zinc-100">{g === "all" ? t("All lights") : `${t("Group")} ${g}`}</span>
                <span className="text-zinc-500">{count(g)} · {t("select")}</span>
              </button>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Effects" icon={<Activity />}>
        <div>
          <div className="mb-1 text-[11.5px] text-zinc-400">{t("Target")}</div>
          <Segmented value={fx.target} onChange={(target) => setFx({ target })} options={["all", ...usedGroups].map((g) => ({ id: g, label: g === "all" ? t("All") : g }))} />
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <FxPad on={fx.strobe} onClick={() => setFx({ strobe: !fx.strobe })} icon={<Siren />} label={t("Strobe")} color="#f8fafc" />
          <FxPad on={fx.rainbow} onClick={() => setFx({ rainbow: !fx.rainbow })} icon={<Rainbow />} label={t("Rainbow")} color="#fb7185" />
          <FxPad on={fx.chase} onClick={() => setFx({ chase: !fx.chase })} icon={<Repeat />} label={t("Chase")} color="#f2b13d" />
        </div>
        <FxRow label="Movement (moving heads)" items={MOVES} value={fx.movement} onPick={(movement) => setFx({ movement: movement as typeof fx.movement })} cols={3} />
        <FxRow label="Dimmer effect" items={DIMMERS} value={fx.dimmerFx ?? "none"} onPick={(dimmerFx) => setFx({ dimmerFx: dimmerFx as typeof fx.dimmerFx })} cols={4} />
        <FxRow label="Color effect" items={COLORS} value={fx.colorFx ?? "none"} onPick={(colorFx) => setFx({ colorFx: colorFx as typeof fx.colorFx })} cols={4} />
        {(fx.colorFx === "twotone" || fx.colorFx === "gradient") && (
          <div className="flex items-center gap-2 text-[11px] text-zinc-400">
            {t("Colors")}:
            {(["colorA", "colorB"] as const).map((k) => (
              <label key={k} className="relative h-8 w-12 overflow-hidden rounded-lg ring-1 ring-white/15" style={{ background: fx[k] ?? "#fff" }}>
                <input type="color" value={fx[k] ?? "#ffffff"} onChange={(e) => setFx({ [k]: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
            ))}
          </div>
        )}
        <Slider label="Strobe rate" value={fx.strobeRate} min={1} max={20} step={0.5} unit=" Hz" accent="amber" onChange={(strobeRate) => setFx({ strobeRate })} />
      </Section>

      <Section title="Tempo · tap" icon={<Drum />}>
        <TempoPanel />
      </Section>
    </div>
  );
}

/** One effect family as big touch pads. */
function FxRow({ label, items, value, onPick, cols }: { label: string; items: { id: string; label: string }[]; value: string; onPick: (id: string) => void; cols: number }) {
  const t = useT();
  return (
    <div>
      <div className="mb-1 text-[11.5px] text-zinc-400">{t(label)}</div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {items.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onPick(m.id)}
            className={cx(
              "h-9 truncate rounded-lg px-1 text-[11.5px] font-semibold transition-colors",
              value === m.id ? "bg-brand-400 text-zinc-950" : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1] hover:text-white",
            )}
          >
            {t(m.label)}
          </button>
        ))}
      </div>
    </div>
  );
}
