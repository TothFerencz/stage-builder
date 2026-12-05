"use client";

import { AlertTriangle, HelpCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { answerConfirm, useConfirm } from "@/lib/confirm";
import { useT } from "@/lib/i18n";
import { cx } from "../ui";

/** Renders the pending askConfirm() question. Enter confirms, Escape cancels. */
export default function ConfirmModal() {
  const req = useConfirm((s) => s.req);
  const t = useT();
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!req) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") {
        // the editor's own shortcuts must not see this key
        e.preventDefault();
        e.stopImmediatePropagation();
        answerConfirm(e.key === "Enter");
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [req]);

  if (!req) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => answerConfirm(false)}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={req.title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] rounded-2xl border border-white/[0.1] bg-[#1b1c20] p-5 shadow-2xl shadow-black"
      >
        <div className="flex gap-3">
          <div
            className={cx(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl [&>svg]:h-4.5 [&>svg]:w-4.5",
              req.danger ? "bg-red-500/15 text-red-300" : "bg-brand-400/15 text-brand-300",
            )}
          >
            {req.danger ? <AlertTriangle /> : <HelpCircle />}
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-white">{req.title}</div>
            {req.body && <p className="mt-1.5 text-[13px] leading-5 text-zinc-400">{req.body}</p>}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => answerConfirm(false)}
            className="rounded-lg border border-white/[0.08] bg-white/[0.04] px-3.5 py-2 text-[13px] font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white"
          >
            {req.cancel ?? t("Cancel")}
          </button>
          <button
            ref={okRef}
            type="button"
            onClick={() => answerConfirm(true)}
            className={cx(
              "rounded-lg px-3.5 py-2 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white/40",
              req.danger ? "bg-red-500 text-white hover:bg-red-400" : "bg-brand-400 text-zinc-950 hover:bg-brand-300",
            )}
          >
            {req.ok ?? t("OK")}
          </button>
        </div>
      </div>
    </div>
  );
}
