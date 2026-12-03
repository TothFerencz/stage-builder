"use client";

import { Flame, Play, Volume2, Zap } from "lucide-react";
import { useSfxAudio } from "@/hooks/useAudioSettings";
import { SFX_GROUPS, SFX_META } from "@/lib/constants";
import { engine } from "@/lib/engine";
import { useStage } from "@/store/useStage";
import { ITEM_ICONS } from "../icons";
import { Btn, cx, Empty, Section, Slider, Toggle } from "../ui";

export function SfxSoundControls() {
  const { volume, muted, setVolume, setMuted } = useSfxAudio();
  return (
    <Section title="Sound effects" icon={<Volume2 />}>
      <Toggle on={!muted} onChange={(on) => setMuted(!on)} label="Machine sounds (fog, CO2, confetti, sparks, flame)" />
      <Slider label="Volume" value={volume} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={setVolume} />
    </Section>
  );
}

const KINDS = SFX_META;

export default function SfxPanel() {
  const objects = useStage((s) => s.objects);
  const updateSfx = useStage((s) => s.updateSfx);
  const select = useStage((s) => s.select);
  const sfx = objects.filter((o) => o.sfx);

  if (!sfx.length)
    return (
      <Empty icon={<Flame />} title="No effect machines">
        Open the Store and drag a confetti cannon, CO2 jet, fog machine, spark machine or flame projector from the “Effects” category onto the stage.
      </Empty>
    );

  const fireIds = (ids: string[]) => engine.fire(ids);
  const groups = SFX_GROUPS.filter((g) => sfx.some((o) => o.sfx!.group === g));
  const fogs = sfx.filter((o) => o.sfx!.kind === "fog");

  return (
    <div className="pb-4">
      <SfxSoundControls />
      <Section title="By type" icon={<Zap />}>
        <div className="grid grid-cols-2 gap-1.5">
          {KINDS.map((k) => {
            const ids = sfx.filter((o) => o.sfx!.kind === k.kind).map((o) => o.id);
            const Icon = ITEM_ICONS[k.kind];
            return (
              <button
                key={k.kind}
                type="button"
                disabled={!ids.length}
                onClick={() => fireIds(ids)}
                className="group relative flex items-center gap-2.5 overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-3 text-left transition-all hover:border-white/20 active:scale-[0.97] disabled:opacity-30"
              >
                <span className="absolute inset-0 opacity-0 transition-opacity group-hover:opacity-20" style={{ background: `radial-gradient(circle at 20% 50%, ${k.color}, transparent 70%)` }} />
                <Icon className="h-5 w-5" style={{ color: k.color }} />
                <span>
                  <span className="block text-[12.5px] font-semibold text-zinc-100">{k.label}</span>
                  <span className="block text-[10.5px] text-zinc-500">{ids.length} pcs · fire</span>
                </span>
              </button>
            );
          })}
          <Btn variant="primary" className="h-full rounded-xl" onClick={() => fireIds(sfx.filter((o) => o.sfx!.kind !== "fog").map((o) => o.id))}>
            <Play />
            Fire all!
          </Btn>
        </div>
      </Section>

      {groups.length > 0 && (
        <Section title="SFX groups">
          <div className="grid grid-cols-5 gap-1">
            {groups.map((g) => (
              <Btn key={g} onClick={() => fireIds(sfx.filter((o) => o.sfx!.group === g).map((o) => o.id))} title={`Fire group ${g}`}>
                {g}
              </Btn>
            ))}
          </div>
        </Section>
      )}

      {fogs.length > 0 && (
        <Section title="Fog machines">
          {fogs.map((o) => (
            <Toggle key={o.id} on={o.sfx!.on} onChange={(on) => updateSfx([o.id], { on })} label={<span className="text-zinc-300">{o.name}</span>} />
          ))}
        </Section>
      )}

      <Section title={`Devices · ${sfx.length}`}>
        <div className="space-y-0.5">
          {sfx.map((o) => {
            const Icon = ITEM_ICONS[o.type];
            const k = KINDS.find((x) => x.kind === o.sfx!.kind)!;
            return (
              <div key={o.id} className="flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-white/[0.04]">
                <Icon className="h-4 w-4 shrink-0" style={{ color: k.color }} />
                <button type="button" onClick={() => select([o.id])} className="flex-1 truncate text-left text-xs text-zinc-300 hover:text-white">
                  {o.name}
                  <span className="ml-1.5 text-[10.5px] text-zinc-600">
                    group {o.sfx!.group}
                    {o.dmx ? ` · DMX ${o.dmx.address}` : ""}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => fireIds([o.id])}
                  className={cx("rounded-md px-2 py-0.5 text-[10.5px] font-semibold text-zinc-950")}
                  style={{ background: k.color }}
                >
                  FIRE
                </button>
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}
