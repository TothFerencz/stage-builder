"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { engine } from "@/lib/engine";
import { useT } from "@/lib/i18n";
import { type ChannelDef, meterLevels, PLAYBACK, type Strip, stripOf, useMixer } from "@/lib/mixer";
import { useStageChannels } from "@/lib/stageChannels";
import { onFrame } from "@/lib/ticker";
import { cx } from "../ui";
import { Encoder, Fader, Key, Module, Oled, Silk, TouchScreen } from "./parts";

/**
 * Laid out at a design height and scaled to fit; the design width grows with the window, so
 * the desk always runs edge to edge (the channel strips stretch).
 */
const MIN_W = 1500;
const DESIGN_H = 436;
/** Design width of one channel strip with its gap, and of everything that is not a strip. */
const STRIP_W = 200;
const FIXED_W = 36 + 196 + 236 + 40 + 330;
/** Stage channels per fader layer for a design width: as many strips as fit, readable size. */
const bankFor = (W: number) => Math.max(2, Math.min(12, Math.floor((W - FIXED_W) / STRIP_W) - 2));

const db = (v: number) => (v <= 0.001 ? "-∞" : `${(20 * Math.log10(v)).toFixed(1)}`);
const eqTxt = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;
const panTxt = (v: number) => (Math.abs(v) < 0.02 ? "C" : v < 0 ? `L${Math.round(-v * 100)}` : `R${Math.round(v * 100)}`);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Live signal meter (segment LEDs), driven by the shared frame loop through data-meter. */
function SignalMeter({ id, height, side }: { id: string; height: number; side?: "r" }) {
  return (
    <div className="relative w-[9px] shrink-0 overflow-hidden rounded-[2px] bg-[#0a0a0c]" style={{ height, boxShadow: "inset 0 0 0 1px #000" }}>
      <div
        data-meter={id}
        data-side={side}
        className="absolute inset-0 origin-bottom scale-y-0 transition-transform duration-75"
        style={{ background: "linear-gradient(to top,#22c55e 0%,#22c55e 62%,#facc15 80%,#ef4444 100%)" }}
      />
      {/* segment gaps */}
      <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(to top, transparent 0 5px, #0a0a0c 5px 7px)" }} />
    </div>
  );
}

function Channel({ ch }: { ch: ChannelDef }) {
  const t = useT();
  const s = useMixer((m) => stripOf(m, ch.id));
  const setStrip = useMixer((m) => m.setStrip);
  const set = (p: Partial<Strip>) => setStrip(ch.id, p);
  const eq = (k: "hi" | "mid" | "lo", label: string) => (
    <Encoder
      size={24}
      label={label}
      value={eqTxt(s[k])}
      ring={(s[k] + 12) / 24}
      color={ch.color}
      onDelta={(d) => set({ [k]: clamp(Math.round((s[k] + d * 0.1) * 2) / 2, -12, 12) })}
    />
  );
  const status = !ch.patched ? t("NOT PATCHED") : !ch.live ? t("NO SIGNAL") : null;
  const title = ch.num ? `${ch.num} · ${t(ch.label)}` : t(ch.label);
  return (
    <Module title={title} accent={ch.color} className="min-w-0 flex-1" style={{ opacity: ch.live ? 1 : 0.6 }}>
      <div className="flex gap-2.5">
        <div className="flex flex-col items-center gap-1.5">
          <Oled className="w-[62px] px-1 py-1 text-center">
            <div className="text-[8.5px] tracking-[0.14em]" style={{ color: status ? "#f87171" : "#a1a1aa" }}>
              {status ?? "dB"}
            </div>
            <div className="text-[12px] font-bold">{db(s.fader)}</div>
          </Oled>
          <div className="flex items-end gap-1">
            <Fader value={s.fader} onChange={(fader) => set({ fader })} height={262} color={ch.color} />
            <SignalMeter id={ch.id} height={262} />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-x-1.5 gap-y-1">
            {eq("hi", "HI")}
            {eq("mid", "MID")}
            {eq("lo", "LO")}
            <Encoder size={24} label="PAN" value={panTxt(s.pan)} ring={(s.pan + 1) / 2} color="#e4e4e7" onDelta={(d) => set({ pan: clamp(Math.round((s.pan + d * 0.005) * 100) / 100, -1, 1) })} />
          </div>
          <div className="flex gap-1.5">
            <Key w={46} h={30} led="#ef4444" lit={s.mute} onClick={() => set({ mute: !s.mute })}>
              Mute
            </Key>
            <Key w={46} h={30} led="#facc15" lit={s.solo} onClick={() => set({ solo: !s.solo })}>
              Solo
            </Key>
          </div>
          <Key w={98} h={28} led={ch.color} lit={s.lo === 0 && s.mid === 0 && s.hi === 0 && s.pan === 0} onClick={() => set({ lo: 0, mid: 0, hi: 0, pan: 0 })} title={t("EQ and pan to flat / centre")}>
            EQ flat
          </Key>
        </div>
      </div>
    </Module>
  );
}

/** An unused fader slot of the layer. */
function EmptySlot({ n }: { n: number }) {
  const t = useT();
  return (
    <Module title={`${n} · —`} accent="#3f3f46" className="min-w-0 flex-1">
      <div className="flex h-[300px] flex-col items-center justify-center gap-2 text-center">
        <Oled className="px-2 py-1 text-[10px] tracking-[0.12em] text-zinc-500">{t("NO INPUT")}</Oled>
        <Silk className="normal-case tracking-normal">{t("Place a mic or an instrument on the stage and wire it to the stagebox")}</Silk>
      </div>
    </Module>
  );
}

type Snapshot = { strips: Record<string, Strip>; master: number };
const SCENE_KEY = "stage-builder:mixer-scenes2";

/** Fader layers, scene memories and mute groups. */
function Layers({ bank, setBank, banks, size, total, stageIds }: { bank: number; setBank: (b: number) => void; banks: number; size: number; total: number; stageIds: string[] }) {
  const t = useT();
  const [scenes, setScenes] = useState<(Snapshot | null)[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(SCENE_KEY) || "[]");
      return Array.from({ length: 6 }, (_, i) => v[i] ?? null);
    } catch {
      return Array(6).fill(null);
    }
  });
  const [store, setStore] = useState(false);
  const [cur, setCur] = useState(-1);
  const [msg, setMsg] = useState("READY");
  const anySolo = useMixer((m) => Object.values(m.strips).some((s) => s.solo));
  const fxMuted = useMixer((m) => stripOf(m, "sfx").mute);
  const bandMuted = useMixer((m) => stageIds.length > 0 && stageIds.every((id) => stripOf(m, id).mute));
  const pick = (i: number) => {
    if (store) {
      const { strips, master } = useMixer.getState();
      const next = scenes.slice();
      next[i] = { strips, master };
      setScenes(next);
      try {
        localStorage.setItem(SCENE_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable */
      }
      setStore(false);
      setCur(i);
      setMsg(`SCENE ${i + 1} STORED`);
      return;
    }
    const sc = scenes[i];
    if (!sc) return setMsg(`SCENE ${i + 1} EMPTY`);
    useMixer.setState({ strips: sc.strips, master: sc.master });
    setCur(i);
    setMsg(`SCENE ${i + 1} RECALLED`);
  };
  const setAll = (ids: string[], p: Partial<Strip>) => {
    const st = useMixer.getState();
    for (const id of ids) st.setStrip(id, p);
  };
  return (
    <Module title={t("Layers · scenes")} accent="#a78bfa" style={{ width: 196, flexShrink: 0 }}>
      <Oled className="mb-2 px-2 py-1.5 text-center text-[10.5px] tracking-[0.1em]">{store ? "PICK A SCENE…" : msg}</Oled>
      <div className="flex items-center gap-1.5">
        <Key w={44} h={32} led="#38bdf8" idle={bank > 0} onClick={() => setBank(Math.max(0, bank - 1))} title={t("Previous layer")}>
          ◀
        </Key>
        <Oled className="flex-1 py-1 text-center">
          <div className="text-[8.5px] tracking-[0.14em] text-zinc-400">LAYER {bank + 1}/{banks}</div>
          <div className="text-[11px] font-bold">{total ? `IN ${bank * size + 1}–${Math.min(total, bank * size + size)}` : "NO INPUTS"}</div>
        </Oled>
        <Key w={44} h={32} led="#38bdf8" idle={bank < banks - 1} onClick={() => setBank(Math.min(banks - 1, bank + 1))} title={t("Next layer")}>
          ▶
        </Key>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {scenes.map((sc, i) => (
          <Key key={i} w={50} h={32} led="#a78bfa" lit={cur === i} blink={store} idle={!!sc} onClick={() => pick(i)}>
            <span className="text-[11px]">S{i + 1}</span>
          </Key>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">
        <Key w={80} h={30} led="#ef4444" lit={store} blink={store} onClick={() => setStore((v) => !v)}>
          Store
        </Key>
        <Key w={80} h={30} led="#facc15" lit={anySolo} onClick={() => setAll(Object.keys(useMixer.getState().strips), { solo: false })} title={t("Clear every solo")}>
          Clr solo
        </Key>
        <Key w={80} h={30} led="#ef4444" lit={bandMuted} onClick={() => setAll(stageIds, { mute: !bandMuted })} title={t("Mute group: every stage input")}>
          Band mute
        </Key>
        <Key w={80} h={30} led="#f97316" lit={fxMuted} onClick={() => setAll(["sfx"], { mute: !fxMuted })} title={t("Mute group: effects")}>
          FX mute
        </Key>
      </div>
      <Silk className="mt-2">Store → S key saves</Silk>
    </Module>
  );
}

function Master() {
  const t = useT();
  const master = useMixer((m) => m.master);
  const setMaster = useMixer((m) => m.setMaster);
  const reset = useMixer((m) => m.reset);
  const [prev, setPrev] = useState(0.85);
  return (
    <Module title="Main L/R" accent="#60a5fa" style={{ width: 236, flexShrink: 0 }}>
      <div className="flex gap-3">
        <div className="flex flex-col items-center gap-1.5">
          <Oled className="w-full px-1 py-1 text-center">
            <div className="text-[8.5px] tracking-[0.14em] text-zinc-400">MAIN dB</div>
            <div className="text-[13px] font-bold">{db(master)}</div>
          </Oled>
          <div className="flex items-end gap-1">
            <Fader value={master} onChange={setMaster} height={262} color="#f8fafc" />
            <SignalMeter id="master" height={262} />
            <SignalMeter id="master" side="r" height={262} />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-1.5 pt-0.5">
          <Silk>L · R</Silk>
          <Key
            w={96}
            h={46}
            big
            led="#ef4444"
            lit={master === 0}
            blink={master === 0}
            onClick={() => {
              if (master > 0) {
                setPrev(master);
                setMaster(0);
              } else setMaster(prev || 0.85);
            }}
          >
            Mute
          </Key>
          <Key w={96} h={34} led="#60a5fa" onClick={() => setMaster(Math.max(0, master - 0.1))}>
            −3 dB
          </Key>
          <Key w={96} h={34} led="#60a5fa" onClick={() => setMaster(Math.min(1, master + 0.1))}>
            +3 dB
          </Key>
          <Key w={96} h={34} led="#a1a1aa" onClick={reset} title={t("Every channel back to the default")}>
            Reset desk
          </Key>
        </div>
      </div>
    </Module>
  );
}

function Desk({ BANK }: { BANK: number }) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useStageChannels();
  const banks = Math.max(1, Math.ceil(stage.length / BANK));
  const [bankSel, setBank] = useState(0);
  const bank = Math.min(bankSel, banks - 1);
  const slots = stage.slice(bank * BANK, bank * BANK + BANK);
  const all = useRef<ChannelDef[]>([]);
  useEffect(() => {
    all.current = [...stage, ...PLAYBACK];
  }, [stage]);

  useEffect(() => {
    const last = new WeakMap<HTMLElement, number>();
    return onFrame((now) => {
      const el = root.current;
      if (!el) return;
      // every channel feeds the master; only the visible strips have a meter
      const lv = meterLevels(all.current, engine.clock.beat, now / 1000, engine.particles.list.length > 0);
      el.querySelectorAll<HTMLElement>("[data-meter]").forEach((m) => {
        const id = m.dataset.meter!;
        const k = m.dataset.side === "r" ? 0.93 + 0.07 * Math.sin(now / 90) : 1;
        const v = Math.round((lv[id] ?? 0) * k * 40) / 40;
        if (last.get(m) === v) return;
        last.set(m, v);
        m.style.transform = `scaleY(${v})`;
      });
    }, 30);
  }, []);

  return (
    <div ref={root} className="flex h-full items-stretch gap-[10px]">
      <Layers bank={bank} setBank={setBank} banks={banks} size={BANK} total={stage.length} stageIds={stage.map((c) => c.id)} />
      <TouchMix channels={[...stage, ...PLAYBACK]} />
      {Array.from({ length: BANK }, (_, i) => (slots[i] ? <Channel key={slots[i].id} ch={slots[i]} /> : <EmptySlot key={`e${i}`} n={bank * BANK + i + 1} />))}
      <div className="w-px shrink-0 bg-white/10" />
      {PLAYBACK.map((c) => (
        <Channel key={c.id} ch={c} />
      ))}
      <Master />
    </div>
  );
}

/** EQ curve (three bands, ±12 dB) as an SVG path. */
function eqPath(st: Strip, w: number, h: number): string {
  const bands: [number, number][] = [
    [0.12, st.lo],
    [0.5, st.mid],
    [0.88, st.hi],
  ];
  const pts: string[] = [];
  for (let i = 0; i <= 48; i++) {
    const x = i / 48;
    let g = 0;
    for (const [c, db] of bands) g += db * Math.exp(-((x - c) ** 2) / 0.02);
    pts.push(`${(x * w).toFixed(1)},${(h / 2 - (g / 14) * (h / 2)).toFixed(1)}`);
  }
  return `M${pts.join(" L")}`;
}

/**
 * The desk's touchscreen: every channel as a tile (level, live meter, mute), tap one to see
 * its EQ curve and big MUTE / SOLO keys for it.
 */
function TouchMix({ channels }: { channels: ChannelDef[] }) {
  const t = useT();
  const strips = useMixer((m) => m.strips);
  const setStrip = useMixer((m) => m.setStrip);
  const [selId, setSel] = useState<string | null>(null);
  const sel = channels.find((c) => c.id === selId) ?? channels[0];
  const st = sel ? stripOf({ strips }, sel.id) : null;
  return (
    <Module title={t("Touchscreen · overview")} accent="#34d399" style={{ width: 320, flexShrink: 0 }}>
      <TouchScreen className="h-full">
        <div className="flex h-full flex-col gap-2 p-2">
          <div className="grid min-h-0 flex-1 grid-cols-3 content-start gap-1 overflow-y-auto">
            {channels.map((c) => {
              const cs = stripOf({ strips }, c.id);
              const on = sel?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSel(c.id)}
                  className={cx("relative flex h-[42px] items-center gap-1.5 overflow-hidden rounded-md px-1.5 text-left", on ? "bg-white/[0.12] ring-1 ring-white/40" : "bg-white/[0.04]")}
                  style={{ opacity: c.live ? 1 : 0.5 }}
                >
                  <div className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: c.color, width: `${cs.fader * 100}%`, opacity: cs.mute ? 0.25 : 1 }} />
                  <SignalMeter id={c.id} height={26} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11px] font-semibold text-zinc-100">{t(c.label)}</span>
                    <span className={cx("font-mono text-[9.5px]", cs.mute ? "text-red-400" : "text-zinc-500")}>{cs.mute ? "MUTE" : `${db(cs.fader)} dB`}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {sel && st && (
            <div className="flex shrink-0 items-center gap-2 rounded-md bg-black/40 p-1.5">
              <svg width={150} height={58} className="shrink-0 rounded bg-[#05070a]">
                <line x1={0} x2={150} y1={29} y2={29} stroke="#ffffff22" />
                <path d={eqPath(st, 150, 58)} fill="none" stroke={sel.color} strokeWidth={2} />
              </svg>
              <div className="flex flex-1 flex-col gap-1">
                <div className="truncate text-[11px] font-semibold text-zinc-100">{t(sel.label)}</div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => setStrip(sel.id, { mute: !st.mute })} className={cx("h-8 flex-1 rounded-md text-[11px] font-bold", st.mute ? "bg-red-500 text-white" : "bg-white/[0.07] text-zinc-300")}>
                    MUTE
                  </button>
                  <button type="button" onClick={() => setStrip(sel.id, { solo: !st.solo })} className={cx("h-8 flex-1 rounded-md text-[11px] font-bold", st.solo ? "bg-amber-400 text-zinc-950" : "bg-white/[0.07] text-zinc-300")}>
                    SOLO
                  </button>
                  <button type="button" onClick={() => setStrip(sel.id, { lo: 0, mid: 0, hi: 0 })} className="h-8 flex-1 rounded-md bg-white/[0.07] text-[11px] font-bold text-zinc-300">
                    EQ 0
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </TouchScreen>
    </Module>
  );
}

/** Sound desk shown under the stage in console mode (P). */
export default function SoundConsole() {
  const outer = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(1400);

  useLayoutEffect(() => {
    const el = outer.current!;
    const ro = new ResizeObserver(() => setAvail(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // never taller than ~40% of the window: the stage above must stay visible
  const hScale = ((typeof window === "undefined" ? 900 : window.innerHeight) * 0.4) / (DESIGN_H + 14);
  const scale = Math.min(1, hScale, avail / MIN_W);
  const W = avail / scale;

  return (
    <div ref={outer} className="relative shrink-0 overflow-hidden" style={{ height: (DESIGN_H + 14) * scale }}>
      <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: DESIGN_H + 14, transform: `scale(${scale})`, contain: "layout paint" }}>
        <div
          className="absolute inset-x-0 top-0 rounded-t-[20px]"
          style={{
            height: DESIGN_H,
            background: "linear-gradient(180deg, #0d0e12 0%, #08090b 100%)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), 0 -10px 40px rgba(0,0,0,0.7)",
          }}
        >
          <div
            className="absolute inset-x-[40px] top-0 h-[2px] rounded-full"
            style={{ background: "linear-gradient(90deg, transparent, #60a5fa, transparent)", boxShadow: "0 0 14px #60a5fa" }}
          />
          <div className="absolute right-[26px] top-[6px] flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.4em] text-zinc-600">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
            SB-32 · Audio Mixing
          </div>
          <div className="absolute inset-x-[18px] bottom-[10px] top-[24px]">
            <Desk BANK={bankFor(W)} />
          </div>
        </div>
        <div
          className="absolute inset-x-[10px] bottom-0 h-[14px] rounded-b-[12px]"
          style={{ background: "linear-gradient(180deg, #141519 0%, #060607 100%)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.07), 0 4px 10px rgba(0,0,0,0.8)" }}
        />
      </div>
    </div>
  );
}
