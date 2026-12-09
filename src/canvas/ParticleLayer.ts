import { Container, Sprite, Texture } from "pixi.js";
import { CM } from "@/lib/geometry";
import { type Particle, particleLook } from "@/lib/particles";
import type { View2D } from "@/lib/types";

/** How long the pool may stay oversized before idle sprites are destroyed (ms). */
const TRIM_AFTER_MS = 4000;

/**
 * Draws engine particles with a pool of sprites.
 * Normal and additive particles live in separate containers; the pool shrinks again
 * after a burst so thousands of hidden sprites are not kept alive forever.
 */
export class ParticleLayer {
  readonly normal = new Container();
  readonly additive = new Container();
  /** Fog machine haze: drawn behind the gear so it never veils the LED walls. */
  readonly back = new Container();
  private pool: Sprite[] = [];
  private oversizedSince = 0;

  constructor(private glowTex: Texture) {
    this.additive.blendMode = "add";
  }

  draw(list: Particle[], view: View2D, now: number) {
    let i = 0;
    for (const p of list) {
      const look = particleLook(p);
      if (look.alpha < 0.01) continue;
      let sp = this.pool[i];
      if (!sp) {
        sp = new Sprite(this.glowTex);
        sp.anchor.set(0.5);
        this.pool[i] = sp;
      }
      const streak = p.kind === "spark" || p.kind === "waterfall" || p.kind === "pyro";
      const square = p.kind === "confetti" || p.kind === "streamer" || streak;
      const layer = p.kind === "fog" ? this.back : look.additive ? this.additive : this.normal;
      if (sp.parent !== layer) layer.addChild(sp);
      sp.texture = square ? Texture.WHITE : this.glowTex;
      sp.visible = true;
      sp.position.set(p.x * CM, (view === "front" ? -p.z : p.y) * CM);
      if (p.kind === "confetti") {
        sp.width = look.size * CM;
        sp.height = look.size * CM * Math.abs(Math.cos(p.rot)) * 0.7 + 1;
        sp.rotation = p.rot * 0.3;
      } else if (p.kind === "streamer") {
        sp.width = 0.05 * CM + 1;
        sp.height = look.size * CM * (0.5 + 0.5 * Math.abs(Math.cos(p.rot)));
        sp.rotation = Math.sin(p.rot) * 0.8;
      } else if (streak) {
        const v = Math.hypot(p.vx, view === "front" ? p.vz : p.vy);
        sp.width = look.size * CM;
        sp.height = look.size * CM + v * 3;
        sp.rotation = Math.atan2(p.vx, view === "front" ? p.vz : -p.vy);
      } else {
        sp.width = sp.height = look.size * CM;
        sp.rotation = 0;
      }
      sp.tint = look.color;
      sp.alpha = look.alpha;
      i++;
    }
    for (let k = i; k < this.pool.length; k++) this.pool[k].visible = false;
    this.trim(i, now);
  }

  /** Destroys idle sprites once the pool has been much larger than needed for a while. */
  private trim(used: number, now: number) {
    if (this.pool.length <= 64 || used * 2 > this.pool.length) {
      this.oversizedSince = 0;
      return;
    }
    if (!this.oversizedSince) this.oversizedSince = now;
    if (now - this.oversizedSince < TRIM_AFTER_MS) return;
    const keep = Math.max(64, used);
    for (const sp of this.pool.splice(keep)) sp.destroy();
    this.oversizedSince = 0;
  }
}
