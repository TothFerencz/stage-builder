"use client";

import { GraduationCap, Keyboard, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { GLOBAL_KEYS, MODE_KEYS, MODES, type Shortcut } from "@/lib/shortcuts";
import { Btn, Kbd } from "../ui";

/** All keyboard shortcuts, grouped by work mode. Same list as the hint bar and useShortcuts. */
export default function HelpModal({ onClose, openTour }: { onClose: () => void; openTour: () => void }) {
  const t = useT();
  const sections: { title: string; hint?: string; keys: Shortcut[] }[] = [
    { title: t("Everywhere"), keys: GLOBAL_KEYS },
    ...MODES.map((m) => ({ title: t(m.label), hint: t(m.hint), keys: MODE_KEYS[m.id] })),
  ];
  return (
    <div className="sb-backdrop fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6" onMouseDown={onClose}>
      <div className="sb-modal max-h-full w-full max-w-lg overflow-y-auto p-4 sm:p-7" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Keyboard className="h-5 w-5 text-brand-300" />
            {t("Keyboard shortcuts")}
          </h2>
          <button type="button" onClick={onClose} title={t("Close")} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-xs leading-5 text-zinc-500">{t("The mode keys only work in their mode. Switch modes with Tab or the buttons at the top.")}</p>
        {sections.map((s) => (
          <section key={s.title} className="mt-4">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-300">{s.title}</h3>
            {s.hint && <p className="mt-0.5 text-[11px] text-zinc-500">{s.hint}</p>}
            <div className="mt-1 divide-y divide-white/[0.05]">
              {s.keys.map((k) => (
                <div key={k.keys + k.label} className="flex items-center justify-between gap-4 py-2 text-sm">
                  <Kbd className="shrink-0 text-[11px]">{t(k.keys)}</Kbd>
                  <span className="text-right text-zinc-300">{t(k.label)}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
        <p className="mt-4 text-xs leading-5 text-zinc-500">
          {t("Drag looks or cues onto the keys above the stage (Light show). A cue key wins over a shortcut on the same key.")}
        </p>
        <Btn onClick={openTour} className="mt-4 w-full py-2">
          <GraduationCap />
          {t("Restart the tour")}
        </Btn>
      </div>
    </div>
  );
}
