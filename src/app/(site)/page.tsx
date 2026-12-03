import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import CuePreview from "@/components/landing/CuePreview";
import StudioHero from "@/components/landing/StudioHero";
import { PRESETS } from "@/lib/presets";

export const metadata: Metadata = {
  title: "Stage Builder | Stage design and lighting",
  description: "Design a concert stage, program lighting cues and play them live in your browser.",
};

export default function Landing() {
  return (
    <main className="bg-[#07070b] font-sans text-zinc-100">
      <div className="pt-16"><StudioHero /></div>
      <section id="preview" aria-labelledby="preview-title" className="site-container site-section scroll-mt-16 border-t border-white/10">
        <h2 id="preview-title" className="mb-6 text-3xl font-medium tracking-tight">Lighting desk</h2>
        <CuePreview />
      </section>
      <div className="site-container site-section border-t border-white/10">
        <section id="stages" aria-labelledby="venues-heading" className="scroll-mt-24">
          <h2 id="venues-heading" className="mb-6 text-3xl font-medium tracking-tight">Venue presets</h2>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {PRESETS.map((venue) => (
              <li key={venue.id}>
                <Link href={`/app?preset=${venue.id}`} className="group flex h-full items-center gap-4 border-b border-white/[0.08] py-4 hover:border-white/15 hover:bg-[#14141b]">
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-zinc-100">{venue.name}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-zinc-400">{venue.tagline}</span>
                  </span>
                  <ArrowUpRight size={16} className="shrink-0 text-zinc-500 group-hover:text-cyan-300" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
