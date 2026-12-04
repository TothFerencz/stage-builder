import * as THREE from "three";
import type { StageObject } from "@/lib/types";

/** Where the walker can be placed. */
export type Spawn = "stage" | "booth" | "crowd" | "foh";
/** Movement inputs (keyboard or the on-screen pad). */
export type WalkKey = "forward" | "back" | "left" | "right" | "run" | "jump";

const EYE = 1.7; // m
const STEP = 0.45; // highest ledge you can step onto
const RADIUS = 0.25; // body radius
const GRAVITY = 18;
const JUMP_V = 5.4; // ~0.8 m jump
const WALK = 3.2; // m/s
const RUN = 7;
const LOOK = 0.0022; // rad per pixel

const KEYMAP: Record<string, WalkKey> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  ShiftLeft: "run",
  ShiftRight: "run",
  Space: "jump",
};

/** Surfaces you can stand on. */
const WALKABLE = new Set(["stage", "riser"]);
/** Objects that block the way (if they overlap the body vertically). */
const SOLID = new Set([
  "booth",
  "speaker",
  "sub",
  "line-array",
  "truss-tower",
  "ledwall",
  "led-pillar",
  "deco-tower",
  "deco-pyramid",
  "deco-tree",
]);

/** Is the world point (x, z) inside the object's footprint (rotated by yaw), grown by `margin`? */
function inside(o: StageObject, x: number, z: number, margin: number): boolean {
  const a = (-o.yaw * Math.PI) / 180;
  const dx = x - o.x;
  const dz = z - o.y;
  const lx = dx * Math.cos(a) - dz * Math.sin(a);
  const lz = dx * Math.sin(a) + dz * Math.cos(a);
  // trees only block at the trunk
  const k = o.type === "deco-tree" ? 0.2 : 1;
  return Math.abs(lx) <= (o.w * k) / 2 + margin && Math.abs(lz) <= (o.d * k) / 2 + margin;
}

/**
 * First-person controls: mouse look (pointer lock, or drag as a fallback), WASD / arrows,
 * Shift to run, Space to jump. Stands on stage decks and risers, steps up low ledges
 * and is blocked by tall decks and solid gear.
 */
export class WalkControls {
  /** Feet position in world space (x, up, z). */
  readonly feet = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  private velY = 0;
  private onGround = true;
  private keys = new Set<WalkKey>();
  private dragging: { x: number; y: number } | null = null;
  private active = false;
  private objects: StageObject[] = [];
  private fwd = new THREE.Vector3();
  private right = new THREE.Vector3();

  constructor(
    private camera: THREE.PerspectiveCamera,
    private dom: HTMLElement,
  ) {}

  get enabled() {
    return this.active;
  }

  enable(objects: StageObject[], spawn: Spawn = "stage") {
    this.objects = objects;
    if (!this.active) {
      this.active = true;
      window.addEventListener("keydown", this.onKeyDown, { capture: true });
      window.addEventListener("keyup", this.onKeyUp, { capture: true });
      window.addEventListener("blur", this.onBlur);
      this.dom.addEventListener("pointerdown", this.onPointerDown);
      window.addEventListener("pointermove", this.onPointerMove);
      window.addEventListener("pointerup", this.onPointerUp);
      document.addEventListener("mousemove", this.onMouseMove);
    }
    this.spawn(spawn);
  }

  disable() {
    if (!this.active) return;
    this.active = false;
    this.keys.clear();
    this.dragging = null;
    window.removeEventListener("keydown", this.onKeyDown, { capture: true });
    window.removeEventListener("keyup", this.onKeyUp, { capture: true });
    window.removeEventListener("blur", this.onBlur);
    this.dom.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    document.removeEventListener("mousemove", this.onMouseMove);
    if (document.pointerLockElement === this.dom) document.exitPointerLock();
  }

  /** Presses or releases a movement input (used by the on-screen pad). */
  press(k: WalkKey, down: boolean) {
    if (down) this.keys.add(k);
    else this.keys.delete(k);
  }

  spawn(where: Spawn) {
    const objs = this.objects;
    const decks = objs.filter((o) => o.type === "stage");
    let cx = 0;
    let front = 2;
    let back = -2;
    if (decks.length) {
      let x0 = Infinity;
      let x1 = -Infinity;
      front = -Infinity;
      back = Infinity;
      for (const o of decks) {
        x0 = Math.min(x0, o.x - o.w / 2);
        x1 = Math.max(x1, o.x + o.w / 2);
        front = Math.max(front, o.y + o.d / 2);
        back = Math.min(back, o.y - o.d / 2);
      }
      cx = (x0 + x1) / 2;
    }
    const booth = objs.find((o) => o.type === "booth");
    let x = cx;
    let z = front + 6;
    this.yaw = 0; // looking at the stage (-z)
    this.pitch = 0.08;
    if (where === "stage") {
      z = Math.max(back + 0.8, front - 1.6);
      this.yaw = Math.PI; // looking at the audience (+z)
      this.pitch = -0.04;
    } else if (where === "booth" && booth) {
      x = booth.x;
      z = booth.y - booth.d / 2 - 0.45;
      this.yaw = Math.PI;
      this.pitch = -0.12;
    } else if (where === "foh") {
      z = front + 22;
      this.pitch = 0.1;
    }
    this.feet.set(x, this.surfaceAt(x, z, Infinity), z);
    this.velY = 0;
    this.onGround = true;
    this.apply();
  }

  /** Highest walkable top under (x, z) that is reachable from `feet` (Infinity: any height). */
  private surfaceAt(x: number, z: number, feet: number): number {
    let top = 0;
    for (const o of this.objects) {
      if (!WALKABLE.has(o.type)) continue;
      const t = o.z + o.h;
      if (t <= feet + STEP && t > top && inside(o, x, z, 0)) top = t;
    }
    return top;
  }

  private blocked(x: number, z: number, feet: number): boolean {
    for (const o of this.objects) {
      if (WALKABLE.has(o.type)) {
        if (o.z + o.h > feet + STEP && o.z < feet + EYE && inside(o, x, z, 0)) return true;
      } else if (SOLID.has(o.type)) {
        if (o.z < feet + EYE && o.z + o.h > feet + 0.1 && inside(o, x, z, RADIUS)) return true;
      }
    }
    return false;
  }

  update(dt: number, objects: StageObject[]) {
    if (!this.active) return;
    this.objects = objects;
    const k = this.keys;
    const speed = k.has("run") ? RUN : WALK;
    this.fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    let mx = 0;
    let mz = 0;
    const f = (k.has("forward") ? 1 : 0) - (k.has("back") ? 1 : 0);
    const s = (k.has("right") ? 1 : 0) - (k.has("left") ? 1 : 0);
    mx = this.fwd.x * f + this.right.x * s;
    mz = this.fwd.z * f + this.right.z * s;
    const len = Math.hypot(mx, mz);
    if (len > 0) {
      mx = (mx / len) * speed * dt;
      mz = (mz / len) * speed * dt;
      const p = this.feet;
      // try the full step, then slide along each axis
      if (!this.blocked(p.x + mx, p.z + mz, p.y)) {
        p.x += mx;
        p.z += mz;
      } else if (!this.blocked(p.x + mx, p.z, p.y)) p.x += mx;
      else if (!this.blocked(p.x, p.z + mz, p.y)) p.z += mz;
    }

    if (k.has("jump") && this.onGround) {
      this.velY = JUMP_V;
      this.onGround = false;
    }
    const ground = this.surfaceAt(this.feet.x, this.feet.z, this.feet.y);
    if (this.onGround && ground > this.feet.y) {
      this.feet.y = ground; // step up
    } else {
      this.velY -= GRAVITY * dt;
      this.feet.y += this.velY * dt;
      if (this.feet.y <= ground) {
        this.feet.y = ground;
        this.velY = 0;
        this.onGround = true;
      } else this.onGround = this.feet.y - ground < 0.02 && this.velY <= 0;
    }
    this.apply();
  }

  private apply() {
    this.camera.position.set(this.feet.x, this.feet.y + EYE, this.feet.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, "YXZ");
  }

  private look(dx: number, dy: number) {
    this.yaw -= dx * LOOK;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * LOOK));
    this.apply();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement;
    if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT") return;
    const k = KEYMAP[e.code];
    if (!k || e.metaKey || e.ctrlKey || e.altKey) return;
    // movement keys belong to the walker, not to cue / editor shortcuts
    e.preventDefault();
    e.stopPropagation();
    this.keys.add(k);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const k = KEYMAP[e.code];
    if (k) this.keys.delete(k);
  };

  private onBlur = () => this.keys.clear();

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    if (e.pointerType === "mouse" && document.pointerLockElement !== this.dom) {
      // pointer lock may be refused (iframes, some browsers): drag-to-look still works
      try {
        const r = this.dom.requestPointerLock() as unknown as Promise<void> | undefined;
        r?.catch?.(() => {});
      } catch {
        /* unsupported */
      }
    }
    this.dragging = { x: e.clientX, y: e.clientY };
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging || document.pointerLockElement === this.dom) return;
    this.look(e.clientX - this.dragging.x, e.clientY - this.dragging.y);
    this.dragging = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = () => {
    this.dragging = null;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (document.pointerLockElement === this.dom) this.look(e.movementX, e.movementY);
  };
}
