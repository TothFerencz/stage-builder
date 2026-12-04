/**
 * Release switches. Flip to true to ship a feature; the code stays in place either way.
 */
export const FEATURES = {
  /** 3D viewpoints (stage / crowd / FOH) and the playable FOH lighting console. */
  viewpoints: false,
  /** First-person walk mode (WASD) in the 3D view. */
  walk: true,
} as const;
