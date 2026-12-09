import { isPerson, personSvg, VB_H, VB_W } from "@/lib/people";
import type { Graphics } from "pixi.js";
import { hexToNum, scaleColor } from "@/lib/fx";
import { CM } from "@/lib/geometry";
import { archPoints, bandOf } from "@/lib/shapes";
import type { StageObject, View2D } from "@/lib/types";

/** Pivot of a fixture head (local cm) and the lens distance from the pivot. */
export function headInfo(o: StageObject, view: View2D) {
  const w = o.w * CM;
  const h = (view === "front" ? o.h : o.d) * CM;
  if (view === "top") return { px: 0, py: 0, lens: Math.min(w, h) * 0.4 };
  switch (o.light?.kind) {
    case "moving":
      return { px: 0, py: h * 0.12, lens: Math.min(w, h) * 0.42 };
    case "wash":
      return { px: 0, py: h * 0.1, lens: Math.min(w, h) * 0.42 };
    case "spot":
      return { px: 0, py: -h * 0.22, lens: h * 0.55 };
    case "par":
      // a standing PAR (uplight) has its head low in the yoke; a hung one under the clamp
      return { px: 0, py: o.z < 2.4 ? h * 0.05 : -h * 0.1, lens: h * 0.45 };
    default:
      return { px: 0, py: 0, lens: 0 };
  }
}

function truss(g: Graphics, w: number, h: number, color: number, oy = 0) {
  const horiz = w >= h;
  const L = horiz ? w : h;
  const S = horiz ? h : w;
  const t = Math.max(2, S * 0.1);
  const inset = t / 2 + 1;
  // coordinate swap helper
  const P = (a: number, b: number): [number, number] => (horiz ? [a, b + oy] : [b, a + oy]);
  const line = (a1: number, b1: number, a2: number, b2: number, width: number) => {
    g.moveTo(...P(a1, b1)).lineTo(...P(a2, b2));
    g.stroke({ width, color, alpha: 1, cap: "round" });
  };
  const half = S / 2 - inset;
  const step = Math.max(S, 10);
  const n = Math.max(1, Math.round(L / step));
  const st = L / n;
  for (let i = 0; i < n; i++) {
    const a = -L / 2 + i * st;
    line(a, -half, a + st / 2, half, t * 0.55);
    line(a + st / 2, half, a + st, -half, t * 0.55);
  }
  line(-L / 2, -half, L / 2, -half, t);
  line(-L / 2, half, L / 2, half, t);
  line(-L / 2, -half, -L / 2, half, t);
  line(L / 2, -half, L / 2, half, t);
}

const INFRA_ACCENT: Partial<Record<string, number>> = {
  "power-distro": 0xf87171,
  "light-console": 0xfacc15,
  "dmx-node": 0xfacc15,
  stagebox: 0x34d399,
  "audio-console": 0x34d399,
  "amp-rack": 0x34d399,
  "media-server": 0x60a5fa,
  "led-processor": 0x60a5fa,
};

/** Draws the static body in local cm coordinates (centered). */
export function drawBody(g: Graphics, o: StageObject, view: View2D) {
  g.clear();
  const w = o.w * CM;
  const h = (view === "front" ? o.h : o.d) * CM;
  const col = hexToNum(o.color);
  const x0 = -w / 2;
  const y0 = -h / 2;

  if (isPerson(o.type)) {
    if (view === "front") {
      // the SVG figure, scaled into the box with its feet on the bottom edge
      const k = Math.min(w / VB_W, h / VB_H);
      g.svg(personSvg(o.type, k, -(VB_W * k) / 2, h / 2 - VB_H * k));
    } else {
      g.ellipse(0, 0, w * 0.45, h * 0.35).fill(col).stroke({ width: 1.5, color: 0x0a0a0c });
      g.circle(0, 0, Math.min(w, h) * 0.2).fill(0xd6a47e);
    }
    return;
  }

  switch (o.type) {
    case "stage":
    case "riser": {
      g.rect(x0, y0, w, h).fill(col);
      if (view === "front") {
        const top = Math.min(8, h * 0.15);
        g.rect(x0, y0, w, top).fill(scaleColor(col, 1.8));
        for (let x = x0 + 20; x < w / 2; x += 22) {
          g.moveTo(x, y0 + top).lineTo(x, h / 2);
        }
        g.stroke({ width: 2, color: 0x000000, alpha: 0.35 });
      } else {
        for (let y = y0 + 50; y < h / 2; y += 50) g.moveTo(x0, y).lineTo(w / 2, y);
        g.stroke({ width: 1.5, color: 0x000000, alpha: 0.35 });
        for (let x = x0 + 100; x < w / 2 - 1; x += 100) g.moveTo(x, y0).lineTo(x, h / 2);
        g.stroke({ width: 1.5, color: 0x000000, alpha: 0.2 });
      }
      g.rect(x0, y0, w, h).stroke({ width: 2, color: scaleColor(col, 2.2), alpha: 0.8 });
      break;
    }
    case "truss":
    case "truss-tower": {
      if (view === "top" && o.type === "truss-tower") {
        g.rect(x0, y0, w, h).stroke({ width: 3, color: col });
        g.moveTo(x0, y0).lineTo(w / 2, h / 2).moveTo(w / 2, y0).lineTo(x0, h / 2).stroke({ width: 2, color: col });
      } else {
        truss(g, w, h, col);
        // flown on chain hoists: motor on the truss, chain up to the hang point (front view)
        if (view === "front" && o.type === "truss" && (o.hoist ?? 0) > 0) {
          const L = o.w;
          const k = Math.max(2, Math.ceil(L / 6) + 1);
          for (let i = 0; i < k; i++) {
            const x = (-L / 2 + 0.4 + ((L - 0.8) * i) / (k - 1)) * CM;
            g.rect(x - 13, y0 - 42, 26, 42).fill(0x1c1c22).stroke({ width: 1.5, color: 0x52525b });
            g.moveTo(x, y0 - 42).lineTo(x, y0 - o.hoist! * CM).stroke({ width: 2, color: 0x8a8a94, alpha: 0.8 });
          }
        }
      }
      break;
    }
    case "roof": {
      // outline only: the roof never hides the gear under it
      const c = Math.max(30, Math.min(60, w / 30));
      const steel = scaleColor(col, 0.8);
      if (view === "top") {
        g.rect(x0, y0, w, h).stroke({ width: 3, color: steel, alpha: 0.7 });
        g.moveTo(x0, 0).lineTo(w / 2, 0).stroke({ width: 2, color: steel, alpha: 0.45 });
        const spans = Math.max(1, Math.round(o.w / 5));
        for (let i = 1; i < spans; i++) g.moveTo(x0 + (w * i) / spans, y0).lineTo(x0 + (w * i) / spans, h / 2);
        g.stroke({ width: 1.5, color: steel, alpha: 0.3 });
        for (const x of [x0, w / 2 - c]) for (const y of [y0, h / 2 - c]) g.rect(x, y, c, c).fill(steel);
      } else {
        const G = Math.max(40, Math.min(76, w / 24));
        // grid beam on top, the two columns down to the floor, the canopy gable above
        truss(g, w, G, steel, y0 + G / 2);
        const colH = h - G;
        for (const x of [x0 + c / 2, w / 2 - c / 2]) {
          const sub = { x, y: y0 + G + colH / 2 };
          g.rect(sub.x - c / 2, sub.y - colH / 2, c, colH).stroke({ width: 2, color: steel });
          for (let y = sub.y - colH / 2; y < sub.y + colH / 2 - c; y += c)
            g.moveTo(sub.x - c / 2, y).lineTo(sub.x + c / 2, y + c).stroke({ width: 1.5, color: steel, alpha: 0.8 });
        }
        g.moveTo(x0 - 40, y0).lineTo(0, y0 - Math.min(300, o.d * 16)).lineTo(w / 2 + 40, y0).stroke({ width: 3, color: steel, alpha: 0.6 });
      }
      break;
    }
    case "stairs": {
      const side = view === "front" && Math.abs(Math.sin((o.yaw * Math.PI) / 180)) > 0.5;
      if (view === "front" && side) {
        // side-on: the stepped profile, high end towards the deck
        const dir = Math.sin((o.yaw * Math.PI) / 180) > 0 ? 1 : -1;
        const steps = Math.max(1, Math.round(o.h / 0.18));
        const W = o.d * CM;
        for (let i = 0; i < steps; i++) {
          const top = ((i + 1) * h) / steps;
          const x = dir > 0 ? -W / 2 + (i * W) / steps : W / 2 - ((i + 1) * W) / steps;
          g.rect(x, h / 2 - top, W / steps, top).fill(col).stroke({ width: 1.5, color: 0xd4d4d8, alpha: 0.6 });
        }
        if (o.h >= 0.4) g.moveTo(-dir * (W / 2), h / 2 - h / steps - 95).lineTo(dir * (W / 2), -h / 2 - 95).stroke({ width: 3, color: 0x71717a });
      } else {
        g.rect(x0, y0, w, h).fill(col);
        const steps = Math.max(1, Math.round(o.h / 0.18));
        for (let i = 1; i < steps; i++) g.moveTo(x0, y0 + (h * i) / steps).lineTo(w / 2, y0 + (h * i) / steps);
        g.stroke({ width: 2, color: 0xd4d4d8, alpha: 0.55 });
        g.rect(x0, y0, w, h).stroke({ width: 2, color: 0x71717a });
        if (view === "top") g.moveTo(0, h * 0.3).lineTo(0, -h * 0.3).lineTo(-w * 0.2, -h * 0.1).moveTo(0, -h * 0.3).lineTo(w * 0.2, -h * 0.1).stroke({ width: 2.5, color: 0xfacc15, alpha: 0.8 });
      }
      break;
    }
    case "barrier": {
      if (view === "front") {
        g.rect(x0, y0, w, h).stroke({ width: 3, color: col });
        for (let x = x0; x <= w / 2 + 1; x += 100) g.moveTo(x, y0).lineTo(x, h / 2);
        g.stroke({ width: 2.5, color: col });
        for (let x = x0 + 10; x < w / 2; x += 10) g.moveTo(x, y0 + 12).lineTo(x, h / 2 - 8);
        g.stroke({ width: 1, color: col, alpha: 0.35 });
      } else {
        g.rect(x0, y0 + 20, w, h - 20).fill({ color: col, alpha: 0.25 });
        g.rect(x0, y0, w, 25).fill(col);
      }
      break;
    }
    case "speaker": {
      g.roundRect(x0, y0, w, h, 3).fill(col).stroke({ width: 2, color: 0x3a3a44 });
      if (view === "front") {
        const r = Math.min(w, h) * 0.3;
        g.circle(0, h * 0.14, r).fill(0x0a0a0c).stroke({ width: 2, color: 0x55555f });
        g.circle(0, h * 0.14, r * 0.35).fill(0x2a2a30);
        g.roundRect(-w * 0.3, y0 + h * 0.08, w * 0.6, h * 0.16, 3).fill(0x0a0a0c).stroke({ width: 1.5, color: 0x55555f });
      } else {
        g.rect(x0, h / 2 - 4, w, 4).fill(0x6b6b78);
      }
      break;
    }
    case "line-array": {
      if (view === "front") {
        const n = Math.max(1, Math.round(o.h / 0.35));
        const bh = h / n;
        g.rect(x0 - 4, y0 - 6, w + 8, 6).fill(0x55555f);
        for (let i = 0; i < n; i++) {
          const y = y0 + i * bh;
          // slight curve: each box further down tilts more inwards
          const inset = (i / n) * (i / n) * w * 0.08;
          g.roundRect(x0 + inset, y + 1, w - inset * 2, bh - 2, 3).fill(i % 2 ? col : scaleColor(col, 1.25));
          g.rect(-w * 0.32, y + bh * 0.35, w * 0.64, bh * 0.3).fill(0x070708);
          g.rect(x0 + inset, y + 1, w - inset * 2, bh - 2).stroke({ width: 1.5, color: 0x3c3c46 });
        }
      } else {
        g.rect(x0, y0, w, h).fill(col).stroke({ width: 2, color: 0x3c3c46 });
        g.rect(x0, h / 2 - 4, w, 4).fill(0x6b6b78);
      }
      break;
    }
    case "sub": {
      g.roundRect(x0, y0, w, h, 3).fill(col).stroke({ width: 2, color: 0x34343e });
      if (view === "front") {
        const n = w > h * 1.5 ? 2 : 1;
        const r = Math.min(w / n, h) * 0.38;
        for (let i = 0; i < n; i++) {
          const cx = x0 + (w / n) * (i + 0.5);
          g.circle(cx, 0, r).fill(0x08080a).stroke({ width: 2.5, color: 0x4a4a54 });
          g.circle(cx, 0, r * 0.3).fill(0x1f1f25);
        }
      } else {
        g.rect(x0, h / 2 - 4, w, 4).fill(0x6b6b78);
      }
      break;
    }
    case "ledwall":
    case "led-pillar": {
      g.rect(x0 - 3, y0 - 3, w + 6, h + 6).fill(0x09090c).stroke({ width: 3, color: 0x2e2e38 });
      break;
    }
    case "led-arch": {
      if (view === "front") {
        const pts = archPoints(o.w, o.h).flatMap(([px, py]) => [px * CM, h / 2 - py * CM]);
        g.poly(pts).fill(0x09090c).stroke({ width: 3, color: 0x2e2e38 });
      } else g.rect(x0, y0, w, h).fill(0x09090c).stroke({ width: 3, color: 0x2e2e38 });
      break;
    }
    case "led-ring": {
      if (view === "front") {
        const b = bandOf(o.w, o.h) * CM;
        g.ellipse(0, 0, w / 2 + 3, h / 2 + 3).fill(0x09090c).ellipse(0, 0, w / 2 - b - 3, h / 2 - b - 3).cut();
        g.ellipse(0, 0, w / 2 + 3, h / 2 + 3).stroke({ width: 3, color: 0x2e2e38 });
      } else g.rect(x0, y0, w, h).fill(0x09090c).stroke({ width: 3, color: 0x2e2e38 });
      break;
    }
    case "deco-tower": {
      if (view === "front") {
        const roof = h * 0.28;
        const bodyTop = y0 + roof;
        g.rect(x0 + w * 0.08, bodyTop, w * 0.84, h - roof).fill(col).stroke({ width: 2, color: scaleColor(col, 0.6) });
        for (let i = 0; i < 4; i++) g.rect(x0 + w * 0.04 + (w * 0.92 * i) / 4, bodyTop - w * 0.08, (w * 0.92) / 8, w * 0.1).fill(col);
        g.poly([x0 - w * 0.02, bodyTop - w * 0.06, 0, y0, w / 2 + w * 0.02, bodyTop - w * 0.06]).fill(scaleColor(col, 0.55));
        for (let y = bodyTop + h * 0.12; y < h / 2 - h * 0.1; y += h * 0.16) g.roundRect(-w * 0.06, y, w * 0.12, h * 0.06, 3).fill({ color: 0xffc46b, alpha: 0.85 });
      } else {
        g.circle(0, 0, Math.min(w, h) / 2).fill(col).stroke({ width: 2, color: scaleColor(col, 0.6) });
        g.circle(0, 0, Math.min(w, h) * 0.12).fill(scaleColor(col, 0.55));
      }
      break;
    }
    case "deco-pyramid": {
      if (view === "front") {
        g.poly([x0, h / 2, 0, y0, w / 2, h / 2]).fill(col).stroke({ width: 2, color: 0xfff2cc, alpha: 0.6 });
      } else {
        g.rect(x0, y0, w, h).fill(col).stroke({ width: 2, color: 0xfff2cc, alpha: 0.5 });
        g.moveTo(x0, y0).lineTo(w / 2, h / 2).moveTo(w / 2, y0).lineTo(x0, h / 2).stroke({ width: 1.5, color: 0xfff2cc, alpha: 0.4 });
      }
      break;
    }
    case "deco-tree": {
      if (view === "front") {
        g.rect(-w * 0.07, y0 + h * 0.45, w * 0.14, h * 0.55).fill(0x4a3424);
        g.circle(0, y0 + h * 0.42, w * 0.42).fill(col);
        g.circle(-w * 0.22, y0 + h * 0.3, w * 0.28).fill(scaleColor(col, 1.15));
        g.circle(w * 0.2, y0 + h * 0.22, w * 0.3).fill(scaleColor(col, 1.25));
      } else {
        g.circle(0, 0, Math.min(w, h) / 2).fill(col).stroke({ width: 2, color: scaleColor(col, 0.6) });
      }
      break;
    }
    case "laser":
    case "moving-head":
    case "wash": {
      if (o.type === "laser" && o.z < 2.4) {
        // floor laser: low housing with the aperture window on top
        const hh = view === "front" ? h * 0.6 : h;
        g.roundRect(x0, y0 + h - hh, w, hh, 4).fill(col).stroke({ width: 1.5, color: 0x45454f });
        g.roundRect(-w * 0.3, y0 + h - hh - 2, w * 0.6, 4, 2).fill(0x0a0a0c);
        break;
      }
      if (view === "front") {
        g.roundRect(x0, y0, w, h * 0.24, 4).fill(col).stroke({ width: 1.5, color: 0x45454f });
        const hi = headInfo(o, view);
        const r = Math.min(w, h) * 0.42;
        g.moveTo(-r - 3, y0 + h * 0.24).lineTo(-r - 3, hi.py).moveTo(r + 3, y0 + h * 0.24).lineTo(r + 3, hi.py);
        g.stroke({ width: Math.max(3, w * 0.08), color: scaleColor(col, 1.6) });
      } else {
        g.roundRect(x0, y0, w, h, 6).fill(col).stroke({ width: 1.5, color: 0x45454f });
      }
      break;
    }
    case "spot":
    case "par": {
      if (view === "front" && o.z < 2.4) {
        // standing fixture: floor plate, a yoke up to the head (drawn on top by the renderer)
        const py = headInfo(o, view).py;
        g.roundRect(-w * 0.45, y0 + h - h * 0.08, w * 0.9, h * 0.08, 2).fill(0x55555f);
        g.moveTo(-w * 0.4, y0 + h - h * 0.08).lineTo(-w * 0.4, py).moveTo(w * 0.4, y0 + h - h * 0.08).lineTo(w * 0.4, py);
        g.stroke({ width: Math.max(2, w * 0.08), color: 0x6b6b78 });
      } else if (view === "front") {
        g.rect(-w * 0.15, y0, w * 0.3, h * 0.12).fill(0x55555f);
      } else {
        g.roundRect(x0, y0, w, h, 4).fill(scaleColor(col, 0.8));
      }
      break;
    }
    case "ledbar": {
      g.roundRect(x0, y0, w, h, 2).fill(col).stroke({ width: 1.5, color: 0x45454f });
      break;
    }
    case "booth": {
      if (view === "front") {
        g.rect(x0 - 6, y0, w + 12, Math.max(4, h * 0.07)).fill(scaleColor(col, 2.2));
        g.rect(x0, y0 + h * 0.07, w, h * 0.93).fill(col).stroke({ width: 1.5, color: 0x3a3a46 });
        g.rect(x0 + w * 0.08, y0 + h * 0.3, w * 0.84, h * 0.06).fill({ color: 0x22d3ee, alpha: 0.55 });
        // mixer on the desk
        g.rect(-w * 0.3, y0 - 6, w * 0.6, 6).fill(0x2c2c36);
        g.circle(-w * 0.2, y0 - 7, 5).fill(0x111114).circle(w * 0.2, y0 - 7, 5).fill(0x111114);
      } else {
        g.rect(x0, y0, w, h).fill(col).stroke({ width: 1.5, color: 0x3a3a46 });
        g.circle(-w * 0.28, 0, h * 0.28).fill(0x0c0c10).circle(w * 0.28, 0, h * 0.28).fill(0x0c0c10);
        g.rect(-w * 0.12, -h * 0.3, w * 0.24, h * 0.6).fill(0x2c2c36);
      }
      break;
    }
    case "mic": {
      if (view === "front") {
        // round base, chrome pole, short boom and the mic head
        g.ellipse(0, h / 2 - 3, w * 0.4, 4).fill(0x2a2a30);
        g.rect(-1.5, y0 + h * 0.12, 3, h * 0.86).fill(0x9ca3af);
        g.moveTo(0, y0 + h * 0.14).lineTo(w * 0.3, y0 + h * 0.04).stroke({ width: 2.5, color: 0x9ca3af });
        g.roundRect(w * 0.26, y0 - 2, 7, 14, 3).fill(0x3f3f46).stroke({ width: 1, color: 0xa1a1aa });
      } else {
        g.circle(0, 0, w * 0.4).fill(col).stroke({ width: 1.5, color: 0x55555f });
        g.circle(0, -h * 0.25, 4).fill(0xa1a1aa);
      }
      break;
    }
    case "drum-kit": {
      const shell = col;
      if (view === "front") {
        const r = Math.min(w * 0.22, h * 0.32);
        // cymbals on stands
        for (const sx of [-0.38, 0.38]) {
          g.rect(w * sx - 1, y0 + h * 0.1, 2, h * 0.9).fill(0x71717a);
          g.ellipse(w * sx, y0 + h * 0.1, w * 0.13, 3).fill(0xd4a017);
        }
        // floor tom, snare, rack toms
        g.roundRect(w * 0.18, h / 2 - h * 0.55, w * 0.18, h * 0.55, 3).fill(scaleColor(shell, 1.2)).stroke({ width: 1.5, color: 0xe4e4e7 });
        g.roundRect(-w * 0.36, h / 2 - h * 0.62, w * 0.16, h * 0.14, 2).fill(0xe4e4e7);
        g.roundRect(-w * 0.17, y0 + h * 0.3, w * 0.15, h * 0.16, 3).fill(shell).stroke({ width: 1.5, color: 0xe4e4e7 });
        g.roundRect(w * 0.02, y0 + h * 0.3, w * 0.15, h * 0.16, 3).fill(shell).stroke({ width: 1.5, color: 0xe4e4e7 });
        // kick drum with its front head
        g.circle(0, h / 2 - r, r).fill(shell).stroke({ width: 3, color: 0xe4e4e7 });
        g.circle(0, h / 2 - r, r * 0.78).fill(0x18181b);
        g.circle(0, h / 2 - r, r * 0.25).fill(scaleColor(shell, 1.4));
      } else {
        g.roundRect(x0, y0, w, h, 6).fill({ color: 0x18181b, alpha: 0.6 });
        g.ellipse(0, h * 0.18, w * 0.16, h * 0.2).fill(shell).stroke({ width: 2, color: 0xe4e4e7 });
        for (const [cx, cy, rr] of [[-0.18, -0.05, 0.1], [0.05, -0.15, 0.09], [0.28, 0.1, 0.12], [-0.3, 0.2, 0.09]] as const)
          g.circle(w * cx, h * cy, Math.min(w, h) * rr).fill(scaleColor(shell, 1.2)).stroke({ width: 1.5, color: 0xe4e4e7 });
        for (const [cx, cy] of [[-0.4, -0.3], [0.4, -0.3], [0.42, 0.3]] as const) g.circle(w * cx, h * cy, Math.min(w, h) * 0.13).fill({ color: 0xd4a017, alpha: 0.75 });
      }
      break;
    }
    case "guitar-amp":
    case "bass-amp": {
      g.roundRect(x0, y0, w, h, 3).fill(col).stroke({ width: 2, color: 0x3a3a44 });
      if (view === "front") {
        const bass = o.type === "bass-amp";
        const head = h * (bass ? 0.22 : 0.26);
        g.rect(x0 + 3, y0 + 3, w - 6, head - 4).fill(bass ? 0x27272a : 0x3f3f46);
        for (let i = 0; i < 5; i++) g.circle(x0 + w * (0.25 + i * 0.12), y0 + head / 2, 2).fill(0xe4e4e7);
        g.rect(x0 + 4, y0 + head + 2, w - 8, h - head - 6).fill(0x0f0f11);
        if (bass) {
          const r = Math.min(w, h - head) * 0.2;
          for (const [cx, cy] of [[-0.22, 0.38], [0.22, 0.38], [-0.22, 0.72], [0.22, 0.72]] as const) g.circle(w * cx, y0 + h * cy, r).fill(0x1f1f23).stroke({ width: 1, color: 0x52525b });
        } else {
          g.rect(x0 + 4, y0 + head + 2, w - 8, h - head - 6).stroke({ width: 1, color: 0xd6c9a8 });
        }
      } else {
        g.rect(x0, h / 2 - 4, w, 4).fill(0x6b6b78);
      }
      break;
    }
    case "keyboard": {
      if (view === "front") {
        // X stand and the key bed
        g.moveTo(-w * 0.3, h / 2).lineTo(w * 0.3, y0 + h * 0.2).moveTo(w * 0.3, h / 2).lineTo(-w * 0.3, y0 + h * 0.2).stroke({ width: 3, color: 0x52525b });
        g.roundRect(x0, y0, w, h * 0.2, 3).fill(col).stroke({ width: 1.5, color: 0x45454f });
        g.rect(x0 + 4, y0 + h * 0.12, w - 8, h * 0.07).fill(0xf4f4f5);
      } else {
        g.roundRect(x0, y0, w, h, 3).fill(col).stroke({ width: 1.5, color: 0x45454f });
        const n = Math.max(8, Math.round(w / 3));
        g.rect(x0 + 3, h * 0.05, w - 6, h * 0.4).fill(0xf4f4f5);
        for (let i = 1; i < n; i++) if (i % 7 !== 3 && i % 7 !== 0) g.rect(x0 + 3 + ((w - 6) * i) / n - 1, h * 0.05, 2, h * 0.22).fill(0x18181b);
      }
      break;
    }
    case "monitor-wedge": {
      if (view === "front") {
        g.poly([x0, h / 2, -x0, h / 2, -x0 * 0.85, y0, x0 * 0.85, y0]).fill(col).stroke({ width: 1.5, color: 0x3a3a44 });
        g.rect(x0 * 0.7, y0 + h * 0.2, -x0 * 1.4, h * 0.55).fill(0x0a0a0c);
      } else {
        g.poly([x0, y0, -x0, y0, -x0 * 0.8, -y0, x0 * 0.8, -y0]).fill(col).stroke({ width: 1.5, color: 0x3a3a44 });
        g.rect(x0 * 0.7, -y0 - 4, -x0 * 1.4, 3).fill(0x34d399);
      }
      break;
    }
    case "power-distro":
    case "light-console":
    case "dmx-node":
    case "stagebox":
    case "audio-console":
    case "amp-rack":
    case "media-server":
    case "led-processor": {
      const accent = INFRA_ACCENT[o.type] ?? 0xf472b6;
      g.roundRect(x0, y0, w, h, 3).fill(col).stroke({ width: 1.5, color: 0x4a4a56 });
      if (view === "front") {
        const rows = Math.max(1, Math.min(6, Math.round(h / 9)));
        for (let i = 0; i < rows; i++) {
          const y = y0 + (h / rows) * (i + 0.5);
          g.rect(x0 + w * 0.12, y - 1, w * 0.76, 2).fill({ color: i === 0 ? accent : 0x3a3a44, alpha: i === 0 ? 0.9 : 1 });
        }
      } else {
        g.rect(x0 + 2, y0 + h - 4, w - 4, 2.5).fill({ color: accent, alpha: 0.85 });
      }
      break;
    }
    case "confetti":
    case "co2":
    case "fog":
    case "spark":
    case "flame":
    case "waterfall":
    case "streamer":
    case "bubble":
    case "snow":
    case "pyro": {
      const accent = { confetti: 0x4ade80, co2: 0x7dd3fc, fog: 0xcbd5e1, spark: 0xfbbf24, flame: 0xf97316, waterfall: 0xfde68a, streamer: 0xf472b6, bubble: 0xbae6fd, snow: 0xe2e8f0, pyro: 0xfb923c }[o.type];
      if (o.type === "waterfall") {
        // a long bar with nozzles along its bottom
        g.rect(x0, y0, w, h).fill(col).stroke({ width: 1.5, color: 0x45454f });
        for (let x = x0 + 10; x < w / 2; x += 20) g.rect(x - 2, h / 2 - 3, 4, 3).fill({ color: accent, alpha: 0.9 });
        break;
      }
      if (view === "front") {
        if (o.type === "confetti" || o.type === "streamer") {
          const ang = ((o.sfx?.angle ?? 0) * Math.PI) / 180;
          g.rect(x0, h * 0.1, w, h * 0.4).fill(col).stroke({ width: 1.5, color: 0x45454f });
          const tw = w * 0.42;
          const L = h * 0.85;
          const s0 = Math.sin(ang);
          const c0 = Math.cos(ang);
          const P = (lx: number, ly: number) => [lx * c0 - ly * s0, lx * s0 + ly * c0 + h * 0.15];
          g.poly([...P(-tw / 2, 0), ...P(tw / 2, 0), ...P(tw / 2, -L), ...P(-tw / 2, -L)]).fill(0x3c3c48).stroke({ width: 1.5, color: accent, alpha: 0.7 });
        } else if (o.type === "fog") {
          g.roundRect(x0, y0, w, h, 4).fill(col).stroke({ width: 1.5, color: 0x45454f });
          g.circle(0, 0, Math.min(w, h) * 0.22).fill(0x0b0b0e).stroke({ width: 2, color: accent, alpha: 0.7 });
        } else {
          g.roundRect(x0, y0 + h * 0.25, w, h * 0.75, 3).fill(col).stroke({ width: 1.5, color: 0x45454f });
          g.rect(-w * 0.16, y0, w * 0.32, h * 0.3).fill(0x55555f);
          g.rect(x0 + 3, y0 + h * 0.55, w - 6, 3).fill({ color: accent, alpha: 0.8 });
        }
      } else {
        g.roundRect(x0, y0, w, h, 4).fill(col).stroke({ width: 1.5, color: 0x45454f });
        g.circle(0, 0, Math.min(w, h) * 0.25).fill({ color: accent, alpha: 0.6 });
      }
      break;
    }
  }
}

/** Moving fixture head – drawn pointing down (+y), with the pivot at the origin. */
export function drawHead(g: Graphics, o: StageObject, view: View2D) {
  g.clear();
  const w = o.w * CM;
  const h = (view === "front" ? o.h : o.d) * CM;
  const col = hexToNum(o.color);
  const kind = o.light?.kind;
  if (kind === "bar" || !kind) return;
  if (view === "top") {
    const r = Math.min(w, h) * 0.32;
    g.roundRect(-r, -r * 0.6, r * 2, r * 1.9, r * 0.4).fill(scaleColor(col, 1.3)).stroke({ width: 1.5, color: 0x60606c });
    g.rect(-r * 0.75, r * 1.1, r * 1.5, r * 0.25).fill(0x9a9aa8);
    return;
  }
  switch (kind) {
    case "moving":
    case "wash": {
      const r = Math.min(w, h) * 0.42;
      g.roundRect(-r, -r, r * 2, r * 2.05, r * (kind === "wash" ? 0.9 : 0.45)).fill(scaleColor(col, 1.3)).stroke({ width: 1.5, color: 0x60606c });
      g.ellipse(0, r * 0.98, r * 0.72, r * 0.16).fill(0x9a9aa8);
      break;
    }
    case "spot": {
      g.roundRect(-w * 0.3, -h * 0.12, w * 0.6, h * 0.62, 5).fill(scaleColor(col, 1.3)).stroke({ width: 1.5, color: 0x60606c });
      g.roundRect(-w * 0.2, h * 0.46, w * 0.4, h * 0.1, 2).fill(0x9a9aa8);
      g.moveTo(-w * 0.45, 0).lineTo(w * 0.45, 0).stroke({ width: 3, color: 0x55555f });
      break;
    }
    case "par": {
      g.roundRect(-w * 0.42, -h * 0.3, w * 0.84, h * 0.72, 6).fill(scaleColor(col, 1.3)).stroke({ width: 1.5, color: 0x60606c });
      g.ellipse(0, h * 0.43, w * 0.38, h * 0.06).fill(0x9a9aa8);
      g.moveTo(-w * 0.5, 0).lineTo(-w * 0.5, -h * 0.4).lineTo(w * 0.5, -h * 0.4).lineTo(w * 0.5, 0).stroke({ width: 3, color: 0x55555f });
      break;
    }
  }
}
