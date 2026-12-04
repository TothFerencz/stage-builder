import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SceneKind } from "@/lib/types";
import type { CrowdSpot } from "./Crowd3D";

/** Extents of the rig (m, three.js axes: x sideways, z towards the audience). */
export interface RigBounds {
  cx: number;
  x0: number;
  x1: number;
  /** Audience-side edge of the gear (where the crowd may start). */
  front: number;
  back: number;
  top: number;
}

/** Where the orbit camera may go: inside the venue, never behind walls or under seats. */
export interface CamLimits {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Ceiling (m). */
  y1: number;
  /** Optional round venue (arena bowl). */
  circle?: { x: number; z: number; r: number };
  /** Lowest camera height at a floor point (raked seats, tiers). */
  floor?: (x: number, z: number) => number;
}

export interface EnvResult {
  spots: CrowdSpot[];
  fog: number;
  clear: number;
  /** FOH desk position (y = floor height there). */
  foh: { x: number; y: number; z: number };
  limits: CamLimits;
}

type Rnd = () => number;

function rng(seed: number): Rnd {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** Faces a point towards the stage center (0 = facing -z). */
const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));

/**
 * The world around the rig: a different venue per scene kind (open-air festival field,
 * arena bowl, club room, theatre). Rebuilt when the kind or the rig size changes.
 */
export class Environment {
  group = new THREE.Group();
  private trash: { dispose(): void }[] = [];
  private spinner: THREE.Object3D | null = null;
  private flags: { mesh: THREE.Mesh; base: Float32Array; phase: number }[] = [];
  key = "";

  // ---------------------------------------------------------------- helpers

  private keep<T extends { dispose(): void }>(x: T): T {
    this.trash.push(x);
    return x;
  }

  /** Materials are shared by look, so the static bake can merge everything that looks alike. */
  private mats = new Map<string, THREE.Material>();

  private cached<T extends THREE.Material>(key: string | null, make: () => T): T {
    if (key === null) return this.keep(make());
    let m = this.mats.get(key) as T | undefined;
    if (!m) {
      m = this.keep(make());
      this.mats.set(key, m);
    }
    return m;
  }

  private std(color: number, roughness = 0.85, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) {
    const key = extra.map ? null : `s|${color}|${roughness}|${metalness}|${JSON.stringify(extra)}`;
    return this.cached(key, () => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));
  }

  private basic(color: number, extra: THREE.MeshBasicMaterialParameters = {}) {
    const key = extra.map ? null : `b|${color}|${JSON.stringify(extra)}`;
    return this.cached(key, () => new THREE.MeshBasicMaterial({ color, ...extra }));
  }

  /**
   * Merges every static mesh into one mesh per material: hundreds of boxes (tents, towers,
   * walls, stalls) become a handful of draw calls. Animated and specially ordered meshes stay.
   */
  private bakeStatic() {
    const keepLive = new Set<THREE.Object3D>(this.flags.map((f) => f.mesh));
    if (this.spinner) keepLive.add(this.spinner);
    this.group.updateMatrixWorld(true);
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const victims: THREE.Mesh[] = [];
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || m.renderOrder !== 0 || keepLive.has(m) || Array.isArray(m.material)) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") g.deleteAttribute(name);
      const list = byMat.get(m.material) ?? [];
      list.push(g);
      byMat.set(m.material, list);
      victims.push(m);
    });
    for (const m of victims) m.parent?.remove(m);
    for (const [mat, geos] of byMat) {
      const merged = mergeGeometries(geos);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      this.keep(merged);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    }
    // empty helper groups left behind
    for (const c of [...this.group.children]) if (c.type === "Group" && c.children.length === 0) this.group.remove(c);
  }

  private mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = this.group) {
    this.keep(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  private box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent?: THREE.Object3D) {
    return this.mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
  }

  /** Instanced unit boxes: [x, y, z, sx, sy, sz, rotY, color?]. */
  private boxes(mat: THREE.Material, items: number[][], colored = false) {
    const geo = this.keep(new THREE.BoxGeometry(1, 1, 1));
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
    this.keep(m);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const c = new THREE.Color();
    items.forEach(([x, y, z, sx, sy, sz, ry = 0, col], i) => {
      q.setFromAxisAngle(up, ry);
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
      m.setMatrixAt(i, m4);
      if (colored) m.setColorAt(i, c.setHex(col ?? 0xffffff));
    });
    m.count = items.length;
    this.group.add(m);
    return m;
  }

  /** Procedural canvas texture: base color plus speckles, optionally planks / tiles. */
  private tex(base: string, speck: string[], n: number, repeat: number, pattern?: "planks" | "tiles", size = 256) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const g = cv.getContext("2d")!;
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);
    const r = rng(n + size);
    for (let i = 0; i < n; i++) {
      g.globalAlpha = 0.25 + r() * 0.5;
      g.fillStyle = speck[Math.floor(r() * speck.length)];
      const w = 1 + r() * 3;
      g.fillRect(r() * size, r() * size, w, pattern ? w : 1 + r() * 5);
    }
    g.globalAlpha = 1;
    if (pattern === "planks") {
      g.strokeStyle = "rgba(0,0,0,0.45)";
      for (let y = 0; y < size; y += size / 8) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(size, y);
        g.stroke();
        const x = r() * size;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + size / 8);
        g.stroke();
      }
    } else if (pattern === "tiles") {
      g.strokeStyle = "rgba(255,255,255,0.05)";
      for (let i = 0; i <= size; i += size / 4) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, size);
        g.moveTo(0, i);
        g.lineTo(size, i);
        g.stroke();
      }
    }
    const t = this.keep(new THREE.CanvasTexture(cv));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  /** Awning stripes: colour / off-white. */
  private stripes(col: number) {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 8;
    const g = cv.getContext("2d")!;
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#e9e4da" : `#${col.toString(16).padStart(6, "0")}`;
      g.fillRect(i * 8, 0, 8, 8);
    }
    const t = this.keep(new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    return t;
  }

  /** Soft round sprite texture for bulbs / stars. */
  private dotTex() {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const g = cv.getContext("2d")!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.25, "rgba(255,255,255,0.8)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return this.keep(new THREE.CanvasTexture(cv));
  }

  private floor(mat: THREE.Material, size = 700) {
    const f = this.mesh(new THREE.PlaneGeometry(size, size), mat);
    f.rotation.x = -Math.PI / 2;
    f.name = "floor";
    return f;
  }

  /** Standing audience in rows that widen towards the back. */
  private standing(b: RigBounds, rows: number, opts: { start?: number; extra?: number; widen?: number; maxHalf?: number; skip?: (x: number, z: number) => boolean; seed?: number } = {}) {
    const r = rng(opts.seed ?? 11);
    const spots: CrowdSpot[] = [];
    const half0 = Math.max(6, (b.x1 - b.x0) / 2 + (opts.extra ?? 1));
    for (let row = 0; row < rows; row++) {
      const z = b.front + (opts.start ?? 2.6) + row * 0.78;
      const half = Math.min(opts.maxHalf ?? Infinity, half0 + row * (opts.widen ?? 0.5));
      for (let x = b.cx - half; x < b.cx + half; x += 0.52 + r() * 0.3) {
        const px = x + r() * 0.2;
        const pz = z + r() * 0.35;
        if (opts.skip?.(px, pz)) continue;
        spots.push({ x: px, y: 0, z: pz, rot: faceTo(px, pz, b.cx, b.back) * 0.6 });
      }
    }
    return spots;
  }

  // ---------------------------------------------------------------- build

  clear() {
    this.group.clear();
    for (const t of this.trash) t.dispose();
    this.trash = [];
    this.spinner = null;
    this.flags = [];
    this.mats.clear();
  }

  /** `staticDesk`: add a simple FOH riser + desk (when the playable console is not built). */
  build(kind: SceneKind, b: RigBounds, staticDesk = true): EnvResult {
    this.clear();
    const r =
      kind === "festival" ? this.festival(b) : kind === "arena" ? this.arena(b) : kind === "club" ? this.club(b) : kind === "theatre" ? this.theatre(b) : this.studio(b);
    if (staticDesk) {
      const { x, y, z } = r.foh;
      const h = y + 0.75;
      this.box(5.2, h, 4.4, this.std(0x18181c, 0.85, 0.1), x, h / 2, z + 0.6);
      this.box(3.2, 0.9, 1.1, this.std(0x26262c, 0.6, 0.2), x, h + 0.45, z);
      this.box(1.9, 0.12, 0.8, this.std(0x1f2027, 0.45, 0.5), x, h + 0.96, z);
      this.box(1.9, 0.42, 0.06, this.basic(0x1e293b), x, h + 1.25, z - 0.42);
    }
    this.bakeStatic();
    return r;
  }

  /** Small per-frame motion (mirror ball, flags). */
  update(t: number) {
    if (this.spinner) this.spinner.rotation.y = t * 0.35;
    for (const f of this.flags) {
      const pos = f.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = f.base[i * 3];
        const k = (x + 0.6) / 1.2; // 0 at the pole, 1 at the free end
        pos.setZ(i, Math.sin(t * 3 + f.phase + x * 4) * 0.12 * k);
      }
      pos.needsUpdate = true;
    }
  }

  dispose() {
    this.clear();
  }

  // ---------------------------------------------------------------- studio

  private studio(b: RigBounds): EnvResult {
    this.floor(this.std(0x0c0c0d, 0.42, 0.35), 400);
    const grid = new THREE.GridHelper(80, 80, 0x2e2e34, 0x17171b);
    grid.position.y = 0.005;
    const gm = grid.material as THREE.Material;
    gm.transparent = true;
    gm.opacity = 0.5;
    this.keep(grid.geometry);
    this.keep(gm);
    this.group.add(grid);
    return {
      spots: this.standing(b, 14, { extra: 3, widen: 0.9 }),
      fog: 0x060607,
      clear: 0x060607,
      foh: { x: b.cx, y: 0, z: b.front + 18 },
      limits: { x0: b.cx - 55, x1: b.cx + 55, z0: b.back - 25, z1: b.front + 50, y1: 40 },
    };
  }

  // ---------------------------------------------------------------- festival

  private festival(b: RigBounds): EnvResult {
    const r = rng(5);
    const W = b.x1 - b.x0;
    const horizon = 0x161a38;

    // sky dome with a warm glow on the horizon
    const sky = this.mesh(
      new THREE.SphereGeometry(330, 32, 18),
      this.keep(
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          fog: false,
          uniforms: {
            top: { value: new THREE.Color(0x01020a) },
            mid: { value: new THREE.Color(0x0a0f2e) },
            low: { value: new THREE.Color(0x232457) },
            glow: { value: new THREE.Color(0x6a2e4a) },
          },
          vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader:
            "uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 glow; varying vec3 vDir;" +
            "void main(){ float h = vDir.y; vec3 c = mix(low, mid, smoothstep(0.0, 0.2, h)); c = mix(c, top, smoothstep(0.2, 0.75, h));" +
            "c += glow * exp(-abs(h) * 16.0) * 0.55; gl_FragColor = vec4(c, 1.0); }",
        }),
      ),
      b.cx,
      0,
      b.front,
    );
    sky.renderOrder = -10;

    // stars
    const starN = 1600;
    const sp = new Float32Array(starN * 3);
    const sc = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) {
      const a = r() * Math.PI * 2;
      const e = 0.12 + Math.pow(r(), 0.7) * 1.4;
      const R = 310;
      sp[i * 3] = b.cx + Math.cos(a) * Math.cos(e) * R;
      sp[i * 3 + 1] = Math.sin(e) * R;
      sp[i * 3 + 2] = b.front + Math.sin(a) * Math.cos(e) * R;
      const k = 0.35 + r() * 0.65;
      sc[i * 3] = k;
      sc[i * 3 + 1] = k;
      sc[i * 3 + 2] = k * (0.9 + r() * 0.2);
    }
    const sg = this.keep(new THREE.BufferGeometry());
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    sg.setAttribute("color", new THREE.BufferAttribute(sc, 3));
    const stars = new THREE.Points(
      sg,
      this.keep(new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.9, fog: false, depthWrite: false })),
    );
    stars.renderOrder = -9;
    this.group.add(stars);

    // moon
    const moon = this.mesh(new THREE.CircleGeometry(7, 40), this.basic(0xfff3d6, { fog: false }), b.cx - 120, 95, b.front - 230);
    moon.lookAt(b.cx, 0, b.front + 20);

    // hills: two silhouette rings with a noisy ridge line
    const ridge = (radius: number, base: number, amp: number, color: number, seed: number) => {
      const rr = rng(seed);
      const g = new THREE.CylinderGeometry(radius, radius, 1, 180, 1, true);
      const pos = g.getAttribute("position") as THREE.BufferAttribute;
      const n = [rr() * 6, rr() * 6, rr() * 6];
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > 0) {
          const a = Math.atan2(pos.getX(i), pos.getZ(i));
          const h = base + amp * (0.5 + 0.3 * Math.sin(a * 3 + n[0]) + 0.2 * Math.sin(a * 7 + n[1]) + 0.12 * Math.sin(a * 17 + n[2]));
          pos.setY(i, h);
        } else pos.setY(i, -1);
      }
      g.computeVertexNormals();
      const m = this.mesh(g, this.basic(color, { side: THREE.DoubleSide, fog: false }), b.cx, 0, b.front);
      m.renderOrder = -8;
    };
    ridge(260, 14, 26, 0x05061a, 3);
    ridge(200, 6, 14, 0x03040d, 9);

    // grass + a trampled patch where the crowd stands
    const grass = this.tex("#18240f", ["#223515", "#2c4419", "#0f1709", "#33501d", "#3b3a1a"], 9000, 140);
    this.floor(this.std(0x9aa38f, 1, 0, { map: grass }));
    const dirt = this.tex("#3a2f22", ["#4a3b2a", "#2a2219", "#5a4a35", "#262c16"], 6000, 6);
    const patchW = W + 26;
    const patch = this.mesh(
      new THREE.PlaneGeometry(patchW, 40),
      this.std(0x8c7a64, 1, 0, { map: dirt, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
      b.cx,
      0.01,
      b.front + 19,
    );
    patch.rotation.x = -Math.PI / 2;

    // treeline
    const trees: number[][] = [];
    for (let i = 0; i < 320; i++) {
      const a = r() * Math.PI * 2;
      const d = 105 + r() * 60;
      const h = 7 + r() * 9;
      trees.push([b.cx + Math.sin(a) * d, h / 2, b.front + Math.cos(a) * d, 2.4 + r() * 2.5, h, 2.4 + r() * 2.5, r() * 6]);
    }
    const coneGeo = this.keep(new THREE.ConeGeometry(0.5, 1, 7));
    const treeMesh = new THREE.InstancedMesh(coneGeo, this.std(0x0c1a10, 1), trees.length);
    this.keep(treeMesh);
    const m4 = new THREE.Matrix4();
    trees.forEach(([x, y, z, sx, sy, sz], i) => treeMesh.setMatrixAt(i, m4.makeScale(sx, sy, sz).setPosition(x, y, z)));
    this.group.add(treeMesh);

    // crowd barrier
    const barZ = b.front + 1.8;
    const metal = this.std(0x8b919c, 0.4, 0.7);
    const panels: number[][] = [];
    for (let x = b.x0 - 1.5; x < b.x1 + 1.5; x += 1.02) {
      panels.push([x + 0.5, 0.6, barZ, 1, 1.15, 0.05]);
      panels.push([x + 0.5, 0.02, barZ + 0.3, 1, 0.04, 0.7]);
    }
    this.boxes(metal, panels);

    // FOH tent
    const fohZ = b.front + 22;
    const tent = new THREE.Group();
    tent.position.set(b.cx, 0, fohZ);
    this.group.add(tent);
    // black FOH tent, open towards the stage, closed at the back and half way down the sides
    const cloth = this.std(0x16161a, 1, 0, { side: THREE.DoubleSide });
    const TW = 6.4;
    const TD = 5.4;
    const TH = 4.4;
    const tz = 0.5; // centre of the tent relative to the desk
    for (const px of [-TW / 2, TW / 2]) for (const pz of [tz - TD / 2, tz + TD / 2]) this.box(0.09, TH, 0.09, metal, px, TH / 2, pz, tent);
    const roof = this.mesh(new THREE.ConeGeometry(1, 1.5, 4, 1, true), cloth, 0, TH + 0.75, tz, tent);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(TW / Math.SQRT2, 1, TD / Math.SQRT2);
    this.box(TW, TH, 0.04, cloth, 0, TH / 2, tz + TD / 2, tent); // back wall
    for (const sx of [-1, 1]) this.box(0.04, TH, TD / 2, cloth, (sx * TW) / 2, TH / 2, tz + TD / 4, tent); // rear half of the sides
    // valance with a lit "FOH" band facing the stage
    for (const sx of [-1, 1]) this.box(0.05, 0.4, TD, cloth, (sx * TW) / 2, TH - 0.2, tz, tent);
    this.box(TW, 0.4, 0.05, cloth, 0, TH - 0.2, tz - TD / 2, tent);
    this.box(TW * 0.6, 0.06, 0.02, this.basic(0xf2b13d), 0, TH - 0.3, tz - TD / 2 - 0.04, tent);
    // ballast weights at the feet
    for (const px of [-TW / 2, TW / 2]) for (const pz of [tz - TD / 2, tz + TD / 2]) this.box(0.4, 0.18, 0.4, this.std(0x3f3f46, 0.9), px, 0.09, pz, tent);

    // delay towers
    const tw = Math.max(11, W / 2 + 2);
    for (const sx of [-1, 1]) {
      const tg = new THREE.Group();
      tg.position.set(b.cx + sx * tw, 0, b.front + 34);
      this.group.add(tg);
      for (const [px, pz] of [
        [-0.6, -0.6],
        [0.6, -0.6],
        [-0.6, 0.6],
        [0.6, 0.6],
      ])
        this.box(0.07, 11, 0.07, metal, px, 5.5, pz, tg);
      for (const y of [2.5, 5.5, 8.5, 10.9]) {
        this.box(1.27, 0.06, 0.06, metal, 0, y, -0.6, tg);
        this.box(1.27, 0.06, 0.06, metal, 0, y, 0.6, tg);
        this.box(0.06, 0.06, 1.27, metal, -0.6, y, 0, tg);
        this.box(0.06, 0.06, 1.27, metal, 0.6, y, 0, tg);
      }
      this.box(1, 2.6, 0.8, this.std(0x17171b), 0, 8.4, 0.2, tg);
      this.mesh(new THREE.SphereGeometry(0.12, 8, 6), this.basic(0xff2020), 0, 11.15, 0, tg);
    }

    // flags over the crowd
    const flagColors = [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6, 0xa855f7, 0xec4899, 0xfafafa, 0x14b8a6];
    for (let i = 0; i < 11; i++) {
      const fx = b.cx + (r() - 0.5) * (W + 14);
      const fz = b.front + 7 + r() * 24;
      const h = 5.2 + r() * 1.6;
      this.box(0.05, h, 0.05, metal, fx, h / 2, fz);
      const fg = new THREE.PlaneGeometry(1.2, 0.75, 12, 1);
      const col = flagColors[i % flagColors.length];
      const flag = this.mesh(fg, this.std(col, 0.8, 0, { side: THREE.DoubleSide, emissive: col, emissiveIntensity: 0.12 }), fx + 0.62, h - 0.42, fz);
      flag.rotation.y = r() * Math.PI;
      flag.position.x = fx + Math.cos(flag.rotation.y) * 0.62;
      flag.position.z = fz - Math.sin(flag.rotation.y) * 0.62;
      this.flags.push({ mesh: flag, base: (fg.getAttribute("position").array as Float32Array).slice(), phase: r() * 6 });
    }

    // festoon light strings along both sides of the field
    const bulbs: number[] = [];
    const wire: number[] = [];
    const sideX = [b.x0 - 7, b.x1 + 7];
    for (const x of sideX) {
      const poles: number[] = [];
      for (let z = b.front + 3; z <= b.front + 36; z += 6.5) poles.push(z);
      for (const z of poles) this.box(0.08, 4.6, 0.08, this.std(0x2a1f17), x, 2.3, z);
      for (let i = 0; i < poles.length - 1; i++) {
        const z0 = poles[i];
        const z1 = poles[i + 1];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12;
          const y = 4.5 - Math.sin(t * Math.PI) * 0.7;
          const z = z0 + (z1 - z0) * t;
          if (k < 12) bulbs.push(x, y - 0.1, z);
          wire.push(x, y, z);
          if (k > 0 && k < 12) wire.push(x, y, z);
        }
      }
    }
    // cross strings over the field
    for (let z = b.front + 9; z <= b.front + 33; z += 8) {
      const xa = sideX[0];
      const xb = sideX[1];
      for (let k = 0; k <= 28; k++) {
        const t = k / 28;
        const y = 4.5 - Math.sin(t * Math.PI) * 1.4;
        const x = xa + (xb - xa) * t;
        if (k % 2 === 0 && k > 0 && k < 28) bulbs.push(x, y - 0.1, z);
        wire.push(x, y, z);
        if (k > 0 && k < 28) wire.push(x, y, z);
      }
    }
    const bg = this.keep(new THREE.BufferGeometry());
    bg.setAttribute("position", new THREE.Float32BufferAttribute(bulbs, 3));
    this.group.add(
      new THREE.Points(
        bg,
        this.keep(new THREE.PointsMaterial({ size: 0.35, map: this.dotTex(), color: 0xffc070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })),
      ),
    );
    const wg = this.keep(new THREE.BufferGeometry());
    wg.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3));
    this.group.add(new THREE.LineSegments(wg, this.keep(new THREE.LineBasicMaterial({ color: 0x050505 }))));

    // food & drink stalls facing the field
    const stallColors = [0xf59e0b, 0x22c55e, 0xec4899, 0x38bdf8];
    let si = 0;
    for (const sx of [-1, 1]) {
      for (const dz of [12, 25]) {
        const g = new THREE.Group();
        g.position.set(sx < 0 ? b.x0 - 13 : b.x1 + 13, 0, b.front + dz);
        g.rotation.y = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
        this.group.add(g);
        const col = stallColors[si++ % stallColors.length];
        const wood = this.std(0x4a3524, 0.9);
        this.box(4.2, 2.4, 2.6, wood, 0, 1.2, 0, g);
        // peaked roof
        const roofM = this.mesh(new THREE.CylinderGeometry(1, 1, 4.4, 3, 1), this.std(0x2a2a30, 0.9), 0, 2.75, 0, g);
        roofM.rotation.z = Math.PI / 2;
        roofM.scale.set(0.7, 1, 1.75);
        // lit serving hatch + counter
        this.box(3.6, 0.95, 0.05, this.basic(0xffb15e), 0, 1.5, -1.31, g);
        this.box(3.8, 0.08, 0.55, this.std(0x7a5634, 0.7), 0, 1.02, -1.55, g);
        // striped awning
        const awning = this.mesh(new THREE.PlaneGeometry(4.6, 1.5), this.std(0xffffff, 0.8, 0, { map: this.stripes(col), side: THREE.DoubleSide }), 0, 2.45, -1.95, g);
        awning.rotation.x = -Math.PI / 2 + 0.35;
        // glowing sign
        this.box(2.6, 0.5, 0.08, this.basic(col), 0, 3.35, -1.0, g);
      }
    }

    // crowd: wide field, gap around the FOH tent
    const spots = this.standing(b, 24, {
      start: 2.6,
      extra: 4,
      widen: 0.75,
      skip: (x, z) => Math.abs(x - b.cx) < 4.2 && Math.abs(z - fohZ) < 3.6,
    });
    return {
      spots,
      fog: horizon,
      clear: 0x01020a,
      foh: { x: b.cx, y: 0, z: fohZ },
      limits: { x0: b.cx - 70, x1: b.cx + 70, z0: b.back - 25, z1: b.front + 65, y1: 45 },
    };
  }

  // ---------------------------------------------------------------- arena

  private arena(b: RigBounds): EnvResult {
    const r = rng(13);
    const half = (b.x1 - b.x0) / 2;
    const R = Math.max(half + 9, 25);
    const C = { x: b.cx, z: b.front + R * 0.38 };
    const rows = 16;
    const span = (125 * Math.PI) / 180;
    const roofY = Math.max(b.top + 10, 26);
    const outer = R + rows * 0.9 + 2;

    this.floor(this.std(0x8a8a8a, 0.75, 0.1, { map: this.tex("#1b1b1e", ["#232327", "#141416", "#2a2a2e"], 6000, 40, "tiles") }), 400);

    // seating bowl: concrete steps + colored seat rows
    const steps: number[][] = [];
    const seats: number[][] = [];
    const spots: CrowdSpot[] = [];
    const sections = [0x1e3a8a, 0x7f1d1d];
    for (let row = 0; row < rows; row++) {
      const rad = R + row * 0.9;
      const top = 1.4 + row * 0.5;
      const n = Math.ceil((rad * span * 2) / 1.6);
      for (let i = 0; i < n; i++) {
        const a = -span + ((i + 0.5) / n) * span * 2;
        const x = C.x + Math.sin(a) * rad;
        const z = C.z + Math.cos(a) * rad;
        const len = ((rad * span * 2) / n) * 1.03;
        steps.push([x, top / 2, z, len, top, 0.92, a, 0x2b2b30]);
        // aisles every 15 degrees
        const sec = Math.floor(((a + span) * 180) / Math.PI / 15);
        const inAisle = (((a + span) * 180) / Math.PI) % 15 < 1.2;
        if (!inAisle) seats.push([x, top + 0.18, z, len * 0.98, 0.36, 0.45, a, sections[sec % 2]]);
      }
      // seated audience
      const seatsN = Math.floor((rad * span * 2) / 0.72);
      for (let i = 0; i < seatsN; i++) {
        if (r() > 0.42) continue;
        const a = -span + ((i + 0.5) / seatsN) * span * 2;
        if ((((a + span) * 180) / Math.PI) % 15 < 1.4) continue;
        const x = C.x + Math.sin(a) * (rad + 0.05);
        const z = C.z + Math.cos(a) * (rad + 0.05);
        spots.push({ x, y: top, z, rot: faceTo(x, z, b.cx, b.back + (b.front - b.back) * 0.5), seated: true });
      }
    }
    this.boxes(this.std(0xffffff, 0.9), steps, true);
    this.boxes(this.std(0xffffff, 0.7), seats, true);

    // LED fascia ribbons
    const ribbon = (radius: number, y: number, h: number, color: number) => {
      const g = new THREE.CylinderGeometry(radius, radius, h, 120, 1, true, -span, span * 2);
      this.mesh(g, this.basic(color, { side: THREE.DoubleSide }), C.x, y, C.z);
    };
    ribbon(R - 0.47, 0.75, 0.55, 0x1d4ed8);
    ribbon(R + 8 * 0.9 - 0.47, 1.4 + 8 * 0.5 + 0.2, 0.3, 0x3b2f8f);

    // outer wall + roof with truss beams
    this.mesh(new THREE.CylinderGeometry(outer, outer, roofY, 96, 1, true), this.std(0x0c0c10, 0.95, 0, { side: THREE.BackSide }), C.x, roofY / 2, C.z);
    const roof = this.mesh(new THREE.CircleGeometry(outer, 96), this.std(0x09090b, 0.95, 0, { side: THREE.DoubleSide }), C.x, roofY, C.z);
    roof.rotation.x = Math.PI / 2;
    const beams: number[][] = [];
    for (let x = -outer; x <= outer; x += 6) {
      const l = 2 * Math.sqrt(Math.max(0, outer * outer - x * x));
      if (l > 1) beams.push([C.x + x, roofY - 0.6, C.z, 0.5, 1.1, l]);
    }
    this.boxes(this.std(0x24242a, 0.5, 0.6), beams);

    // exit signs above the vomitories
    const exits: number[][] = [];
    for (const a of [-1.6, -0.8, 0, 0.8, 1.6]) {
      const rad = outer - 0.3;
      exits.push([C.x + Math.sin(a) * rad, 9.5, C.z + Math.cos(a) * rad, 0.8, 0.3, 0.06, a]);
    }
    this.boxes(this.basic(0x22c55e), exits);

    // floor crowd (inside the bowl)
    const floorSpots = this.standing(b, 22, {
      start: 2.4,
      extra: 2,
      widen: 0.6,
      skip: (x, z) => Math.hypot(x - C.x, z - C.z) > R - 1.4,
    });
    const tierTop = (x: number, z: number) => {
      const d = Math.hypot(x - C.x, z - C.z) - R;
      return d > -0.5 ? 1.4 + Math.max(0, d / 0.9) * 0.5 + 1.2 : 0;
    };
    return {
      spots: [...floorSpots, ...spots],
      fog: 0x07070a,
      clear: 0x050507,
      foh: { x: b.cx, y: 0, z: Math.min(b.front + 18, C.z + R - 5) },
      limits: { x0: C.x - outer, x1: C.x + outer, z0: C.z - outer, z1: C.z + outer, y1: roofY - 2, circle: { x: C.x, z: C.z, r: outer - 1.5 }, floor: tierTop },
    };
  }

  // ---------------------------------------------------------------- club

  private club(b: RigBounds): EnvResult {
    const W = Math.max(b.x1 - b.x0 + 12, 20);
    const z0 = b.back - 1.5;
    const z1 = b.front + 17;
    const D = z1 - z0;
    const H = Math.max(b.top + 1.4, 6.5);
    const zc = (z0 + z1) / 2;

    this.floor(this.std(0x9a9a9a, 0.32, 0.25, { map: this.tex("#0d0d10", ["#16161b", "#09090b"], 3000, 50, "tiles") }), 200);
    this.box(W, H + 0.1, D, this.std(0x0e0e12, 0.95, 0, { side: THREE.BackSide }), b.cx, H / 2 - 0.05, zc);

    // acoustic slats on the side walls
    const slats: number[][] = [];
    for (let z = z0 + 1; z < z1 - 1; z += 0.55) {
      for (const sx of [-1, 1]) slats.push([b.cx + sx * (W / 2 - 0.06), H / 2 + 0.2, z, 0.08, H - 1.6, 0.32, 0, z % 1.1 < 0.55 ? 0x1b1b22 : 0x24242c]);
    }
    this.boxes(this.std(0xffffff, 0.95), slats, true);

    // LED cove lines
    const cove = this.basic(0x7c3aed);
    for (const sx of [-1, 1]) {
      this.box(0.04, 0.04, D - 0.2, cove, b.cx + sx * (W / 2 - 0.15), H - 0.4, zc);
      this.box(0.04, 0.04, D - 0.2, cove, b.cx + sx * (W / 2 - 0.15), 0.25, zc);
    }

    // ceiling pipes
    const pipes: number[][] = [];
    for (let z = z0 + 2; z < z1; z += 3) pipes.push([b.cx, H - 0.35, z, W - 0.4, 0.08, 0.08]);
    this.boxes(this.std(0x3a3a44, 0.4, 0.7), pipes);

    // bar at the back of the room
    const barW = Math.min(12, W - 6);
    const barZ = z1 - 2.2;
    this.box(barW, 1.1, 0.7, this.std(0x16161b, 0.5, 0.3), b.cx, 0.55, barZ);
    this.box(barW + 0.2, 0.06, 0.9, this.std(0x2c2c34, 0.25, 0.6), b.cx, 1.13, barZ);
    this.box(barW - 0.2, 0.05, 0.02, this.basic(0xff2bd6), b.cx, 0.95, barZ - 0.36);
    this.box(barW, 2.2, 0.4, this.std(0x101014), b.cx, 1.6, z1 - 0.25);
    const bottles: number[][] = [];
    const r = rng(21);
    const bottleCols = [0xf59e0b, 0x22d3ee, 0x84cc16, 0xf43f5e, 0xfde68a, 0xa78bfa];
    for (const y of [1.25, 1.75, 2.25])
      for (let x = -barW / 2 + 0.3; x < barW / 2 - 0.2; x += 0.22 + r() * 0.1)
        bottles.push([b.cx + x, y + 0.12, z1 - 0.48, 0.07, 0.24 + r() * 0.08, 0.07, 0, bottleCols[Math.floor(r() * bottleCols.length)]]);
    this.boxes(this.basic(0xffffff), bottles, true);
    const shelfGlow = this.basic(0xffb35c);
    for (const y of [1.25, 1.75, 2.25]) this.box(barW - 0.2, 0.02, 0.3, shelfGlow, b.cx, y, z1 - 0.48);

    // pillars with LED strips
    for (const sx of [-1, 1]) {
      const px = b.cx + sx * (W / 2 - 3);
      const pz = b.front + 7.5;
      this.box(0.6, H, 0.6, this.std(0x131318), px, H / 2, pz);
      this.box(0.05, H - 0.6, 0.05, this.basic(0x22d3ee), px - sx * 0.31, H / 2, pz - 0.31);
    }

    // mirror ball
    const ball = new THREE.Group();
    ball.position.set(b.cx, H - 1.3, b.front + 6);
    this.group.add(ball);
    this.box(0.02, 0.9, 0.02, this.std(0x666666, 0.4, 0.8), 0, 0.85, 0, ball);
    const mb = this.mesh(new THREE.IcosahedronGeometry(0.42, 3), this.std(0x8a8a8a, 0.28, 1, { flatShading: true }), 0, 0, 0, ball);
    this.spinner = mb;

    const spots = this.standing(b, 16, {
      start: 1.8,
      extra: 4,
      widen: 0.3,
      maxHalf: W / 2 - 1.2,
      skip: (x, z) => z > barZ - 1.4 || (Math.abs(Math.abs(x - b.cx) - (W / 2 - 3)) < 0.7 && Math.abs(z - (b.front + 7.5)) < 0.7),
    });
    return {
      spots,
      fog: 0x050507,
      clear: 0x050507,
      foh: { x: b.cx, y: 0, z: b.front + 10.5 },
      limits: { x0: b.cx - W / 2 + 0.5, x1: b.cx + W / 2 - 0.5, z0: z0 + 0.5, z1: z1 - 0.5, y1: H - 0.5 },
    };
  }

  // ---------------------------------------------------------------- theatre

  private theatre(b: RigBounds): EnvResult {
    const W = Math.max(b.x1 - b.x0 + 16, 24);
    const z0 = b.back - 2.5;
    const rows = 16;
    const rowD = 0.95;
    const seatStart = b.front + 3;
    const z1 = seatStart + rows * rowD + 9;
    const D = z1 - z0;
    const H = Math.max(b.top + 4, 12);
    const zc = (z0 + z1) / 2;
    const r = rng(31);

    this.floor(this.std(0x9a9a9a, 0.95, 0, { map: this.tex("#3a0d12", ["#4a1218", "#2a080c", "#55161c"], 7000, 60) }), 200);
    this.box(W, H + 0.1, D, this.std(0x2a1013, 0.9, 0, { side: THREE.BackSide }), b.cx, H / 2 - 0.05, zc);

    // proscenium arch with gold trim
    const PH = Math.max(b.top + 0.8, 7.5);
    const pz = b.front + 0.6;
    const colW = 1.6;
    const lx = b.x0 - 0.4 - colW / 2;
    const rx = b.x1 + 0.4 + colW / 2;
    const wall = this.std(0x3b1519, 0.8);
    const gold = this.std(0xc9a227, 0.35, 0.85);
    for (const x of [lx, rx]) {
      this.box(colW, PH + 2.2, 1, wall, x, (PH + 2.2) / 2, pz);
      this.box(0.08, PH, 0.08, gold, x + (x < b.cx ? colW / 2 : -colW / 2), PH / 2, pz - 0.5);
    }
    this.box(rx - lx + colW, 2.2, 1, wall, b.cx, PH + 1.1, pz);
    this.box(rx - lx - colW, 0.1, 0.1, gold, b.cx, PH + 0.05, pz - 0.5);
    // side walls between proscenium and room walls
    const sideW = (W - (rx - lx + colW)) / 2;
    if (sideW > 0.1)
      for (const sx of [-1, 1]) this.box(sideW, H, 1, wall, b.cx + sx * (W / 2 - sideW / 2), H / 2, pz);
    this.box(W, H - PH - 2.2, 1, wall, b.cx, PH + 2.2 + (H - PH - 2.2) / 2, pz);

    // red velvet curtains (drawn open) and a valance
    const velvet = this.std(0x7a0c14, 0.85, 0, { side: THREE.DoubleSide });
    const drape = (w: number, h: number, folds: number, amp: number) => {
      const g = new THREE.PlaneGeometry(w, h, folds * 6, 1);
      const pos = g.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / w) * Math.PI * 2 * folds) * amp);
      g.computeVertexNormals();
      return g;
    };
    const innerL = lx + colW / 2;
    const innerR = rx - colW / 2;
    this.mesh(drape(1.8, PH, 6, 0.12), velvet, innerL + 0.9, PH / 2, pz - 0.7);
    this.mesh(drape(1.8, PH, 6, 0.12), velvet, innerR - 0.9, PH / 2, pz - 0.7);
    this.mesh(drape(innerR - innerL, 1.1, Math.round((innerR - innerL) * 1.2), 0.08), velvet, b.cx, PH - 0.55, pz - 0.65);

    // raked seating: risers + seats
    const risers: number[][] = [];
    const seats: number[][] = [];
    const spots: CrowdSpot[] = [];
    const halfRow = Math.min(W / 2 - 1.6, Math.max(8, (b.x1 - b.x0) / 2 + 4));
    for (let row = 0; row < rows; row++) {
      const y = row * 0.14;
      const z = seatStart + row * rowD;
      if (row > 0) risers.push([b.cx, y / 2, z, W - 0.2, y, rowD]);
      for (let x = -halfRow; x <= halfRow; x += 0.56) {
        if (Math.abs(x) < 0.7) continue; // center aisle
        const sx = b.cx + x;
        seats.push([sx, y + 0.25, z + 0.05, 0.5, 0.5, 0.5]);
        seats.push([sx, y + 0.6, z + 0.3, 0.5, 0.65, 0.08]);
        if (r() < 0.72) spots.push({ x: sx, y: y + 0.02, z: z + 0.02, rot: faceTo(sx, z, b.cx, b.back) * 0.35, seated: true });
      }
    }
    this.boxes(this.std(0x3a0d12, 0.95), risers);
    this.boxes(this.std(0x8b1a1f, 0.7), seats);

    // balcony
    const balZ = seatStart + rows * rowD + 1.5;
    const balY = 5.6; // high enough for the FOH riser underneath
    this.box(W - 0.4, 0.5, z1 - balZ, this.std(0x2a1013, 0.9), b.cx, balY, (balZ + z1) / 2);
    this.box(W - 0.4, 0.9, 0.15, wall, b.cx, balY + 0.7, balZ);
    this.box(W - 0.4, 0.06, 0.2, gold, b.cx, balY + 1.17, balZ);
    const balSteps: number[][] = [];
    for (let row = 0; row < 3; row++) {
      const z = balZ + 1 + row * rowD;
      const y = balY + 0.25 + row * 0.25;
      if (row > 0) balSteps.push([b.cx, y - 0.125, z, W - 0.4, 0.25, rowD]);
      for (let x = -halfRow; x <= halfRow; x += 0.56) {
        if (Math.abs(x) < 0.7 || r() > 0.6) continue;
        spots.push({ x: b.cx + x, y, z, rot: 0, seated: true });
      }
    }
    this.boxes(this.std(0x2a1013, 0.9), balSteps);

    // warm wall sconces
    const sconces: number[][] = [];
    for (let z = pz + 3; z < z1 - 1; z += 4.5) for (const sx of [-1, 1]) sconces.push([b.cx + sx * (W / 2 - 0.08), 3.2, z, 0.12, 0.35, 0.3]);
    this.boxes(this.basic(0xffc27a), sconces);

    const fohZ = seatStart + rows * rowD + 1.3;
    const rake = (x: number, z: number) => {
      const row = Math.floor((z - seatStart) / rowD);
      return z > seatStart && z < seatStart + rows * rowD ? Math.min(rows - 1, row) * 0.14 + 1.1 : 0;
    };
    return {
      spots,
      fog: 0x0b0607,
      clear: 0x080405,
      foh: { x: b.cx, y: (rows - 1) * 0.14, z: fohZ },
      limits: { x0: b.cx - W / 2 + 0.5, x1: b.cx + W / 2 - 0.5, z0: z0 + 0.5, z1: z1 - 0.5, y1: H - 0.5, floor: rake },
    };
  }
}
