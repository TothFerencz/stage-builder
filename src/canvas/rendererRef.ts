import type { ItemType } from "@/lib/types";

/** Lets the React UI control the active view (2D or 3D). */
export interface ViewRenderer {
  dropItem(type: ItemType, clientX: number, clientY: number): void;
  addAtCenter(type: ItemType): void;
  fitAll(): void;
}

export const rendererRef: { current: ViewRenderer | null } = { current: null };
