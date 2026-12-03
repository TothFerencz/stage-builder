import { Big_Shoulders, Instrument_Sans, Unbounded } from "next/font/google";
import Link from "next/link";
import Navbar from "@/components/landing/Navbar";

const display = Big_Shoulders({ subsets: ["latin", "latin-ext"], variable: "--font-lp-display" });
const head = Unbounded({ subsets: ["latin", "latin-ext"], variable: "--font-lp-head" });
const body = Instrument_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-lp-body" });

/** Marketing pages: landing and how-it-works share the floating navbar and footer. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} ${head.variable} ${body.variable} lp-landing min-h-dvh overflow-x-hidden bg-[#05050a] font-lp text-[#eef0f6]`}>
      <Navbar />
      {children}
      <footer className="border-t border-white/10 bg-[#07070b] font-sans">
        <div className="site-container flex flex-wrap items-center justify-between gap-6 py-8 text-sm text-zinc-400">
          <span className="font-sans text-sm font-semibold tracking-tight text-zinc-100">Stage Builder</span>
          <div className="flex flex-wrap gap-6">
            <Link href="/how-it-works" className="hover:text-[#eef0f6]">
              How it works
            </Link>
            <Link href="/#stages" className="hover:text-[#eef0f6]">
              Stages
            </Link>
            <Link href="/app" className="hover:text-[#eef0f6]">
              Open the studio
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
