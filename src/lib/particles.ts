import { hexToNum, hsl } from "./fx";
import type { SfxKind, StageObject } from "./types";

/** Particle in world coordinates (m): x sideways, y towards the audience, z up. */
export interface Particle {
  kind: SfxKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number; // elapsed time
  max: number; // lifetime
  size: number;
  color: number;
  rot: number;
  vr: number;
  seed: number;
  /** Pyro: time the shell bursts (s); the comet itself has none. */
  burst?: number;
}

const CONFETTI_COLORS = [0xff3b6b, 0xffd23f, 0x3ec7ff, 0x7cff6b, 0xb36bff, 0xffffff, 0xff8f3b, 0xff5fd2];
const MAX = 6000;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Decks particles land on and roofs they stop under (axis-aligned, cached per objects array). */
interface Slab {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z: number;
}
const slabCache = new WeakMap<StageObject[], { decks: Slab[]; roofs: Slab[] }>();
function slabs(objects: StageObject[]) {
  let s = slabCache.get(objects);
  if (s) return s;
  s = { decks: [], roofs: [] };
  for (const o of objects) {
    if (o.type !== "stage" && o.type !== "riser" && o.type !== "roof") continue;
    const a = (o.yaw * Math.PI) / 180;
    const hw = (o.w * Math.abs(Math.cos(a)) + o.d * Math.abs(Math.sin(a))) / 2;
    const hd = (o.w * Math.abs(Math.sin(a)) + o.d * Math.abs(Math.cos(a))) / 2;
    const box = { x0: o.x - hw, x1: o.x + hw, y0: o.y - hd, y1: o.y + hd };
    // a roof stops particles at its grid (same depth rule as the 3D model)
    if (o.type === "roof") s.roofs.push({ ...box, z: o.z + o.h - Math.min(0.76, Math.max(0.5, o.w / 24)) });
    else s.decks.push({ ...box, z: o.z + o.h });
  }
  slabCache.set(objects, s);
  return s;
}

export class ParticleSystem {
  list: Particle[] = [];
  /** Particle cap (set by the quality governor). */
  max = MAX;
  time = 0;
  private emitters = new Map<string, { until: number; acc: number; fired: boolean }>();

  fire(id: string, duration: number) {
    this.emitters.set(id, { until: this.time + duration, acc: 0, fired: false });
  }

  stop(id: string) {
    this.emitters.delete(id);
  }

  isActive(o: StageObject) {
    if (!o.sfx) return false;
    if (o.sfx.kind === "fog" && o.sfx.on) return true;
    const e = this.emitters.get(o.id);
    return !!e && e.until > this.time;
  }

  clear() {
    this.list = [];
    this.emitters.clear();
  }

  step(dt: number, objects: StageObject[]) {
    this.time += dt;
    for (const o of objects) {
      if (!o.sfx || !this.isActive(o)) continue;
      let e = this.emitters.get(o.id);
      if (!e) {
        e = { until: Infinity, acc: 0, fired: false };
        this.emitters.set(o.id, e);
      }
      this.emit(o, dt, e);
    }
    for (const [id, e] of this.emitters) if (e.until <= this.time) this.emitters.delete(id);

    // compact in place: no new array per frame
    const list = this.list;
    let w = 0;
    for (let r = 0; r < list.length; r++) {
      const p = list[r];
      p.life += dt;
      if (p.life >= p.max) continue;
      this.physics(p, dt, slabs(objects));
      list[w++] = p;
    }
    list.length = w;
  }

  private emit(o: StageObject, dt: number, e: { acc: number; fired: boolean }) {
    const s = o.sfx!;
    const pw = Math.max(0.1, s.power);
    const rate = { confetti: 420, co2: 260, fog: 24, spark: 320, flame: 200, waterfall: 140 * Math.max(1, o.w), streamer: 0, bubble: 40, snow: 90 * Math.max(1, o.w), pyro: 0 }[s.kind] * (0.4 + pw * 0.6);
    e.acc += rate * dt;
    // confetti, streamers, pyro: one big shot on the first frame
    if (!e.fired) {
      if (s.kind === "confetti") e.acc += 250 * pw;
      if (s.kind === "streamer") e.acc += 26 * pw;
      if (s.kind === "pyro") e.acc += 170;
    }
    e.fired = true;
    let n = Math.floor(e.acc);
    e.acc -= n;
    n = Math.max(0, Math.min(n, this.max - this.list.length));
    const ox = o.x;
    const oy = o.y;
    const oz = o.z + o.h;
    const a = (s.angle * Math.PI) / 180;
    const base = hexToNum(s.color);

    for (let i = 0; i < n; i++) {
      const p: Particle = {
        kind: s.kind,
        x: ox + rand(-0.05, 0.05),
        y: oy + rand(-0.05, 0.05),
        z: oz,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        max: 1,
        size: 0.1,
        color: base,
        rot: rand(0, Math.PI * 2),
        vr: rand(-8, 8),
        seed: Math.random(),
      };
      const dir = (speed: number, spread: number) => {
        const aa = a + rand(-spread, spread);
        const side = rand(-spread, spread);
        p.vx = Math.sin(aa) * speed;
        p.vz = Math.cos(aa) * speed;
        p.vy = Math.sin(side) * speed;
      };
      switch (s.kind) {
        case "confetti":
          dir(rand(8, 15) * pw, 0.42);
          p.max = rand(6, 10);
          p.size = rand(0.05, 0.08);
          p.color = s.color === "multi" ? CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0] : base;
          break;
        case "co2":
          dir(rand(11, 15) * pw, 0.07);
          p.max = rand(1.1, 1.7);
          p.size = 0.3;
          break;
        case "fog":
          p.vx = rand(-1, 1) + Math.sin(a) * 2;
          p.vy = rand(1.5, 3.2) * pw;
          p.vz = rand(0, 0.25);
          p.max = rand(6, 10);
          p.size = 0.8;
          p.z = o.z + o.h * 0.5;
          break;
        case "spark":
          dir(rand(4, 7.5) * pw, 0.2);
          p.max = rand(0.8, 1.6);
          p.size = rand(0.03, 0.05);
          p.color = Math.random() < 0.3 ? 0xffffff : base;
          break;
        case "flame":
          dir(rand(6, 9.5) * pw, 0.06);
          p.max = rand(0.45, 0.8);
          p.size = 0.4;
          break;
        case "waterfall":
          // a curtain: sparks drop from the whole width of the bar
          p.x = ox + rand(-o.w / 2, o.w / 2);
          p.z = o.z;
          p.vz = rand(-1.2, -0.2);
          p.vx = rand(-0.15, 0.15);
          p.max = rand(1.4, 2.4);
          p.size = rand(0.025, 0.04);
          p.color = Math.random() < 0.35 ? 0xffffff : base;
          break;
        case "streamer":
          dir(rand(12, 17) * pw, 0.3);
          p.max = rand(9, 13);
          p.size = rand(0.7, 1.1);
          p.color = s.color === "multi" ? CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0] : base;
          p.vr = rand(-3, 3);
          break;
        case "bubble":
          p.vx = rand(-0.6, 0.6) + Math.sin(a) * 0.8;
          p.vy = rand(0.6, 1.4) * pw;
          p.vz = rand(0.2, 0.7);
          p.max = rand(5, 9);
          p.size = rand(0.07, 0.16);
          p.z = o.z + o.h;
          break;
        case "snow":
          p.x = ox + rand(-o.w * 1.5, o.w * 1.5);
          p.y = oy + rand(-1.2, 1.2);
          p.z = o.z;
          p.vz = rand(-0.9, -0.4);
          p.max = rand(9, 14);
          p.size = rand(0.03, 0.06);
          p.color = 0xffffff;
          break;
        case "pyro":
          // one comet and the shell: all rise together, the shell bursts at the top
          p.vz = 19 * (0.7 + pw * 0.3);
          p.vx = Math.sin(a) * 2;
          if (i === 0) {
            p.max = 1.05;
            p.size = 0.12;
          } else {
            p.burst = 1.05;
            p.max = 1.05 + rand(1.4, 2.4);
            p.size = rand(0.04, 0.07);
            p.color = Math.random() < 0.25 ? 0xffffff : base;
          }
          break;
      }
      this.list.push(p);
    }
  }

  private physics(p: Particle, dt: number, sl: { decks: Slab[]; roofs: Slab[] }) {
    let g = 0;
    let drag = 0;
    switch (p.kind) {
      case "confetti":
        g = -3.2;
        drag = p.vz < 0 ? 2.4 : 0.9;
        p.vx += Math.sin(p.life * 3 + p.seed * 20) * 0.9 * dt;
        p.vy += Math.cos(p.life * 2.3 + p.seed * 13) * 0.6 * dt;
        break;
      case "co2":
        drag = 2.4;
        break;
      case "fog":
        drag = 0.45;
        g = -0.04;
        break;
      case "spark":
        g = -9.8;
        drag = 0.3;
        break;
      case "flame":
        g = 2;
        drag = 1.6;
        break;
      case "waterfall":
        g = -4;
        drag = 1.4;
        break;
      case "streamer":
        g = -2.2;
        drag = p.vz < 0 ? 3.2 : 0.8;
        p.vx += Math.sin(p.life * 1.7 + p.seed * 20) * 0.7 * dt;
        break;
      case "bubble":
        g = -0.05;
        drag = 0.4;
        p.vx += Math.sin(p.life * 2 + p.seed * 30) * 0.3 * dt;
        break;
      case "snow":
        drag = 0.2;
        p.vx += Math.sin(p.life * 0.9 + p.seed * 40) * 0.25 * dt;
        p.vz = Math.max(p.vz, -0.7);
        break;
      case "pyro":
        if (p.burst !== undefined && p.life >= p.burst && p.vr !== 99) {
          // the shell bursts: a sphere of stars
          const th = p.seed * Math.PI * 2;
          const ph = Math.acos(2 * ((p.seed * 7.31) % 1) - 1);
          const sp = 7 + ((p.seed * 13.7) % 1) * 3;
          p.vx = Math.sin(ph) * Math.cos(th) * sp;
          p.vy = Math.sin(ph) * Math.sin(th) * sp;
          p.vz = Math.cos(ph) * sp;
          p.vr = 99;
        }
        g = p.vr === 99 ? -3 : -9.8;
        drag = p.vr === 99 ? 1.3 : 0.05;
        break;
    }
    const k = Math.exp(-drag * dt);
    p.vx *= k;
    p.vy *= k;
    p.vz = p.vz * k + g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.rot += p.vr * dt;
    // the ground under the particle: the highest deck below it, else the floor
    let ground = 0.01;
    for (const d of sl.decks)
      if (p.x > d.x0 && p.x < d.x1 && p.y > d.y0 && p.y < d.y1 && d.z <= p.z - p.vz * dt + 0.02 && d.z + 0.01 > ground) ground = d.z + 0.01;
    // nothing rises through a roof: it spreads out under the grid
    for (const r of sl.roofs)
      if (p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1 && p.z > r.z - 0.05 && p.z - p.vz * dt < r.z) {
        p.z = r.z - 0.05;
        if (p.vz > 0) p.vz = p.kind === "bubble" ? 0 : p.kind === "co2" || p.kind === "flame" ? 0 : -p.vz * 0.2;
        if (p.kind === "bubble") p.life = p.max;
      }
    if (p.z <= ground) {
      p.z = ground;
      if (p.kind === "confetti" || p.kind === "streamer" || p.kind === "snow") {
        p.vx = p.vy = p.vz = 0;
        p.vr = 0;
      } else if (p.kind === "bubble") {
        p.life = p.max; // pops
      } else if (p.kind === "spark" || p.kind === "waterfall" || p.kind === "pyro") {
        p.vz = -p.vz * 0.3;
        p.vx *= 0.5;
        p.vy *= 0.5;
      } else p.vz = Math.max(0, p.vz);
    }
  }
}

/** Look based on age (size in m, opacity, color, additive blending). */
export function particleLook(p: Particle): { size: number; alpha: number; color: number; additive: boolean } {
  const f = p.life / p.max;
  switch (p.kind) {
    case "confetti":
      return { size: p.size, alpha: f > 0.85 ? (1 - f) / 0.15 : 1, color: p.color, additive: false };
    case "co2":
      return { size: 0.3 + f * 2.6, alpha: 0.32 * (1 - f) * Math.min(1, f * 8), color: 0xeef6ff, additive: false };
    case "fog":
      return { size: 0.8 + f * 3.4, alpha: 0.16 * Math.sin(Math.PI * Math.min(1, f * 1.1)), color: p.color, additive: false };
    case "spark":
      return { size: p.size, alpha: 1 - f * f, color: p.color, additive: true };
    case "waterfall":
      return { size: p.size, alpha: 1 - f * f, color: p.color, additive: true };
    case "streamer":
      return { size: p.size, alpha: f > 0.85 ? (1 - f) / 0.15 : 1, color: p.color, additive: false };
    case "bubble":
      return { size: p.size, alpha: 0.4 * Math.min(1, f * 6) * (1 - f * 0.5), color: p.color, additive: false };
    case "snow":
      return { size: p.size, alpha: 0.9 * Math.min(1, f * 5) * (f > 0.85 ? (1 - f) / 0.15 : 1), color: 0xffffff, additive: false };
    case "pyro": {
      if (p.burst === undefined) return { size: p.size, alpha: 1, color: 0xfff3c4, additive: true };
      if (p.life < p.burst) return { size: p.size, alpha: 0, color: p.color, additive: true };
      const g = (p.life - p.burst) / (p.max - p.burst);
      const twinkle = g > 0.6 ? (Math.sin(p.life * 40 + p.seed * 50) > 0 ? 1 : 0.3) : 1;
      return { size: p.size, alpha: (1 - g * g) * twinkle, color: p.color, additive: true };
    }
    case "flame": {
      const color = f < 0.25 ? 0xfff2b0 : f < 0.55 ? 0xffa21f : hsl(0.02, 1, 0.45 - f * 0.25);
      return { size: 0.35 + f * 1.1, alpha: 0.75 * (1 - f), color, additive: true };
    }
  }
}
