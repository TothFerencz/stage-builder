import { personSvg, VB_H, VB_W } from "@/lib/people";
import { cutout, drumKitSvg, MIC_SVG, towerSvg, treeSvg } from "./Cutout";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { hexToNum, scaleColor } from "@/lib/fx";
import { archPoints, bandOf } from "@/lib/shapes";
import type { StageObject } from "@/lib/types";

/** 0xRRGGBB → "#rrggbb" for SVG fills. */
const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

const DEG = Math.PI / 180;

/** Stable 0…4 mm offsets per object id (see place). */
function jitter(id: string): [number, number, number] {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  const f = (k: number) => (((h >>> k) & 15) / 15) * 0.004;
  return [f(0) - 0.002, f(4), f(8) - 0.002];
}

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
        // brushed, not mirror metal: shiny truss caught the work light and bloomed white
        roughness: kind === "metal" ? 0.5 : kind === "dark" ? 0.85 : 0.6,
        metalness: kind === "metal" ? 0.7 : 0.2,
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
    // aluminium reads lighter than its colour once lit: darker base keeps the truss from glaring white
    const metal = this.mat(scaleColor(hexToNum(o.color), 0.55), "metal");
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

  /** A round bar from p0 to p1 (group-local metres). */
  private rod(n: Node3D, parent: THREE.Object3D, p0: THREE.Vector3, p1: THREE.Vector3, r: number, mat: THREE.Material) {
    const dir = p1.clone().sub(p0);
    const g = new THREE.CylinderGeometry(r, r, dir.length(), 8);
    n.disposables.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.copy(p0).add(p1).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(m);
    return m;
  }

  /** A truss section (box truss, long axis from its size) centred at x, y, z in the parent. */
  private trussAt(n: Node3D, parent: THREE.Object3D, o: StageObject, w: number, h: number, d: number, x: number, y: number, z: number) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    this.truss(n, g, { ...o, w, h, d });
    return g;
  }

  /**
   * Ground-support roof: four truss columns on ballast, a box-truss grid on top (front, rear,
   * sides and cross beams every ~5 m), sleeve blocks at the corners and a pitched canopy.
   * The object box is the grid: w × d, height h to the top of the grid.
   */
  private roof(n: Node3D, parent: THREE.Object3D, o: StageObject) {
    const { w, h, d } = o;
    const C = Math.min(0.6, Math.max(0.4, w / 30));
    const G = Math.min(0.76, Math.max(0.5, w / 24));
    const colH = h - G;
    const yCol = -h / 2 + colH / 2;
    const yGrid = h / 2 - G / 2;
    const xs = [-w / 2 + C / 2, w / 2 - C / 2];
    const zs = [-d / 2 + C / 2, d / 2 - C / 2];
    const concrete = this.mat(0x5d5d62, "dark");
    const steel = this.mat(0x2a2a30, "metal");
    for (const x of xs)
      for (const z of zs) {
        this.trussAt(n, parent, o, C, colH, C, x, yCol, z);
        // base plate and ballast blocks beside the foot
        this.box(n, parent, C * 2.2, 0.06, C * 2.2, steel, x, -h / 2 + 0.03, z);
        this.box(n, parent, 1.2, 0.7, 1.2, concrete, x + Math.sign(x) * (C / 2 + 0.7), -h / 2 + 0.35, z);
        // sleeve block (where the grid rides up the column) and the head block on top
        this.box(n, parent, C * 1.5, G * 1.25, C * 1.5, steel, x, yGrid, z);
      }
    // grid: front / rear beams along x, side beams along z
    for (const z of zs) this.trussAt(n, parent, o, w - C * 1.5, G, G, 0, yGrid, z);
    for (const x of xs) this.trussAt(n, parent, o, G, G, d - C * 1.5, x, yGrid, 0);
    const spans = Math.max(1, Math.round(w / 5));
    for (let i = 1; i < spans; i++) this.trussAt(n, parent, o, G * 0.8, G * 0.8, d - C * 1.5, -w / 2 + (w * i) / spans, yGrid, 0);
    // pitched canopy: ridge along x over the middle, PVC skin slightly see-through from above
    const rise = Math.min(3, d * 0.16);
    const skin = new THREE.MeshStandardMaterial({ color: 0x24262c, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false });
    skin.userData.noPick = true;
    n.disposables.push(skin);
    const run = d / 2 + 0.4;
    const len = Math.hypot(run, rise);
    const ang = Math.atan2(rise, run);
    for (const s of [-1, 1]) {
      const m = this.box(n, parent, w + 0.8, 0.03, len, skin, 0, h / 2 + rise / 2, (s * run) / 2);
      m.rotation.x = s * ang;
    }
    // ridge beam and rafters over each column line
    this.rod(n, parent, new THREE.Vector3(-w / 2, h / 2 + rise, 0), new THREE.Vector3(w / 2, h / 2 + rise, 0), 0.06, steel);
    for (let i = 0; i <= spans; i++) {
      const x = -w / 2 + (w * i) / spans;
      for (const s of [-1, 1]) this.rod(n, parent, new THREE.Vector3(x, h / 2, (s * d) / 2), new THREE.Vector3(x, h / 2 + rise, 0), 0.04, steel);
    }
    // black front header (banner) hiding the grid from the crowd
    this.box(n, parent, w - C * 2, G * 1.3, 0.04, this.mat(0x0b0b0e, "dark"), 0, yGrid - G * 0.1, d / 2 + G / 2 + 0.03);
  }

  /** Stairs climbing towards local −z (upstage) with handrails on both sides. */
  private stairs(n: Node3D, parent: THREE.Object3D, o: StageObject, body: THREE.Material) {
    const { w, h, d } = o;
    const steps = Math.max(1, Math.round(h / 0.18));
    const rise = h / steps;
    const run = d / steps;
    const nose = this.mat(0xd4d4d8);
    for (let i = 0; i < steps; i++) {
      const top = (i + 1) * rise;
      const zc = d / 2 - (i + 0.5) * run;
      this.box(n, parent, w, top, run, body, 0, -h / 2 + top / 2, zc);
      // white step edge, so the steps read in the dark (as on real stage stairs)
      this.box(n, parent, w + 0.004, 0.02, 0.05, nose, 0, -h / 2 + top + 0.004, zc + run / 2 - 0.025);
    }
    if (h < 0.4) return;
    const rail = this.mat(0x3f3f46, "metal");
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - 0.03);
      const a = new THREE.Vector3(x, -h / 2 + rise + 0.95, d / 2 - run / 2);
      const b = new THREE.Vector3(x, h / 2 + 0.95, -d / 2 + run / 2);
      this.rod(n, parent, a, b, 0.022, rail);
      this.rod(n, parent, new THREE.Vector3(x, -h / 2 + rise, a.z), a, 0.02, rail);
      this.rod(n, parent, new THREE.Vector3(x, h / 2, b.z), b, 0.02, rail);
      // knee rail
      this.rod(n, parent, a.clone().setY(a.y - 0.5), b.clone().setY(b.y - 0.5), 0.014, rail);
    }
  }

  /** Crowd barrier: upright frame on the stage side, foot plate towards the crowd (+z). */
  private barrier(n: Node3D, parent: THREE.Object3D, o: StageObject) {
    const { w, h, d } = o;
    const steel = this.mat(hexToNum(o.color), "metal");
    const zU = -d / 2 + 0.25;
    this.box(n, parent, w, 0.03, d - 0.25, steel, 0, -h / 2 + 0.015, zU + (d - 0.25) / 2);
    this.box(n, parent, w, 0.08, 0.14, steel, 0, h / 2 - 0.04, zU);
    this.box(n, parent, w - 0.02, h * 0.72, 0.02, this.mat(0x52525b, "dark"), 0, -h / 2 + h * 0.48, zU);
    const posts = Math.max(1, Math.round(w / 1));
    for (let i = 0; i <= posts; i++) {
      const x = -w / 2 + (w * i) / posts;
      this.rod(n, parent, new THREE.Vector3(x, -h / 2, zU), new THREE.Vector3(x, h / 2 - 0.05, zU), 0.025, steel);
      this.rod(n, parent, new THREE.Vector3(x, h / 2 - 0.1, zU), new THREE.Vector3(x, -h / 2, -d / 2), 0.02, steel);
    }
  }

  /** Chain hoists from a flown truss up to its hang point: motor on the truss, chain above. */
  private hoists(n: Node3D, parent: THREE.Object3D, o: StageObject) {
    const len = o.hoist ?? 0;
    if (len <= 0) return;
    const alongX = o.w >= o.d;
    const L = alongX ? o.w : o.d;
    const k = Math.max(2, Math.ceil(L / 6) + 1);
    const motor = this.mat(0x1c1c22);
    const chain = this.mat(0x6b6b74, "metal");
    for (let i = 0; i < k; i++) {
      const t = -L / 2 + 0.4 + ((L - 0.8) * i) / (k - 1);
      const x = alongX ? t : 0;
      const z = alongX ? 0 : t;
      this.box(n, parent, 0.26, 0.42, 0.3, motor, x, o.h / 2 + 0.24, z);
      this.rod(n, parent, new THREE.Vector3(x, o.h / 2 + 0.45, z), new THREE.Vector3(x, o.h / 2 + len, z), 0.012, chain);
    }
  }

  /** Truss tower foot: base plate; top: head block the truss rests on. */
  private towerEnds(n: Node3D, parent: THREE.Object3D, o: StageObject) {
    const steel = this.mat(0x2a2a30, "metal");
    const S = Math.min(o.w, o.d);
    this.box(n, parent, S * 2.4, 0.04, S * 2.4, steel, 0, -o.h / 2 + 0.02, 0);
    this.box(n, parent, S * 1.15, 0.06, S * 1.15, steel, 0, o.h / 2 - 0.03, 0);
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
    // fog: false – the haze never veils the picture
    const m = new THREE.MeshBasicMaterial({ map: tex, color: 0x9a9a9a, toneMapped: false, fog: false });
    n.disposables.push(tex, m);
    n.led = { canvas, ctx, tex, cols, rows, img: ctx.createImageData(cols, rows) };
    return m;
  }

  /** LED face plus dark extruded backing from a 2D outline (meters, y up, centered on the group). */
  private ledShape(n: Node3D, parent: THREE.Object3D, shape: THREE.Shape, w: number, h: number, d: number, yOff: number) {
    const back = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 48 }).translate(0, yOff, -d / 2);
    const face = new THREE.ShapeGeometry(shape, 48).translate(0, yOff, d / 2 + 0.02);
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
        if (o.type === "riser" || h < 0.25) {
          this.box(n, group, w, h, d, body);
          break;
        }
        // A stage deck on a closed black skirt down to the floor (molton), like a real rental
        // stage: nothing floats, and one box per side costs almost nothing to draw.
        const deckH = Math.min(0.16, Math.max(0.08, h * 0.18));
        this.box(n, group, w, deckH, d, body, 0, h / 2 - deckH / 2, 0);
        // the top plate sits slightly proud of the body: coplanar faces z-fight (flicker)
        this.box(n, group, w + 0.02, 0.04, d + 0.02, this.mat(scaleColor(col, 1.6)), 0, h / 2 - 0.01, 0);
        const skirt = this.mat(0x121216, "dark");
        const sh = h - deckH;
        const sy = -deckH / 2;
        const t = 0.02;
        for (const sz of [-1, 1]) this.box(n, group, w - 0.02, sh, t, skirt, 0, sy, sz * (d / 2 - t / 2 - 0.01));
        for (const sx of [-1, 1]) this.box(n, group, t, sh, d - 0.02, skirt, sx * (w / 2 - t / 2 - 0.01), sy, 0);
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
        if (o.type === "truss-tower") this.towerEnds(n, group, o);
        else this.hoists(n, group, o);
        break;
      case "roof":
        this.roof(n, group, o);
        break;
      case "stairs":
        this.stairs(n, group, o, body);
        break;
      case "barrier":
        this.barrier(n, group, o);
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
        plane.position.z = d / 2 + 0.02;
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
        const c = cutout(`tower${o.color}`, towerSvg(hex(col), hex(scaleColor(col, 0.55))), w, h);
        c.position.y = -h / 2;
        group.add(c);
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
        const c = cutout(`tree${o.color}`, treeSvg(hex(col), hex(scaleColor(col, 1.2))), w, h);
        c.position.y = -h / 2;
        group.add(c);
        break;
      }
      case "person-singer":
      case "person-guitar":
      case "person-bass":
      case "person-drums":
      case "person-keys":
      case "person-dj":
      case "person-dancer": {
        // the 2D figure as a flat cut-out that turns to the camera
        const k = Math.min(w / VB_W, h / VB_H);
        const c = cutout(o.type, personSvg(o.type), VB_W * k, VB_H * k);
        c.position.y = -h / 2;
        group.add(c);
        break;
      }
      case "mic": {
        const c = cutout("mic", MIC_SVG, h / 4, h);
        c.position.y = -h / 2;
        group.add(c);
        break;
      }
      case "drum-kit": {
        const kh = Math.min(h, (w * 120) / 200);
        const c = cutout(`drums${o.color}`, drumKitSvg(o.color), (kh * 200) / 120, kh);
        c.position.y = -h / 2;
        group.add(c);
        break;
      }
      case "guitar-amp":
      case "bass-amp": {
        this.box(n, group, w, h, d, body);
        const bass = o.type === "bass-amp";
        const head = h * (bass ? 0.22 : 0.26);
        this.box(n, group, w * 0.96, head * 0.8, 0.01, this.mat(bass ? 0x27272a : 0x3f3f46), 0, h / 2 - head / 2, d / 2 + 0.006);
        const grille = this.mat(bass ? 0x111113 : 0x2b2620, "dark");
        this.box(n, group, w * 0.92, h - head - 0.04, 0.01, grille, 0, -head / 2, d / 2 + 0.006);
        break;
      }
      case "keyboard": {
        const metal2 = this.mat(0x52525b, "metal");
        for (const s2 of [-1, 1]) {
          const leg = this.box(n, group, 0.03, h * 1.05, 0.03, metal2, 0, -0.08, 0);
          leg.rotation.z = s2 * 0.6;
        }
        this.box(n, group, w, h * 0.1, d, body, 0, h / 2 - h * 0.05, 0);
        this.box(n, group, w * 0.94, 0.02, d * 0.45, this.mat(0xf4f4f5), 0, h / 2 + 0.005, d * 0.2);
        break;
      }
      case "monitor-wedge": {
        const wedge = this.box(n, group, w, h, d, body);
        wedge.rotation.x = -0.5;
        this.box(n, wedge, w * 0.8, h * 0.7, 0.01, dark, 0, 0, d / 2 + 0.006);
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
          this.box(n, group, w * 0.9, h * 0.86, 0.02, this.mat(0x101014, "dark"), 0, 0, d / 2 + 0.015);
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
        if (o.z < 2.4) {
          // floor laser: a flat housing on four feet, the aperture window on its top front edge
          this.box(n, group, w, h * 0.55, d, body, 0, -h / 2 + 0.04 + h * 0.275, 0);
          for (const fx of [-1, 1]) for (const fz of [-1, 1]) this.box(n, group, 0.04, 0.04, 0.04, metal, fx * (w / 2 - 0.05), -h / 2 + 0.02, fz * (d / 2 - 0.05));
          this.box(n, group, w * 0.6, 0.02, d * 0.25, this.mat(0x0a0a0c, "dark"), 0, -h / 2 + 0.04 + h * 0.55 + 0.01, d * 0.3);
          n.pivotY = -h / 2 + 0.04 + h * 0.55;
          const head = new THREE.Group();
          const lens = new THREE.MeshBasicMaterial({ color: 0x222222, toneMapped: false });
          n.lensMat = lens;
          n.disposables.push(lens);
          const ld = this.cyl(n, head, w * 0.08, w * 0.08, 0.01, lens, 10);
          ld.position.y = -0.02;
          n.lensLen = 0.03;
          head.position.y = n.pivotY;
          group.add(head);
          n.head = head;
          break;
        }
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
        // low fixtures stand on the deck the right way up (base down, head on top); everything
        // higher hangs from a truss (base up). The head aims in world space either way.
        const up = o.z < 2.4 ? -1 : 1;
        if (kind === "moving" || kind === "wash") {
          this.box(n, group, w, h * 0.24, d, body, 0, up * (h / 2 - h * 0.12), 0);
          n.pivotY = -up * h * 0.12;
          const r = Math.min(w, h) * 0.42;
          for (const sx of [-1, 1]) this.box(n, group, 0.04, h * 0.42, d * 0.3, headMat, sx * (r + 0.03), up * h * 0.08, 0);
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
          // hung: clamp on top, yoke down to the head; standing: floor plate, yoke up to the head
          n.pivotY = -up * h * 0.05;
          const mountY = up * (h / 2 - 0.015);
          this.box(n, group, up < 0 ? w * 0.9 : w * 0.3, 0.03, up < 0 ? d * 0.9 : d * 0.3, metal, 0, mountY, 0);
          for (const sx of [-1, 1]) this.box(n, group, 0.025, Math.abs(mountY - n.pivotY), 0.04, metal, sx * w * 0.47, (mountY + n.pivotY) / 2, 0);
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
      case "flame":
      case "waterfall":
      case "streamer":
      case "bubble":
      case "snow":
      case "pyro": {
        if (o.type === "waterfall") {
          // spark bar: thin rail with nozzles facing down
          this.box(n, group, w, h, d, body);
          const k = Math.max(2, Math.round(w / 0.3));
          for (let i = 0; i < k; i++) this.box(n, group, 0.05, 0.05, 0.05, metal, -w / 2 + (w * (i + 0.5)) / k, -h / 2 - 0.02, 0);
        } else if (o.type === "confetti" || o.type === "streamer") {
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
    group.traverse((c) => {
      c.userData.id = o.id;
      // see-through skins (roof canvas) never catch a click meant for the gear under them
      if (c instanceof THREE.Mesh && (c.material as THREE.Material).userData?.noPick) c.raycast = () => {};
    });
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
      if (!(c instanceof THREE.Mesh) || c instanceof THREE.InstancedMesh || moving.has(c) || c.userData.cutout) return;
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
    // a few millimetres of stable per-object offset: touching or overlapping objects (deck rows,
    // LED walls side by side, stacked cases) never share a plane, so their faces cannot z-fight
    const j = jitter(o.id);
    n.group.position.set(o.x + j[0], o.z + o.h / 2 + j[1], o.y + j[2]);
    n.group.rotation.set(0, -o.yaw * DEG, -o.rot * DEG, "YXZ");
    n.group.updateMatrixWorld(true);
  }

  dispose() {
    for (const m of this.matCache.values()) m.dispose();
    this.matCache.clear();
  }
}
