import { Archivo } from "next/font/google";
import Link from "next/link";
import StageMark from "@/components/StageMark";
import "./site.css";

const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-site" });

/** Marketing pages: landing and how-it-works share the nav and footer. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${archivo.variable} site min-h-dvh overflow-x-clip`}>
      <header className="nav">
        <nav aria-label="Main" className="site-container">
          <Link href="/" className="nav-brand">
            <StageMark /> Stage Builder
          </Link>
          <Link href="/#features" className="nav-link">Features</Link>
          <Link href="/how-it-works" className="nav-link">How it works</Link>
          <Link href="/app" className="btn btn-sm">Open the studio</Link>
        </nav>
      </header>
      {children}
      <footer className="footer">
        <div className="site-container">
          <span>Stage Builder runs in your browser. No install, no account.</span>
          <span className="footer-credit">Powered by @tothferencz</span>
          <nav aria-label="Footer">
            <Link href="/how-it-works">How it works</Link>
            <Link href="/changelog">Changelog</Link>
            <Link href="/#features">Features</Link>
            <Link href="/app">Open the studio</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
