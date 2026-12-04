import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hexToNum, scaleColor } from "@/lib/fx";
import { archPoints, bandOf } from "@/lib/shapes";
import type { StageObject } from "@/lib/types";

const DEG = Math.PI / 180;

/** Scene graph of one stage object plus everything that must be freed with it. */
export interface Node3D {
  obj: StageObject;
  group: THREE.Group;
  head: THREE.Object3D | null;
  pivotY: number;
  lensLen: number;
  lensMat: THREE.MeshBasicMaterial | null;
  /** LED bar pixels: one instance per pixel, colored per frame (1 draw call per bar). */
  pixels: THREE.InstancedMesh | null;
  beams: THREE.Mesh[];
  glows: THREE.Sprite[];
  led: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; cols: number; rows: number; img: ImageData } | null;
  disposables: { dispose(): void }[];
}

/**
 * Builds simple 3D models for stage objects. Standard materials are cached by
 * color and shared between objects; per-object geometries go into `disposables`.
 */
/** Status LED / screen colour of the control and power gear. */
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

export class ModelBuilder {
  private matCache = new Map<string, THREE.Material>();

  mat(color: number, kind: "std" | "metal" | "dark" = "std"): THREE.Material {
    const key = `${kind}-${color}`;
    let m = this.matCache.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        roughness: kind === "metal" ? 0.3 : kind === "dark" ? 0.85 : 0.6,
        metalness: kind === "metal" ? 0.85 : 0.2,
      });
      this.matCache.set(key, m);
    }
    return m;
  }

  private box(n: Node3D, parent: THREE.Object3D, w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    n.disposables.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  private cyl(n: Node3D, parent: THREE.Object3D, r1: number, r2: number, len: number, mat: THREE.Material, seg = 20) {
    const g = new THREE.CylinderGeometry(r1, r2, len, seg);
    n.disposables.push(g);
    const m = new THREE.Mesh(g, mat);
    parent.add(m);
    return m;
  }

  private truss(n: Node3D, parent: THREE.Object3D, o: StageObject) {
    const dims = [o.w, o.h, o.d];
    const L = Math.max(...dims);
    const axis = dims.indexOf(L);
    const S = Math.max(0.1, Math.min(...dims.filter((_, i) => i !== axis).concat(dims[axis] === L ? [] : [])));
    const grp = new THREE.Group();
    if (axis === 1) grp.rotation.z = Math.PI / 2;
    if (axis === 2) grp.rotation.y = Math.PI / 2;
    parent.add(grp);
    const metal = this.mat(hexToNum(o.color), "metal");
    const r = Math.max(0.018, S * 0.085);
    const half = S / 2 - r;
    const chordGeo = new THREE.CylinderGeometry(r, r, L, 10).rotateZ(Math.PI / 2);
    n.disposables.push(chordGeo);
    for (const [cy, cz] of [
      [half, half],
      [half, -half],
      [-half, half],
      [-half, -half],
    ]) {
      const m = new THREE.Mesh(chordGeo, metal);
      m.position.set(0, cy, cz);
      grp.add(m);
    }
    const segs = Math.max(1, Math.round(L / S));
    const st = L / segs;
    const diagGeo = new THREE.CylinderGeometry(r * 0.55, r * 0.55, 1, 6);
    n.disposables.push(diagGeo);
    const faces: [THREE.Vector3, THREE.Vector3][] = [];
    const corners = [
      [half, half],
      [half, -half],
      [-half, -half],
      [-half, half],
    ];
    for (let f = 0; f < 4; f++) {
      const a = corners[f];
      const b = corners[(f + 1) % 4];
      for (let i = 0; i < segs; i++) {
        const x0 = -L / 2 + i * st;
        const flip = i % 2 === 0;
        faces.push([
          new THREE.Vector3(x0, flip ? a[0] : b[0], flip ? a[1] : b[1]),
          new THREE.Vector3(x0 + st, flip ? b[0] : a[0], flip ? b[1] : a[1]),
        ]);
      }
    }
    const inst = new THREE.InstancedMesh(diagGeo, metal, faces.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    faces.forEach(([p0, p1], i) => {
      const dir = p1.clone().sub(p0);
      const len = dir.length();
      q.setFromUnitVectors(up, dir.normalize());
      m4.compose(p0.clone().add(p1).multiplyScalar(0.5), q, new THREE.Vector3(1, len, 1));
      inst.setMatrixAt(i, m4);
    });
    n.disposables.push(inst);
    grp.add(inst);
  }

  /** Canvas texture for an LED surface: one pixel per 25 cm cell. */
  private ledCanvas(n: Node3D, w: number, h: number) {
    // ~15 cm cells, filtered: content reads as an image from the audience, not as blocks
    const cols = Math.max(1, Math.min(220, Math.round(w / 0.15)));
    const rows = Math.max(1, Math.min(140, Math.round(h / 0.15)));
    const canvas = document.createElement("canvas");
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext("2d")!;
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: tex, color: 0x9a9a9a, toneMapped: false });
    n.disposables.push(tex, m);
    n.led = { canvas, ctx, tex, cols, rows, img: ctx.createImageData(cols, rows) };
    return m;
  }

  /** LED face plus dark extruded backing from a 2D outline (meters, y up, centered on the group). */
  private ledShape(n: Node3D, parent: THREE.Object3D, shape: THREE.Shape, w: number, h: number, d: number, yOff: number) {
    const back = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 48 }).translate(0, yOff, -d / 2);
    const face = new THREE.ShapeGeometry(shape, 48).translate(0, yOff, d / 2 + 0.005);
    // planar UVs over the bounding box so the LED texture spans the whole outline
    const pos = face.getAttribute("position");
    const uv = face.getAttribute("uv");
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
    uv.needsUpdate = true;
    n.disposables.push(back, face);
    parent.add(new THREE.Mesh(back, this.mat(0x09090c, "dark")));
    parent.add(new THREE.Mesh(face, this.ledCanvas(n, w, h)));
  }

  build(o: StageObject): Node3D {
    const group = new THREE.Group();
    group.userData.id = o.id;
    const n: Node3D = {
      obj: o,
      group,
      head: null,
      pivotY: 0,
      lensLen: 0,
      lensMat: null,
      pixels: null,
      beams: [],
      glows: [],
      led: null,
      disposables: [],
    };
    const { w, h, d } = o;
    const col = hexToNum(o.color);
    const body = this.mat(col);
    const dark = this.mat(0x0a0a0c, "dark");
    const metal = this.mat(0x5a5a66, "metal");

    switch (o.type) {
      case "stage":
      case "riser": {
        this.box(n, group, w, h, d, body);
        this.box(n, group, w, 0.04, d, this.mat(scaleColor(col, 1.6)), 0, h / 2 - 0.02, 0);
        break;
      }
      case "booth": {
        this.box(n, group, w, h * 0.93, d, body, 0, -h * 0.035, 0);
        this.box(n, group, w + 0.12, h * 0.07, d + 0.1, this.mat(scaleColor(col, 2.2)), 0, h / 2 - h * 0.035, 0);
        const stripe = new THREE.MeshBasicMaterial({ color: 0x22d3ee, toneMapped: false });
        n.disposables.push(stripe);
        this.box(n, group, w * 0.84, 0.04, 0.01, stripe, 0, h * 0.15, d / 2 + 0.01);
        this.box(n, group, w * 0.6, 0.06, d * 0.6, this.mat(0x2c2c36), 0, h / 2 + 0.03, 0);
        break;
      }
      case "truss":
      case "truss-tower":
        this.truss(n, group, o);
        break;
      case "speaker":
      case "sub":
      case "line-array": {
        if (o.type === "line-array") {
          const k = Math.max(1, Math.round(h / 0.35));
          const bh = h / k;
          for (let i = 0; i < k; i++) {
            const m = this.box(n, group, w * (1 - (i / k) * 0.08), bh * 0.94, d, i % 2 ? body : this.mat(scaleColor(col, 1.3)), 0, h / 2 - bh * (i + 0.5), 0);
            m.rotation.x = (i / k) * (i / k) * 0.35;
            this.box(n, m, w * 0.62, bh * 0.3, 0.01, dark, 0, 0, d / 2 + 0.006);
          }
          this.box(n, group, w + 0.1, 0.06, d, metal, 0, h / 2 + 0.03, 0);
        } else {
          this.box(n, group, w, h, d, body);
          const cones = o.type === "sub" && w > h * 1.5 ? 2 : 1;
          const r = Math.min(w / cones, h) * (o.type === "sub" ? 0.38 : 0.3);
          for (let i = 0; i < cones; i++) {
            const c = this.cyl(n, group, r, r * 0.8, 0.04, dark, 24);
            c.rotation.x = Math.PI / 2;
            c.position.set(-w / 2 + (w / cones) * (i + 0.5), o.type === "sub" ? 0 : -h * 0.14, d / 2);
          }
          if (o.type === "speaker") this.box(n, group, w * 0.6, h * 0.16, 0.02, dark, 0, h * 0.34, d / 2);
        }
        break;
      }
      case "ledwall": {
        this.box(n, group, w + 0.08, h + 0.08, d, this.mat(0x09090c, "dark"));
        const pg = new THREE.PlaneGeometry(w, h);
        n.disposables.push(pg);
        const plane = new THREE.Mesh(pg, this.ledCanvas(n, w, h));
        plane.position.z = d / 2 + 0.005;
        group.add(plane);
        break;
      }
      case "led-arch": {
        const pts = archPoints(w, h);
        const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
        this.ledShape(n, group, shape, w, h, d, -h / 2);
        break;
      }
      case "led-ring": {
        const b = bandOf(w, h);
        const shape = new THREE.Shape();
        shape.absellipse(0, 0, w / 2, h / 2, 0, Math.PI * 2, false, 0);
        const hole = new THREE.Path();
        hole.absellipse(0, 0, w / 2 - b, h / 2 - b, 0, Math.PI * 2, true, 0);
        shape.holes.push(hole);
        this.ledShape(n, group, shape, w, h, d, 0);
        break;
      }
      case "led-pillar": {
        const m = this.ledCanvas(n, w, h);
        const cap = this.mat(0x09090c, "dark");
        const g = new THREE.BoxGeometry(w, h, d);
        n.disposables.push(g);
        group.add(new THREE.Mesh(g, [m, m, cap, cap, m, m]));
        break;
      }
      case "deco-tower": {
        const r = Math.min(w, d) / 2;
        const roofH = h * 0.28;
        const bodyH = h - roofH;
        const bodyMesh = this.cyl(n, group, r * 0.84, r * 0.9, bodyH, body, 28);
        bodyMesh.position.y = -h / 2 + bodyH / 2;
        // crenellations
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const m = this.box(n, group, r * 0.32, r * 0.22, r * 0.32, body, Math.cos(a) * r * 0.9, -h / 2 + bodyH + r * 0.05, Math.sin(a) * r * 0.9);
          m.rotation.y = -a;
        }
        const roof = this.cyl(n, group, 0.02, r * 1.08, roofH, this.mat(scaleColor(col, 0.55)), 28);
        roof.position.y = h / 2 - roofH / 2 + r * 0.1;
        const glow = new THREE.MeshBasicMaterial({ color: 0xffc46b, toneMapped: false });
        n.disposables.push(glow);
        for (let y = -h / 2 + bodyH * 0.25; y < -h / 2 + bodyH * 0.9; y += bodyH * 0.22) {
          for (const a of [0, Math.PI / 2, -Math.PI / 2]) {
            const m = this.box(n, group, r * 0.16, bodyH * 0.07, 0.02, glow, Math.sin(a) * r * 0.86, y, Math.cos(a) * r * 0.86);
            m.rotation.y = a;
          }
        }
        break;
      }
      case "deco-pyramid": {
        const g = new THREE.ConeGeometry(Math.max(w, d) / Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4);
        n.disposables.push(g);
        group.add(new THREE.Mesh(g, body));
        const edges = new THREE.EdgesGeometry(g);
        const lm = new THREE.LineBasicMaterial({ color: 0xfff2cc, transparent: true, opacity: 0.7, toneMapped: false });
        n.disposables.push(edges, lm);
        group.add(new THREE.LineSegments(edges, lm));
        break;
      }
      case "deco-tree": {
        const r = Math.min(w, d) / 2;
        const trunk = this.cyl(n, group, r * 0.1, r * 0.18, h * 0.55, this.mat(0x4a3424), 10);
        trunk.position.y = -h / 2 + h * 0.275;
        const blobs: [number, number, number, number][] = [
          [0, 0.58, 0, 0.62],
          [-0.42, 0.7, 0.1, 0.42],
          [0.4, 0.74, -0.1, 0.46],
          [0.05, 0.86, 0.05, 0.4],
        ];
        for (const [bx, by, bz, br] of blobs) {
          const g = new THREE.IcosahedronGeometry(r * br, 1);
          n.disposables.push(g);
          const m = new THREE.Mesh(g, this.mat(scaleColor(col, 0.9 + by * 0.3)));
          m.position.set(bx * r, -h / 2 + by * h, bz * r);
          group.add(m);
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
        const accent = INFRA_ACCENT[o.type];
        const glow = new THREE.MeshBasicMaterial({ color: accent, toneMapped: false });
        n.disposables.push(glow);
        if (o.type === "light-console" || o.type === "audio-console") {
          // desk on a stand: angled control surface with fader rows and a screen
          this.box(n, group, w, h * 0.72, d * 0.8, body, 0, -h * 0.14, -d * 0.1);
          const top = this.box(n, group, w, 0.08, d, this.mat(scaleColor(col, 1.5)), 0, h * 0.25, 0);
          top.rotation.x = 0.18;
          const rows = o.type === "audio-console" ? 3 : 2;
          for (let r = 0; r < rows; r++) this.box(n, top, w * 0.86, 0.012, 0.04, r === 0 ? glow : this.mat(0x3a3a44), 0, 0.045, d * 0.3 - r * 0.14);
          const screen = this.box(n, group, w * 0.55, h * 0.32, 0.04, this.mat(0x0a0a0c, "dark"), 0, h * 0.48, -d * 0.42);
          screen.rotation.x = -0.25;
          this.box(n, screen, w * 0.5, h * 0.26, 0.005, glow, 0, 0, 0.024);
        } else {
          // rack case / distro box with a lit front panel
          this.box(n, group, w, h, d, body);
          this.box(n, group, w * 0.9, h * 0.86, 0.02, this.mat(0x101014, "dark"), 0, 0, d / 2 + 0.005);
          const units = Math.max(1, Math.min(6, Math.round(h / 0.09)));
          for (let i = 0; i < units; i++) {
            const y = h / 2 - (h / units) * (i + 0.5);
            this.box(n, group, w * 0.78, Math.min(0.012, h * 0.06), 0.012, i === 0 ? glow : this.mat(0x2e2e36), 0, y, d / 2 + 0.016);
          }
          if (o.type === "power-distro") {
            for (let i = 0; i < 6; i++) {
              const c = this.cyl(n, group, 0.03, 0.03, 0.03, this.mat(0x1f6feb), 10);
              c.rotation.x = Math.PI / 2;
              c.position.set(-w * 0.35 + (w * 0.7 * i) / 5, -h * 0.25, d / 2 + 0.02);
            }
          }
        }
        break;
      }
      case "laser": {
        this.box(n, group, w, h * 0.3, d, body, 0, h / 2 - h * 0.15, 0);
        n.pivotY = -h * 0.1;
        const head = new THREE.Group();
        this.box(n, head, w * 0.7, h * 0.5, d * 0.7, this.mat(scaleColor(col, 1.3)), 0, -h * 0.1, 0);
        const lens = new THREE.MeshBasicMaterial({ color: 0x222222, toneMapped: false });
        n.lensMat = lens;
        n.disposables.push(lens);
        const ld = this.cyl(n, head, w * 0.08, w * 0.08, 0.01, lens, 10);
        ld.position.y = -h * 0.36;
        n.lensLen = h * 0.36;
        head.position.y = n.pivotY;
        group.add(head);
        n.head = head;
        break;
      }
      case "moving-head":
      case "wash":
      case "spot":
      case "par": {
        const kind = o.light!.kind;
        const headMat = this.mat(scaleColor(col, 1.3));
        const lens = new THREE.MeshBasicMaterial({ color: 0x222222, toneMapped: false });
        n.lensMat = lens;
        n.disposables.push(lens);
        const head = new THREE.Group();
        if (kind === "moving" || kind === "wash") {
          this.box(n, group, w, h * 0.24, d, body, 0, h / 2 - h * 0.12, 0);
          n.pivotY = -h * 0.12;
          const r = Math.min(w, h) * 0.42;
          for (const sx of [-1, 1]) this.box(n, group, 0.04, h * 0.42, d * 0.3, headMat, sx * (r + 0.03), h * 0.08, 0);
          const c = this.cyl(n, head, r, r * (kind === "wash" ? 1 : 0.85), r * 1.9, headMat);
          c.position.y = -r * 0.1;
          const ld = this.cyl(n, head, r * 0.8, r * 0.8, 0.01, lens);
          ld.position.y = -r * 1.06;
          n.lensLen = r * 1.08;
        } else if (kind === "spot") {
          this.box(n, group, w * 0.3, h * 0.1, d * 0.3, metal, 0, h / 2 - h * 0.05, 0);
          n.pivotY = h * 0.22;
          const c = this.cyl(n, head, w * 0.3, w * 0.34, h * 0.75, headMat);
          c.position.y = -h * 0.2;
          const ld = this.cyl(n, head, w * 0.26, w * 0.26, 0.01, lens);
          ld.position.y = -h * 0.58;
          n.lensLen = h * 0.58;
        } else {
          n.pivotY = h * 0.05;
          const c = this.cyl(n, head, w * 0.42, w * 0.42, h * 0.7, headMat);
          c.position.y = -h * 0.05;
          const ld = this.cyl(n, head, w * 0.38, w * 0.38, 0.01, lens);
          ld.position.y = -h * 0.41;
          n.lensLen = h * 0.42;
        }
        head.position.y = n.pivotY;
        group.add(head);
        n.head = head;
        break;
      }
      case "ledbar": {
        this.box(n, group, w, h, d, body);
        const pc = Math.max(4, Math.min(16, Math.round(w / 0.12)));
        const pw = w / pc;
        const pg = new THREE.BoxGeometry(pw * 0.8, 0.012, d * 0.7);
        const pm = new THREE.MeshBasicMaterial({ toneMapped: false });
        const px = new THREE.InstancedMesh(pg, pm, pc);
        const m4 = new THREE.Matrix4();
        const off = new THREE.Color(0x1a1a1e);
        for (let i = 0; i < pc; i++) {
          px.setMatrixAt(i, m4.makeTranslation(-w / 2 + pw * (i + 0.5), h / 2 + 0.006, 0));
          px.setColorAt(i, off);
        }
        n.disposables.push(pg, pm, px);
        n.pixels = px;
        group.add(px);
        break;
      }
      case "confetti":
      case "co2":
      case "fog":
      case "spark":
      case "flame": {
        if (o.type === "confetti") {
          this.box(n, group, w, h * 0.4, d, body, 0, -h * 0.3, 0);
          const tube = new THREE.Group();
          tube.position.y = -h * 0.1;
          tube.rotation.z = -(o.sfx?.angle ?? 0) * DEG;
          const c = this.cyl(n, tube, w * 0.22, w * 0.22, h * 0.8, this.mat(0x3c3c48, "metal"));
          c.position.y = h * 0.4;
          group.add(tube);
        } else {
          this.box(n, group, w, h * 0.75, d, body, 0, -h * 0.125, 0);
          const c = this.cyl(n, group, w * 0.12, w * 0.16, h * 0.3, metal);
          c.position.y = h * 0.35;
          if (o.type === "fog") {
            c.rotation.x = Math.PI / 2;
            c.position.set(0, 0, d / 2);
          }
        }
        break;
      }
    }

    this.bake(n);
    group.traverse((c) => (c.userData.id = o.id));
    this.place(n, o);
    return n;
  }

  /**
   * Merges the static meshes of one object (everything but the moving head) into one
   * mesh per material: a truss or a line array becomes 2-3 draw calls instead of dozens.
   */
  private bake(n: Node3D) {
    const byMat = new Map<THREE.Material, THREE.Mesh[]>();
    const moving = new Set<THREE.Object3D>();
    n.head?.traverse((c) => moving.add(c));
    n.group.updateMatrixWorld(true);
    n.group.traverse((c) => {
      if (!(c instanceof THREE.Mesh) || c instanceof THREE.InstancedMesh || moving.has(c)) return;
      const m = c.material as THREE.Material;
      const list = byMat.get(m);
      if (list) list.push(c);
      else byMat.set(m, [c]);
    });
    const toGroup = n.group.matrixWorld.clone().invert();
    for (const [mat, list] of byMat) {
      if (list.length < 2) continue;
      // lift nested meshes out first, so removing a merged parent never drops a child
      for (const mesh of list) for (const ch of [...mesh.children]) n.group.attach(ch);
      const geos = list.map((mesh) => {
        const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
        return g.applyMatrix4(mesh.matrixWorld.clone().premultiply(toGroup));
      });
      const merged = mergeGeometries(geos);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      for (const mesh of list) mesh.removeFromParent();
      n.disposables.push(merged);
      n.group.add(new THREE.Mesh(merged, mat));
    }
  }

  place(n: Node3D, o: StageObject) {
    n.group.position.set(o.x, o.z + o.h / 2, o.y);
    n.group.rotation.set(0, -o.yaw * DEG, -o.rot * DEG, "YXZ");
    n.group.updateMatrixWorld(true);
  }

  dispose() {
    for (const m of this.matCache.values()) m.dispose();
    this.matCache.clear();
  }
}
