"use client";

import { useState } from "react";
import { Repeat2 } from "lucide-react";
import LiveRig from "./LiveRig";
import { LOOKS, PROGRAM, SWATCHES } from "./rigProgram";
import styles from "./StudioHero.module.css";

export default function CuePreview() {
  const [playing, setPlaying] = useState(0);
  const [selected, setSelected] = useState<number>();
  const current = selected ?? playing;

  return (
      <div className={styles.desk}>
        <div className={styles.bar}>
          <span>Festival main stage</span>
          <span className="font-mono text-xs text-zinc-400">118 BPM</span>
        </div>
        <LiveRig compact onStep={setPlaying} selectedStep={selected} className={styles.stage} />
        <div className={styles.console}>
          <div className={styles.readout}>
            <div className={styles.looks}>
              {PROGRAM.map(({ look }, i) => (
                <span key={look} data-active={current === i} aria-hidden={current !== i}>
                  {LOOKS[look].name}
                </span>
              ))}
            </div>
            <button type="button" aria-pressed={selected === undefined}
              onClick={() => {
                if (selected === undefined) setSelected(current);
                else { setPlaying(current); setSelected(undefined); }
              }}
              className="flex items-center gap-1.5 rounded px-2 py-1 text-xs text-zinc-400 hover:text-white aria-pressed:text-cyan-300">
              <Repeat2 size={15} /> Auto
            </button>
          </div>
          <div className={styles.pads} aria-label="Lighting cues">
            {PROGRAM.map(({ color, look }, i) => (
              <button key={look} type="button" aria-label={LOOKS[look].name}
                aria-pressed={current === i} onClick={() => setSelected(i)}
                style={{ color: SWATCHES[color].c }}>
                {LOOKS[look].key}
              </button>
            ))}
          </div>
        </div>
      </div>
  );
}
