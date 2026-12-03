"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, type ReactNode } from "react";
import { monitor } from "@/lib/monitor";

/** A crashing panel must not take the whole page down. */
export default class ErrorBoundary extends Component<{ children: ReactNode; label: string; compact?: boolean }, { error: Error | null; key: number }> {
  state = { error: null as Error | null, key: 0 };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    monitor.error(`${this.props.label}: ${error.message}`);
  }

  render() {
    if (this.state.error) {
      return (
        <div className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-[#0a0a10] text-center ${this.props.compact ? "p-3" : "p-8"}`}>
          <AlertTriangle className="h-6 w-6 text-amber-400" />
          <div className="text-sm font-semibold text-zinc-100">{this.props.label} – something went wrong</div>
          <div className="max-w-md truncate font-mono text-[11px] text-zinc-500">{this.state.error.message}</div>
          <button
            type="button"
            onClick={() => this.setState((s) => ({ error: null, key: s.key + 1 }))}
            className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try again
          </button>
        </div>
      );
    }
    return <div key={this.state.key} className="contents">{this.props.children}</div>;
  }
}
