"use client";

import { useEffect, useRef } from "react";
import { computeLights, type FxClock, type LiveLight } from "@/lib/fx";
import type { Effects, StageObject } from "@/lib/types";
import { LOOKS, type Look, PROGRAM, SWATCHES } from "./rigProgram";

/**
 * Landing hero: a live rig on a 2D canvas, driven by the studio's own effect engine
 * (computeLights). Beams render into a half-resolution buffer that gets a haze texture
 * and a blurred bloom pass. Purely decorative: it runs its own show, no input, no sound.
 */

const BASE: Effects = {
  master: 1,
  blackout: false,
  haze: 0.6,
  strobe: false,
  strobeRate: 8,
  rainbow: false,
  chase: false,
  movement: "none",
  dimmerFx: "none",
  colorFx: "none",
  colorA: "#e879f9",
  colorB: "#22d3ee",
  speed: 1,
  target: "all",
  audio: false,
};

const DEG = Math.PI / 180;
const BUF = 0.5; // beam buffer scale

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
}

interface Rig {
  look: Look;
  color: string;
  bpm: number;
  follow: boolean;
  blackout: boolean;
  beat: number;
  limit: number;
  taps: number[];
  aimX: number;
  aimY: number;
  targetX: number;
  targetY: number;
  pointer: boolean;
  puffs: Puff[];
}

const rgba = (c: number, a: number) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function light(id: string, x: number, kind: "moving" | "par", color: string, beam: number): StageObject {
  return {
    id,
    type: kind === "moving" ? "moving-head" : "par",
    name: id,
    x,
    y: 0,
    z: 0,
    w: 0.4,
    d: 0.4,
    h: 0.4,
    rot: 0,
    yaw: 0,
    color: "#222",
    light: { kind, on: true, color, intensity: 1, pan: 0, tilt: 0, beam, group: kind === "moving" ? "A" : "B" },
  };
}

function canvasOf(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Crowd silhouette (filled with `fill`), drawn once per resize. */
function drawCrowd(w: number, h: number, dpr: number, fill: string) {
  const c = canvasOf(w * dpr, h * dpr);
  const g = c.getContext("2d")!;
  g.scale(dpr, dpr);
  g.fillStyle = fill;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let row = 0; row < 4; row++) {
    const base = h + 14 - (3 - row) * 22;
    const s = 1 + row * 0.24;
    for (let x = -30; x < w + 30; x += (19 + rnd() * 12) * s) {
      const body = (44 + rnd() * 26) * s;
      const head = (7.5 + rnd() * 1.5) * s;
      const top = base - body;
      g.beginPath();
      g.ellipse(x, top, head * 0.82, head, (rnd() - 0.5) * 0.3, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      // shoulders: a soft trapezoid
      g.moveTo(x - 4 * s, top + head * 0.9);
      g.quadraticCurveTo(x - 15 * s, top + head * 1.4, x - 15 * s, top + head * 2.6);
      g.lineTo(x - 17 * s, base + 20);
      g.lineTo(x + 17 * s, base + 20);
      g.lineTo(x + 15 * s, top + head * 2.6);
      g.quadraticCurveTo(x + 15 * s, top + head * 1.4, x + 4 * s, top + head * 0.9);
      g.fill();
      if (rnd() > 0.8) {
        const side = rnd() > 0.5 ? 1 : -1;
        g.save();
        g.translate(x + side * 12 * s, top + head * 2);
        g.rotate(side * (0.15 + rnd() * 0.35));
        g.beginPath();
        g.roundRect(-2.6 * s, -40 * s, 5.2 * s, 42 * s, 2.6 * s);
        g.fill();
        if (rnd() > 0.5) {
          // phone screen
          g.fillStyle = fill === "#000" ? "#000" : fill;
          g.fillRect(-3 * s, -46 * s, 6 * s, 9 * s);
        }
        g.restore();
        g.fillStyle = fill;
      }
    }
  }
  return c;
}

/** Tileable smoke texture: soft blobs, used to carve the beams so they read as haze. */
function makeHaze() {
  const S = 256;
  const c = canvasOf(S, S);
  const g = c.getContext("2d")!;
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 18 + rnd() * 60;
    const a = 0.05 + rnd() * 0.14;
    for (const ox of [-S, 0, S])
      for (const oy of [-S, 0, S]) {
        const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        grd.addColorStop(0, `rgba(0,0,0,${a})`);
        grd.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grd;
        g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
  }
  return c;
}

function makePuff() {
  const c = canvasOf(64, 64);
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(225,232,245,0.5)");
  grd.addColorStop(0.6, "rgba(225,232,245,0.18)");
  grd.addColorStop(1, "rgba(225,232,245,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/** Automatic show: a look and a color per 8 beats, CO2 on every other change. */
const STEP_BEATS = 8;

export default function LiveRig({
  children,
  className = "relative h-[100svh] max-h-[1000px] min-h-[600px] overflow-hidden bg-[#05050a]",
  onStep,
  compact = false,
  selectedStep,
}: {
  children?: React.ReactNode;
  className?: string;
  /** Called when the automatic show moves to the next PROGRAM step. */
  onStep?: (step: number) => void;
  /** Smaller rig for embedded demos. */
  compact?: boolean;
  selectedStep?: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stepRef = useRef(onStep);
  const compactRef = useRef(compact);
  useEffect(() => {
    stepRef.current = onStep;
    compactRef.current = compact;
  });
  const rig = useRef<Rig>({
    look: LOOKS[0],
    color: SWATCHES[0].c,
    bpm: 118,
    follow: false,
    blackout: false,
    beat: 0,
    limit: 0,
    taps: [],
    aimX: 0.5,
    aimY: 0.9,
    targetX: 0.5,
    targetY: 0.9,
    pointer: false,
    puffs: [],
  });
  const fireCo2 = (w: number, floor: number) => {
    const r = rig.current;
    for (const fx of [0.2, 0.36, 0.64, 0.8]) {
      for (let i = 0; i < 46; i++) {
        r.puffs.push({ x: w * fx + (Math.random() - 0.5) * 6, y: floor, vx: (Math.random() - 0.5) * 50, vy: -(420 + Math.random() * 300), life: 1, size: 14 + Math.random() * 22 });
      }
    }
  };
  const fireRef = useRef(fireCo2);

  const manual = useRef(false);
  useEffect(() => {
    if (selectedStep === undefined) {
      if (manual.current) {
        const step = Math.floor(rig.current.beat / STEP_BEATS) % PROGRAM.length;
        rig.current.look = LOOKS[PROGRAM[step].look];
        rig.current.color = SWATCHES[PROGRAM[step].color].c;
        stepRef.current?.(step);
      }
      manual.current = false;
      return;
    }
    manual.current = true;
    const cue = PROGRAM[selectedStep];
    rig.current.look = LOOKS[cue.look];
    rig.current.color = SWATCHES[cue.color].c;
    rig.current.beat = selectedStep * STEP_BEATS;
  }, [selectedStep]);

  // ------------------------------------------------------------ render loop
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d", { alpha: false })!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canFilter = "filter" in ctx;
    const puff = makePuff();
    const hazeTex = makeHaze();
    const buf = canvasOf(1, 1);
    const b = buf.getContext("2d")!;
    const hazePattern = b.createPattern(hazeTex, "repeat")!;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let crowd: HTMLCanvasElement | null = null;
    let rim: HTMLCanvasElement | null = null;
    let crowdH = 0;
    let movers: StageObject[] = [];
    let ups: StageObject[] = [];
    let objects: StageObject[] = [];
    const out = new Map<string, LiveLight>();
    const clock: FxClock = { t: 0, real: 0, beat: 0, fxBeat: 0, chase: 0, audioLevel: 0, audioActive: false };
    let raf = 0;
    let last = performance.now();
    let visible = true;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = el.clientWidth;
      H = el.clientHeight;
      el.width = Math.round(W * dpr);
      el.height = Math.round(H * dpr);
      buf.width = Math.ceil(W * BUF);
      buf.height = Math.ceil(H * BUF);
      crowdH = Math.min(220, H * 0.26);
      crowd = drawCrowd(W, crowdH, dpr, "#000");
      rim = drawCrowd(W, crowdH, dpr, "#fff");
      const n = compactRef.current ? (W < 500 ? 5 : 8) : W < 640 ? 6 : W < 1100 ? 8 : 12;
      movers = Array.from({ length: n }, (_, i) => light(`m${i}`, i, "moving", "#fff", 5.5));
      const u = W < 640 ? 4 : 8;
      ups = Array.from({ length: u }, (_, i) => light(`u${i}`, i + 0.5, "par", "#fff", 14));
      objects = [...movers, ...ups];
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible) {
        last = now;
        return;
      }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const r = rig.current;

      // beat clock: same rules as the studio (taps snap the phase; follow waits for taps)
      const db = (dt * r.bpm) / 60;
      const prevStep = Math.floor(r.beat / STEP_BEATS);
      r.beat += db;
      const step = Math.floor(r.beat / STEP_BEATS);
      if (step !== prevStep && !manual.current) {
        const p = PROGRAM[((step % PROGRAM.length) + PROGRAM.length) % PROGRAM.length];
        r.look = LOOKS[p.look];
        r.color = SWATCHES[p.color].c;
        if (p.co2 && !reduced) fireRef.current(W, H * 0.78);
        stepRef.current?.(step % PROGRAM.length);
      }
      clock.real += dt;
      clock.t += db * 0.5;
      clock.beat = clock.fxBeat = clock.chase = r.beat;

      for (const o of objects) o.light!.color = r.color;
      const fx: Effects = { ...BASE, ...r.look.fx, blackout: r.blackout };
      if (reduced) {
        fx.movement = "none";
        fx.strobe = false;
      }
      computeLights(objects, fx, clock, undefined, out);

      const k = 1 - Math.exp(-dt * 5);
      r.targetX = 0.5 + 0.22 * Math.sin(clock.real * 0.25);
      r.targetY = 0.9;
      r.aimX += (r.targetX - r.aimX) * k;
      r.aimY += (r.targetY - r.aimY) * k;

      const trussY = H * 0.085;
      const floorY = H * 0.78;
      const x0 = W * 0.07;
      const x1 = W * 0.93;
      const ax = r.aimX * W;
      const ay = Math.max(trussY + 60, r.aimY * H);

      // ---- beams into the half-res buffer
      const s = BUF;
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.globalCompositeOperation = "source-over";
      b.clearRect(0, 0, buf.width, buf.height);
      b.setTransform(s, 0, 0, s, 0, 0);
      b.globalCompositeOperation = "lighter";

      let sumI = 0;
      const beam = (sx: number, sy: number, ang: number, len: number, spread: number, c: number, a: number) => {
        if (a < 0.01) return;
        const dx = Math.sin(ang);
        const dy = Math.cos(ang);
        const ex = sx + dx * len;
        const ey = sy + dy * len;
        const nx = dy;
        const ny = -dx;
        const half = len * Math.tan(spread * DEG * 0.5) * 1.4 + 2;
        for (const [wk, ak] of [
          [1, 0.34],
          [0.32, 0.5],
        ]) {
          const g = b.createLinearGradient(sx, sy, ex, ey);
          g.addColorStop(0, rgba(c, ak * a));
          g.addColorStop(0.4, rgba(c, ak * 0.45 * a));
          g.addColorStop(1, rgba(c, 0));
          b.fillStyle = g;
          b.beginPath();
          b.moveTo(sx - nx * 2, sy - ny * 2);
          b.lineTo(sx + nx * 2, sy + ny * 2);
          b.lineTo(ex + nx * half * wk, ey + ny * half * wk);
          b.lineTo(ex - nx * half * wk, ey - ny * half * wk);
          b.closePath();
          b.fill();
        }
      };
      const glow = (x: number, y: number, rad: number, c: number, a: number, sy = 1) => {
        if (a < 0.01) return;
        b.save();
        b.translate(x, y);
        b.scale(1, sy);
        const g = b.createRadialGradient(0, 0, 0, 0, 0, rad);
        g.addColorStop(0, rgba(c, a));
        g.addColorStop(0.25, rgba(c, 0.4 * a));
        g.addColorStop(1, rgba(c, 0));
        b.fillStyle = g;
        b.fillRect(-rad, -rad, rad * 2, rad * 2);
        b.restore();
      };

      const heads: { x: number; y: number; ang: number; c: number; a: number }[] = [];
      movers.forEach((o, i) => {
        const L = out.get(o.id);
        if (!L) return;
        const sx = movers.length > 1 ? x0 + ((x1 - x0) * i) / (movers.length - 1) : W / 2;
        const sy = trussY + 26;
        const ang = Math.atan2(ax - sx, ay - sy) - L.pan * DEG * 0.9;
        const len = H * 1.25 * (1 - Math.abs(L.tilt) / 150);
        const a = L.on ? L.intensity : 0;
        sumI += a;
        heads.push({ x: sx, y: sy, ang, c: L.color, a });
        beam(sx, sy, ang, len, L.beam, L.color, a);
        const cos = Math.cos(ang);
        if (cos > 0.15) {
          const t = (floorY - sy) / cos;
          if (t < len) glow(sx + Math.sin(ang) * t, floorY, 70, L.color, a * 0.55, 0.18);
        }
      });
      ups.forEach((o, i) => {
        const L = out.get(o.id);
        if (!L) return;
        const sx = W * 0.16 + (W * 0.68 * (i + 0.5)) / ups.length;
        const lean = (i / Math.max(1, ups.length - 1) - 0.5) * 0.55;
        const a = (L.on ? L.intensity : 0) * 0.55;
        beam(sx, floorY, Math.PI + lean, H * 0.7, L.beam, L.color, a);
        glow(sx, floorY, 26, L.color, a);
      });

      // carve the beams with drifting smoke so they read as haze, not as flat triangles
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.globalCompositeOperation = "destination-out";
      const drift = clock.real * 9;
      b.fillStyle = hazePattern;
      hazePattern.setTransform(new DOMMatrix().translate(-drift % 256, Math.sin(clock.real * 0.2) * 20));
      b.fillRect(0, 0, buf.width, buf.height);
      hazePattern.setTransform(new DOMMatrix().scale(1.7).translate((drift * 0.6) % 256, (-drift * 0.3) % 256));
      b.fillRect(0, 0, buf.width, buf.height);

      // ---- composite
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#04040a");
      sky.addColorStop(0.7, "#0a0a17");
      sky.addColorStop(1, "#040407");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(buf, 0, 0, W, H);
      if (canFilter && !reduced) {
        // bloom: the same buffer, blurred and added on top
        ctx.filter = "blur(14px)";
        ctx.globalAlpha = 0.9;
        ctx.drawImage(buf, 0, 0, W, H);
        ctx.filter = "none";
        ctx.globalAlpha = 1;
      }

      // CO2 plumes
      if (r.puffs.length) {
        for (const p of r.puffs) {
          p.vy += 560 * dt;
          p.vx *= 0.98;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt * 0.65;
          p.size += dt * 46;
        }
        r.puffs = r.puffs.filter((p) => p.life > 0 && p.y < floorY + 30);
        for (const p of r.puffs) {
          ctx.globalAlpha = Math.max(0, p.life) * 0.75;
          ctx.drawImage(puff, p.x - p.size, p.y - p.size, p.size * 2, p.size * 2);
        }
        ctx.globalAlpha = 1;
      }

      // truss and fixtures
      ctx.globalCompositeOperation = "source-over";
      const tx0 = x0 - 34;
      const tx1 = x1 + 34;
      ctx.fillStyle = "#1a1b1e";
      ctx.fillRect(tx0, trussY - 7, tx1 - tx0, 3);
      ctx.fillRect(tx0, trussY + 4, tx1 - tx0, 3);
      ctx.strokeStyle = "#26282c";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = tx0; x < tx1; x += 12) {
        ctx.moveTo(x, trussY - 5);
        ctx.lineTo(x + 6, trussY + 5);
        ctx.lineTo(x + 12, trussY - 5);
      }
      ctx.stroke();
      for (const h of heads) {
        ctx.save();
        ctx.translate(h.x, trussY + 7);
        ctx.fillStyle = "#141518";
        ctx.fillRect(-9, 0, 18, 4); // base
        ctx.fillRect(-9, 4, 3, 14); // yoke
        ctx.fillRect(6, 4, 3, 14);
        ctx.translate(0, 18);
        ctx.rotate(-h.ang);
        ctx.fillStyle = "#1c1d21";
        ctx.beginPath();
        ctx.roundRect(-6, -7, 12, 16, 3);
        ctx.fill();
        ctx.fillStyle = h.a > 0.02 ? rgba(h.c, 0.35 + 0.65 * h.a) : "#2a2b2f";
        ctx.beginPath();
        ctx.ellipse(0, 9, 4.5, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // floor + crowd with a rim of light from the stage
      const floor = ctx.createLinearGradient(0, floorY, 0, H);
      floor.addColorStop(0, "rgba(0,0,0,0)");
      floor.addColorStop(0.5, "rgba(0,0,0,0.7)");
      floor.addColorStop(1, "#000");
      ctx.fillStyle = floor;
      ctx.fillRect(0, floorY, W, H - floorY);
      if (crowd && rim) {
        const bob = 0; // the crowd stands still
        const y = H - crowdH - bob;
        const avg = Math.min(1, sumI / Math.max(1, movers.length));
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.1 + 0.25 * avg;
        ctx.drawImage(rim, 0, y - 1.5, W, crowdH);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(crowd, 0, y, W, crowdH);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    // stop drawing when the hero is scrolled away or the tab is hidden
    let onScreen = true;
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      visible = onScreen && !document.hidden;
    });
    io.observe(el);
    const onVis = () => (visible = onScreen && !document.hidden);
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <div className={className}>
      <canvas ref={canvas} className="lp-canvas-in absolute inset-0 h-full w-full" aria-hidden />
      {children}
    </div>
  );
}
