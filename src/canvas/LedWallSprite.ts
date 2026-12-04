import { CanvasSource, Sprite, Texture } from "pixi.js";
import { hexToNum, ledCell, scaleColor } from "@/lib/fx";
import { CM } from "@/lib/geometry";
import type { LedProps, StageObject, View2D } from "@/lib/types";

const CELL = 0.25; // m
const GAP = 1.6; // cm between cells

/**
 * LED wall content as a tiny canvas texture (one pixel per cell), scaled up with
 * nearest filtering. Replaces redrawing hundreds of Graphics rectangles every frame,
 * which allocated fresh vertex buffers each time and was the main memory hog.
 */
export class LedWallSprite {
  readonly sprite: Sprite;
  private canvas = document.createElement("canvas");
  private ctx: CanvasRenderingContext2D;
  private img: ImageData | null = null;
  private source: CanvasSource;
  private cols = 0;
  private rows = 0;

  constructor() {
    this.canvas.width = this.canvas.height = 1;
    this.ctx = this.canvas.getContext("2d")!;
    this.source = new CanvasSource({ resource: this.canvas, scaleMode: "nearest" });
    this.sprite = new Sprite(new Texture({ source: this.source }));
    this.sprite.anchor.set(0.5);
  }

  update(o: StageObject, led: LedProps, view: View2D, t: number, audioLevel: number, k: number, beatFrac = 0) {
    const top = view === "top";
    // in top view only the front edge of the wall is visible: a single strip
    const cols = top ? 1 : Math.max(1, Math.round(o.w / CELL));
    const rows = top ? 1 : Math.max(1, Math.round(o.h / CELL));
    if (cols !== this.cols || rows !== this.rows) this.resize(cols, rows);
    const base = hexToNum(led.color);
    const data = this.img!.data;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const col = scaleColor(ledCell(led.mode, base, c, r, cols, rows, t, top ? 0 : audioLevel, beatFrac), k);
        const i = (r * cols + c) * 4;
        data[i] = (col >> 16) & 255;
        data[i + 1] = (col >> 8) & 255;
        data[i + 2] = col & 255;
        data[i + 3] = 255;
      }
    }
    this.ctx.putImageData(this.img!, 0, 0);
    this.source.update();

    // scale from the known cell grid: the texture frame may lag behind a resize, so never derive it from `width`
    const w = o.w * CM;
    if (top) {
      // seen from above the wall is its footprint: a thin strip lit along the front face
      const d = Math.max(4, o.d * CM);
      this.sprite.scale.set(w / cols, d / rows);
      this.sprite.position.set(0, 0);
    } else {
      this.sprite.scale.set((w - GAP) / cols, (o.h * CM - GAP) / rows);
      this.sprite.position.set(0, 0);
    }
  }

  private resize(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.canvas.width = cols;
    this.canvas.height = rows;
    this.img = this.ctx.createImageData(cols, rows);
    this.source.resize(cols, rows, 1);
    // fresh texture so its frame matches the new canvas size
    const old = this.sprite.texture;
    this.sprite.texture = new Texture({ source: this.source });
    old.destroy(false);
  }

  destroy() {
    this.sprite.destroy({ texture: true, textureSource: true });
  }
}
