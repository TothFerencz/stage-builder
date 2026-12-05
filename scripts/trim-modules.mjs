// Runs after `npm install`: deletes parts of node_modules this app never loads, to keep the
// project small. Safe to run again; `npm install` puts everything back before it runs.
import { readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

const NM = new URL("../node_modules/", import.meta.url).pathname;
const gone = [
  "pixi.js/dist", // prebuilt browser bundles: the app imports pixi.js/lib through the exports map
  "@img", // sharp's native image library: the app uses no next/image (static export)
  "sharp",
];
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
