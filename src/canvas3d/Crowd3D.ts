import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Where one audience member stands (or sits). Feet at `y`, facing `rot` (0 = towards -z, the stage). */
export interface CrowdSpot {
  x: number;
  y: number;
  z: number;
  rot: number;
  seated?: boolean;
}

const MAX_PEOPLE = 1600;
/** Shirt colours (per person): mostly dark concert wear with some colour. */
const SHIRTS = [0x111114, 0x1a1b20, 0x23262f, 0x1c2a44, 0x3a3a40, 0x5b1d24, 0x2d4a3a, 0x6b5a3a, 0xcfcfd4, 0x7a2e5c, 0x1f3f6b, 0x8a8a90];
const SKIN = [0xe0b394, 0xc68d68, 0x9a6545, 0x6b4430, 0xf0c9a8];
const HAIR = [0x1a1410, 0x3b2616, 0x6b4a2a, 0xb08850, 0x0d0d0d];
const PANTS = [0x1d2a44, 0x16161a, 0x2b2b30, 0x3a3226, 0x253752];

type Part = { g: THREE.BufferGeometry; color: number; shirt?: boolean };

/** Builds one figure from parts; `shirt` parts take the per-person instance colour. */
function figure(parts: Part[]) {
  const geos: THREE.BufferGeometry[] = [];
  for (const p of parts) {
    const g = (p.g.index ? p.g.toNonIndexed() : p.g).clone();
    g.deleteAttribute("uv");
    const n = g.getAttribute("position").count;
    const col = new Float32Array(n * 3);
    const mask = new Float32Array(n);
    const c = new THREE.Color(p.color);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      mask[i] = p.shirt ? 1 : 0;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("mask", new THREE.BufferAttribute(mask, 1));
    geos.push(g);
    p.g.dispose();
  }
  const merged = mergeGeometries(geos)!;
  for (const g of geos) g.dispose();
  return merged;
}

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0, rx = 0, sx = 1, sz = 1) => {
  g.scale(sx, 1, sz);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  return g.translate(x, y, z);
};

type Style = { skin: number; hair: number; pants: number; hairStyle: "short" | "long" | "cap" | "bun"; arms: "down" | "up" | "one"; build: number };

/** Person facing -z (the stage), feet at y = 0, about 1.75 m tall. ~450 vertices. */
function person(s: Style, seated = false): THREE.BufferGeometry {
  const w = s.build; // shoulder width factor
  const P: Part[] = [];
  const skin = s.skin;
  if (seated) {
    for (const sx of [-1, 1]) {
      P.push({ g: at(new THREE.CylinderGeometry(0.075, 0.07, 0.44, 7), sx * 0.1, 0.46, -0.2, 0, Math.PI / 2), color: s.pants });
      P.push({ g: at(new THREE.CylinderGeometry(0.065, 0.055, 0.44, 7), sx * 0.1, 0.22, -0.42), color: s.pants });
      P.push({ g: at(new THREE.BoxGeometry(0.1, 0.06, 0.22), sx * 0.1, 0.03, -0.48), color: 0x141414 });
    }
  } else {
    for (const sx of [-1, 1]) {
      P.push({ g: at(new THREE.CylinderGeometry(0.075, 0.058, 0.84, 7), sx * 0.095, 0.47, 0), color: s.pants });
      P.push({ g: at(new THREE.BoxGeometry(0.105, 0.07, 0.25), sx * 0.095, 0.035, -0.04), color: 0x161616 });
    }
  }
  const base = seated ? 0.48 : 0.88; // hip height
  // hips + torso (flattened front to back), shoulders
  P.push({ g: at(new THREE.CylinderGeometry(0.165, 0.17, 0.16, 10), 0, base + 0.03, 0, 0, 0, 1, 0.7), color: s.pants });
  P.push({ g: at(new THREE.CylinderGeometry(0.19 * w, 0.155, 0.5, 10), 0, base + 0.36, 0, 0, 0, 1, 0.62), color: 0, shirt: true });
  P.push({ g: at(new THREE.SphereGeometry(0.19 * w, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0, base + 0.6, 0, 0, 0, 1, 0.62), color: 0, shirt: true });
  // neck + head
  P.push({ g: at(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 7), 0, base + 0.72, 0), color: skin });
  const headY = base + 0.86;
  const head = new THREE.SphereGeometry(0.1, 12, 9);
  head.scale(0.92, 1.12, 1);
  P.push({ g: head.translate(0, headY, 0), color: skin });
  // hair
  if (s.hairStyle === "cap") {
    P.push({ g: at(new THREE.SphereGeometry(0.106, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.48), 0, headY + 0.02, 0), color: 0x202530 });
    P.push({ g: at(new THREE.BoxGeometry(0.16, 0.015, 0.11), 0, headY + 0.03, -0.12), color: 0x202530 });
  } else {
    P.push({ g: at(new THREE.SphereGeometry(0.107, 12, 7, 0, Math.PI * 2, 0, Math.PI * 0.58), 0, headY + 0.015, 0.008), color: s.hair });
    if (s.hairStyle === "long") P.push({ g: at(new THREE.BoxGeometry(0.19, 0.3, 0.07), 0, headY - 0.13, 0.07), color: s.hair });
    if (s.hairStyle === "bun") P.push({ g: at(new THREE.SphereGeometry(0.055, 8, 6), 0, headY + 0.1, 0.07), color: s.hair });
  }
  // arms: sleeve (shirt) + forearm (skin) + hand
  const shoulderY = base + 0.56;
  const sx0 = 0.215 * w;
  // a limb segment hanging from the shoulder pivot (offset along the arm, then swung by `a`)
  const limb = (g: THREE.BufferGeometry, along: number, fwd: number, a: number, side: number) =>
    g.translate(0, along, fwd).rotateZ(a).translate(side * sx0, shoulderY, 0);
  for (const side of [-1, 1]) {
    const up = s.arms === "up" || (s.arms === "one" && side === 1);
    // raised: up and a little out to the side; down: hanging with a slight bend forward
    const a = up ? side * -0.32 : side * 0.07;
    const d = up ? 1 : -1;
    P.push({ g: limb(new THREE.CylinderGeometry(0.055, 0.05, 0.3, 7), d * 0.15, 0, a, side), color: 0, shirt: true });
    P.push({ g: limb(new THREE.CylinderGeometry(0.045, 0.04, 0.28, 7), d * 0.43, up ? 0 : -0.03, a, side), color: skin });
    P.push({ g: limb(new THREE.SphereGeometry(0.047, 7, 5), d * 0.6, up ? 0 : -0.04, a, side), color: skin });
  }
  return figure(P);
}

/** Standing variants: different hair, skin, trousers and poses so the crowd does not look cloned. */
const STANDING: Style[] = [
  { skin: SKIN[0], hair: HAIR[1], pants: PANTS[0], hairStyle: "short", arms: "down", build: 1.05 },
  { skin: SKIN[1], hair: HAIR[0], pants: PANTS[1], hairStyle: "long", arms: "down", build: 0.92 },
  { skin: SKIN[3], hair: HAIR[4], pants: PANTS[2], hairStyle: "cap", arms: "down", build: 1.08 },
  { skin: SKIN[4], hair: HAIR[3], pants: PANTS[4], hairStyle: "bun", arms: "one", build: 0.9 },
  { skin: SKIN[2], hair: HAIR[0], pants: PANTS[3], hairStyle: "short", arms: "up", build: 1.0 },
  { skin: SKIN[0], hair: HAIR[2], pants: PANTS[1], hairStyle: "long", arms: "up", build: 0.9 },
];
const SEATED: Style = { skin: SKIN[1], hair: HAIR[1], pants: PANTS[1], hairStyle: "short", arms: "down", build: 1 };

/** Vertex colours per body part; the shirt parts take the instance colour. */
function crowdMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0, vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float mask;")
      .replace(
        "#include <color_vertex>",
        `#include <color_vertex>
#if defined( USE_COLOR ) && defined( USE_INSTANCING_COLOR )
  vColor.xyz = mix( color.xyz, instanceColor.xyz, mask );
#endif`,
      );
  };
  m.customProgramCacheKey = () => "crowd-mask";
  return m;
}

interface Person {
  mesh: number;
  slot: number;
  seated: boolean;
  x: number;
  y: number;
  z: number;
  rot: number;
  scale: number;
  phase: number;
}

/**
 * Instanced audience: a few body variants (one draw call each). When crowd motion is on they
 * bob on the beat; otherwise the matrices are only rewritten when the camera moves
 * (to hide people it stands in).
 */
export class Crowd3D {
  group = new THREE.Group();
  /** STANDING variants, then the seated mesh last. */
  private meshes: THREE.InstancedMesh[] = [];
  private mat = crowdMaterial();
  private people: Person[] = [];
  private energy = 0;
  private lastEye = new THREE.Vector3(Infinity, 0, 0);
  private dirty = true;
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private pos = new THREE.Vector3();
  private scl = new THREE.Vector3();
  private yAxis = new THREE.Vector3(0, 1, 0);

  constructor() {
    const make = (g: THREE.BufferGeometry, cap: number) => {
      const m = new THREE.InstancedMesh(g, this.mat, cap);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      m.count = 0;
      m.frustumCulled = false;
      this.group.add(m);
      this.meshes.push(m);
    };
    for (const s of STANDING) make(person(s), MAX_PEOPLE);
    make(person(SEATED, true), MAX_PEOPLE);
  }

  /** Places the audience; over budget the crowd is thinned evenly so the whole field stays covered. */
  layout(all: CrowdSpot[], max = MAX_PEOPLE) {
    const cap = Math.min(max, MAX_PEOPLE);
    const k = all.length > cap ? cap / all.length : 1;
    const spots = k < 1 ? all.filter((_, i) => Math.floor(i * k) !== Math.floor((i - 1) * k)) : all;
    let seed = 7;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const c = new THREE.Color();
    const counts = this.meshes.map(() => 0);
    const seatedMesh = this.meshes.length - 1;
    this.people = [];
    for (const s of spots.slice(0, cap)) {
      const seated = !!s.seated;
      // raised arms are rarer than arms down
      const r = rnd();
      const v = seated ? seatedMesh : r < 0.62 ? Math.floor(rnd() * 3) : r < 0.82 ? 3 : r < 0.93 ? 4 : 5;
      const slot = counts[v]++;
      this.meshes[v].setColorAt(slot, c.setHex(SHIRTS[Math.floor(rnd() * SHIRTS.length)]));
      this.people.push({ mesh: v, slot, seated, x: s.x, y: s.y, z: s.z, rot: s.rot + (rnd() - 0.5) * 0.5, scale: 0.9 + rnd() * 0.18, phase: rnd() });
    }
    this.meshes.forEach((m, i) => {
      m.count = counts[i];
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    });
    this.dirty = true;
    this.update(0, false);
  }

  /** `beat`: effect beat position; `motion`: bob on the beat (only while the show is busy). */
  update(beat: number, motion: boolean, eye?: THREE.Vector3) {
    this.energy += ((motion ? 1 : 0) - this.energy) * 0.08;
    const e = this.energy < 0.002 ? 0 : this.energy;
    // still crowd: nothing to do unless the camera moved noticeably
    if (e === 0 && !this.dirty && (!eye || eye.distanceToSquared(this.lastEye) < 0.25)) return;
    this.dirty = false;
    if (eye) this.lastEye.copy(eye);
    for (const p of this.people) {
      const mesh = this.meshes[p.mesh];
      // nobody stands inside the camera
      if (eye && Math.abs(eye.x - p.x) < 1.6 && Math.abs(eye.z - p.z) < 1.6 && eye.y < p.y + 2.3) {
        mesh.setMatrixAt(p.slot, this.m4.makeScale(0, 0, 0));
        continue;
      }
      const hop = p.seated ? 0 : e * 0.07 * Math.abs(Math.sin(Math.PI * (beat + p.phase * 0.35)));
      // a little sway on top of the hop
      const sway = p.seated ? 0 : e * 0.06 * Math.sin(Math.PI * (beat * 0.5 + p.phase));
      this.q.setFromAxisAngle(this.yAxis, p.rot + sway);
      this.pos.set(p.x, p.y + hop, p.z);
      this.scl.setScalar(p.scale);
      mesh.setMatrixAt(p.slot, this.m4.compose(this.pos, this.q, this.scl));
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const m of this.meshes) {
      m.geometry.dispose();
      m.dispose();
    }
    this.mat.dispose();
  }
}
