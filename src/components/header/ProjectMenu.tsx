"use client";

import { BookmarkCheck, Download, FilePlus2, FolderOpen, LayoutTemplate, RotateCcw, Save, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { engine } from "@/lib/engine";
import { findPreset, listPresetOverrides, resetPresetOverride, resolvePreset, savePresetOverride } from "@/lib/presets/overrides";
import type { ProjectFile } from "@/lib/types";
import { askConfirm } from "@/lib/confirm";
import { tr } from "@/lib/i18n";
import { deleteProjectLocal, DEFAULT_FX, hasChanges, listSavedProjects, markClean, saveProjectLocal, useStage, validateProject } from "@/store/useStage";
import { Menu, MenuItem } from "./Menu";

/** Asks before something replaces a stage with unsaved changes. */
export async function okToReplace(what: string): Promise<boolean> {
  if (!hasChanges()) return true;
  return askConfirm({
    title: tr("Replace the current stage with “{name}”?", { name: what }),
    body: tr("Your changes since the last save will be lost. Save first, or undo with ⌘Z afterwards."),
    ok: tr("Replace"),
    danger: true,
  });
}

function exportJson() {
  const { toProject, projectName } = useStage.getState();
  const blob = new Blob([JSON.stringify(toProject(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${projectName.replace(/[^\p{L}\p{N}_-]+/gu, "_") || "stage"}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** "Project" dropdown: presets, new / save / export / import and saved projects. */
export default function ProjectMenu({ notify, openPresets }: { notify: (m: string) => void; openPresets: () => void }) {
  const [saved, setSaved] = useState<Record<string, ProjectFile>>({});
  const importRef = useRef<HTMLInputElement>(null);
  const { loadProject, toProject } = useStage.getState();
  const preset = findPreset(useStage((s) => s.presetId));

  return (
    <>
      <Menu label="Project" icon={<FolderOpen />}>
        {(close) => (
          <>
            <MenuItem icon={<LayoutTemplate />} onClick={() => (close(), openPresets())}>
              Browse stages…
            </MenuItem>
            <MenuItem
              icon={<FilePlus2 />}
              onClick={async () => {
                close();
                if (!(await okToReplace(tr("Empty project")))) return;
                loadProject({ app: "stage-builder", version: 2, name: "New stage", objects: [], fx: DEFAULT_FX, cues: [] });
                engine.particles.clear();
              }}
            >
              Empty project
            </MenuItem>
            <div className="my-1 h-px bg-white/[0.06]" />
            <MenuItem
              icon={<Save />}
              hint="⌘S"
              onClick={() => {
                saveProjectLocal(toProject());
                markClean();
                notify(`Saved: “${useStage.getState().projectName}”`);
                close();
              }}
            >
              Save to browser
            </MenuItem>
            {preset && (
              <>
                <MenuItem
                  icon={<BookmarkCheck />}
                  onClick={() => {
                    savePresetOverride(preset.id, toProject());
                    markClean();
                    notify(`Stage updated: “${preset.name}”`);
                    close();
                  }}
                >
                  Save changes to this stage
                </MenuItem>
                {preset.id in listPresetOverrides() && (
                  <MenuItem
                    icon={<RotateCcw />}
                    onClick={async () => {
                      close();
                      const yes = await askConfirm({
                        title: tr("Reset “{name}”?", { name: tr(preset.name) }),
                        body: tr("The stage goes back to the original. Your saved changes to this stage will be lost."),
                        ok: tr("Reset"),
                        danger: true,
                      });
                      if (!yes) return;
                      resetPresetOverride(preset.id);
                      engine.particles.clear();
                      loadProject(resolvePreset(preset));
                      notify(`${preset.name} reset to the original`);
                    }}
                  >
                    Reset stage to original
                  </MenuItem>
                )}
              </>
            )}
            <MenuItem icon={<Download />} onClick={() => (exportJson(), close())}>
              Export JSON
            </MenuItem>
            <MenuItem icon={<Upload />} onClick={() => (importRef.current?.click(), close())}>
              Import JSON…
            </MenuItem>
            <div className="my-1 h-px bg-white/[0.06]" />
            <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Saved projects</div>
            <SavedList
              saved={saved}
              refresh={() => setSaved(listSavedProjects())}
              onLoad={async (p) => {
                close();
                if (!(await okToReplace(p.name))) return;
                loadProject(p);
                notify(`Loaded: “${p.name}”`);
              }}
            />
          </>
        )}
      </Menu>
      <input
        ref={importRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            const proj = validateProject(JSON.parse(await f.text()));
            if (!(await okToReplace(proj.name || f.name))) return;
            loadProject(proj);
            notify(`Imported: ${f.name}`);
          } catch (err) {
            notify(err instanceof Error ? err.message : "Invalid file");
          }
        }}
      />
    </>
  );
}

function SavedList({ saved, refresh, onLoad }: { saved: Record<string, ProjectFile>; refresh: () => void; onLoad: (p: ProjectFile) => void }) {
  useEffect(() => refresh(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const entries = Object.entries(saved);
  if (!entries.length) return <div className="px-2.5 py-2 text-xs text-zinc-500">No saved projects yet.</div>;
  return (
    <div className="max-h-64 overflow-y-auto">
      {entries.map(([n, p]) => (
        <div key={n} className="group flex items-center rounded-lg hover:bg-white/[0.06]">
          <button type="button" className="flex-1 truncate px-2.5 py-1.5 text-left text-[13px] text-zinc-200" onClick={() => onLoad(p)}>
            {n} <span className="text-[11px] text-zinc-500">· {p.objects.length} items</span>
          </button>
          <button
            type="button"
            title="Delete"
            className="px-2 text-zinc-600 opacity-0 hover:text-red-400 group-hover:opacity-100"
            onClick={async (e) => {
              e.stopPropagation();
              const yes = await askConfirm({
                title: tr("Delete the saved project “{name}”?", { name: n }),
                body: tr("It is removed from this browser for good."),
                ok: tr("Delete"),
                danger: true,
              });
              if (!yes) return;
              deleteProjectLocal(n);
              refresh();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
