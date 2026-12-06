// Keeps the project folder under 450 MB: prints its size and, when it is over, deletes the
// build caches (.next, out) that are rebuilt anyway. Runs before `dev` and after `build`.
import { readdirSync, rmSync, lstatSync } from "node:fs";
import { join } from "node:path";

const LIMIT = 450 * 1048576;
const ROOT = new URL("..", import.meta.url).pathname;
const size = (p) => {
  const s = lstatSync(p);
  if (!s.isDirectory()) return s.size;
  return readdirSync(p).reduce((n, f) => n + size(join(p, f)), 0);
};
let total = size(ROOT);
// On CI / Vercel the build output in .next must survive: never delete it there.
if (total > LIMIT && !process.env.VERCEL && !process.env.CI) {
  for (const d of [".next", "out"]) rmSync(join(ROOT, d), { recursive: true, force: true });
  total = size(ROOT);
}
const mb = (total / 1048576).toFixed(0);
console.log(total > LIMIT ? `size-guard: ${mb} MB — still over 450 MB, run \`npm install\` again to re-trim node_modules` : `size-guard: ${mb} MB (limit 450 MB)`);
