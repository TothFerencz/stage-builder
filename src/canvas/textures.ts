import { Texture } from "pixi.js";

/**
 * All textures here are created with skipCache = true: Texture.from(canvas) would otherwise
 * keep the canvas in Pixi's global cache forever, leaking it every time the 2D view is rebuilt.
 * The renderer owns these textures and destroys them explicitly.
 */

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d")! };
}

/** Cone-shaped beam: apex at the top center, widening and fading downwards. */
export function makeBeamTexture(): Texture {
  const W = 128;
  const H = 512;
  const { c, ctx } = canvas(W, H);
  for (let y = 0; y < H; y++) {
    const f = y / (H - 1);
    const hw = Math.max(1, f * (W / 2));
    const a = Math.pow(1 - f, 1.35) * 0.85 + 0.06 * (1 - f);
    const g = ctx.createLinearGradient(W / 2 - hw, 0, W / 2 + hw, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.25, `rgba(255,255,255,${a * 0.35})`);
    g.addColorStop(0.5, `rgba(255,255,255,${a})`);
    g.addColorStop(0.75, `rgba(255,255,255,${a * 0.35})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(W / 2 - hw, y, hw * 2, 1);
  }
  return Texture.from(c, true);
}

export function makeGlowTexture(): Texture {
  const S = 128;
  const { c, ctx } = canvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.15, "rgba(255,255,255,0.75)");
  g.addColorStop(0.45, "rgba(255,255,255,0.22)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return Texture.from(c, true);
}

/** Tileable haze texture. */
export function makeHazeTexture(): Texture {
  const S = 512;
  const { c, ctx } = canvas(S, S);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 40 + rnd() * 140;
    const a = 0.04 + rnd() * 0.08;
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }
  return Texture.from(c, true);
}

export function makeSkyTexture(): Texture {
  const { c, ctx } = canvas(4, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#070708");
  g.addColorStop(0.6, "#0b0a18");
  g.addColorStop(1, "#151228");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  return Texture.from(c, true);
}
