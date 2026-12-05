import * as THREE from "three";

/**
 * Flat SVG cut-outs for the 3D view: performers, props and decoration are drawn once as an SVG
 * into a small texture and shown on a single quad that always turns to face the camera (around
 * the vertical axis only, so it stays upright). One draw call and two triangles per item, and
 * every copy of the same picture shares one texture.
 */
const MATS = new Map<string, THREE.MeshLambertMaterial>();
const GEOS = new Map<string, THREE.PlaneGeometry>();

/** Pixels per metre of the texture: sharp enough up close, small in memory. */
const PX_PER_M = 160;
const MAX_PX = 512;

function material(key: string, svg: string, w: number, h: number): THREE.MeshLambertMaterial {
  let m = MATS.get(key);
  if (m) return m;
  const k = Math.min(1, MAX_PX / Math.max(w, h) / PX_PER_M);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(8, Math.round(w * PX_PER_M * k));
  canvas.height = Math.max(8, Math.round(h * PX_PER_M * k));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  // the picture loads asynchronously; until then the quad is fully cut away (alpha test)
  const img = new Image();
  img.onload = () => {
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    tex.needsUpdate = true;
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  m = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  MATS.set(key, m);
  return m;
}

const pos = new THREE.Vector3();
const cam = new THREE.Vector3();
const q = new THREE.Quaternion();
const e = new THREE.Euler();

/**
 * A cut-out `w` × `h` m standing on its bottom edge at the origin. `key` names the picture (same
 * key = same texture); `svg` is a complete SVG document whose aspect ratio matches w : h.
 */
export function cutout(key: string, svg: string, w: number, h: number): THREE.Mesh {
  const gk = `${w.toFixed(3)}x${h.toFixed(3)}`;
  let g = GEOS.get(gk);
  if (!g) GEOS.set(gk, (g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0)));
  const mesh = new THREE.Mesh(g, material(key, svg, w, h));
  mesh.userData.cutout = true;
  // turn towards the camera right before drawing (the model-view matrix is computed after this)
  mesh.onBeforeRender = (_r, _s, camera) => {
    mesh.getWorldPosition(pos);
    cam.setFromMatrixPosition(camera.matrixWorld);
    mesh.parent?.getWorldQuaternion(q);
    e.setFromQuaternion(q, "YXZ");
    mesh.rotation.y = Math.atan2(cam.x - pos.x, cam.z - pos.z) - e.y;
    mesh.updateMatrixWorld();
  };
  return mesh;
}

// ---------------------------------------------------------------- pictures

const svgDoc = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}">${body}</svg>`;

/** Drum kit seen from the front (viewBox 200 × 120). */
export function drumKitSvg(shell: string): string {
  return svgDoc(
    200,
    120,
    `<g stroke="#9ca3af" stroke-width="2"><line x1="22" y1="40" x2="22" y2="120"/><line x1="178" y1="22" x2="178" y2="120"/><line x1="150" y1="60" x2="150" y2="120"/></g>
<ellipse cx="22" cy="38" rx="22" ry="4" fill="#c59a2c"/><ellipse cx="178" cy="20" rx="22" ry="4" fill="#c59a2c"/><ellipse cx="150" cy="58" rx="14" ry="3" fill="#c59a2c"/>
<rect x="38" y="62" width="34" height="14" rx="3" fill="${shell}"/><rect x="38" y="60" width="34" height="4" fill="#e7e5e4"/>
<rect x="70" y="36" width="26" height="22" rx="3" fill="${shell}"/><rect x="104" y="36" width="26" height="22" rx="3" fill="${shell}"/>
<rect x="136" y="70" width="34" height="46" rx="3" fill="${shell}"/><rect x="136" y="68" width="34" height="4" fill="#e7e5e4"/>
<circle cx="100" cy="86" r="32" fill="${shell}"/><circle cx="100" cy="86" r="27" fill="#e7e5e4"/><circle cx="100" cy="86" r="8" fill="${shell}" opacity="0.5"/>`,
  );
}

/** Microphone on a boom stand (viewBox 40 × 160). */
export const MIC_SVG = svgDoc(
  40,
  160,
  `<g stroke="#a1a1aa" stroke-width="2.5" stroke-linecap="round"><line x1="20" y1="158" x2="20" y2="40"/><line x1="20" y1="40" x2="34" y2="18"/><line x1="6" y1="158" x2="34" y2="158"/></g><rect x="30" y="4" width="8" height="18" rx="4" fill="#3f3f46"/>`,
);

/** Fairy-tale tower with crenellations, a pointed roof and lit windows (viewBox 100 × 240). */
export function towerSvg(wall: string, roof: string): string {
  const merlons = [12, 32, 52, 72].map((x) => `<rect x="${x}" y="58" width="14" height="14" fill="${wall}"/>`).join("");
  const windows = [100, 140, 180].map((y) => `<rect x="44" y="${y}" width="12" height="20" rx="6" fill="#ffc46b"/>`).join("");
  return svgDoc(100, 240, `<polygon points="50,0 94,62 6,62" fill="${roof}"/>${merlons}<rect x="12" y="70" width="76" height="170" fill="${wall}"/>${windows}`);
}

/** Tree: trunk and a few leafy blobs (viewBox 100 × 140). */
export function treeSvg(leaf: string, light: string): string {
  return svgDoc(
    100,
    140,
    `<rect x="44" y="70" width="12" height="70" fill="#4a3424"/><circle cx="50" cy="48" r="30" fill="${leaf}"/><circle cx="26" cy="62" r="20" fill="${leaf}"/><circle cx="74" cy="60" r="22" fill="${leaf}"/><circle cx="52" cy="26" r="20" fill="${light}"/>`,
  );
}
