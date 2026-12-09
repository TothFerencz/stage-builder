import type { Metadata } from "next";
import Link from "next/link";
import HeroRig from "@/components/landing/HeroRig";
import KeyMap from "@/components/landing/KeyMap";
import Reveal from "@/components/landing/Reveal";
import StageViews from "@/components/landing/StageViews";

export const metadata: Metadata = {
  title: "Stage Builder | Design a stage and program its lights",
  description:
    "Build a 2D or 3D stage, program lighting cues, and control the lights live from your browser.",
};

export default function Landing() {
  return (
    <main>
      <HeroRig>
        <h1>Build the stage. Run it live.</h1>
        <p className="hero-lede">
          Build in front, top, or 3D view. Place truss, fixtures, LED walls, and effects, then aim each light. Save looks
          as cues with fade times, set the tempo, and play them from your keyboard or the lighting console.
        </p>
        <div className="hero-actions">
          <Link href="/app" className="btn">Open the studio</Link>
          <Link href="#features" className="btn-quiet">Explore features</Link>
        </div>
      </HeroRig>

      <section id="features" className="sec" aria-labelledby="build-title">
        <Reveal className="site-container split">
          <div className="sec-head">
            <h2 id="build-title" className="wide">Lay out the rig</h2>
            <p>
              Assemble decks, truss, PA, fixtures, LED walls, and effects into a stage plan. Switch between front, top, and
              3D views, then move, rotate, resize, and aim each piece. Snapping and undo make it easy to refine the layout.
            </p>
          </div>
          <div className="feature-points">
            <article className="feature-point">
              <h3 className="h3">Plan in three views</h3>
              <p>Check the stage from the front, map the floor from above, or orbit the 3D scene.</p>
            </article>
            <article className="feature-point">
              <h3 className="h3">Place and adjust</h3>
              <p>Move, rotate, resize, duplicate, and align equipment on the grid.</p>
            </article>
            <article className="feature-point">
              <h3 className="h3">Keep your work</h3>
              <p>Undo edits, save projects in the browser, or export and import a project file.</p>
            </article>
          </div>
        </Reveal>
        <Reveal delay={120} className="site-container">
          <StageViews />
        </Reveal>
      </section>

      <section className="sec" aria-labelledby="light-title">
        <Reveal delay={80} className="site-container split">
          <div className="sec-head">
            <h2 id="light-title" className="wide">Program the look</h2>
            <p>
              Set intensity, color, and movement for a fixture or a group. Layer chases and movement effects, put content
              on the LED wall, and tap the tempo to keep changes in time.
            </p>
          </div>
          <div className="feature-points">
            <article className="feature-point">
              <h3 className="h3">Work by group</h3>
              <p>Adjust a set of fixtures together, or select one light for a precise change.</p>
            </article>
            <article className="feature-point">
              <h3 className="h3">Build movement</h3>
              <p>Pan and tilt moving heads with sweeps, circles, fans, and other patterns.</p>
            </article>
            <article className="feature-point">
              <h3 className="h3">Add effects</h3>
              <p>Run color and dimmer chases, LED content, and stage effects alongside the lights.</p>
            </article>
          </div>
        </Reveal>
      </section>

      <section className="sec" aria-labelledby="play-title">
        <Reveal delay={80} className="site-container">
          <div className="sec-head">
            <h2 id="play-title" className="wide">Save cues. Play live.</h2>
            <p>
              Record a look to a key, choose its fade time, and attach effect triggers. Fire cues from the keyboard or switch
              to the console for faders, executors, and GO/BACK control.
            </p>
          </div>
          <KeyMap />
          <div className="play-notes">
            <div>
              <h3 className="h3">Tap the tempo</h3>
              <p>Tap T on the beat to set the tempo for time-based effects.</p>
            </div>
            <div>
              <h3 className="h3">Take the console</h3>
              <p>Press P to open the console, with faders, encoders, flash keys, and cue controls.</p>
            </div>
            <div>
              <h3 className="h3">Fire the effects</h3>
              <p>Trigger confetti, CO₂, sparks, flames, and fog from a cue or the effects panel.</p>
            </div>
          </div>
        </Reveal>
      </section>

      <section className="closing" aria-labelledby="closing-title">
        <Reveal className="site-container">
          <h2 id="closing-title" className="wide">Ready when you are.</h2>
          <p>Start designing and play your cues live.</p>
          <Link href="/app" className="btn">Open the studio</Link>
        </Reveal>
      </section>
    </main>
  );
}

