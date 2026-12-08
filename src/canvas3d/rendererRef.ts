import type { Spawn, WalkKey } from "@/canvas3d/WalkControls";
import type { ItemType } from "@/lib/types";

/** Lets the React UI control the active view (2D or 3D). */
export interface ViewRenderer {
  dropItem(type: ItemType, clientX: number, clientY: number): void;
  addAtCenter(type: ItemType): void;
  /** Floor point (m, top-view x / depth) under a screen point; the view center when omitted. */
  floorPoint(clientX?: number, clientY?: number): { x: number; y: number };
  fitAll(): void;
  /** Light fixture nearest to a screen point (within reach), for preset drops. */
  pickLight(clientX: number, clientY: number): string | null;
  /** 3D walk mode only: teleport the walker. */
  spawn?(where: Spawn): void;
  /** 3D walk mode only: on-screen movement pad. */
  walkKey?(k: WalkKey, down: boolean): void;
}

export const rendererRef: { current: ViewRenderer | null } = { current: null };
