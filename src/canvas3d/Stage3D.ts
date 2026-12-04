import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { ViewRenderer } from "@/canvas/rendererRef";
import { INFRA } from "@/lib/cabling";
import { CATALOG_BY_TYPE } from "@/lib/catalog";
import { engine } from "@/lib/engine";
import { hexToNum, ledCell, scaleColor } from "@/lib/fx";
import { beamDir, clamp, snapTo } from "@/lib/geometry";
import { monitor } from "@/lib/monitor";
import { particleLook } from "@/lib/particles";
import { dropPlacement, type Guide, settlePatches, snapMove, supportTop } from "@/lib/placement";
import { resolveScene } from "@/lib/scene";
import type { CamSpot, ItemType, StageObject } from "@/lib/types";
import { canMove, useStage } from "@/store/useStage";
import { Cables3D } from "./Cables3D";
import { Crowd3D, type CrowdSpot } from "./Crowd3D";
import { type CamLimits, Environment, type RigBounds } from "./Environment";
import { type Control, FohConsole } from "./FohConsole";
import { FEATURES } from "@/lib/features";
import { ModelBuilder, type Node3D } from "./ModelBuilder";
import { PointCloud } from "./PointCloud";
import { type Spawn, WalkControls, type WalkKey } from "./WalkControls";
import { beamFrag, beamVert } from "./shaders";

const DEG = Math.PI / 180;
const DOWN = new THREE.Vector3(0, -1, 0);
const SPOT_POOL = 14;
const MAX_CONFETTI = 3000;
/** Bloom is blurred anyway: render it below canvas resolution to save GPU memory. */
const BLOOM_SCALE = 0.6;

interface SpotCandidate {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  color: number;
  k: number;
  beam: number;
}

/** three.js renderer for the 3D view. */
export class Stage3D implements ViewRenderer {
  private host: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(48, 1, 0.1, 600);
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private root = new THREE.Group();
  private beamRoot = new THREE.Group();
  private models = new ModelBuilder();
  private nodes = new Map<string, Node3D>();
  private syncedObjects: StageObject[] | null = null;
  private coneGeo = new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0);
  private spots: THREE.SpotLight[] = [];
  private normalPts = new PointCloud(false);
  private addPts = new PointCloud(true);
  private confetti: THREE.InstancedMesh;
  private crowd = new Crowd3D();
  private cables = new Cables3D();
  private env = new Environment();
  private bounds: RigBounds = { cx: 0, x0: -6, x1: 6, front: 4, back: -4, top: 8 };
  private boundsKey = "";
  /** Control and power gear of the cable plan (not part of the rig bounds). */
  private gear: StageObject[] = [];
  private envTex: THREE.Texture | null = null;
  private guideLines: THREE.LineSegments;
  private hoverAt = 0;
  /** Playable FOH desk; only built when the viewpoints feature ships. */
  private foh: FohConsole | null = FEATURES.viewpoints ? new FohConsole() : null;
  /** Audience spots of the current venue and the quality level they were seated for. */
  private crowdSpots: CrowdSpot[] = [];
  private tmpColor = new THREE.Color();
  private crowdLevel = "";
  private limits: CamLimits | null = null;
  /** Current viewpoint; "orbit" = free camera. */
  private spot: CamSpot = "orbit";
  /** Pointer held on a console control. */
  private consoleHold: Control | null = null;
  private helpers = new Map<string, THREE.Box3Helper>();
  private ro: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private drag: {
    active: boolean;
    moved: boolean;
    /** plane: slide over the floor, lift: Shift held, move up / down. */
    mode: "plane" | "lift";
    start: THREE.Vector3;
    plane: THREE.Plane;
    primary: string;
    starts: Record<string, { x: number; y: number; z: number }>;
    sx: number;
    sy: number;
  } | null = null;
  private down: { x: number; y: number; hit: string | null; shift: boolean } | null = null;
  private disposed = false;
  private frameNo = 0;
  private pixelRatio = 0;
  private onLost: (() => void) | null;
  private walker: WalkControls;
  private lastFrame = 0;
  /**
   * Work light rig: off = only the show lights. A camera-following key light, a hemisphere fill
   * (lights undersides too) and an environment map (even light from every side, so metal and
   * dark corners never go black), wherever you look.
   */
  private work: { amb: THREE.AmbientLight; head: THREE.DirectionalLight; hemi: THREE.HemisphereLight; k: number } | null = null;

  // scratch objects reused every frame (avoids thousands of short-lived allocations)
  private tmpQ = new THREE.Quaternion();
  private parentQ = new THREE.Quaternion();
  private tmpV = new THREE.Vector3();
  private tmpM = new THREE.Matrix4();
  private tmpE = new THREE.Euler();
  private tmpS = new THREE.Vector3();
  private tmpC = new THREE.Color();
  private candidates: SpotCandidate[] = [];
  private candidatePool: SpotCandidate[] = [];

  constructor(host: HTMLElement, onLost?: () => void) {
    this.onLost = onLost ?? null;
    this.host = host;
    // no MSAA on the canvas: the scene is drawn into the composer's offscreen targets,
    // so a multisampled default framebuffer would only waste memory
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setClearColor(0x060607);
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "none";

    this.camera.position.set(0, 9, 27);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 4, 0);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 2;
    this.controls.maxDistance = 120;
    this.controls.update();
    this.walker = new WalkControls(this.camera, this.renderer.domElement);

    this.buildEnvironment();

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.45, 0.55);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    const confettiGeo = new THREE.PlaneGeometry(1, 1);
    this.confetti = new THREE.InstancedMesh(confettiGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), MAX_CONFETTI);
    this.confetti.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_CONFETTI * 3), 3);
    this.confetti.frustumCulled = false;
    this.confetti.count = 0;

    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    this.guideLines = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0xf472b6, depthTest: false, transparent: true, opacity: 0.9 }));
    this.guideLines.renderOrder = 999;
    this.guideLines.frustumCulled = false;
    this.guideLines.visible = false;
    if (this.foh) this.scene.add(this.foh.group);
    this.scene.add(this.env.group, this.root, this.beamRoot, this.normalPts.points, this.addPts.points, this.confetti, this.crowd.group, this.guideLines, this.cables.group);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.applyPixelRatio();
    this.fitAll();

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", this.onDown, { capture: true });
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    el.addEventListener("contextmenu", this.prevent);
    el.addEventListener("webglcontextlost", this.lost);

    this.renderer.setAnimationLoop(() => this.frame());
  }

  private buildEnvironment() {
    this.scene.fog = new THREE.FogExp2(0x060607, 0.006);
    this.scene.add(new THREE.HemisphereLight(0x5a5a66, 0x050508, 0.55));
    const fill = new THREE.DirectionalLight(0xc8ccd8, 0.25);
    fill.position.set(-10, 20, 25);
    this.scene.add(fill);

    // neutral studio reflections: used (dimmed) by the work light and as a faint base for metal
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envTex = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.05;

    const amb = new THREE.AmbientLight(0xffffff, 0);
    const head = new THREE.DirectionalLight(0xfff4e6, 0);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x7a7a86, 0);
    this.scene.add(amb, head, head.target, hemi);
    this.work = { amb, head, hemi, k: 0 };

    for (let i = 0; i < SPOT_POOL; i++) {
      const s = new THREE.SpotLight(0xffffff, 0, 0, 0.3, 0.5, 1.4);
      this.scene.add(s, s.target);
      this.spots.push(s);
    }
  }

  destroy() {
    this.disposed = true;
    this.walker.disable();
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.onDown, { capture: true });
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    el.removeEventListener("contextmenu", this.prevent);
    el.removeEventListener("webglcontextlost", this.lost);
    for (const n of this.nodes.values()) this.disposeNode(n);
    this.nodes.clear();
    this.controls.dispose();
    this.composer.dispose();
    this.bloom.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose?.();
    });
    this.coneGeo.dispose();
    this.models.dispose();
    this.env.dispose();
    this.foh?.dispose();
    this.crowd.dispose();
    this.cables.dispose();
    this.envTex?.dispose();
    this.renderer.dispose();
    // release the WebGL context right away, otherwise every view switch would pile one up
    this.renderer.forceContextLoss();
    el.remove();
  }

  private prevent = (e: Event) => e.preventDefault();
  private lost = (e: Event) => {
    e.preventDefault();
    if (this.disposed) return;
    monitor.error("3D: WebGL context lost");
    this.renderer.setAnimationLoop(null);
    this.onLost?.();
  };

  private applyPixelRatio() {
    const pr = Math.min(window.devicePixelRatio || 1, monitor.profile.pixelRatio);
    if (pr === this.pixelRatio) return;
    this.pixelRatio = pr;
    this.renderer.setPixelRatio(pr);
    this.composer.setPixelRatio(pr);
    this.resize();
  }

  private resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloom.setSize(Math.round(w * this.pixelRatio * BLOOM_SCALE), Math.round(h * this.pixelRatio * BLOOM_SCALE));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const scale = (h * this.renderer.getPixelRatio()) / (2 * Math.tan((this.camera.fov * DEG) / 2));
    this.normalPts.mat.uniforms.scale.value = scale;
    this.addPts.mat.uniforms.scale.value = scale;
  }

  private disposeNode(n: Node3D) {
    this.root.remove(n.group);
    for (const d of n.disposables) d.dispose();
    for (const b of n.beams) {
      this.beamRoot.remove(b);
      (b.material as THREE.Material).dispose();
    }
    for (const g of n.glows) {
      this.beamRoot.remove(g);
      g.material.dispose();
    }
  }

  // ---------------------------------------------------------------- frame

  private frame() {
    if (this.disposed) return;
    const now = performance.now();
    // eco mode: skip frames above the cap (small slack so 60 Hz displays land on every 2nd frame)
    const cap = monitor.fpsCap;
    if (cap && this.lastFrame && now - this.lastFrame < 1000 / cap - 4) return;
    const dt = this.lastFrame ? Math.min(0.05, (now - this.lastFrame) / 1000) : 0;
    this.lastFrame = now;
    engine.tick(now);
    this.frameNo++;
    const prof = monitor.profile;
    this.applyPixelRatio();
    this.bloom.enabled = prof.bloom;
    const s = useStage.getState();
    const { fx } = s;

    // work light fades in / out
    const w = this.work!;
    w.k += ((s.workLight ? 1 : 0) - w.k) * Math.min(1, dt * 6 || 1);
    w.amb.intensity = w.k * 0.06;
    w.hemi.intensity = w.k * 0.35;
    w.head.intensity = w.k * 0.6;
    this.scene.environmentIntensity = 0.05 + w.k * 0.4;
    if (w.k > 0.001) this.aimHeadlight(s.walk);
    (this.scene.fog as THREE.FogExp2).density = (0.003 + fx.haze * 0.006) * (1 - w.k * 0.6);

    this.syncNodes(s.objects);
    this.cables.update(s.cables3d && !s.walk, s.objects, s.cables);
    this.syncEnvironment(resolveScene(s.scene, s.presetId));
    if (s.camSpot !== this.spot) this.applySpot(s.camSpot);
    this.foh?.update();
    this.updateLights(fx.haze);
    if (this.frameNo % prof.ledEvery === 0) this.updateLeds();
    this.updateParticles();
    this.crowd.group.visible = s.showCrowd;
    if (s.showCrowd) {
      if (this.crowdLevel !== monitor.level) this.seatCrowd();
      // the crowd only bobs while the show is actually busy
      const busy = !fx.blackout && (fx.movement !== "none" || fx.chase || fx.audio || (fx.dimmerFx ?? "none") !== "none" || !!s.show);
      if (this.frameNo % prof.crowdEvery === 0) this.crowd.update(engine.clock.fxBeat, s.crowdMotion && busy, this.camera.position);
    }
    this.env.update(engine.clock.real);
    this.updateSelection(s.selected);

    if (s.walk !== this.walker.enabled) this.setWalk(s.walk, s.objects);
    if (s.walk) this.walker.update(dt, s.objects);
    else {
      this.controls.update();
      if (this.spot === "orbit") this.clampCamera(s.objects);
    }
    this.composer.render();
    if (this.frameNo % 30 === 0) {
      const i = this.renderer.info;
      monitor.gpu = { geometries: i.memory.geometries, textures: i.memory.textures, drawCalls: i.render.calls };
    }
  }

  /** Builds, moves or rebuilds models so they match the store. */
  private syncNodes(objects: StageObject[]) {
    // nothing changed since the last frame: skip the walk entirely
    if (objects === this.syncedObjects) return;
    this.syncedObjects = objects;
    this.measure(objects);
    const alive = new Set<string>();
    for (const o of objects) {
      alive.add(o.id);
      let n = this.nodes.get(o.id);
      if (n && n.obj === o) continue;
      const sameGeom =
        n &&
        n.obj.type === o.type &&
        n.obj.w === o.w &&
        n.obj.h === o.h &&
        n.obj.d === o.d &&
        n.obj.color === o.color &&
        n.obj.sfx?.angle === o.sfx?.angle;
      if (n && sameGeom) {
        n.obj = o;
        this.models.place(n, o);
      } else {
        if (n) this.disposeNode(n);
        n = this.models.build(o);
        this.root.add(n.group);
        this.nodes.set(o.id, n);
      }
    }
    for (const [id, n] of this.nodes) {
      if (!alive.has(id)) {
        this.disposeNode(n);
        this.nodes.delete(id);
      }
    }
  }

  private beamMesh(n: Node3D, i: number) {
    let b = n.beams[i];
    if (!b) {
      const m = new THREE.ShaderMaterial({
        uniforms: { color: { value: new THREE.Color() }, opacity: { value: 0 } },
        vertexShader: beamVert,
        fragmentShader: beamFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      b = new THREE.Mesh(this.coneGeo, m);
      b.frustumCulled = false;
      this.beamRoot.add(b);
      n.beams[i] = b;
    }
    b.visible = true;
    return b;
  }

  /** Reusable spotlight candidate (positions/directions are copied in). */
  private candidate(pos: THREE.Vector3, dir: THREE.Vector3, color: number, k: number, beam: number) {
    const i = this.candidates.length;
    let c = this.candidatePool[i];
    if (!c) {
      c = { pos: new THREE.Vector3(), dir: new THREE.Vector3(), color: 0, k: 0, beam: 0 };
      this.candidatePool[i] = c;
    }
    c.pos.copy(pos);
    c.dir.copy(dir);
    c.color = color;
    c.k = k;
    c.beam = beam;
    this.candidates.push(c);
  }

  private updateLights(haze: number) {
    const hazeK = 0.12 + 0.88 * haze;
    this.candidates.length = 0;
    const dir = new THREE.Vector3();
    const src = this.tmpV;

    for (const n of this.nodes.values()) {
      const o = n.obj;
      const live = o.light ? engine.live.get(o.id) : undefined;
      let bi = 0;
      if (o.light && live) {
        const d = beamDir(live.pan, live.tilt);
        dir.set(d.x, d.z, d.y).normalize();
        const tanHalf = Math.tan((live.beam / 2) * DEG);
        const kindK = o.light.kind === "wash" ? 0.5 : o.light.kind === "par" ? 0.65 : 1;
        const narrowK = 0.45 + 0.55 * clamp(1 - live.beam / 60, 0, 1);

        if (n.head) {
          n.group.getWorldQuaternion(this.parentQ);
          this.tmpQ.setFromUnitVectors(DOWN, dir);
          n.head.quaternion.copy(this.parentQ.invert().multiply(this.tmpQ));
        }

        const pixels = live.pixels;
        const count = pixels ? pixels.length : 1;
        for (let i = 0; i < count; i++) {
          let color: number;
          let k: number;
          if (pixels) {
            const p = pixels[i];
            const on = live.on && p.intensity > 0.01;
            if (n.pixels && i < n.pixels.count) {
              n.pixels.setColorAt(i, this.tmpColor.setHex(on ? scaleColor(p.color, 0.3 + p.intensity) : 0x1a1a1e));
              n.pixels.instanceColor!.needsUpdate = true;
            }
            src.set(-o.w / 2 + (o.w / count) * (i + 0.5), o.h / 2, 0);
            n.group.localToWorld(src);
            color = p.color;
            k = on ? p.intensity : 0;
          } else {
            src.set(0, n.pivotY, 0);
            n.group.localToWorld(src).addScaledVector(dir, n.lensLen + 0.01);
            color = live.color;
            k = live.on ? live.intensity : 0;
            n.lensMat?.color.setHex(k > 0.01 ? scaleColor(live.color, 0.4 + k) : 0x1a1a1e);
          }
          if (k <= 0.01) continue;

          const laser = o.type === "laser";
          const t = dir.y < -0.02 ? clamp(src.y / -dir.y, 0.1, laser ? 120 : 45) : laser ? 80 : 20;
          const b = this.beamMesh(n, bi++);
          b.position.copy(src);
          b.quaternion.setFromUnitVectors(DOWN, dir);
          const rad = Math.max(0.02, t * tanHalf * 1.15);
          b.scale.set(rad, t, rad);
          const m = b.material as THREE.ShaderMaterial;
          m.uniforms.color.value.setHex(color);
          const pixK = pixels ? Math.min(1, 3 / count) : 1;
          m.uniforms.opacity.value = k * hazeK * kindK * kindK * narrowK * narrowK * pixK * (laser ? 1.4 : 0.38);


          // bars only contribute their first lit pixel as a real light source
          if (!pixels || bi === 1) this.candidate(src, dir, color, k * (pixels ? 0.6 : 1), live.beam);
        }
      }
      for (let i = bi; i < n.beams.length; i++) n.beams[i].visible = false;
      for (const g of n.glows) g.visible = false;
    }

    // the strongest lights get a real SpotLight
    const candidates = this.candidates.sort((a, b) => b.k - a.k);
    const maxSpots = monitor.profile.spotLights;
    this.spots.forEach((s, i) => {
      const c = i < maxSpots ? candidates[i] : undefined;
      if (!c) {
        s.intensity = 0;
        return;
      }
      s.position.copy(c.pos);
      s.target.position.copy(c.pos).addScaledVector(c.dir, 10);
      s.target.updateMatrixWorld();
      s.color.setHex(c.color);
      s.angle = clamp((c.beam / 2) * DEG * 1.3, 0.03, 1.2);
      s.penumbra = 0.55;
      s.intensity = c.k * 160;
    });
  }

  private updateLeds() {
    const fx = useStage.getState().fx;
    const clock = engine.clock;
    const al = fx.audio && clock.audioActive ? clock.audioLevel : 0;
    const bf = clock.fxBeat - Math.floor(clock.fxBeat);
    for (const n of this.nodes.values()) {
      if (!n.led) continue;
      const led = engine.byId.get(n.obj.id)?.led ?? n.obj.led!;
      const k = fx.blackout ? 0.02 : led.brightness * fx.master;
      const base = hexToNum(led.color);
      const { ctx, cols, rows, tex, img } = n.led;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const col = scaleColor(ledCell(led.mode, base, c, r, cols, rows, clock.t, al, bf), k);
          const i = (r * cols + c) * 4;
          img.data[i] = (col >> 16) & 255;
          img.data[i + 1] = (col >> 8) & 255;
          img.data[i + 2] = col & 255;
          img.data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      tex.needsUpdate = true;
    }
  }

  private updateParticles() {
    const np = this.normalPts;
    const ap = this.addPts;
    np.n = 0;
    ap.n = 0;
    let ci = 0;
    const { tmpM: m4, tmpQ: q, tmpE: e, tmpV: v, tmpS: sc, tmpC: col } = this;
    for (const p of engine.particles.list) {
      const look = particleLook(p);
      if (look.alpha < 0.01) continue;
      if (p.kind === "confetti") {
        if (ci >= MAX_CONFETTI) continue;
        e.set(p.rot, p.rot * 0.7 + p.seed * 6, p.rot * 1.3);
        q.setFromEuler(e);
        v.set(p.x, p.z, p.y);
        sc.set(look.size, look.size * 0.6, 1);
        m4.compose(v, q, sc);
        this.confetti.setMatrixAt(ci, m4);
        this.confetti.setColorAt(ci, col.setHex(look.color));
        ci++;
      } else if (look.additive) {
        ap.push(p.x, p.z, p.y, look.color, look.alpha, look.size * (p.kind === "spark" ? 2.2 : 1.2));
      } else {
        np.push(p.x, p.z, p.y, look.color, look.alpha, look.size * 1.3);
      }
    }
    np.commit();
    ap.commit();
    this.confetti.count = ci;
    if (ci) {
      this.confetti.instanceMatrix.needsUpdate = true;
      if (this.confetti.instanceColor) this.confetti.instanceColor.needsUpdate = true;
    }
  }

  /** Rig extents for the venue around it (rounded, so small edits do not rebuild the world). */
  private measure(all: StageObject[]) {
    // FOH desks, distros and racks stand around the rig: they must not move the venue or the crowd
    const objects = all.filter((o) => !INFRA.has(o.type));
    this.gear = all.filter((o) => INFRA.has(o.type));
    if (!objects.length) {
      this.bounds = { cx: 0, x0: -6, x1: 6, front: 4, back: -4, top: 8 };
    } else {
      let x0 = Infinity,
        x1 = -Infinity,
        front = -Infinity,
        back = Infinity,
        top = 0;
      for (const o of objects) {
        const r = Math.hypot(o.w, o.d) / 2;
        x0 = Math.min(x0, o.x - r);
        x1 = Math.max(x1, o.x + r);
        back = Math.min(back, o.y - o.d / 2);
        top = Math.max(top, o.z + o.h);
        // flown fixtures may hang over the crowd: only floor gear decides where the audience starts
        if (!o.light || o.z < 1) front = Math.max(front, o.y + o.d / 2);
      }
      if (!Number.isFinite(front)) front = 4;
      const q = (v: number) => Math.round(v);
      this.bounds = { cx: q((x0 + x1) / 2), x0: q(x0), x1: q(x1), front: q(front), back: q(back), top: q(top) };
    }
    const b = this.bounds;
    this.boundsKey = `${b.cx}|${b.x0}|${b.x1}|${b.front}|${b.back}|${b.top}|${this.gear.map((o) => `${Math.round(o.x)},${Math.round(o.y)}`).join(";")}`;
  }

  /** Rebuilds the venue and the audience when the scene kind or the rig size changes. */
  private syncEnvironment(kind: ReturnType<typeof resolveScene>) {
    const key = `${kind}|${this.boundsKey}`;
    if (key === this.env.key || this.drag?.moved) return;
    this.env.key = key;
    const r = this.env.build(kind, this.bounds, !this.foh);
    (this.scene.fog as THREE.FogExp2).color.setHex(r.fog);
    this.renderer.setClearColor(r.clear);
    this.limits = r.limits;
    if (this.foh) {
      this.foh.place(r.foh.x, r.foh.y, r.foh.z);
      this.foh.group.updateMatrixWorld(true);
    }
    // keep the area around the FOH desk free
    // ... and the floor gear of the cable plan (consoles, distros, racks)
    this.crowdSpots = r.spots.filter(
      (p) =>
        (Math.abs(p.x - r.foh.x) > 3 || Math.abs(p.z - (r.foh.z + 0.3)) > 2.6) &&
        !this.gear.some((o) => o.z < 1 && Math.abs(p.x - o.x) < o.w / 2 + 0.7 && Math.abs(p.z - o.y) < o.d / 2 + 0.7),
    );
    this.seatCrowd();
    // the FOH desk may have moved: re-seat a fixed viewpoint
    if (this.spot !== "orbit") this.applySpot(this.spot);
  }

  /** Seats the audience within the crowd budget of the current quality level. */
  private seatCrowd() {
    this.crowdLevel = monitor.level;
    this.crowd.layout(this.crowdSpots, monitor.profile.crowd);
  }

  /** Keeps the orbit camera inside the venue: no flying behind walls, under seats or into decks. */
  private clampCamera(objects: StageObject[]) {
    const L = this.limits;
    if (!L) return;
    const keepIn = (v: THREE.Vector3, minY: number) => {
      v.x = clamp(v.x, L.x0, L.x1);
      v.z = clamp(v.z, L.z0, L.z1);
      if (L.circle) {
        const dx = v.x - L.circle.x;
        const dz = v.z - L.circle.z;
        const d = Math.hypot(dx, dz);
        if (d > L.circle.r) {
          v.x = L.circle.x + (dx / d) * L.circle.r;
          v.z = L.circle.z + (dz / d) * L.circle.r;
        }
      }
      v.y = clamp(v.y, minY, L.y1);
    };
    const p = this.camera.position;
    keepIn(this.controls.target, 0);
    keepIn(p, 0.4);
    const fy = L.floor?.(p.x, p.z) ?? 0;
    if (p.y < fy + 0.4) p.y = fy + 0.4;
    // never inside a deck / riser: pop up onto it
    for (const o of objects) {
      if (o.type !== "stage" && o.type !== "riser") continue;
      const top = o.z + o.h;
      if (p.y < top + 0.3 && p.y > o.z - 0.1 && Math.abs(p.x - o.x) < o.w / 2 + 0.2 && Math.abs(p.z - o.y) < o.d / 2 + 0.2) p.y = top + 0.3;
    }
  }

  /** Jumps to a viewpoint. Fixed spots keep the eye in place; dragging looks around. */
  private applySpot(spot: CamSpot) {
    this.spot = spot;
    const c = this.controls;
    if (spot === "orbit") {
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
      c.enableZoom = true;
      c.enablePan = true;
      c.rotateSpeed = 1;
      c.minDistance = 2;
      c.maxDistance = 120;
      c.minPolarAngle = 0;
      c.maxPolarAngle = Math.PI * 0.495;
      this.fitAll();
      return;
    }
    const b = this.bounds;
    const objs = useStage.getState().objects;
    const eye = new THREE.Vector3();
    const look = new THREE.Vector3();
    let dip = 0;
    if (spot === "foh" && this.foh) {
      this.foh.eye(eye);
      look.set(b.cx, 2.5, b.front - 2);
      dip = 0.24; // look down a little so the desk is in view
    } else if (spot === "stage") {
      // downstage center of the decks, looking at the audience
      const decks = objs.filter((o) => o.type === "stage");
      let front = b.front;
      let back = b.back;
      let cx = b.cx;
      if (decks.length) {
        front = Math.max(...decks.map((o) => o.y + o.d / 2));
        back = Math.min(...decks.map((o) => o.y - o.d / 2));
        cx = (Math.min(...decks.map((o) => o.x - o.w / 2)) + Math.max(...decks.map((o) => o.x + o.w / 2))) / 2;
      }
      const z = Math.max(back + 0.8, front - 1.8);
      eye.set(cx, supportTop(cx, z, objs, new Set()) + 1.7, z);
      look.set(cx, 1.2, front + 18);
    } else {
      eye.set(b.cx + 1.2, 1.7, b.front + 7);
      look.set(b.cx, Math.max(2, b.top * 0.35), b.back);
    }
    const dir = look.sub(eye).normalize();
    const pitch = Math.asin(clamp(dir.y, -1, 1)) - dip;
    const yaw = Math.atan2(dir.x, dir.z);
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    this.camera.fov = 62;
    this.camera.updateProjectionMatrix();
    c.enableZoom = false;
    c.enablePan = false;
    c.rotateSpeed = 0.35;
    c.minDistance = c.maxDistance = 0.05;
    c.minPolarAngle = 0.15;
    c.maxPolarAngle = Math.PI - 0.15;
    this.camera.position.copy(eye);
    c.target.copy(eye).addScaledVector(dir, 0.05);
    c.update();
  }

  /** Points the work light from just above the camera at whatever it looks at. */
  private aimHeadlight(walk: boolean) {
    const h = this.work!.head;
    h.position.copy(this.camera.position);
    h.position.y += 3;
    if (walk) {
      this.camera.getWorldDirection(this.tmpS);
      h.target.position.copy(this.camera.position).addScaledVector(this.tmpS, 12);
    } else h.target.position.copy(this.controls.target);
    h.target.updateMatrixWorld();
  }

  private updateSelection(selected: string[]) {
    const sel = new Set(selected);
    for (const [id, h] of this.helpers) {
      if (!sel.has(id) || !this.nodes.has(id)) {
        this.scene.remove(h);
        h.geometry.dispose();
        (h.material as THREE.Material).dispose();
        this.helpers.delete(id);
      }
    }
    for (const id of selected) {
      const n = this.nodes.get(id);
      if (!n) continue;
      let h = this.helpers.get(id);
      if (!h) {
        h = new THREE.Box3Helper(new THREE.Box3(), 0xf2b13d);
        this.scene.add(h);
        this.helpers.set(id, h);
      }
      h.box.setFromObject(n.group);
      h.box.expandByScalar(0.04);
    }
  }

  // ---------------------------------------------------------------- interaction

  private ndc(clientX: number, clientY: number) {
    const r = this.renderer.domElement.getBoundingClientRect();
    return new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  }

  private pick(clientX: number, clientY: number): string | null {
    this.raycaster.setFromCamera(this.ndc(clientX, clientY), this.camera);
    const hits = this.raycaster.intersectObjects(this.root.children, true);
    for (const h of hits) {
      const id = h.object.userData.id as string | undefined;
      if (id) return id;
    }
    return null;
  }

  /** Drag plane for a mode, through point p: the floor plane, or an upright plane facing the camera. */
  private dragPlane(mode: "plane" | "lift", p: THREE.Vector3) {
    if (mode === "plane") return new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.y);
    const n = this.camera.getWorldDirection(new THREE.Vector3()).setY(0);
    if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
    return new THREE.Plane().setFromNormalAndCoplanarPoint(n.normalize().negate(), p);
  }

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const s = useStage.getState();
    if (s.walk) return;
    const ctl = this.pickControl(e.clientX, e.clientY);
    if (ctl) {
      // the desk is played like a real one: the camera stays put meanwhile
      this.controls.enabled = false;
      this.consoleHold = ctl;
      if (ctl.kind === "btn") this.foh?.press(ctl.id);
      else this.dragFader(ctl.i, e);
      return;
    }
    const hit = this.pick(e.clientX, e.clientY);
    this.down = { x: e.clientX, y: e.clientY, hit, shift: e.shiftKey };
    if (!hit || e.shiftKey || this.spot !== "orbit") return;
    let sel = s.selected;
    if (!sel.includes(hit)) {
      sel = [hit];
      s.select(sel);
    }
    const o = s.objects.find((x) => x.id === hit)!;
    const center = new THREE.Vector3(o.x, o.z + o.h / 2, o.y);
    const plane = this.dragPlane("plane", center);
    this.raycaster.setFromCamera(this.ndc(e.clientX, e.clientY), this.camera);
    const start = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(plane, start)) return;
    const starts: Record<string, { x: number; y: number; z: number }> = {};
    for (const ob of s.objects) if (sel.includes(ob.id) && canMove(ob)) starts[ob.id] = { x: ob.x, y: ob.y, z: ob.z };
    if (!starts[hit]) return;
    this.drag = { active: true, moved: false, mode: "plane", start, plane, primary: hit, starts, sx: e.clientX, sy: e.clientY };
    this.controls.enabled = false;
  };

  private onMove = (e: PointerEvent) => {
    if (this.consoleHold) {
      if (this.consoleHold.kind === "fader") this.dragFader(this.consoleHold.i, e);
      return;
    }
    const d = this.drag;
    if (!d?.active) {
      this.hover(e);
      return;
    }
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
      useStage.getState().record();
      d.moved = true;
    }
    const s = useStage.getState();
    const mode = e.shiftKey ? "lift" : "plane";
    this.raycaster.setFromCamera(this.ndc(e.clientX, e.clientY), this.camera);
    if (mode !== d.mode) {
      // switching between slide and lift: re-anchor at the current positions
      const po = s.objects.find((o) => o.id === d.primary);
      if (!po) return;
      d.mode = mode;
      d.plane = this.dragPlane(mode, new THREE.Vector3(po.x, po.z + po.h / 2, po.y));
      if (!this.raycaster.ray.intersectPlane(d.plane, d.start)) return;
      for (const id of Object.keys(d.starts)) {
        const o = s.objects.find((x) => x.id === id);
        if (o) d.starts[id] = { x: o.x, y: o.y, z: o.z };
      }
    }
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(d.plane, p)) return;
    const snap = s.snap && !e.altKey;
    const patches: Record<string, Partial<StageObject>> = {};
    let guides: Guide[] = [];

    if (d.mode === "lift") {
      const ps = d.starts[d.primary];
      let dz = p.y - d.start.y;
      if (snap && ps) dz = snapTo(ps.z + dz, 0.25) - ps.z;
      for (const [id, st] of Object.entries(d.starts)) patches[id] = { z: +Math.max(0, st.z + dz).toFixed(3) };
    } else {
      const po = s.objects.find((o) => o.id === d.primary);
      const ps = d.starts[d.primary];
      if (!po || !ps) return;
      let nx = ps.x + (p.x - d.start.x);
      let ny = ps.y + (p.z - d.start.z);
      if (snap) {
        const others = s.objects.filter((o) => !d.starts[o.id]);
        const r = snapMove({ ...po, ...ps }, nx, ny, "top", others, { thr: 0.3, grid: 0.25 });
        nx = r.x;
        ny = r.v;
        guides = r.guides;
      }
      const dx = nx - ps.x;
      const dy = ny - ps.y;
      for (const [id, st] of Object.entries(d.starts)) patches[id] = { x: +(st.x + dx).toFixed(3), y: +(st.y + dy).toFixed(3) };
      if (snap) settlePatches(s.objects, patches, "top");
    }
    s.patchMany(patches);
    this.showGuides(guides);
  };

  private onUp = (e: PointerEvent) => {
    if (this.consoleHold) {
      this.consoleHold = null;
      this.foh?.release();
      this.controls.enabled = true;
      return;
    }
    const dn = this.down;
    this.down = null;
    this.drag = null;
    this.showGuides([]);
    this.controls.enabled = true;
    if (!dn || e.button !== 0) return;
    if (Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 4) return;
    const s = useStage.getState();
    if (dn.hit && dn.shift) s.toggleSelect(dn.hit);
    else if (!dn.hit && !dn.shift) s.select([]);
  };

  /** Move cursor over gear (throttled raycast). */
  private hover(e: PointerEvent) {
    if (e.buttons || e.target !== this.renderer.domElement || useStage.getState().walk) return;
    const now = performance.now();
    if (now - this.hoverAt < 60) return;
    this.hoverAt = now;
    const ctl = this.pickControl(e.clientX, e.clientY);
    if (ctl) {
      this.renderer.domElement.style.cursor = ctl.kind === "fader" ? "ns-resize" : "pointer";
      return;
    }
    const id = this.pick(e.clientX, e.clientY);
    const o = id ? useStage.getState().objects.find((x) => x.id === id) : undefined;
    // cables light up only while hovered (gear under the pointer wins)
    this.raycaster.setFromCamera(this.ndc(e.clientX, e.clientY), this.camera);
    const cable = o ? this.cables.hover(null) : this.cables.hover(this.raycaster);
    this.renderer.domElement.title = cable ?? "";
    this.renderer.domElement.style.cursor = o ? (this.spot === "orbit" && canMove(o) ? "move" : "pointer") : cable ? "help" : "";
  }

  /** Console control under the pointer (only when it is close enough to reach). */
  private pickControl(clientX: number, clientY: number): Control | null {
    if (!this.foh) return null;
    this.raycaster.setFromCamera(this.ndc(clientX, clientY), this.camera);
    const hit = this.raycaster.intersectObjects(this.foh.controls, false)[0];
    if (!hit || hit.distance > 25) return null;
    // something else (a person, a truss) in front of the desk wins
    const block = this.raycaster.intersectObjects(this.root.children, true)[0];
    if (block && block.distance < hit.distance) return null;
    return hit.object.userData.ctl as Control;
  }

  private dragFader(i: number, e: PointerEvent) {
    this.raycaster.setFromCamera(this.ndc(e.clientX, e.clientY), this.camera);
    const v = this.foh?.faderAt(this.raycaster.ray);
    if (v != null) this.foh!.setFader(i, Math.round(v * 100) / 100);
  }

  /** Magnet guide lines on the floor while dragging. */
  private showGuides(guides: Guide[]) {
    const g = this.guideLines;
    g.visible = guides.length > 0;
    if (!g.visible) return;
    const pos = g.geometry.getAttribute("position") as THREE.BufferAttribute;
    const b = this.bounds;
    const L = 60;
    guides.slice(0, 2).forEach((gd, i) => {
      if (gd.axis === "x") {
        pos.setXYZ(i * 2, gd.at, 0.03, b.front - L);
        pos.setXYZ(i * 2 + 1, gd.at, 0.03, b.front + L);
      } else {
        pos.setXYZ(i * 2, b.cx - L, 0.03, gd.at);
        pos.setXYZ(i * 2 + 1, b.cx + L, 0.03, gd.at);
      }
    });
    g.geometry.setDrawRange(0, Math.min(2, guides.length) * 2);
    pos.needsUpdate = true;
  }

  // ---------------------------------------------------------------- walk mode

  private setWalk(on: boolean, objects: StageObject[]) {
    if (on) {
      this.controls.enabled = false;
      this.camera.fov = 70;
      this.camera.near = 0.05;
      this.camera.updateProjectionMatrix();
      this.walker.enable(objects, "stage");
    } else {
      this.walker.disable();
      this.camera.fov = 48;
      this.camera.near = 0.1;
      this.camera.updateProjectionMatrix();
      this.controls.enabled = true;
      this.fitAll();
    }
    this.resize();
  }

  spawn(where: Spawn) {
    if (this.walker.enabled) this.walker.spawn(where);
  }

  walkKey(k: WalkKey, down: boolean) {
    this.walker.press(k, down);
  }

  // ---------------------------------------------------------------- public API

  /** Drops a catalog item where the pointer meets the gear or the floor: it lands on decks and clips onto trusses. */
  dropItem(type: ItemType, clientX: number, clientY: number) {
    this.raycaster.setFromCamera(this.ndc(clientX, clientY), this.camera);
    const p = new THREE.Vector3();
    const hit = this.raycaster.intersectObjects(this.root.children, true).find((h) => h.object.userData.id);
    const ok = hit ? (p.copy(hit.point), true) : !!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p);
    const s = useStage.getState();
    const x = ok ? p.x : 0;
    const y = ok ? p.z : 0;
    if (s.snap) {
      const at = dropPlacement(type, snapTo(x, 0.25), snapTo(y, 0.25), s.objects);
      s.addObject(type, at.x, at.y, at.z);
    } else s.addObject(type, +x.toFixed(3), +y.toFixed(3), CATALOG_BY_TYPE[type].defaultZ);
  }

  pickLight(clientX: number, clientY: number): string | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const px = clientX - r.left;
    const py = clientY - r.top;
    const v = new THREE.Vector3();
    let best: string | null = null;
    let bestD = 40 * 40; // px²
    for (const [id, n] of this.nodes) {
      if (!n.obj.light) continue;
      n.group.getWorldPosition(v).project(this.camera);
      if (v.z > 1) continue; // behind the camera
      const dx = ((v.x + 1) / 2) * r.width - px;
      const dy = ((1 - v.y) / 2) * r.height - py;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }

  addAtCenter(type: ItemType) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.dropItem(type, r.left + r.width / 2, r.top + r.height * 0.75);
  }

  fitAll() {
    if (this.spot !== "orbit") {
      this.applySpot(this.spot);
      return;
    }
    if (this.walker?.enabled) {
      this.walker.spawn("stage");
      return;
    }
    const objs = useStage.getState().objects.filter((o) => !INFRA.has(o.type));
    if (!objs.length) {
      this.camera.position.set(0, 9, 27);
      this.controls.target.set(0, 4, 0);
    } else {
      let x0 = Infinity,
        x1 = -Infinity,
        y1 = -Infinity,
        top = 0;
      for (const o of objs) {
        x0 = Math.min(x0, o.x - o.w / 2);
        x1 = Math.max(x1, o.x + o.w / 2);
        y1 = Math.max(y1, o.y + o.d / 2);
        top = Math.max(top, o.z + o.h);
      }
      const cx = (x0 + x1) / 2;
      const span = Math.max(x1 - x0, top * 1.6, 8);
      // camera-tower angle: above the heads of the crowd, looking slightly down on the rig
      this.controls.target.set(cx, top * 0.4, 0);
      this.camera.position.set(cx + span * 0.1, top * 0.62 + span * 0.12 + 2.5, y1 + span * 0.92);
    }
    this.controls.update();
  }
}
