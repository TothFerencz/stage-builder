import * as THREE from "three";
import { CABLE_KINDS, cableLength, cableRoute, KIND_INFO } from "@/lib/cabling";
import { supportTop } from "@/lib/placement";
import type { Cable, CableKind, StageObject } from "@/lib/types";

const RADIUS = 0.028;

/** Cable runs of the plan drawn as thin tubes: along the truss, or down and across the floor. */
export class Cables3D {
  group = new THREE.Group();
  private mats = new Map<CableKind, THREE.Material>();
  /** Hover look: lit so the bloom picks it up. */
  private hot = new Map<CableKind, THREE.Material>();
  /** Fat invisible tubes for picking (the real cables are too thin to hit). */
  private hits: THREE.Mesh[] = [];
  private hitMat = new THREE.MeshBasicMaterial({ visible: false });
  private hovered: THREE.Mesh | null = null;
  private geos: THREE.BufferGeometry[] = [];
  private lastObjects: StageObject[] | null = null;
  private lastCables: Cable[] | null = null;

  constructor() {
    for (const k of CABLE_KINDS) {
      // matte rubber tinted by kind: no glow until hovered
      const c = new THREE.Color(k.color);
      this.mats.set(k.id, new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.38), roughness: 0.9, metalness: 0 }));
      this.hot.set(k.id, new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6), toneMapped: false }));
    }
  }

  update(visible: boolean, objects: StageObject[], cables: Cable[]) {
    this.group.visible = visible;
    if (!visible || (objects === this.lastObjects && cables === this.lastCables)) return;
    this.lastObjects = objects;
    this.lastCables = cables;
    this.clear();
    const byId = new Map(objects.map((o) => [o.id, o]));
    for (const c of cables) {
      const a = byId.get(c.from);
      const b = byId.get(c.to);
      if (!a || !b) continue;
      const k = CABLE_KINDS.findIndex((x) => x.id === c.kind);
      // kinds run side by side so they do not overlap
      const off = (k - 2) * 0.05;
      const route = cableRoute(a, b);
      const pts: THREE.Vector3[] =
        route.length === 2
          ? route.map(([x, y, z]) => new THREE.Vector3(x + off, z, y + off))
          : this.floorRun(a, b, off, k, objects);
      if (route.length === 2) {
        // hanging run between two fixtures: add a little sag
        const mid = pts[0].clone().lerp(pts[1], 0.5);
        mid.y -= Math.min(0.4, pts[0].distanceTo(pts[1]) * 0.06);
        pts.splice(1, 0, mid);
      }
      const clean = pts.filter((p, i) => i === 0 || p.distanceToSquared(pts[i - 1]) > 1e-4);
      if (clean.length < 2) continue;
      const curve = new THREE.CatmullRomCurve3(clean, false, "catmullrom", 0.05);
      const len = curve.getLength();
      const g = new THREE.TubeGeometry(curve, Math.max(8, Math.min(400, Math.round(len * 6))), RADIUS, 5, false);
      const hg = new THREE.TubeGeometry(curve, Math.max(4, Math.min(80, Math.round(len))), 0.14, 4, false);
      this.geos.push(g, hg);
      const mesh = new THREE.Mesh(g, this.mats.get(c.kind)!);
      const L = cableLength(c, byId);
      mesh.userData = { kind: c.kind, label: `${KIND_INFO[c.kind].label}: ${a.name} → ${b.name} · ${L.length} m` };
      const hit = new THREE.Mesh(hg, this.hitMat);
      hit.userData.cable = mesh;
      this.hits.push(hit);
      this.group.add(mesh, hit);
    }
  }

  /** Down from A, across whatever deck / floor lies under the path (L-shaped), up to B. */
  private floorRun(a: StageObject, b: StageObject, off: number, k: number, objects: StageObject[]): THREE.Vector3[] {
    const ignore = new Set([a.id, b.id]);
    const lift = RADIUS + 0.01 + k * 0.012;
    const ground = (x: number, y: number) => supportTop(x, y, objects, ignore) + lift;
    const pts: THREE.Vector3[] = [];
    const ax = a.x + off;
    const ay = a.y + off;
    const bx = b.x + off;
    const by = b.y + off;
    pts.push(new THREE.Vector3(ax, a.z + a.h * 0.5, ay));
    // sample the two legs so the cable steps up and down deck edges
    const leg = (x0: number, y0: number, x1: number, y1: number) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.4));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        const h = ground(x, y);
        const prev = pts[pts.length - 1];
        // vertical step at a deck edge instead of a slope through it
        if (prev && Math.abs(prev.y - h) > 0.05 && i > 0) pts.push(new THREE.Vector3(x, Math.max(prev.y, h), y));
        pts.push(new THREE.Vector3(x, h, y));
      }
    };
    leg(ax, ay, bx, ay);
    leg(bx, ay, bx, by);
    pts.push(new THREE.Vector3(bx, b.z + b.h * 0.5, by));
    return pts;
  }

  /** Highlights the cable under the ray; returns its label (or null). */
  hover(ray: THREE.Raycaster | null): string | null {
    let mesh: THREE.Mesh | null = null;
    if (ray && this.group.visible) {
      const hit = ray.intersectObjects(this.hits, false)[0];
      mesh = (hit?.object.userData.cable as THREE.Mesh | undefined) ?? null;
    }
    if (mesh !== this.hovered) {
      if (this.hovered) this.hovered.material = this.mats.get(this.hovered.userData.kind)!;
      if (mesh) mesh.material = this.hot.get(mesh.userData.kind)!;
      this.hovered = mesh;
    }
    return mesh ? (mesh.userData.label as string) : null;
  }

  private clear() {
    for (const g of this.geos) g.dispose();
    this.geos = [];
    this.hits = [];
    this.hovered = null;
    this.group.clear();
  }

  dispose() {
    this.clear();
    for (const m of this.mats.values()) m.dispose();
    for (const m of this.hot.values()) m.dispose();
    this.hitMat.dispose();
  }
}
