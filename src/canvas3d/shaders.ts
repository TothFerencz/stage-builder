import * as THREE from "three";

/** Volumetric beam cone: brighter at grazing angles and towards the source. */
export const beamVert = /* glsl */ `
varying float vY;
varying vec3 vN;
varying vec3 vV;
void main() {
  vY = -position.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = normalize(-mv.xyz);
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;
export const beamFrag = /* glsl */ `
uniform vec3 color;
uniform float opacity;
varying float vY;
varying vec3 vN;
varying vec3 vV;
void main() {
  float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);
  float fade = pow(clamp(1.0 - vY, 0.0, 1.0), 1.6);
  float a = opacity * edge * fade;
  gl_FragColor = vec4(color * a, 1.0);
}`;

/** Point-sprite particles with per-point size, alpha and color. */
export const ptVert = /* glsl */ `
attribute float size;
attribute float alpha;
attribute vec3 pcolor;
uniform float scale;
varying vec3 vC;
varying float vA;
void main() {
  vC = pcolor;
  vA = alpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(1.5, size * scale / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
export const ptFragNormal = /* glsl */ `
varying vec3 vC;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * vA;
  gl_FragColor = vec4(vC, a);
}`;
export const ptFragAdd = /* glsl */ `
varying vec3 vC;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d) * vA;
  gl_FragColor = vec4(vC * a, 1.0);
}`;

/** Soft radial glow used for lens flares. */
export function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.2, "rgba(255,255,255,0.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
