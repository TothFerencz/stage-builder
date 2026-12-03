import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { ViewRenderer } from "@/canvas/rendererRef";
import { CATALOG_BY_TYPE } from "@/lib/catalog";
import { engine } from "@/lib/engine";
import { hexToNum, ledCell, scaleColor } from "@/lib/fx";
import { beamDir, clamp, snapTo } from "@/lib/geometry";
import { monitor } from "@/lib/monitor";
import { particleLook } from "@/lib/particles";
import type { ItemType, StageObject } from "@/lib/types";
import { useStage } from "@/store/useStage";
import { ModelBuilder, type Node3D } from "./ModelBuilder";
import { PointCloud } from "./PointCloud";
import { beamFrag, beamVert, glowTexture } from "./shaders";

const DEG = Math.PI / 180;
const DOWN = new THREE.Vector3(0, -1, 0);
const SPOT_POOL = 14;
const MAX_CONFETTI = 3000;
const MAX_CROWD = 900;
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
  private glowTex = glowTexture();
  private spots: THREE.SpotLight[] = [];
  private normalPts = new PointCloud(false);
  private addPts = new PointCloud(true);
  private confetti: THREE.InstancedMesh;
  private crowd: THREE.InstancedMesh;
  private crowdFront = NaN;
  private helpers = new Map<string, THREE.Box3Helper>();
  private ro: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private drag: {
    active: boolean;
    moved: boolean;
    start: THREE.Vector3;
    plane: THREE.Plane;
    primary: string;
    starts: Record<string, { x: number; y: number }>;
    sx: number;
    sy: number;
  } | null = null;
  private down: { x: number; y: number; hit: string | null; shift: boolean } | null = null;
  private disposed = false;
  private frameNo = 0;
  private pixelRatio = 0;
  private onLost: (() => void) | null;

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
    this.renderer.setClearColor(0x04040a);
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

    this.crowd = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.21, 1.05, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0e, roughness: 0.9 }),
      MAX_CROWD,
    );
    this.crowd.count = 0;
    this.scene.add(this.root, this.beamRoot, this.normalPts.points, this.addPts.points, this.confetti, this.crowd);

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
    this.scene.fog = new THREE.FogExp2(0x04040a, 0.006);
    this.scene.add(new THREE.HemisphereLight(0x4a4a78, 0x050508, 0.55));
    const fill = new THREE.DirectionalLight(0x8088ff, 0.25);
    fill.position.set(-10, 20, 25);
    this.scene.add(fill);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.42, metalness: 0.35 }));
    floor.rotation.x = -Math.PI / 2;
    floor.name = "floor";
    this.scene.add(floor);
    const grid = new THREE.GridHelper(80, 80, 0x2a2a44, 0x15151f);
    grid.position.y = 0.005;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.5;
    this.scene.add(grid);

    for (let i = 0; i < SPOT_POOL; i++) {
      const s = new THREE.SpotLight(0xffffff, 0, 0, 0.3, 0.5, 1.4);
      this.scene.add(s, s.target);
      this.spots.push(s);
    }
  }

  destroy() {
    this.disposed = true;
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
    this.glowTex.dispose();
    this.coneGeo.dispose();
    this.models.dispose();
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
    engine.tick(now);
    this.frameNo++;
    const prof = monitor.profile;
    this.applyPixelRatio();
    this.bloom.enabled = prof.bloom;
    const s = useStage.getState();
    const { fx } = s;

    (this.scene.fog as THREE.FogExp2).density = 0.003 + fx.haze * 0.006;

    this.syncNodes(s.objects);
    this.updateLights(fx.haze);
    if (this.frameNo % prof.ledEvery === 0) this.updateLeds();
    this.updateParticles();
    this.updateCrowd(s.objects, s.showCrowd);
    this.updateSelection(s.selected);

    this.controls.update();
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

  private glowSprite(n: Node3D, i: number) {
    let g = n.glows[i];
    if (!g) {
      g = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      this.beamRoot.add(g);
      n.glows[i] = g;
    }
    g.visible = true;
    return g;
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
      let gi = 0;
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
            n.pixelMats[i]?.color.setHex(on ? scaleColor(p.color, 0.3 + p.intensity) : 0x1a1a1e);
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

          const t = dir.y < -0.02 ? clamp(src.y / -dir.y, 0.1, 45) : 20;
          const b = this.beamMesh(n, bi++);
          b.position.copy(src);
          b.quaternion.setFromUnitVectors(DOWN, dir);
          const rad = Math.max(0.02, t * tanHalf * 1.15);
          b.scale.set(rad, t, rad);
          const m = b.material as THREE.ShaderMaterial;
          m.uniforms.color.value.setHex(color);
          const pixK = pixels ? Math.min(1, 3 / count) : 1;
          m.uniforms.opacity.value = k * hazeK * kindK * kindK * narrowK * narrowK * pixK * 0.38;

          const g = this.glowSprite(n, gi++);
          g.position.copy(src);
          const gs = (pixels ? 0.25 : 0.7) * (0.5 + k);
          g.scale.set(gs, gs, 1);
          g.material.color.setHex(color);
          g.material.opacity = Math.min(1, k);

          // bars only contribute their first lit pixel as a real light source
          if (!pixels || bi === 1) this.candidate(src, dir, color, k * (pixels ? 0.6 : 1), live.beam);
        }
      }
      for (let i = bi; i < n.beams.length; i++) n.beams[i].visible = false;
      for (let i = gi; i < n.glows.length; i++) n.glows[i].visible = false;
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

  private updateCrowd(objects: StageObject[], show: boolean) {
    this.crowd.visible = show;
    if (!show) return;
    let front = 4;
    for (const o of objects) if (o.type === "stage") front = Math.max(front, o.y + o.d / 2);
    if (front === this.crowdFront) return;
    this.crowdFront = front;
    let seed = 11;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const m4 = this.tmpM;
    let i = 0;
    for (let row = 0; row < 14 && i < MAX_CROWD; row++) {
      const z = front + 2.5 + row * 0.85;
      const halfW = 9 + row * 0.9;
      for (let x = -halfW; x < halfW && i < MAX_CROWD; x += 0.55 + rnd() * 0.25) {
        const hgt = 0.9 + rnd() * 0.2;
        m4.makeScale(1, hgt, 1).setPosition(x + rnd() * 0.2, 0.75 * hgt, z + rnd() * 0.3);
        this.crowd.setMatrixAt(i++, m4);
      }
    }
    this.crowd.count = i;
    this.crowd.instanceMatrix.needsUpdate = true;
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
        h = new THREE.Box3Helper(new THREE.Box3(), 0x22d3ee);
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

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const s = useStage.getState();
    const hit = this.pick(e.clientX, e.clientY);
    this.down = { x: e.clientX, y: e.clientY, hit, shift: e.shiftKey };
    if (!hit || e.shiftKey) return;
    let sel = s.selected;
    if (!sel.includes(hit)) {
      sel = [hit];
      s.select(sel);
    }
    const o = s.objects.find((x) => x.id === hit)!;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(o.z + o.h / 2));
    this.raycaster.setFromCamera(this.ndc(e.clientX, e.clientY), this.camera);
    const start = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(plane, start)) return;
    const starts: Record<string, { x: number; y: number }> = {};
    for (const ob of s.objects) if (sel.includes(ob.id)) starts[ob.id] = { x: ob.x, y: ob.y };
    this.drag = { active: true, moved: false, start, plane, primary: hit, starts, sx: e.clientX, sy: e.clientY };
    this.controls.enabled = false;
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d?.active) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
      useStage.getState().record();
      d.moved = true;
    }
    this.raycaster.setFromCamera(this.ndc(e.clientX, e.clientY), this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(d.plane, p)) return;
    const s = useStage.getState();
    let dx = p.x - d.start.x;
    let dy = p.z - d.start.z;
    const ps = d.starts[d.primary];
    if (s.snap && !e.altKey && ps) {
      dx = snapTo(ps.x + dx, 0.25) - ps.x;
      dy = snapTo(ps.y + dy, 0.25) - ps.y;
    }
    const patches: Record<string, Partial<StageObject>> = {};
    for (const [id, st] of Object.entries(d.starts)) patches[id] = { x: +(st.x + dx).toFixed(3), y: +(st.y + dy).toFixed(3) };
    s.patchMany(patches);
  };

  private onUp = (e: PointerEvent) => {
    const dn = this.down;
    this.down = null;
    this.drag = null;
    this.controls.enabled = true;
    if (!dn || e.button !== 0) return;
    if (Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 4) return;
    const s = useStage.getState();
    if (dn.hit && dn.shift) s.toggleSelect(dn.hit);
    else if (!dn.hit && !dn.shift) s.select([]);
  };

  // ---------------------------------------------------------------- public API

  dropItem(type: ItemType, clientX: number, clientY: number) {
    this.raycaster.setFromCamera(this.ndc(clientX, clientY), this.camera);
    const p = new THREE.Vector3();
    const ok = this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p);
    const s = useStage.getState();
    const snap = (v: number) => (s.snap ? snapTo(v, 0.25) : +v.toFixed(3));
    s.addObject(type, ok ? snap(p.x) : 0, ok ? snap(p.z) : 0, CATALOG_BY_TYPE[type].defaultZ);
  }

  addAtCenter(type: ItemType) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.dropItem(type, r.left + r.width / 2, r.top + r.height * 0.75);
  }

  fitAll() {
    const objs = useStage.getState().objects;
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
      this.controls.target.set(cx, top * 0.42, 0);
      this.camera.position.set(cx + span * 0.12, top * 0.55 + 2, y1 + span * 0.95);
    }
    this.controls.update();
  }
}
