"use client";

import type { ReactNode } from "react";
import { GROUPS } from "@/lib/constants";
import { engine } from "@/lib/engine";
import { musicalRate, rateLabel } from "@/lib/fx";
import { BeatLamp } from "../../TapPad";
import { useStage } from "@/store/useStage";
import { Fader, Key, Module, Oled } from "../parts";

/** Section 3: group submaster faders with select / flash keys, FX speed and haze. */
function Strip({ top, bottom, color }: { top: string; bottom: string; color: string }) {
  return (
    <Oled className="h-[34px] w-[64px] px-1 py-1 text-center">
      <div className="truncate text-[10px] font-bold" style={{ color }}>
        {top}
      </div>
      <div className="truncate text-[9px] text-zinc-400">{bottom}</div>
      <span className="absolute bottom-0 left-0 right-0 h-[2px]" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
    </Oled>
  );
}

function ExecColumn({ strip, top, fader, bottom }: { strip: ReactNode; top: ReactNode; fader: ReactNode; bottom: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2">
      {strip}
      {top}
      {fader}
      {bottom}
    </div>
  );
}

export default function ExecutorSection() {
  const objects = useStage((s) => s.objects);
  const subs = useStage((s) => s.subs);
  const flash = useStage((s) => s.flash);
  const selected = useStage((s) => s.selected);
  const fx = useStage((s) => s.fx);
  const bpm = useStage((s) => s.bpm);
  const follow = useStage((s) => s.beatFollow);
  const { setSub, setFlash, selectGroup, setFx, updateSfx, setBeatFollow } = useStage.getState();
  const rateIdx = Math.log2(musicalRate(fx.speed)) + 2; // 0..4
  const fogs = objects.filter((o) => o.sfx?.kind === "fog");
  const fogOn = fogs.some((o) => o.sfx!.on);

  return (
    <Module title="Executors · submasters" style={{ width: 600 }} accent="#fbbf24">
      <div className="flex justify-between">
        {GROUPS.map((g) => {
          const ls = objects.filter((o) => o.light?.group === g);
          const v = subs[g] ?? 1;
          const c = ls[0]?.light!.color ?? "#52525b";
          const allSel = ls.length > 0 && ls.every((o) => selected.includes(o.id));
          return (
            <ExecColumn
              key={g}
              strip={<Strip top={`GROUP ${g}`} bottom={ls.length ? `${ls.length} pcs · ${Math.round(v * 100)}%` : "empty"} color={ls.length ? c : "#52525b"} />}
              top={
                <Key w={60} h={30} lit={allSel} led={c} idle={ls.length > 0} onClick={() => selectGroup(g)}>
                  Select
                </Key>
              }
              fader={<Fader value={v} onChange={(x) => setSub(g, x)} color={ls.length ? c : "#52525b"} />}
              bottom={
                <Key w={60} h={34} lit={flash.includes(g)} led="#fde68a" onDown={() => setFlash(g, true)} onUp={() => setFlash(g, false)}>
                  Flash
                </Key>
              }
            />
          );
        })}
        <ExecColumn
          strip={<Strip top={`${bpm} BPM`} bottom={`rate ${rateLabel(fx.speed)}${follow ? " · FLW" : ""}`} color="#c084fc" />}
          top={
            <Key w={60} h={30} led="#c084fc" lit={follow} onClick={() => setBeatFollow(!follow)}>
              Follow
            </Key>
          }
          fader={<Fader value={rateIdx / 4} onChange={(x) => setFx({ speed: Math.pow(2, Math.round(x * 4) - 2) })} color="#c084fc" />}
          bottom={
            <Key w={60} h={34} led="#c084fc" onDown={() => engine.tap()}>
              <span className="flex items-center gap-1">
                <BeatLamp className="h-1.5 w-1.5" />
                Tap
              </span>
            </Key>
          }
        />
        <ExecColumn
          strip={<Strip top="HAZE" bottom={`${Math.round(fx.haze * 100)}% · ${fogs.length} units`} color="#a5b4fc" />}
          top={
            <Key w={60} h={30} lit={fogOn} led="#a5b4fc" onClick={() => updateSfx(fogs.map((o) => o.id), { on: !fogOn })}>
              Fog
            </Key>
          }
          fader={<Fader value={fx.haze} onChange={(haze) => setFx({ haze })} color="#a5b4fc" />}
          bottom={
            <Key w={60} h={34} led="#a5b4fc" onDown={() => engine.fire(fogs.map((o) => o.id))}>
              Burst
            </Key>
          }
        />
      </div>
    </Module>
  );
}
