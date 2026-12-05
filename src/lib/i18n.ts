/**
 * UI text is English only. `t()` / `tr()` stay as the single place strings pass through (they
 * fill `{name}` placeholders), so a translation can be added back later without touching callers.
 */
export function tr(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s;
  let out = s;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

/** Hook form of tr (kept so components read the same as before). */
export function useT() {
  return tr;
}
