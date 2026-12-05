"use client";

/**
 * One shared animation frame loop for the live UI (meters, progress bars, live tiles).
 * Every panel used to run its own requestAnimationFrame at full display rate; here they share
 * one loop, each callback runs at its own (lower) rate, and the loop stops when nobody listens.
 */
interface Sub {
  fn: (now: number) => void;
  every: number;
  last: number;
}

const subs = new Set<Sub>();
let raf = 0;

function loop(now: number) {
  raf = 0;
  for (const s of subs) {
    // small slack so a 60 Hz display lands on every 2nd frame for 30 fps
    if (now - s.last < s.every - 4) continue;
    s.last = now;
    try {
      s.fn(now);
    } catch {
      /* a broken meter must not stop the others */
    }
  }
  if (subs.size) raf = requestAnimationFrame(loop);
}

/** Calls fn about `fps` times a second until the returned function is called. */
export function onFrame(fn: (now: number) => void, fps = 30): () => void {
  const sub: Sub = { fn, every: 1000 / fps, last: 0 };
  subs.add(sub);
  if (!raf && typeof window !== "undefined") raf = requestAnimationFrame(loop);
  return () => {
    subs.delete(sub);
    if (!subs.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}
