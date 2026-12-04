/** Outlines of curved LED surfaces, shared by the 2D and 3D renderers. Meters, y up, x centered, y from 0 to h. */

/** LED band width of an arch / ring of the given size. */
export function bandOf(w: number, h: number): number {
  return Math.max(0.35, Math.min(1.6, Math.min(w, h) * 0.09));
}

/** Closed outline of an arch band: two legs joined by a half ellipse. */
export function archPoints(w: number, h: number, band = bandOf(w, h), seg = 36): [number, number][] {
  const R = w / 2;
  const yR = Math.min(R, h);
  const L = h - yR;
  const ri = Math.max(0.05, R - band);
  const yi = Math.max(0.05, yR - band);
  const pts: [number, number][] = [[-R, 0]];
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI - (Math.PI * i) / seg;
    pts.push([R * Math.cos(a), L + yR * Math.sin(a)]);
  }
  pts.push([R, 0], [ri, 0]);
  for (let i = 0; i <= seg; i++) {
    const a = (Math.PI * i) / seg;
    pts.push([ri * Math.cos(a), L + yi * Math.sin(a)]);
  }
  pts.push([-ri, 0]);
  return pts;
}
