import type { Metadata } from "next";
import Link from "next/link";
import Reveal from "@/components/landing/Reveal";

export const metadata: Metadata = {
  title: "Changelog | Stage Builder",
  description: "Product and website updates for Stage Builder.",
};

const UPDATES = [
  {
    date: "2026-12-04",
    displayDate: "4 December 2026",
    label: "Studio update",
    title: "Planning tools and studio workflow",
    items: [
      "Added a cable-plan view for power, DMX, audio, video, and network, with auto-wiring, connection checks, cable estimates, and CSV export.",
      "Added first-person walk controls in 3D and a dedicated LED/video console alongside the lighting console.",
      "Refined the landing and How it works pages, added scroll reveals and this changelog, updated the mixer-inspired brand mark and favicon, and expanded the project documentation.",
    ],
  },
  {
    date: "2026-12-03",
    displayDate: "3 December 2026",
    label: "First release",
    title: "Stage Builder studio",
    items: [
      "Introduced a browser-based stage editor with front, top, and 3D views, a searchable equipment store, editable stage designs, and project save/import/export.",
      "Added fixture programming, keyboard cues, automatic beat-timed shows, simulated effects, LED content, and interactive lighting controls.",
      "Added DMX patching and USB input/output for compatible interfaces, plus performance monitoring and graphics-quality controls.",
    ],
  },
];

export default function ChangelogPage() {
  return (
    <main>
      <header className="how-hero">
        <Reveal className="site-container how-hero-content">
          <p className="eyebrow">Product updates</p>
          <h1 className="wide">Changelog</h1>
          <p className="how-lede">New work in the Stage Builder studio and website.</p>
        </Reveal>
      </header>

      <section className="sec" aria-label="Release notes">
        <div className="site-container">
          <ol className="changelog-list">
            {UPDATES.map((update, index) => (
              <Reveal key={update.date} as="li" delay={index * 100} className="changelog-entry">
                <div className="changelog-date-column">
                  <time className="changelog-date" dateTime={update.date}>{update.displayDate}</time>
                </div>
                <article className="changelog-card">
                  <div className="changelog-card-head">
                    <span className="changelog-label">{update.label}</span>
                    {index === 0 && <span className="changelog-latest">Latest</span>}
                  </div>
                  <h2 className="wide">{update.title}</h2>
                  <ul>
                    {update.items.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </article>
              </Reveal>
            ))}
          </ol>
          <Reveal delay={180} className="changelog-cta">
            <p>Want the full feature overview?</p>
            <Link href="/how-it-works">See how it works <span aria-hidden>→</span></Link>
          </Reveal>
        </div>
      </section>
    </main>
  );
}
