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
}

const CONFETTI_COLORS = [0xff3b6b, 0xffd23f, 0x3ec7ff, 0x7cff6b, 0xb36bff, 0xffffff, 0xff8f3b, 0xff5fd2];
const MAX = 6000;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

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
      this.physics(p, dt);
      list[w++] = p;
    }
    list.length = w;
  }

  private emit(o: StageObject, dt: number, e: { acc: number; fired: boolean }) {
    const s = o.sfx!;
    const pw = Math.max(0.1, s.power);
    const rate = { confetti: 420, co2: 260, fog: 45, spark: 320, flame: 200 }[s.kind] * (0.4 + pw * 0.6);
    e.acc += rate * dt;
    // confetti: big burst on the first frame
    if (s.kind === "confetti" && !e.fired) e.acc += 250 * pw;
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
      }
      this.list.push(p);
    }
  }

  private physics(p: Particle, dt: number) {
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
    }
    const k = Math.exp(-drag * dt);
    p.vx *= k;
    p.vy *= k;
    p.vz = p.vz * k + g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.rot += p.vr * dt;
    if (p.z <= 0.01) {
      p.z = 0.01;
      if (p.kind === "confetti") {
        p.vx = p.vy = p.vz = 0;
        p.vr = 0;
      } else if (p.kind === "spark") {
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
      return { size: 0.8 + f * 4.5, alpha: 0.16 * Math.sin(Math.PI * Math.min(1, f * 1.1)), color: p.color, additive: false };
    case "spark":
      return { size: p.size, alpha: 1 - f * f, color: p.color, additive: true };
    case "flame": {
      const color = f < 0.25 ? 0xfff2b0 : f < 0.55 ? 0xffa21f : hsl(0.02, 1, 0.45 - f * 0.25);
      return { size: 0.35 + f * 1.1, alpha: 0.75 * (1 - f), color, additive: true };
    }
  }
}
