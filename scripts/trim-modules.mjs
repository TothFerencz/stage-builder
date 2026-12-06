// Runs after `npm install`: deletes parts of node_modules this app never loads, to keep the
// project small. Safe to run again; `npm install` puts everything back before it runs.
import { readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const NM = new URL("../node_modules/", import.meta.url).pathname;
const gone = [
  "pixi.js/dist", // prebuilt browser bundles: the app imports pixi.js/lib through the exports map
  "@img", // sharp's native image library: the app uses no next/image (static export)
  "sharp",
  "@next/safe-image-optimization-darwin-arm64",
  "@next/safe-image-optimization-darwin-x64",
  "@next/safe-image-optimization-linux-x64-gnu",
  "@next/safe-image-optimization-win32-x64-msvc",
  // Next: docs, bundle analyzer and the experimental React builds (no experimental React features used)
  "next/dist/docs",
  "next/dist/bundle-analyzer",
  "next/dist/compiled/react-dom-experimental",
  "next/dist/compiled/react-server-dom-turbopack-experimental",
  "next/dist/compiled/react-server-dom-webpack-experimental",
  "next/dist/compiled/react-experimental",
  // three: only build/three.module.js + core and a few examples/jsm files are imported
  "three/src",
  "three/build/three.cjs",
  "three/build/three.tsl.js",
  "three/build/three.tsl.min.js",
  "three/build/three.webgpu.js",
  "three/build/three.webgpu.min.js",
  "three/build/three.webgpu.nodes.js",
  "three/build/three.webgpu.nodes.min.js",
  "three/examples/fonts",
  "three/examples/models",
  "three/examples/textures",
  // lucide: the prefixed / suffixed type variants (the app uses the plain names)
  "lucide-react/dist/lucide-react.prefixed.d.ts",
  "lucide-react/dist/lucide-react.suffixed.d.ts",
  // TypeScript: language server and translated messages
  "typescript/lib/tsserver.js",
  "typescript/lib/tsserverlibrary.js",
  "typescript/lib/tsserverlibrary.d.ts",
  "typescript/lib/typingsInstaller.js",
  "typescript/lib/_tsserver.js",
  "typescript/lib/_typingsInstaller.js",
  ...["cs", "de", "es", "fr", "it", "ja", "ko", "pl", "pt-br", "ru", "tr", "zh-cn", "zh-tw"].map((l) => `typescript/lib/${l}`),
];
// three/examples/jsm: keep only the folders the app imports from (and their own imports)
const KEEP_JSM = new Set(["controls", "environments", "postprocessing", "shaders", "utils"]);
try {
  for (const d of readdirSync(join(NM, "three/examples/jsm"))) if (!KEEP_JSM.has(d)) gone.push(`three/examples/jsm/${d}`);
} catch {
  /* three not installed */
}
// Next server runtimes for experimental React
try {
  for (const f of readdirSync(join(NM, "next/dist/compiled/next-server"))) if (f.includes("experimental")) gone.push(`next/dist/compiled/next-server/${f}`);
} catch {
  /* next not installed */
}
let freed = 0;
const size = (p) => {
  const s = statSync(p);
  return s.isDirectory() ? readdirSync(p).reduce((n, f) => n + size(join(p, f)), 0) : s.size;
};
for (const rel of gone) {
  const p = join(NM, rel);
  try {
    freed += size(p);
    rmSync(p, { recursive: true, force: true });
  } catch {
    /* already gone */
  }
}
// source maps are only for debugging the libraries themselves
const walk = (dir) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (f.name.endsWith(".map")) {
      freed += statSync(p).size;
      rmSync(p);
    }
  }
};
walk(NM);
console.log(`trim-modules: freed ${(freed / 1048576).toFixed(0)} MB`);
