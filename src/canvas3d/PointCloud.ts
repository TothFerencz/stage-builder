import * as THREE from "three";
import { ptFragAdd, ptFragNormal, ptVert } from "./shaders";

export const MAX_PARTICLES = 6000;

/** Dynamic point buffer, refilled every frame (no reallocation). */
export class PointCloud {
  geo = new THREE.BufferGeometry();
  pos = new Float32Array(MAX_PARTICLES * 3);
  col = new Float32Array(MAX_PARTICLES * 3);
  alpha = new Float32Array(MAX_PARTICLES);
  size = new Float32Array(MAX_PARTICLES);
  /** 0: plain soft dot; otherwise the seed of a billowing smoke puff. */
  seed = new Float32Array(MAX_PARTICLES);
  mat: THREE.ShaderMaterial;
  points: THREE.Points;
  n = 0;
  constructor(additive: boolean) {
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("pcolor", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("alpha", new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("size", new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("seed", new THREE.BufferAttribute(this.seed, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 500 }, time: { value: 0 } },
      vertexShader: ptVert,
      fragmentShader: additive ? ptFragAdd : ptFragNormal,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
  }
  push(x: number, y: number, z: number, color: number, alpha: number, size: number, seed = 0) {
    if (this.n >= MAX_PARTICLES) return;
    const i = this.n++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.col[i * 3] = ((color >> 16) & 255) / 255;
    this.col[i * 3 + 1] = ((color >> 8) & 255) / 255;
    this.col[i * 3 + 2] = (color & 255) / 255;
    this.alpha[i] = alpha;
    this.size[i] = size;
    this.seed[i] = seed;
  }
  commit() {
    this.geo.setDrawRange(0, this.n);
    for (const k of ["position", "pcolor", "alpha", "size", "seed"]) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
  }
}
