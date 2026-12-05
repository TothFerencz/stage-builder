import * as THREE from "three";

/** Extents of the rig (m, three.js axes: x sideways, z towards the audience). */
export interface RigBounds {
  cx: number;
  x0: number;
  x1: number;
  /** Audience-side edge of the gear. */
  front: number;
  back: number;
  top: number;
}

/** Where the orbit camera may go. */
export interface CamLimits {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Ceiling (m). */
  y1: number;
  /** Optional round area. */
  circle?: { x: number; z: number; r: number };
  /** Lowest camera height at a floor point. */
  floor?: (x: number, z: number) => number;
}

export interface EnvResult {
  fog: number;
  clear: number;
  /** FOH position (y = floor height there), used by the walk spawn points. */
  foh: { x: number; y: number; z: number };
  limits: CamLimits;
}

/** Background / fog tone: near black, so the stage and the beams carry the picture. */
export const ENV_CLEAR = 0x07080b;

/**
 * The space around the rig: only a neutral floor with a metric grid. No venue, no scenery,
 * no audience, so the GPU only draws the stage itself. Rebuilt when the rig size changes.
 */
export class Environment {
  readonly group = new THREE.Group();
  /** Rig size the floor was built for. */
  key = "";
  private trash: { dispose(): void }[] = [];

  private keep<T extends { dispose(): void }>(x: T): T {
    this.trash.push(x);
    return x;
  }

  clear() {
    this.group.clear();
    for (const t of this.trash) t.dispose();
    this.trash = [];
  }

  build(b: RigBounds): EnvResult {
    this.clear();
    // only as much floor as the stage needs: the rig plus a strip around it, then darkness
    const fw = Math.max(24, b.x1 - b.x0 + 24);
    const fd = Math.max(24, b.front - b.back + 30);
    const fz = (b.front + b.back) / 2 + 6;
    const floor = new THREE.Mesh(
      this.keep(new THREE.PlaneGeometry(fw, fd)),
      this.keep(new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.75, metalness: 0.1 })),
    );
    floor.position.set(b.cx, 0, fz);
    floor.rotation.x = -Math.PI / 2;
    floor.name = "floor";
    floor.matrixAutoUpdate = false;
    floor.updateMatrix();
    this.group.add(floor);

    const gs = Math.ceil(Math.max(fw, fd) / 2) * 2;
    const grid = new THREE.GridHelper(gs, gs, 0x2c2e34, 0x1f2126);
    grid.position.set(b.cx, 0.01, fz);
    const gm = grid.material as THREE.Material;
    gm.transparent = true;
    gm.opacity = 0.5;
    this.keep(grid.geometry);
    this.keep(gm);
    this.group.add(grid);

    return {
      fog: ENV_CLEAR,
      clear: ENV_CLEAR,
      foh: { x: b.cx, y: 0, z: b.front + 18 },
      // the camera stays around the stage: in front, a little to the sides, never far away
      limits: { x0: b.cx - fw / 2 - 6, x1: b.cx + fw / 2 + 6, z0: b.back - 8, z1: b.front + 40, y1: Math.max(18, b.top * 2.2) },
    };
  }

  dispose() {
    this.clear();
  }
}
