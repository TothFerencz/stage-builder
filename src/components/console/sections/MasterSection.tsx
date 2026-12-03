"use client";

import { useState } from "react";
import { engine } from "@/lib/engine";
import type { SfxKind } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { CoverSwitch, Fader, Key, Module, Oled, Silk } from "../parts";

/** Section 5: armed SFX keys, grand master fader and DBO. */
const SFX_KEYS: { kind: SfxKind; n: string; c: string }[] = [
  { kind: "confetti", n: "Confetti", c: "#e879f9" },
  { kind: "co2", n: "CO2", c: "#7dd3fc" },
  { kind: "spark", n: "Spark", c: "#fbbf24" },
  { kind: "flame", n: "Flame", c: "#f97316" },
];

export default function MasterSection({ say }: { say: (m: string) => void }) {
  const fx = useStage((s) => s.fx);
  const objects = useStage((s) => s.objects);
  const setFx = useStage((s) => s.setFx);
  const [armed, setArmed] = useState(false);

  return (
    <Module title="SFX · master" style={{ width: 232 }} accent="#ef4444">
      <div className="flex gap-3">
        <div className="flex flex-col items-center gap-2">
          <CoverSwitch
            on={armed}
            onChange={(v) => {
              setArmed(v);
              say(v ? "SFX ARMED!" : "SFX SAFE");
            }}
            label="Arm"
          />
          <div className="grid grid-cols-1 gap-1.5">
            {SFX_KEYS.map((k) => {
              const ids = objects.filter((o) => o.sfx?.kind === k.kind).map((o) => o.id);
              return (
                <Key
                  key={k.kind}
                  w={92}
                  h={42}
                  led={k.c}
                  lit={armed && ids.length > 0}
                  blink={armed && k.kind === "flame"}
                  onDown={() => {
                    if (!ids.length) return say(`NO ${k.n.toUpperCase()} DEVICES`);
                    if (!armed) return say("SFX NOT ARMED");
                    engine.fire(ids);
                    say(`${k.n.toUpperCase()} FIRE`);
                  }}
                >
                  <span className="text-[10.5px]">{k.n}</span>
                  <span className="text-[8px] opacity-60">{ids.length} pcs</span>
                </Key>
              );
            })}
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center gap-2">
          <Oled className="w-full px-1 py-1 text-center">
            <div className="text-[8.5px] tracking-[0.14em] text-zinc-400">GRAND</div>
            <div className="text-[13px] font-bold">{Math.round(fx.master * 100)}%</div>
          </Oled>
          <Fader value={fx.master} onChange={(master) => setFx({ master })} height={218} color="#f8fafc" />
          <Key w={80} h={46} big led="#ef4444" lit={fx.blackout} blink={fx.blackout} onClick={() => setFx({ blackout: !fx.blackout })}>
            DBO
          </Key>
        </div>
      </div>
      <Silk className="mt-1">SFX only fire when armed</Silk>
    </Module>
  );
}
