import type { Metadata } from "next";
import Link from "next/link";
import { ITEM_ICONS } from "@/components/icons";
import Reveal from "@/components/landing/Reveal";
import { CATALOG, CATEGORIES } from "@/lib/catalog";
import { COLOR_FX, DIMMER_FX, LED_MODES, MOVEMENTS } from "@/lib/constants";
import { SHOWS } from "@/lib/shows";

export const metadata: Metadata = {
  title: "How it works – Stage Builder",
  description:
    "From an empty floor to a programmed show: pick a venue, build the stage, light it, store cues and play it live or over DMX.",
};

const STEPS = [
  {
    title: "Pick a venue",
    tools: ["Venue gallery", "DMX patch", "Cues on keys"],
    lead: "Start from one of twelve rigged stages, from a jazz lounge to a stadium tour, or from an empty floor. Every venue comes patched, with its cues already on your keys.",
  },
  {
    title: "Build the stage",
    tools: ["Store", "Snapping", "Aim handle", "Front, top, 3D"],
    lead: "Open the store and drag in decks, truss, PA, LED walls, fixtures and effect machines. Move, resize and rotate in front, top or 3D view. Drag a light's yellow handle to aim it.",
  },
  {
    title: "Light it",
    tools: ["Groups", "Effects", "Tap tempo"],
    lead: "Give each light a color and a group, then layer effects on top: movement for the moving heads, dimmer chases, color runs and LED wall content. Tap the tempo and everything locks to your beat.",
  },
  {
    title: "Store cues",
    tools: ["Record", "Fade times", "Key assign", "SFX triggers"],
    lead: "When a look is right, record it as a cue. Each cue gets a key, a fade time and the effect machines it fires, so a whole song section is one keystroke away.",
  },
  {
    title: "Play it live",
    tools: ["Lighting console", "GO", "Automatic shows"],
    lead: "Switch to the lighting console for faders, encoders, flash keys and a GO button. Or start an automatic show and let it run the build-ups and drops for you.",
  },
  {
    title: "Run real fixtures",
    tools: ["Enttec USB Pro", "DMX out", "DMX in"],
    lead: "The rig is auto-patched to a DMX universe. Connect an Enttec USB Pro to drive real lights, or take control of the virtual stage from your own desk.",
  },
];

const EFFECTS: { name: string; items: string[] }[] = [
  {
    name: "Movement",
    items: MOVEMENTS.filter((m) => m.id !== "none").map((m) => m.label),
  },
  {
    name: "Dimmer",
    items: DIMMER_FX.filter((m) => m.id !== "none").map((m) => m.label),
  },
  {
    name: "Color",
    items: COLOR_FX.filter((m) => m.id !== "none").map((m) => m.label),
  },
  {
    name: "LED wall",
    items: LED_MODES.filter((m) => m.id !== "off").map((m) => m.label),
  },
];

const KEYS: [string, string][] = [
  ["1 to 0, Q W E Y U I O", "Play a cue"],
  ["T", "Tap the tempo"],
  ["Shift T", "Follow mode: lights step only when you tap"],
  ["B", "Blackout"],
  ["S, C, R", "Strobe, chase, rainbow"],
  ["P", "Lighting console"],
  ["A", "Open the store"],
  ["Tab", "Front, top and 3D view"],
  ["Cmd Z, Cmd D", "Undo, duplicate"],
];

export default function HowItWorks() {
  return (
    <>
      <header className="relative overflow-hidden bg-[#05050a] pb-20 pt-40 sm:pb-28 sm:pt-48">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[120%] bg-[radial-gradient(45%_60%_at_70%_0%,rgba(167,139,250,0.16),transparent)]" />
        <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
          <h1 className="text-[#eef0f6] font-display text-[clamp(3.4rem,8vw,7.5rem)] font-light uppercase leading-[0.86]">
            <span className="lp-line">
              <span style={{ "--d": "100ms" } as React.CSSProperties}>
                How it works
              </span>
            </span>
          </h1>
          <p
            className="lp-fade mt-7 max-w-xl text-[19px] leading-[1.6] text-[#c3c6d4]"
            style={{ "--d": "450ms" } as React.CSSProperties}
          >
            From an empty floor to a programmed show in six steps. No install,
            no account: it all runs in your browser.
          </p>
        </div>
      </header>

      <section className="pb-12">
        <ol className="mx-auto max-w-4xl px-5 sm:px-8">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="relative grid grid-cols-[3.5rem_1fr] gap-x-6 pb-16 sm:grid-cols-[5rem_1fr] sm:gap-x-10 sm:pb-20"
            >
              {i < STEPS.length - 1 && (
                <span
                  className="absolute bottom-0 left-[1.75rem] top-20 w-px bg-gradient-to-b from-white/15 to-transparent sm:left-[2.5rem]"
                  aria-hidden
                />
              )}
              <Reveal>
                <span className="block text-center font-display text-[64px] font-thin leading-[0.9] text-[#a78bfa] sm:text-[80px]">
                  {i + 1}
                </span>
              </Reveal>
              <Reveal delay={100} className="pt-2">
                <h2 className="font-display text-[clamp(2rem,4vw,3rem)] font-light uppercase leading-[0.95] text-[#eef0f6]">
                  {s.title}
                </h2>
                <p className="mt-4 max-w-xl text-[16.5px] leading-[1.65] text-[#8e92a6]">
                  {s.lead}
                </p>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {s.tools.map((t) => (
                    <li
                      key={t}
                      className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[13px] text-[#c3c6d4]"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-24 bg-[#09090f] py-24 sm:mt-32 sm:py-36">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <Reveal
            as="h2"
            className="font-display text-[clamp(2.6rem,5.5vw,4.75rem)] font-light uppercase leading-[0.92]"
          >
            What is inside
          </Reveal>
          <Reveal
            as="p"
            delay={100}
            className="mt-6 max-w-xl text-[18px] leading-[1.6] text-[#8e92a6]"
          >
            {CATALOG.length} kinds of gear,{" "}
            {EFFECTS.reduce((n, e) => n + e.items.length, 0)} effects and{" "}
            {SHOWS.length} automatic shows.
          </Reveal>

          <Reveal
            delay={150}
            className="mt-16 rounded-3xl border border-[#1a1b24] bg-[#05050a]/60 p-6 sm:p-10"
          >
            <h3 className="text-[15px] font-semibold">Gear</h3>
            <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
              {CATEGORIES.map((cat) => (
                <div key={cat.id}>
                  <div className="mb-3 flex items-center gap-2 text-[13px] text-[#7d8196]">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ background: cat.color }}
                    />
                    {cat.label}
                  </div>
                  <ul className="space-y-2.5">
                    {CATALOG.filter((c) => c.category === cat.id).map((c) => {
                      const Icon = ITEM_ICONS[c.type];
                      return (
                        <li
                          key={c.type}
                          className="flex items-center gap-2.5 text-[14px] text-[#d6d9e4]"
                        >
                          <Icon
                            className="h-4 w-4 shrink-0"
                            style={{ color: cat.color }}
                            strokeWidth={1.6}
                            aria-hidden
                          />
                          {c.label}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </Reveal>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Reveal className="rounded-3xl border border-[#1a1b24] bg-[#05050a]/60 p-6 sm:p-10">
              <h3 className="text-[15px] font-semibold">Effects</h3>
              <div className="mt-6 space-y-6">
                {EFFECTS.map((e) => (
                  <div key={e.name}>
                    <div className="mb-1.5 text-[13px] text-[#7d8196]">
                      {e.name}
                    </div>
                    <p className="text-[14px] leading-[1.85] text-[#d6d9e4]">
                      {e.items.join(", ")}
                    </p>
                  </div>
                ))}
              </div>
            </Reveal>
            <Reveal
              delay={120}
              className="rounded-3xl border border-[#1a1b24] bg-[#05050a]/60 p-6 sm:p-10"
            >
              <h3 className="text-[15px] font-semibold">Automatic shows</h3>
              <ul className="mt-6 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
                {SHOWS.map((sh) => (
                  <li
                    key={sh.id}
                    className="flex items-center gap-2.5 text-[14px] text-[#d6d9e4]"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        background: sh.color,
                        boxShadow: `0 0 8px ${sh.color}`,
                      }}
                    />
                    {sh.name}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="bg-[#05050a] py-24 sm:py-36">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Reveal
              as="h2"
              className="font-display text-[clamp(2.6rem,5.5vw,4.75rem)] font-light uppercase leading-[0.92]"
            >
              Keys worth knowing
            </Reveal>
            <Reveal
              as="p"
              delay={100}
              className="mt-6 max-w-sm text-[17px] leading-[1.6] text-[#8e92a6]"
            >
              The whole show runs from the keyboard. Press ? in the studio for
              the full list.
            </Reveal>
          </div>
          <Reveal delay={150} className="lg:col-span-7">
            <dl className="overflow-hidden rounded-3xl border border-[#1a1b24]">
              {KEYS.map(([k, v], i) => (
                <div
                  key={k}
                  className={`flex items-center justify-between gap-6 px-6 py-4 ${i % 2 ? "bg-[#09090f]" : "bg-[#05050a]/60"}`}
                >
                  <dt>
                    <kbd className="rounded-lg border border-[#2a2c38] border-b-[3px] bg-[#12131a] px-2.5 py-1 font-lp text-[13px] text-[#eef0f6]">
                      {k}
                    </kbd>
                  </dt>
                  <dd className="text-right text-[14.5px] text-[#a3a7b8]">
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#09090f] py-28 sm:py-40">
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%] bg-[radial-gradient(50%_80%_at_50%_100%,rgba(232,121,249,0.13),transparent)]" />
        <div className="relative mx-auto max-w-6xl px-5 text-center sm:px-8">
          <Reveal
            as="h2"
            className="font-display text-[clamp(3rem,7vw,6rem)] font-light uppercase leading-[0.9]"
          >
            Ready when you are
          </Reveal>
          <Reveal delay={150} className="mt-10">
            <Link href="/app" className="lp-btn">
              Open the studio
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
