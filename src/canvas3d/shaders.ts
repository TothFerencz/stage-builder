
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
attribute float seed;
attribute vec3 pcolor;
uniform float scale;
varying vec3 vC;
varying float vA;
varying float vS;
void main() {
  vC = pcolor;
  vA = alpha;
  vS = seed;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(1.5, size * scale / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
export const ptFragNormal = /* glsl */ `
uniform float time;
varying vec3 vC;
varying float vA;
varying float vS;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y);
}
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  if (vS > 0.0) {
    // smoke puff: slowly turning, billowing noise inside a soft round edge
    float r = vS * 6.283 + time * 0.15 * (fract(vS * 7.0) - 0.5);
    vec2 q = mat2(cos(r), -sin(r), sin(r), cos(r)) * c * 3.2 + vS * 17.0;
    float f = 0.55 * n(q) + 0.3 * n(q * 2.1 + time * 0.08) + 0.15 * n(q * 4.3);
    a = smoothstep(0.5, 0.15, d) * smoothstep(0.25, 0.75, f + 0.35 * (0.5 - d));
  }
  gl_FragColor = vec4(vC * (vS > 0.0 ? 0.85 + 0.3 * a : 1.0), a * vA);
}`;
export const ptFragAdd = /* glsl */ `
varying vec3 vC;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d) * vA;
  gl_FragColor = vec4(vC * a, 1.0);
}`;

