/** Has the first-run tour been finished (kept apart so the tour itself loads only when opened). */
export const DONE_KEY = "stage-builder:tutorial-done";

export function tutorialSeen(): boolean {
  try {
    return localStorage.getItem(DONE_KEY) === "1";
  } catch {
    return true;
  }
}
