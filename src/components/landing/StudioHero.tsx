import Link from "next/link";
import { ArrowRight } from "lucide-react";
import styles from "./StudioHero.module.css";

export default function StudioHero() {
  return (
    <section className="site-container site-section">
      <h1 className={styles.heading}>
        Stage design.<br />
        <span className="text-cyan-400">Live lighting.</span>
      </h1>
      <p className="mt-6 max-w-md text-lg leading-relaxed text-zinc-400">
        Build a stage, aim the fixtures and play lighting cues from your keyboard.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-6">
        <Link href="/app" className="site-action">Open studio <ArrowRight size={16} /></Link>
        <a href="#preview" className="text-sm text-zinc-400 hover:text-cyan-400">Try the lighting desk</a>
      </div>
    </section>
  );
}
