import type { Metadata } from "next";
import Link from "next/link";
import KeyMap from "@/components/landing/KeyMap";
import Reveal from "@/components/landing/Reveal";

export const metadata: Metadata = {
  title: "How it works | Stage Builder",
  description:
    "Build a stage, shape the lighting, save cues, and control them live from your browser.",
};

const STEPS = [
  {
    title: "Build the rig",
    lead: "Place decks, truss, speakers, fixtures, LED walls, and effect machines. Move and resize equipment, snap it to the grid, and aim lights with their handles.",
    tools: ["Front, top, and 3D views", "Grid snapping", "Move, rotate, resize"],
  },
  {
    title: "Program the look",
    lead: "Set intensity, color, and movement for individual fixtures or groups. Add chases and movement effects, then tap the tempo to keep them in time.",
    tools: ["Fixture groups", "Color and movement", "Tap tempo"],
  },
  {
    title: "Save and play cues",
    lead: "Record a lighting state to a key, choose its fade time, and attach effect triggers. Play cues from the keyboard or use the console for hands-on control.",
    tools: ["Cue keys", "Fade times", "Console and executors"],
  },
];

export default function HowItWorks() {
  return (
    <main>
      <header className="how-hero">
        <Reveal className="site-container how-hero-content">
          <p className="eyebrow">How it works</p>
          <h1 className="wide">Build a stage. Program it. Play it live.</h1>
          <p className="how-lede">
            Stage Builder brings stage layout, lighting control, and cue playback into one browser workspace.
          </p>
        </Reveal>
      </header>

      <section className="sec" aria-labelledby="steps-title">
        <div className="site-container">
          <Reveal className="sec-head">
            <h2 id="steps-title" className="wide">From layout to live control</h2>
          </Reveal>
          <ol className="how-steps">
            {STEPS.map((step, index) => (
              <Reveal key={step.title} as="li" delay={index * 100} className="how-step">
                <span className="how-step-number" aria-hidden>{String(index + 1).padStart(2, "0")}</span>
                <h3 className="wide">{step.title}</h3>
                <p>{step.lead}</p>
                <ul>
                  {step.tools.map((tool) => <li key={tool}>{tool}</li>)}
                </ul>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="sec" aria-labelledby="keys-title">
        <div className="site-container split">
          <Reveal className="sec-head">
            <h2 id="keys-title" className="wide">Keyboard when you need speed</h2>
            <p>Number keys trigger cues. Use the live controls for quick changes, or press <strong>P</strong> to open the lighting console.</p>
          </Reveal>
          <Reveal delay={120} className="how-keyboard">
            <KeyMap />
          </Reveal>
        </div>
      </section>

      <section className="closing" aria-labelledby="closing-title">
        <Reveal className="site-container">
          <h2 id="closing-title" className="wide">Ready when you are.</h2>
          <p>Build your rig and start programming.</p>
          <Link href="/app" className="btn">Open the studio</Link>
        </Reveal>
      </section>
    </main>
  );
}
