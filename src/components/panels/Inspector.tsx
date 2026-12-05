"use client";

import { ArrowDown, ArrowUp, Cable, Copy, Layers, Lock, LockOpen, MousePointerClick, Play, Trash2, X } from "lucide-react";
import { CATALOG_BY_TYPE } from "@/lib/catalog";
import { footprint } from "@/lib/dmx";
import { useT } from "@/lib/i18n";
import { engine } from "@/lib/engine";
import { GROUPS, LED_MODES, SFX_GROUPS } from "@/lib/constants";
import { musicalRate, rateLabel } from "@/lib/fx";
import { clearLayer, LAYER_LABEL, layerName } from "@/lib/lightPresets";
import type { LayerSlot, LightProps, SfxProps, StageObject } from "@/lib/types";
import { canMove, useStage } from "@/store/useStage";
import { ITEM_ICONS } from "../icons";
import { Btn, ColorPicker, Empty, NumField, Section, Segmented, Slider, Toggle } from "../ui";

const RATES = [0.25, 0.5, 1, 2, 4];

/** Effect layers running on the fixture(s): rate and remove per layer. */
function LayerList({ ids, light }: { ids: string[]; light: LightProps }) {
  const mapLights = useStage((s) => s.mapLights);
  const layers = light.layers;
  if (!layers || !Object.keys(layers).length) {
    return <div className="text-[11px] text-zinc-500">No effect layers. Drag presets from the Presets tab onto the light.</div>;
  }
  const setRate = (slot: LayerSlot, speed: number) =>
    mapLights(ids, (l) => {
      const cur = l.layers?.[slot];
      return cur ? { layers: { ...l.layers, [slot]: { ...cur, speed } } } : {};
    }, `layer-rate-${slot}-${ids.join()}`);
  return (
    <div className="space-y-1.5">
      {(["move", "dim", "color"] as const)
        .filter((slot) => layers[slot])
        .map((slot) => (
          <div key={slot} className="rounded-lg border border-white/[0.06] bg-black/20 p-1.5">
            <div className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">{LAYER_LABEL[slot]}</span>
              <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-zinc-100">{layerName(slot, layers)}</span>
              <button
                type="button"
                title="Remove this layer"
                onClick={() => mapLights(ids, (l) => clearLayer(l, slot))}
                className="rounded p-0.5 text-zinc-500 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <Segmented
              className="mt-1"
              value={String(musicalRate(layers[slot]!.speed))}
              onChange={(v) => setRate(slot, Number(v))}
              options={RATES.map((r) => ({ id: String(r), label: rateLabel(r) }))}
            />
          </div>
        ))}
    </div>
  );
}

export function LightControls({ ids, light }: { ids: string[]; light: LightProps }) {
  const updateLights = useStage((s) => s.updateLights);
  const up = (patch: Partial<LightProps>, key: string) => updateLights(ids, patch, `light-${key}-${ids.join()}`);
  return (
    <>
      <Toggle on={light.on} onChange={(on) => up({ on }, "on")} label={<span>On</span>} />
      <ColorPicker value={light.color} onChange={(color) => up({ color }, "color")} />
      <Slider label="Intensity" value={light.intensity} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(intensity) => up({ intensity }, "int")} />
      <Slider label="Pan" value={light.pan} min={-180} max={180} unit="°" accent="cool" onChange={(pan) => up({ pan }, "pan")} />
      <Slider label="Tilt" value={light.tilt} min={-80} max={80} unit="°" accent="cool" onChange={(tilt) => up({ tilt }, "tilt")} />
      <Slider label="Beam angle" value={light.beam} min={2} max={60} unit="°" onChange={(beam) => up({ beam }, "beam")} />
      <Slider
        label="Fixture strobe"
        value={light.strobe ?? 0}
        min={0}
        max={25}
        step={0.5}
        accent="amber"
        format={(v) => (v ? `${v} Hz` : "off")}
        onChange={(strobe) => up({ strobe }, "strobe")}
      />
      <div>
        <div className="mb-1 text-[11.5px] text-zinc-400">Group</div>
        <Segmented value={light.group} onChange={(group) => up({ group }, "group")} options={GROUPS.map((g) => ({ id: g, label: g }))} />
      </div>
    </>
  );
}

export function SfxControls({ ids, sfx }: { ids: string[]; sfx: SfxProps }) {
  const updateSfx = useStage((s) => s.updateSfx);
  const up = (patch: Partial<SfxProps>, key: string) => updateSfx(ids, patch, `sfx-${key}-${ids.join()}`);
  return (
    <>
      <Btn variant="primary" className="w-full py-2" onClick={() => engine.fire(ids)}>
        <Play />
        Fire
      </Btn>
      {sfx.kind === "fog" && <Toggle on={sfx.on} onChange={(on) => up({ on }, "on")} label="Continuous fog" />}
      {sfx.kind === "confetti" && (
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11.5px] text-zinc-400">
            Color
            <Btn size="sm" active={sfx.color === "multi"} onClick={() => up({ color: "multi" }, "color")}>
              Multicolor
            </Btn>
          </div>
          <ColorPicker value={sfx.color === "multi" ? "#ffffff" : sfx.color} onChange={(color) => up({ color }, "color")} />
        </div>
      )}
      <Slider label="Duration" value={sfx.duration} min={0.2} max={10} step={0.1} unit=" s" onChange={(duration) => up({ duration }, "dur")} />
      <Slider label="Power" value={sfx.power} min={0.1} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} accent="amber" onChange={(power) => up({ power }, "pow")} />
      <Slider label="Launch angle" value={sfx.angle} min={-60} max={60} unit="°" accent="cool" onChange={(angle) => up({ angle }, "ang")} />
      <div>
        <div className="mb-1 text-[11.5px] text-zinc-400">SFX group</div>
        <Segmented value={sfx.group} onChange={(group) => up({ group }, "grp")} options={SFX_GROUPS.map((g) => ({ id: g, label: g }))} />
      </div>
    </>
  );
}

function Single({ o }: { o: StageObject }) {
  const update = useStage((s) => s.updateObjects);
  const view = useStage((s) => s.view);
  const up = (patch: Partial<StageObject>, key: string) => update([o.id], patch, `${key}-${o.id}`);
  const Icon = ITEM_ICONS[o.type];
  const fp = footprint(o);
  return (
    <>
      <div className="mx-2 mt-2 flex items-center gap-3 rounded-xl border border-white/[0.06] bg-gradient-to-br from-white/[0.05] to-transparent p-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-400/10 text-brand-300">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <input
            value={o.name}
            onChange={(e) => up({ name: e.target.value }, "name")}
            className="w-full rounded bg-transparent text-sm font-semibold text-white outline-none focus:bg-black/30"
          />
          <div className="text-[11px] text-zinc-500">{CATALOG_BY_TYPE[o.type]?.label}</div>
        </div>
      </div>

      <Section title="Placement">
        <fieldset disabled={!canMove(o)} className="space-y-2.5 disabled:opacity-50">
        <div className="grid grid-cols-3 gap-1.5">
          <NumField label="X" value={o.x} onChange={(x) => up({ x }, "x")} />
          <NumField label="Y" value={o.y} onChange={(y) => up({ y }, "y")} />
          <NumField label="Z" value={o.z} onChange={(z) => up({ z }, "z")} />
          <NumField label="W" value={o.w} min={0.05} onChange={(w) => up({ w }, "w")} />
          <NumField label="D" value={o.d} min={0.05} onChange={(d) => up({ d }, "d")} />
          <NumField label="H" value={o.h} min={0.05} onChange={(h) => up({ h }, "h")} />
        </div>
        <div className="text-[10.5px] text-zinc-600">X sideways · Y depth (+ towards the audience) · Z height · sizes in meters</div>
        <Slider
          label={view === "front" ? "Rotation (front view)" : "Rotation (top view)"}
          value={(view === "front" ? o.rot : o.yaw) ?? 0}
          min={-180}
          max={180}
          unit="°"
          onChange={(v) => up(view === "front" ? { rot: v } : { yaw: v }, "rot")}
        />
        </fieldset>
        <label className="flex items-center justify-between text-[11.5px] text-zinc-400">
          Body color
          <span className="relative h-6 w-10 overflow-hidden rounded-md ring-1 ring-white/15" style={{ background: o.color }}>
            <input type="color" value={o.color} onChange={(e) => up({ color: e.target.value }, "color")} className="absolute inset-0 cursor-pointer opacity-0" />
          </span>
        </label>
      </Section>

      {o.led && (
        <Section title="LED content">
          <div className="grid grid-cols-3 gap-1">
            {LED_MODES.map((m) => (
              <Btn key={m.id} size="sm" active={o.led!.mode === m.id} onClick={() => up({ led: { ...o.led!, mode: m.id } }, "led")}>
                {m.label}
              </Btn>
            ))}
          </div>
          <ColorPicker value={o.led.color} onChange={(color) => up({ led: { ...o.led!, color } }, "ledc")} />
          <Slider label="Brightness" value={o.led.brightness} min={0} max={1} step={0.01} format={(v) => `${Math.round(v * 100)}%`} onChange={(brightness) => up({ led: { ...o.led!, brightness } }, "ledb")} />
        </Section>
      )}
      {o.light && (
        <Section title="Effect layers" icon={<Layers />}>
          <LayerList ids={[o.id]} light={o.light} />
        </Section>
      )}
      {o.light && (
        <Section title="Fixture">
          <LightControls ids={[o.id]} light={o.light} />
        </Section>
      )}
      {o.sfx && (
        <Section title="Effect machine">
          <SfxControls ids={[o.id]} sfx={o.sfx} />
        </Section>
      )}
      {fp > 0 && (
        <Section title="DMX patch" icon={<Cable />}>
          <div className="flex items-center gap-2">
            <NumField
              label="ADDR"
              value={o.dmx?.address ?? 0}
              min={0}
              max={512}
              step={1}
              onChange={(a) => up({ dmx: a >= 1 ? { address: Math.round(a) } : undefined }, "dmx")}
              className="flex-1"
            />
            <span className="text-[11px] text-zinc-500">{fp} channels</span>
          </div>
          {!o.dmx && <div className="text-[11px] text-zinc-500">Not patched (0). You can auto-patch on the DMX tab.</div>}
          {o.dmx && (
            <div className="text-[11px] text-zinc-500">
              Channels: {o.dmx.address}–{o.dmx.address + fp - 1}
            </div>
          )}
        </Section>
      )}
    </>
  );
}

export default function Inspector() {
  const t = useT();
  const objects = useStage((s) => s.objects);
  const selected = useStage((s) => s.selected);
  const layoutLocked = useStage((s) => s.layoutLocked);
  const buildMode = useStage((s) => s.buildMode);
  const { deleteSelected, duplicateSelected, bringToFront, sendToBack, lockSelected } = useStage.getState();
  const sel = objects.filter((o) => selected.includes(o.id));
  const allLocked = sel.length > 0 && sel.every((o) => o.locked);
  const lights = sel.filter((o) => o.light);
  const cueTargets = sel.filter((o) => o.light || o.led);
  const allCueLocked = cueTargets.length > 0 && cueTargets.every((o) => o.cueLocked);
  const sfx = sel.filter((o) => o.sfx);

  if (!sel.length) {
    return (
      <Empty icon={<MousePointerClick />} title="Nothing selected">
        Click an item, or drag a box to select several. Use the <span className="text-amber-300">yellow</span> handle of a light to aim it, the{" "}
        <span className="text-brand-300">circle</span> above an item to rotate it and the corner square to resize.
      </Empty>
    );
  }

  return (
    <div className="pb-4">
      {!buildMode && (
        <div className="mx-2 mt-2 flex items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-zinc-300">
          <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          {t("Moving, adding and deleting gear works in the Build mode only. Lights can be set here.")}
        </div>
      )}
      {cueTargets.length > 0 && (
        <Section title={cueTargets.length === 1 ? "Cue playback" : `Cue playback · ${cueTargets.length} items`} icon={<Lock />} defaultOpen={false}>
          <Toggle
            on={allCueLocked}
            onChange={(locked) => useStage.getState().updateObjects(cueTargets.map((o) => o.id), { cueLocked: locked || undefined })}
            label="Lock from cues"
          />
          <p className="text-[11px] leading-4 text-zinc-500">Locked lights and LED screens keep their current settings when a cue plays.</p>
        </Section>
      )}
      {buildMode && (
      <div className="mx-2 mt-2 flex gap-1">
        <Btn onClick={duplicateSelected} title="Duplicate (⌘D)" className="flex-1">
          <Copy />
          Duplicate
        </Btn>
        <Btn onClick={bringToFront} title="Bring to front">
          <ArrowUp />
        </Btn>
        <Btn onClick={sendToBack} title="Send to back">
          <ArrowDown />
        </Btn>
        <Btn onClick={() => lockSelected(!allLocked)} active={allLocked} title={allLocked ? "Unlock: allow moving again" : "Lock in place: cannot be moved, resized or deleted"}>
          {allLocked ? <Lock /> : <LockOpen />}
        </Btn>
        <Btn onClick={deleteSelected} variant="danger" title="Delete (Delete)" disabled={layoutLocked || allLocked}>
          <Trash2 />
        </Btn>
      </div>
      )}
      {buildMode && (layoutLocked || allLocked) && (
        <div className="mx-2 mt-2 flex items-center gap-2 rounded-lg border border-brand-400/25 bg-brand-400/[0.07] px-2.5 py-1.5 text-[11px] text-brand-200">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          {layoutLocked ? "The layout is locked (L) – light and LED settings stay editable." : "Locked in place – unlock to move or resize."}
        </div>
      )}
      {sel.length === 1 ? (
        <Single o={sel[0]} />
      ) : (
        <>
          <Section title={`${sel.length} items selected`}>
            <p className="text-xs text-zinc-500">Drag any of them to move them together. Adjust lights and effect machines as a group below.</p>
          </Section>
          {lights.length > 0 && (
            <>
            <Section title="Effect layers" icon={<Layers />}>
              <LayerList ids={lights.map((l) => l.id)} light={lights[0].light!} />
            </Section>
            <Section title={`Group control · ${lights.length} lights`}>
              <LightControls ids={lights.map((l) => l.id)} light={lights[0].light!} />
            </Section>
            </>
          )}
          {sfx.length > 0 && (
            <Section title={`Effect machines · ${sfx.length}`}>
              <SfxControls ids={sfx.map((l) => l.id)} sfx={sfx[0].sfx!} />
            </Section>
          )}
        </>
      )}
    </div>
  );
}
