import Link from "next/link";
import StageMark from "@/components/StageMark";

export default function Navbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#07070b]/95 font-sans backdrop-blur">
      <nav aria-label="Main" className="site-container flex h-16 items-center gap-6 text-sm">
        <Link href="/" className="mr-auto flex items-center gap-2.5 font-semibold tracking-tight text-white">
          <StageMark /> Stage Builder
        </Link>
        <Link href="/#stages" className="hidden text-zinc-400 hover:text-white sm:block">Venues</Link>
        <Link href="/how-it-works" className="hidden text-zinc-400 hover:text-white sm:block">How it works</Link>
        <Link href="/app" className="site-action">
          Open studio
        </Link>
      </nav>
    </header>
  );
}
