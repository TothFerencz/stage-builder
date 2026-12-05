import { clamp, CM, DEG, drawOrder, hitRect, snapTo, toLocal, viewRect } from "@/lib/geometry";
import type { Camera, StageObject, View2D } from "@/lib/types";
import { freeSpot, fromViewCenter, type Guide, settlePatches, solidMove, snapMove, viewCenter, withAttached } from "@/lib/placement";
import { canMove, canPick, useStage } from "@/store/useStage";
import { AIM_R, handles, near, type Point, round } from "./handles";

type DragMode = "none" | "move" | "rotate" | "resize" | "aim" | "pan" | "marquee";

interface Drag {
  mode: DragMode;
  startScreen: Point;
  startWorld: Point;
  primary?: string;
  starts?: Record<string, { x: number; y: number; z: number }>;
  marquee?: { x0: number; y0: number; x1: number; y1: number };
  additive?: boolean;
  camStart?: Point;
  moved?: boolean;
  /** Layout when the move started (drop check, see freeSpot). */
  before?: StageObject[];
  /** What a plain click (no drag) selects: the smallest item under the pointer. */
  clickPick?: string;
}

/** What the interaction controller needs from the renderer. */
export interface Interaction2DHost {
  readonly canvas: HTMLCanvasElement;
  readonly view: View2D;
  readonly size: { W: number; H: number };
  readonly pxPerM: number;
  cam(): Camera;
  toWorld(sx: number, sy: number): Point;
  toScreen(mx: number, my: number): Point;
}

const IDLE: Drag = { mode: "none", startScreen: { x: 0, y: 0 }, startWorld: { x: 0, y: 0 } };

/**
 * Mouse / pointer handling for the 2D views: selection, marquee, move,
 * rotate, resize, aiming lights, panning and zooming.
 */
export class Interaction2D {
  drag: Drag = IDLE;
  hover: string | null = null;
  /** Magnet guide lines of the running move (view coordinates, m). */
  guides: Guide[] = [];
  spaceDown = false;
  private listeners: [string, EventListener, EventTarget][] = [];

  constructor(private host: Interaction2DHost) {}

  bind() {
    const c = this.host.canvas;
    const on = (t: EventTarget, ev: string, fn: (e: never) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(ev, fn as EventListener, opts);
      this.listeners.push([ev, fn as EventListener, t]);
    };
    on(c, "pointerdown", (e: PointerEvent) => this.onDown(e));
    on(window, "pointermove", (e: PointerEvent) => this.onMove(e));
    on(window, "pointerup", () => this.onUp());
    on(c, "wheel", (e: WheelEvent) => this.onWheel(e), { passive: false });
    on(c, "contextmenu", (e: Event) => e.preventDefault());
    on(window, "keydown", (e: KeyboardEvent) => {
      if (e.code === "Space" && !(e.target instanceof HTMLInputElement)) this.spaceDown = true;
    });
    on(window, "keyup", (e: KeyboardEvent) => {
      if (e.code === "Space") this.spaceDown = false;
    });
  }

  unbind() {
    for (const [ev, fn, t] of this.listeners) t.removeEventListener(ev, fn);
    this.listeners = [];
  }

  /** Canvas-local coordinates of a client point. */
  local(e: { clientX: number; clientY: number }): Point {
    const rect = this.host.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private handlesOf(o: StageObject) {
    return handles(o, this.host.view, (x, y) => this.host.toScreen(x, y));
  }

  private hitTest(wx: number, wy: number): string | null {
    return this.hitAll(wx, wy)[0] ?? null;
  }

  /**
   * Everything under a point, best pick first: lights, then the smallest item. Big pieces
   * (decks, trusses, LED walls) drawn over small gear must not steal the click.
   */
  private hitAll(wx: number, wy: number): string[] {
    const view = this.host.view;
    const ordered = drawOrder(useStage.getState().objects, view);
    const pad = 4 / this.host.pxPerM;
    const hits: { id: string; rank: number }[] = [];
    ordered.forEach((o, i) => {
      const r = viewRect(o, view);
      if (!hitRect(r, wx, wy, pad)) return;
      if (o.type === "roof") {
        // a roof is only picked at its frame (columns, grid), never in the open middle
        const edge = Math.max(pad, 0.8);
        if (hitRect({ ...r, w: r.w - edge * 2, h: r.h - edge * 2 }, wx, wy, 0)) return;
      }
      // area first; among equal sizes the one drawn on top
      hits.push({ id: o.id, rank: (o.light ? 0 : 1e6) + r.w * r.h - i * 1e-6 });
    });
    return hits.sort((a, b) => a.rank - b.rank).map((h) => h.id);
  }

  private onDown(e: PointerEvent) {
    const s = useStage.getState();
    const p = this.local(e);
    const w = this.host.toWorld(p.x, p.y);
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.drag = { mode: "none", startScreen: p, startWorld: w };

    if (e.button === 1 || e.button === 2 || this.spaceDown) {
      const cam = this.host.cam();
      this.drag = { ...this.drag, mode: "pan", camStart: { x: cam.x, y: cam.y } };
      return;
    }
    if (e.button !== 0) return;

    if (s.selected.length === 1) {
      const o = s.objects.find((x) => x.id === s.selected[0]);
      if (o) {
        const h = this.handlesOf(o);
        const free = canMove(o);
        const mode: DragMode | null = near(h.aim, p) ? "aim" : free && near(h.rotate, p) ? "rotate" : free && near(h.resize, p) ? "resize" : null;
        if (mode) {
          s.record();
          this.drag = { ...this.drag, mode, primary: o.id };
          return;
        }
      }
    }

    // selection lock (outside Build) or a stage that just loaded: no picking
    const hits = canPick() ? this.hitAll(w.x, w.y) : [];
    // a click on gear inside the current selection drags the selection (a selected deck with
    // gear on it); a click without a drag then selects the smallest item (see onUp)
    const hit = hits.find((id) => s.selected.includes(id)) ?? hits[0] ?? null;
    if (hit) {
      if (e.shiftKey) {
        s.toggleSelect(hits[0]);
        return;
      }
      let sel = s.selected;
      if (!sel.includes(hit)) {
        sel = [hit];
        s.select(sel);
      }
      const starts: Drag["starts"] = {};
      // gear on a moved deck / under a moved truss comes along (towers too, in the floor plan)
      const moving = new Set(withAttached(s.objects, sel.filter((id) => canMove(s.objects.find((o) => o.id === id))), s.view === "top", canMove));
      for (const o of s.objects) if (moving.has(o.id) && canMove(o)) starts[o.id] = { x: o.x, y: o.y, z: o.z };
      this.drag = { ...this.drag, clickPick: hits[0] };
      if (!starts[hit]) return;
      this.drag = { ...this.drag, mode: "move", primary: hit, starts, moved: false, before: s.objects };
      return;
    }
    if (!e.shiftKey) s.select([]);
    if (!canPick()) return;
    this.drag = { ...this.drag, mode: "marquee", additive: e.shiftKey, marquee: { x0: p.x, y0: p.y, x1: p.x, y1: p.y } };
  }

  private onMove(e: PointerEvent) {
    const s = useStage.getState();
    const view = this.host.view;
    const canvas = this.host.canvas;
    const p = this.local(e);
    const w = this.host.toWorld(p.x, p.y);
    const d = this.drag;
    const snap = s.snap && !e.altKey;
    // resting on decks / hanging from trusses is not grid snapping: Alt alone turns it off
    const rest = !e.altKey;

    switch (d.mode) {
      case "none": {
        if (e.target !== canvas) return;
        let cursor = this.spaceDown ? "grab" : "default";
        if (s.selected.length === 1) {
          const o = s.objects.find((x) => x.id === s.selected[0]);
          if (o) {
            const h = this.handlesOf(o);
            if (near(h.aim, p)) cursor = "crosshair";
            else if (near(h.rotate, p)) cursor = "alias";
            else if (near(h.resize, p)) cursor = "nwse-resize";
          }
        }
        this.hover = canPick() ? this.hitTest(w.x, w.y) : null;
        if (this.hover && cursor === "default") cursor = "move";
        canvas.style.cursor = cursor;
        return;
      }
      case "pan": {
        const z = this.host.pxPerM;
        s.setCamera(view, {
          x: d.camStart!.x - (p.x - d.startScreen.x) / z,
          y: d.camStart!.y - (p.y - d.startScreen.y) / z,
        });
        canvas.style.cursor = "grabbing";
        return;
      }
      case "marquee": {
        d.marquee!.x1 = p.x;
        d.marquee!.y1 = p.y;
        return;
      }
      case "move": {
        if (!d.moved) {
          if (Math.hypot(p.x - d.startScreen.x, p.y - d.startScreen.y) < 3) return;
          s.record();
          d.moved = true;
        }
        const objects = s.objects;
        const ps = d.starts![d.primary!];
        const po = objects.find((o) => o.id === d.primary);
        if (!ps || !po) return;
        const moving = new Set(Object.keys(d.starts!));
        // proposed center of the primary object, then magnets / grid
        const start = { ...po, x: ps.x, y: ps.y, z: ps.z };
        const c0 = viewCenter(start, view);
        let cx = c0.x + (w.x - d.startWorld.x);
        let cv = c0.v + (w.y - d.startWorld.y);
        this.guides = [];
        if (snap) {
          const others = objects.filter((o) => !moving.has(o.id));
          const r = snapMove(start, cx, cv, view, others, { thr: 10 / this.host.pxPerM, grid: 0.25 });
          cx = r.x;
          cv = r.v;
          this.guides = r.guides;
        }
        const make = (dx: number, dv: number) => {
          const patches: Record<string, Partial<StageObject>> = {};
          for (const [id, st] of Object.entries(d.starts!)) {
            const o = objects.find((x) => x.id === id)!;
            const c = viewCenter({ ...o, ...st }, view);
            patches[id] = fromViewCenter(o, view, c.x + dx, c.v + dv);
          }
          if (rest) settlePatches(objects, patches, view);
          return patches;
        };
        const dx = cx - c0.x;
        const dv = cv - c0.v;
        // slide along a blocking edge; when that fails too the item still follows the pointer
        // and the drop moves it to the nearest free spot (onUp)
        const cur = viewCenter(po, view);
        const want = make(dx, dv);
        s.patchMany(solidMove(objects, want, (axis) => (axis === "x" ? make(dx, cur.v - c0.v) : make(cur.x - c0.x, dv))) ?? want);
        return;
      }
      case "rotate": {
        const o = s.objects.find((x) => x.id === d.primary);
        if (!o) return;
        const r = viewRect(o, view);
        let a = Math.atan2(w.x - r.cx, -(w.y - r.cy)) / DEG;
        if (snap || e.shiftKey) a = snapTo(a, 15);
        a = round((((a % 360) + 540) % 360) - 180);
        s.patchMany({ [o.id]: view === "front" ? { rot: a } : { yaw: a } });
        return;
      }
      case "resize": {
        const o = s.objects.find((x) => x.id === d.primary);
        if (!o) return;
        const l = toLocal(viewRect(o, view), w.x, w.y);
        let nw = Math.max(0.1, Math.abs(l.x) * 2);
        let nh = Math.max(0.05, Math.abs(l.y) * 2);
        if (snap) {
          nw = Math.max(0.1, snapTo(nw, 0.1));
          nh = Math.max(0.05, snapTo(nh, 0.05));
        }
        if (view === "front") {
          const centerZ = o.z + o.h / 2;
          s.patchMany({ [o.id]: { w: round(nw), h: round(nh), z: round(centerZ - nh / 2) } });
        } else {
          s.patchMany({ [o.id]: { w: round(nw), d: round(nh) } });
        }
        return;
      }
      case "aim": {
        const o = s.objects.find((x) => x.id === d.primary);
        if (!o?.light) return;
        const r = viewRect(o, view);
        if (view === "front") {
          let pan = Math.atan2(w.x - r.cx, w.y - r.cy) / DEG;
          if (e.shiftKey) pan = snapTo(pan, 5);
          s.patchMany({ [o.id]: { light: { ...o.light, pan: round(pan, 1) } } });
        } else {
          const R = AIM_R / this.host.pxPerM;
          let hx = (w.x - r.cx) / R;
          let hy = (w.y - r.cy) / R;
          const len = Math.hypot(hx, hy);
          if (len > 0.97) {
            hx = (hx / len) * 0.97;
            hy = (hy / len) * 0.97;
          }
          const tilt = Math.asin(hy) / DEG;
          const cb = Math.cos(tilt * DEG);
          let pan = Math.asin(clamp(hx / cb, -1, 1)) / DEG;
          // lights pointing upwards (|pan| > 90) stay in the upper hemisphere
          if (Math.abs(o.light.pan) > 90) pan = Math.sign(pan || 1) * 180 - pan;
          s.patchMany({ [o.id]: { light: { ...o.light, pan: round(pan, 1), tilt: round(tilt, 1) } } });
        }
        return;
      }
    }
  }

  private onUp() {
    this.guides = [];
    const d = this.drag;
    const s0 = useStage.getState();
    if (d.mode === "move" && d.moved && d.before && d.starts) {
      // never leave an item inside another: nearest free spot, else back where it came from
      const ids = Object.keys(d.starts);
      const fix = freeSpot(d.before, s0.objects, ids, this.host.view === "front" ? "x" : "xy");
      if (fix === null) s0.patchMany(Object.fromEntries(ids.map((id) => [id, { ...d.starts![id] }])));
      else if (Object.keys(fix).length) s0.patchMany(fix);
    } else if (d.clickPick && !d.moved && d.clickPick !== d.primary && d.mode !== "marquee") {
      s0.select([d.clickPick]);
    }
    if (d.mode === "marquee" && d.marquee) {
      const s = useStage.getState();
      const view = this.host.view;
      const m = d.marquee;
      const a = this.host.toWorld(Math.min(m.x0, m.x1), Math.min(m.y0, m.y1));
      const b = this.host.toWorld(Math.max(m.x0, m.x1), Math.max(m.y0, m.y1));
      if (Math.abs(m.x1 - m.x0) > 3 || Math.abs(m.y1 - m.y0) > 3) {
        const ids = s.objects
          .filter((o) => {
            const r = viewRect(o, view);
            return r.cx >= a.x && r.cx <= b.x && r.cy >= a.y && r.cy <= b.y;
          })
          .map((o) => o.id);
        s.select(d.additive ? Array.from(new Set([...s.selected, ...ids])) : ids);
      }
    }
    this.drag = IDLE;
  }

  private onWheel(e: WheelEvent) {
    e.preventDefault();
    const cam = this.host.cam();
    const p = this.local(e);
    const before = this.host.toWorld(p.x, p.y);
    const zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.0015), 0.04, 4);
    const { W, H } = this.host.size;
    const z = zoom * CM;
    useStage.getState().setCamera(this.host.view, { zoom, x: before.x - (p.x - W / 2) / z, y: before.y - (p.y - H / 2) / z });
  }
}
