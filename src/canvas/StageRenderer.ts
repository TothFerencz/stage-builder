import { Application, ColorMatrixFilter, Container, Graphics, Sprite, Texture, TilingSprite } from "pixi.js";
import { CATALOG_BY_TYPE } from "@/lib/catalog";
import { engine } from "@/lib/engine";
import type { LiveLight } from "@/lib/fx";
import { beamDir, clamp, CM, DEG, drawOrder, fromLocal, screenToWorld, snapTo, viewRect, worldToScreen } from "@/lib/geometry";
import { monitor } from "@/lib/monitor";
import { beamStop } from "@/lib/occlusion";
import { archPoints, bandOf } from "@/lib/shapes";
import type { ItemType, StageObject, View2D } from "@/lib/types";
import { dropPlacement, settleFront } from "@/lib/placement";
import { canMove, DEFAULT_CAMS, useStage } from "@/store/useStage";
import { drawGrid } from "./background";
import { drawBody, drawHead, headInfo } from "./draw";
import { HANDLE, AIM_R, handles, round, screenRect } from "./handles";
import { Interaction2D, type Interaction2DHost } from "./Interaction2D";
import { LedWallSprite } from "./LedWallSprite";
import { ParticleLayer } from "./ParticleLayer";
import type { ViewRenderer } from "@/canvas3d/rendererRef";
import { makeBeamTexture, makeGlowTexture, makeHazeTexture, makeSkyTexture } from "./textures";

/** Display objects of one stage object. */
interface Node {
  obj: StageObject | null;
  view: View2D | null;
  root: Container;
  body: Graphics;
  head: Graphics;
  beams: Sprite[];
  glows: Sprite[];
  led: LedWallSprite | null;
  /** Clips the LED texture to an arch / ring outline in the front view. */
  ledMask: Graphics | null;
  pixels: Sprite[];
}

const MAX_THROW = 30; // m

/** PixiJS renderer for the front and top views. */
export class StageRenderer implements ViewRenderer, Interaction2DHost {
  app = new Application();
  onLost: (() => void) | null = null;

  private host: HTMLElement;
  private ready = false;
  private destroyed = false;
  private ro: ResizeObserver | null = null;
  private frameNo = 0;
  private res = 0;
  private input: Interaction2D;

  private sky!: Sprite;
  private world = new Container();
  private grid = new Graphics();
  private objLayer = new Container();
  private beamLayer = new Container();
  private glowLayer = new Container();
  private haze!: TilingSprite;
  private overlay = new Graphics();
  private particles!: ParticleLayer;
  private textures: Texture[] = [];
  private beamTex!: Texture;
  private glowTex!: Texture;

  private nodes = new Map<string, Node>();
  private alive = new Set<string>();
  private litNodes = new Set<Node>();
  private lit: { o: StageObject; n: Node; live: LiveLight }[] = [];
  /** Cache keys: redraw static-ish layers only when their inputs change. */
  private gridKey = "";
  private overlayKey = "";
  private overlayObjects: StageObject[] | null = null;
  private order: { objects: StageObject[] | null; view: View2D | null; list: StageObject[] } = { objects: null, view: null, list: [] };

  private lost = (e: Event) => {
    e.preventDefault();
    if (this.destroyed) return;
    monitor.error("2D: WebGL context lost");
    this.app.ticker.stop();
    this.onLost?.();
  };

  constructor(host: HTMLElement) {
    this.host = host;
    this.input = new Interaction2D(this);
  }

  async init() {
    const dpr = window.devicePixelRatio || 1;
    await this.app.init({
      resizeTo: this.host,
      // MSAA multiplies the framebuffer size; on high-DPI screens the extra pixels already smooth edges
      antialias: dpr < 1.5,
      background: "#26282d",
      resolution: Math.min(dpr, monitor.profile.pixelRatio),
      autoDensity: true,
    });
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }
    this.host.appendChild(this.app.canvas);
    this.app.canvas.style.display = "block";
    this.app.canvas.style.touchAction = "none";
    this.app.canvas.addEventListener("webglcontextlost", this.lost);

    this.beamTex = makeBeamTexture();
    this.glowTex = makeGlowTexture();
    const skyTex = makeSkyTexture();
    const hazeTex = makeHazeTexture();
    this.textures = [this.beamTex, this.glowTex, skyTex, hazeTex];
    this.sky = new Sprite(skyTex);
    this.haze = new TilingSprite({ texture: hazeTex, width: 100, height: 100 });
    this.haze.blendMode = "add";
    this.haze.tint = 0x9aa0c8;
    this.objLayer.sortableChildren = true;
    this.particles = new ParticleLayer(this.glowTex);

    this.world.addChild(this.grid, this.particles.back, this.objLayer, this.particles.normal, this.beamLayer, this.glowLayer, this.particles.additive);
    // haze sits behind the stage: it shows in the air around the gear, never over the LED walls
    this.app.stage.addChild(this.sky, this.haze, this.world, this.overlay);

    this.input.bind();
    // the host size may also change through layout (e.g. console mode), not only on window resize
    this.ro = new ResizeObserver(() => this.app.resize());
    this.ro.observe(this.host);
    this.app.ticker.add((tk) => this.frame(tk.deltaMS / 1000));
    this.ready = true;
  }

  destroy() {
    this.destroyed = true;
    if (!this.ready) return;
    this.ro?.disconnect();
    this.input.unbind();
    this.app.canvas.removeEventListener("webglcontextlost", this.lost);
    const gl = (this.app.renderer as unknown as { gl?: WebGLRenderingContext }).gl;
    for (const n of this.nodes.values()) n.led?.destroy();
    this.app.destroy(true, { children: true });
    // our canvas textures are not in Pixi's cache, so free them explicitly
    for (const t of this.textures) t.destroy(true);
    this.workFilter?.destroy();
    // release the WebGL context right away so view switches do not pile up contexts
    try {
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      /* already released */
    }
  }

  // ---------------------------------------------------------------- coordinates

  get canvas() {
    return this.app.canvas;
  }

  get size() {
    return { W: this.app.screen.width, H: this.app.screen.height };
  }

  get view(): View2D {
    const v = useStage.getState().view;
    return v === "3d" ? "front" : v === "plan" ? "top" : v;
  }

  cam() {
    return useStage.getState().cameras[this.view];
  }

  toWorld(sx: number, sy: number) {
    const { W, H } = this.size;
    return screenToWorld(this.cam(), W, H, sx, sy);
  }

  toScreen(mx: number, my: number) {
    const { W, H } = this.size;
    return worldToScreen(this.cam(), W, H, mx, my);
  }

  get pxPerM() {
    return this.cam().zoom * CM;
  }

  // ---------------------------------------------------------------- frame

  private frame(dt: number) {
    const s = useStage.getState();
    const { fx } = s;
    const view = this.view;
    const { W, H } = this.size;
    const cam = s.cameras[view];
    const now = performance.now();

    engine.tick(now);
    this.frameNo++;
    const prof = monitor.profile;
    // a little headroom over the cap: Pixi compares whole milliseconds, so an exact 60 would
    // skip every other frame of a 60 Hz display
    const maxFps = Math.round(monitor.fpsCap * 1.07);
    if (this.app.ticker.maxFPS !== maxFps) this.app.ticker.maxFPS = maxFps;
    const res = Math.min(window.devicePixelRatio || 1, prof.pixelRatio);
    if (res !== this.res) {
      this.res = res;
      this.app.renderer.resolution = res;
      this.app.resize();
    }

    // a view whose camera was never touched (fresh preset / reset) frames the rig itself
    const def = DEFAULT_CAMS[view];
    if (s.objects.length && cam.x === def.x && cam.y === def.y && cam.zoom === def.zoom) this.fitAll();

    // camera
    this.world.scale.set(cam.zoom);
    this.world.position.set(W / 2 - cam.x * CM * cam.zoom, H / 2 - cam.y * CM * cam.zoom);

    this.sky.width = W;
    this.sky.height = H;
    this.sky.visible = view === "front";
    this.applyWorkLight(useStage.getState().workLight);

    this.updateGrid(view, cam.x, cam.y, cam.zoom, W, H, this.audienceLine(s.objects));
    this.syncNodes(s.objects, view);
    this.particles.draw(engine.particles.list, view, now);

    // haze
    const hazeA = !prof.haze2d ? 0 : view === "front" ? fx.haze * 0.55 : fx.haze * 0.25;
    this.haze.visible = hazeA > 0.01;
    if (this.haze.visible) {
      this.haze.width = W;
      this.haze.height = H;
      this.haze.alpha = hazeA;
      this.haze.tilePosition.x -= dt * 12;
      this.haze.tilePosition.y = Math.sin(now / 4000) * 30;
      this.haze.tileScale.set(1.2 + cam.zoom * 0.6);
    }

    this.updateOverlay(s.objects, view, s.selected, W, H);
  }

  private audienceCache: { objects: StageObject[] | null; y: number } = { objects: null, y: 9 };

  /** Depth (m) where the audience starts: just past the front edge of the stage decks. */
  private audienceLine(objects: StageObject[]) {
    const c = this.audienceCache;
    if (c.objects !== objects) {
      c.objects = objects;
      let front = -Infinity;
      for (const o of objects) if (o.type === "stage") front = Math.max(front, o.y + o.d / 2);
      c.y = Number.isFinite(front) ? front + 2 : 9;
    }
    return c.y;
  }

  private updateGrid(view: View2D, cx: number, cy: number, zoom: number, W: number, H: number, audience: number) {
    const key = `${view}|${cx}|${cy}|${zoom}|${W}|${H}|${audience}`;
    if (key === this.gridKey) return;
    this.gridKey = key;
    const a = this.toWorld(0, 0);
    const b = this.toWorld(W, H);
    drawGrid(this.grid, { view, x0: a.x, y0: a.y, x1: b.x, y1: b.y, zoom, pxPerM: this.pxPerM, audience });
  }

  private drawOrdered(objects: StageObject[], view: View2D) {
    const o = this.order;
    if (o.objects !== objects || o.view !== view) {
      o.objects = objects;
      o.view = view;
      o.list = drawOrder(objects, view);
      // front edge of the decks: gear well in front of it (FOH desks, distros) is in the crowd
      let front = -Infinity;
      for (const x of objects) if (x.type === "stage") front = Math.max(front, x.y + x.d / 2);
      this.crowdFrom = Number.isFinite(front) ? front + 2 : Infinity;
    }
    return o.list;
  }

  /** Objects whose back edge lies past this depth stand in the audience (see syncNodes). */
  private crowdFrom = Infinity;

  private node(id: string): Node {
    let n = this.nodes.get(id);
    if (!n) {
      const root = new Container();
      const body = new Graphics();
      const head = new Graphics();
      root.addChild(body, head);
      this.objLayer.addChild(root);
      n = { obj: null, view: null, root, body, head, beams: [], glows: [], led: null, ledMask: null, pixels: [] };
      this.nodes.set(id, n);
    }
    return n;
  }

  private destroyNode(id: string, n: Node) {
    n.led?.destroy();
    n.root.destroy({ children: true });
    n.beams.forEach((b) => b.destroy());
    n.glows.forEach((b) => b.destroy());
    this.nodes.delete(id);
  }

  private syncNodes(objects: StageObject[], view: View2D) {
    const ordered = this.drawOrdered(objects, view);
    // reused every frame: no per-frame Set/array garbage
    const alive = this.alive;
    alive.clear();
    const lit = this.lit;
    lit.length = 0;
    const ledFrame = this.frameNo % monitor.profile.ledEvery === 0;

    ordered.forEach((o, i) => {
      alive.add(o.id);
      const n = this.node(o.id);
      const fresh = n.obj !== o || n.view !== view;
      if (fresh) {
        drawBody(n.body, o, view);
        drawHead(n.head, o, view);
        n.obj = o;
        n.view = view;
      }
      const r = viewRect(o, view);
      n.root.position.set(r.cx * CM, r.cy * CM);
      n.root.rotation = r.rot;
      n.root.zIndex = i;
      // in the front view, gear out in the audience would hide the deck: draw it see-through
      n.root.alpha = view === "front" && o.y - o.d / 2 > this.crowdFrom ? 0.28 : 1;

      const live = engine.live.get(o.id);
      if (o.light && live) {
        const hi = headInfo(o, view);
        n.head.position.set(hi.px, hi.py);
        const d = beamDir(live.pan, live.tilt);
        const ang = Math.atan2(d.x, view === "front" ? -d.z : d.y);
        n.head.rotation = -ang - r.rot;
        lit.push({ o, n, live });
      } else if (o.led && (ledFrame || fresh || !n.led)) {
        this.updateLed(n, o, view);
        if (fresh) this.updateLedMask(n, o, view);
      }
      if (o.type === "ledbar" && live?.pixels) this.updateBarPixels(n, o, view, live);
    });

    for (const [id, n] of this.nodes) if (!alive.has(id)) this.destroyNode(id, n);

    this.updateBeams(lit, view);
  }

  private workOn: boolean | null = null;
  private workFilter: ColorMatrixFilter | null = null;

  /** Work light in 2D: lifts the background and brightens the gear so dark decks stay readable. */
  private applyWorkLight(on: boolean) {
    if (on === this.workOn) return;
    this.workOn = on;
    this.app.renderer.background.color = on ? 0x2e3036 : 0x1e2024;
    this.sky.alpha = on ? 0.35 : 0.8;
    if (on && !this.workFilter) {
      this.workFilter = new ColorMatrixFilter();
      // brighten and lift the blacks, so near-black gear (subs, decks, cases) stays readable
      const k = 1.4;
      const o = 0.075;
      this.workFilter.matrix = [k, 0, 0, 0, o, 0, k, 0, 0, o, 0, 0, k, 0, o, 0, 0, 0, 1, 0];
    }
    this.objLayer.filters = on && this.workFilter ? [this.workFilter] : [];
  }

  private updateLedMask(n: Node, o: StageObject, view: View2D) {
    const shaped = view === "front" && (o.type === "led-arch" || o.type === "led-ring");
    if (!shaped) {
      if (n.ledMask) {
        if (n.led) n.led.sprite.mask = null;
        n.ledMask.destroy();
        n.ledMask = null;
      }
      return;
    }
    if (!n.ledMask) {
      n.ledMask = new Graphics();
      n.root.addChild(n.ledMask);
    }
    const g = n.ledMask.clear();
    const w = o.w * CM;
    const h = o.h * CM;
    const b = bandOf(o.w, o.h);
    if (o.type === "led-arch") {
      g.poly(archPoints(o.w, o.h, b).flatMap(([px, py]) => [px * CM, h / 2 - py * CM])).fill(0xffffff);
    } else {
      g.ellipse(0, 0, w / 2, h / 2).fill(0xffffff).ellipse(0, 0, w / 2 - b * CM, h / 2 - b * CM).cut();
    }
    if (n.led) n.led.sprite.mask = g;
  }

  private updateLed(n: Node, o: StageObject, view: View2D) {
    if (!n.led) {
      n.led = new LedWallSprite();
      n.root.addChildAt(n.led.sprite, 1);
    }
    const led = engine.byId.get(o.id)?.led ?? o.led ?? { mode: "solid" as const, color: "#ffffff", brightness: 0.8 };
    const clock = engine.clock;
    const fx = useStage.getState().fx;
    const k = fx.blackout ? 0.03 : led.brightness * fx.master;
    const al = fx.audio && clock.audioActive ? clock.audioLevel : 0;
    n.led.update(o, led, view, clock.t, al, k, clock.fxBeat - Math.floor(clock.fxBeat));
  }

  /** LED bar pixels as tinted sprites (no per-frame geometry). */
  private updateBarPixels(n: Node, o: StageObject, view: View2D, live: LiveLight) {
    const px = live.pixels!;
    const w = o.w * CM;
    const h = (view === "front" ? o.h : o.d) * CM;
    const pw = w / px.length;
    for (let i = 0; i < px.length; i++) {
      let sp = n.pixels[i];
      if (!sp) {
        sp = new Sprite(Texture.WHITE);
        n.root.addChildAt(sp, 1);
        n.pixels[i] = sp;
      }
      const p = px[i];
      const on = live.on && p.intensity > 0.01;
      sp.visible = true;
      sp.position.set(-w / 2 + i * pw + 1.5, -h * 0.3);
      sp.width = Math.max(0.5, pw - 3);
      sp.height = h * 0.6;
      sp.tint = on ? p.color : 0x2a2a30;
      sp.alpha = on ? 0.35 + 0.65 * p.intensity : 1;
    }
    for (let i = px.length; i < n.pixels.length; i++) n.pixels[i].visible = false;
  }

  private sprite(pool: Sprite[], i: number, layer: Container, anchorY: number) {
    let sp = pool[i];
    if (!sp) {
      sp = new Sprite(anchorY === 0 ? this.beamTex : this.glowTex);
      sp.anchor.set(0.5, anchorY);
      sp.blendMode = "add";
      layer.addChild(sp);
      pool[i] = sp;
    }
    sp.visible = true;
    return sp;
  }

  private updateBeams(items: { o: StageObject; n: Node; live: LiveLight }[], view: View2D) {
    const fx = useStage.getState().fx;
    const hazeK = 0.1 + 0.9 * fx.haze;
    const objects = useStage.getState().objects;

    for (const { o, n, live } of items) {
      let bi = 0;
      let gi = 0;
      const r = viewRect(o, view);
      const d = beamDir(live.pan, live.tilt);
      const dx = d.x;
      const dy = view === "front" ? -d.z : d.y;
      const proj = Math.hypot(dx, dy);
      const ang = Math.atan2(dx, dy);
      const tanHalf = Math.tan((live.beam / 2) * DEG);
      const kindK = o.light!.kind === "wash" ? 0.55 : o.light!.kind === "par" ? 0.7 : 1;
      const narrowK = 0.45 + 0.55 * clamp(1 - live.beam / 60, 0, 1);
      const hi = headInfo(o, view);
      const pixels = live.pixels;
      const count = pixels ? pixels.length : 1;
      const w = o.w * CM;

      for (let s = 0; s < count; s++) {
        // beam sources: one per pixel for bars, otherwise the head pivot
        const lx = pixels ? -w / 2 + (s + 0.5) * (w / count) : hi.px;
        const ly = pixels ? 0 : hi.py;
        const color = pixels ? pixels[s].color : live.color;
        const k = pixels ? pixels[s].intensity : live.intensity;
        if (!live.on || k <= 0.01) continue;

        const p = fromLocal(r, lx / CM, ly / CM); // m
        const lensOff = pixels ? 0 : hi.lens / CM;
        const ox = proj > 0.05 ? p.x + (dx / proj) * lensOff : p.x;
        const oy = proj > 0.05 ? p.y + (dy / proj) * lensOff : p.y;

        // emission height above the floor
        const lensZ = view === "front" ? -oy : o.z + o.h / 2;
        const tFloor = d.z < -0.02 ? clamp(lensZ / -d.z, 0, MAX_THROW) : MAX_THROW * 0.45;
        // solid gear (roof, speakers, LED walls, decks) stops the beam
        const len3 = Math.hypot(d.x, d.y, d.z) || 1;
        const bx = ox;
        const by = view === "front" ? o.y : oy;
        const stop = beamStop(objects, bx, by, lensZ, d.x / len3, d.y / len3, d.z / len3, tFloor * len3, o.id) / len3;
        const blocked = stop < tFloor - 0.01;
        const tHit = blocked ? stop : tFloor;
        const L = Math.max(0.05, tHit * proj);
        const width = Math.max(0.05, 2 * tHit * tanHalf * 1.35);

        const pixK = pixels ? Math.min(1, 2.5 / count) : 1.25;
        // top view: light aimed (nearly) straight down lands as a round pool under the fixture;
        // drawing it as a beam would smear it into a wide stripe across the stage
        if (view === "top" && L < width * 0.6) {
          const fs = this.sprite(n.glows, gi++, this.glowLayer, 0.5);
          fs.position.set((ox + dx * tHit) * CM, (oy + dy * tHit) * CM);
          fs.rotation = 0;
          fs.width = fs.height = Math.min(width, 5) * CM;
          fs.tint = color;
          // pools overlap and add up: keep each one faint
          fs.alpha = clamp(k * kindK * 0.16, 0, 1);
          continue;
        }
        const beam = this.sprite(n.beams, bi++, this.beamLayer, 0);
        beam.position.set(ox * CM, oy * CM);
        beam.rotation = -ang;
        beam.height = L * CM;
        beam.width = width * CM;
        beam.tint = color;
        beam.alpha = clamp(k * hazeK * kindK * narrowK * pixK * (view === "top" ? 0.45 : 1), 0, 1);

        // pool of light on the floor (front view only: in the top view it would sit as a round blob around the fixture)
        if (view === "front" && !blocked && d.z < -0.02 && tHit < MAX_THROW) {
          const fs = this.sprite(n.glows, gi++, this.glowLayer, 0.5);
          const spot = Math.max(0.3, 2 * tHit * tanHalf) * 1.6;
          fs.position.set((ox + dx * tHit) * CM, (oy + dy * tHit) * CM);
          fs.rotation = 0;
          fs.width = spot * CM;
          fs.height = spot * 0.12 * CM;
          fs.tint = color;
          fs.alpha = clamp(k * 0.6, 0, 1);
        }
      }
      for (let i = bi; i < n.beams.length; i++) n.beams[i].visible = false;
      for (let i = gi; i < n.glows.length; i++) n.glows[i].visible = false;
    }
    // hide beams of lights that are not lit this frame
    const lit = this.litNodes;
    lit.clear();
    for (const x of items) lit.add(x.n);
    for (const n of this.nodes.values()) {
      if (lit.has(n)) continue;
      for (const b of n.beams) b.visible = false;
      for (const g of n.glows) g.visible = false;
    }
  }

  // ---------------------------------------------------------------- overlay / handles

  private updateOverlay(objects: StageObject[], view: View2D, selected: string[], W: number, H: number) {
    const d = this.input.drag;
    const m = d.mode === "marquee" ? d.marquee : undefined;
    const cam = this.cam();
    const gk = this.input.guides.map((x) => `${x.axis}${x.at}`).join();
    const key = `${gk}|${view}|${useStage.getState().layoutLocked}|${cam.x}|${cam.y}|${cam.zoom}|${W}|${H}|${this.input.hover}|${selected.join()}|${m ? `${m.x0},${m.y0},${m.x1},${m.y1}` : ""}`;
    // objects change identity on every edit, so compare that separately from the string key
    if (key === this.overlayKey && this.overlayObjects === objects) return;
    this.overlayKey = key;
    this.overlayObjects = objects;

    const g = this.overlay;
    g.clear();
    const sel = new Set(selected);
    const byId = engine.objects === objects ? engine.byId : new Map(objects.map((o) => [o.id, o]));
    const toScreen = (x: number, y: number) => this.toScreen(x, y);
    const hover = this.input.hover;

    if (hover && !sel.has(hover) && byId.has(hover)) {
      const { corners } = screenRect(byId.get(hover)!, view, toScreen);
      g.poly(corners.flatMap((p) => [p.x, p.y])).stroke({ width: 1, color: 0xffffff, alpha: 0.35 });
    }
    for (const id of selected) {
      const o = byId.get(id);
      if (!o) continue;
      const { corners } = screenRect(o, view, toScreen);
      g.poly(corners.flatMap((p) => [p.x, p.y])).stroke({ width: 1.5, color: 0xf2b13d, alpha: 0.95 });
    }
    const only = selected.length === 1 ? byId.get(selected[0]) : undefined;
    if (only) {
      const h = handles(only, view, toScreen);
      if (canMove(only)) {
      g.moveTo(h.topMid.x, h.topMid.y).lineTo(h.rotate.x, h.rotate.y).stroke({ width: 1, color: 0xf2b13d });
      g.circle(h.rotate.x, h.rotate.y, HANDLE * 0.75).fill(0x0b1220).stroke({ width: 1.5, color: 0xf2b13d });
      g.rect(h.resize.x - HANDLE / 2 - 1, h.resize.y - HANDLE / 2 - 1, HANDLE + 2, HANDLE + 2)
        .fill(0x0b1220)
        .stroke({ width: 1.5, color: 0xf2b13d });
      }
      if (h.aim) {
        g.moveTo(h.c.x, h.c.y).lineTo(h.aim.x, h.aim.y).stroke({ width: 1, color: 0xfacc15, alpha: 0.7 });
        if (view === "top") g.circle(h.c.x, h.c.y, AIM_R).stroke({ width: 1, color: 0xfacc15, alpha: 0.2 });
        g.circle(h.aim.x, h.aim.y, HANDLE * 0.8).fill(0x1a1405).stroke({ width: 1.5, color: 0xfacc15 });
      }
    }
    // magnet guides
    for (const gd of this.input.guides) {
      if (gd.axis === "x") {
        const sx = this.toScreen(gd.at, 0).x;
        g.moveTo(sx, 0).lineTo(sx, H);
      } else {
        const sy = this.toScreen(0, gd.at).y;
        g.moveTo(0, sy).lineTo(W, sy);
      }
      g.stroke({ width: 1, color: 0xf472b6, alpha: 0.85 });
    }
    if (m) {
      g.rect(Math.min(m.x0, m.x1), Math.min(m.y0, m.y1), Math.abs(m.x1 - m.x0), Math.abs(m.y1 - m.y0))
        .fill({ color: 0xf2b13d, alpha: 0.08 })
        .stroke({ width: 1, color: 0xf2b13d, alpha: 0.8 });
    }
  }

  // ---------------------------------------------------------------- public API

  /** Drops a catalog item at a screen position. */
  dropItem(type: ItemType, clientX: number, clientY: number) {
    const s = useStage.getState();
    const p = this.input.local({ clientX, clientY });
    const w = this.toWorld(p.x, p.y);
    const c = CATALOG_BY_TYPE[type];
    const snap = (v: number) => (s.snap ? snapTo(v, 0.25) : round(v));
    if (this.view === "front") {
      const z = Math.max(0, -w.y - c.defaults.h / 2);
      const probe = { ...c.defaults, id: "__probe", x: snap(w.x), y: 0, z: snap(z) } as StageObject;
      const fix = s.snap ? settleFront(probe, s.objects, new Set()) : null;
      s.addObject(type, probe.x, fix?.y ?? 0, fix?.z ?? probe.z);
    } else {
      const p = s.snap ? dropPlacement(type, snap(w.x), snap(w.y), s.objects) : { x: round(w.x), y: round(w.y), z: c.defaultZ };
      s.addObject(type, p.x, p.y, p.z);
    }
  }

  pickLight(clientX: number, clientY: number): string | null {
    const s = useStage.getState();
    const p = this.input.local({ clientX, clientY });
    const w = this.toWorld(p.x, p.y);
    const reach = 28 / this.pxPerM; // px around the fixture
    let best: string | null = null;
    let bestD = Infinity;
    for (const o of s.objects) {
      if (!o.light) continue;
      const r = viewRect(o, this.view);
      const d = Math.max(0, Math.hypot(w.x - r.cx, w.y - r.cy) - Math.max(r.w, r.h) / 2);
      if (d <= reach && d < bestD) {
        bestD = d;
        best = o.id;
      }
    }
    return best;
  }

  /** Places a new item in the middle of the view. */
  floorPoint(clientX?: number, clientY?: number) {
    const rect = this.app.canvas.getBoundingClientRect();
    const p = this.input.local({ clientX: clientX ?? rect.left + rect.width / 2, clientY: clientY ?? rect.top + rect.height / 2 });
    const w = this.toWorld(p.x, p.y);
    const snap = (v: number) => (useStage.getState().snap ? snapTo(v, 0.25) : round(v));
    return { x: snap(w.x), y: this.view === "front" ? 0 : snap(w.y) };
  }

  addAtCenter(type: ItemType) {
    const rect = this.app.canvas.getBoundingClientRect();
    this.dropItem(type, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  /** Fits the camera to all objects. */
  fitAll() {
    // may be called by the editor before Pixi finished initialising
    if (!this.ready || this.destroyed) return;
    const s = useStage.getState();
    if (!s.objects.length) return s.resetCamera();
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const o of s.objects) {
      const r = viewRect(o, this.view);
      // half extents of the rotated rectangle's bounding box
      const c = Math.abs(Math.cos(r.rot)),
        sn = Math.abs(Math.sin(r.rot));
      const ex = (r.w * c + r.h * sn) / 2,
        ey = (r.w * sn + r.h * c) / 2;
      x0 = Math.min(x0, r.cx - ex);
      x1 = Math.max(x1, r.cx + ex);
      y0 = Math.min(y0, r.cy - ey);
      y1 = Math.max(y1, r.cy + ey);
    }
    // front view: keep a strip of floor under the deck
    if (this.view === "front") y1 = Math.max(y1, 0.6);
    const { W, H } = this.size;
    // ~8% margin on each side, at least 0.5 m
    const mx = Math.max(1, (x1 - x0) * 0.16),
      my = Math.max(1, (y1 - y0) * 0.16);
    const zoom = clamp(Math.min(W / ((x1 - x0 + mx) * CM), H / ((y1 - y0 + my) * CM)), 0.04, 4);
    // front view on a wide window: spare height goes to the sky, the floor line sits low
    const spare = H / (zoom * CM);
    const y = this.view === "front" ? Math.min((y0 + y1) / 2, y1 + my / 2 - spare / 2) : (y0 + y1) / 2;
    s.setCamera(this.view, { zoom, x: (x0 + x1) / 2, y });
  }
}
