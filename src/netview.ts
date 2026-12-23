// Draws the TEC network and its vehicles on a canvas: in LETEC+'s tile, and large in its section.
import { edges, load, positions, type Network } from "./lib/network.ts";
import { page, sharpen } from "./page.ts";

let shared: Promise<Network> | undefined;
/** The network, downloaded once for the whole page. */
export const network = () => shared ??= load(`${page.base}data/network.bin`).catch(error => { shared = undefined; throw error; });

export interface Frame { x: number; y: number; span: number }
interface Look { labels: boolean; dots: number; /** Fill the canvas, even if the ends of the region are cut. */ cover: boolean }

const NAVY = "#1b2745", CRIMSON = "#e0123c", YELLOW = "#fc0";

export class NetView {
  readonly canvas: HTMLCanvasElement;
  readonly net: Network;
  private look: Look;
  private base = document.createElement("canvas");
  private baseKey = "";
  private lines: { bus: Path2D; metro: Path2D };
  private seen: Float32Array;
  /** Centre and width shown, in units of the network. Null: the whole region. */
  frame: Frame | null = null;

  constructor(canvas: HTMLCanvasElement, net: Network, look: Look) {
    this.canvas = canvas;
    this.net = net;
    this.look = look;
    this.seen = new Float32Array(net.start.length * 3);
    this.lines = { bus: new Path2D(), metro: new Path2D() };
    const list = edges(net);
    for (let i = 0; i < list.length; i += 3) {
      const path = list[i + 2] ? this.lines.metro : this.lines.bus;
      path.moveTo(net.x[list[i]], net.y[list[i]]);
      path.lineTo(net.x[list[i + 1]], net.y[list[i + 1]]);
    }
  }

  /** The frame that shows the whole region in a canvas of this shape. */
  whole(w: number, h: number): Frame {
    const { width, height } = this.net, margin = this.look.cover ? 1.02 : 1.07;
    const byWidth = width * margin, byHeight = height * margin * w / h;
    const span = this.look.cover ? Math.min(byWidth, byHeight) : Math.max(byWidth, byHeight);
    // Uncut, the region sits at the top: the clock goes under it, in the corner Wallonia leaves empty.
    return { x: width / 2, y: this.look.cover ? height / 2 : span * h / w / 2 - height * (margin - 1) / 2, span };
  }

  /** Draws the vehicles of that minute and says how many there are. */
  draw(minute: number): number {
    const { ctx, w, h, dpr } = sharpen(this.canvas);
    if (!w || !h) return 0;
    const { x, y, span } = this.frame ?? this.whole(w, h);
    const scale = w / span, left = x - span / 2, top = y - h / scale / 2;
    const zoom = this.whole(w, h).span / span;

    const key = [w, h, x, y, span].join();
    if (key !== this.baseKey) {
      this.baseKey = key;
      this.base.width = this.canvas.width;
      this.base.height = this.canvas.height;
      const b = this.base.getContext("2d")!;
      b.setTransform(dpr * scale, 0, 0, dpr * scale, -left * dpr * scale, -top * dpr * scale);
      b.lineJoin = b.lineCap = "round";
      b.strokeStyle = NAVY;
      b.globalAlpha = Math.min(.55, .4 + zoom * .02);
      b.lineWidth = Math.min(2.2, .7 + zoom * .07) / scale;
      b.stroke(this.lines.bus);
      b.strokeStyle = CRIMSON;
      b.globalAlpha = 1;
      b.lineWidth = Math.min(3.5, 1 + zoom * .16) / scale;
      b.stroke(this.lines.metro);
    }
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.base, 0, 0, w, h);

    const count = positions(this.net, minute, this.seen);
    const radius = this.look.dots * Math.min(2.6, 1 + Math.log2(zoom) * .4);
    for (const metro of [0, 1]) {
      ctx.fillStyle = metro ? CRIMSON : NAVY;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        if (this.seen[i * 3 + 2] !== metro) continue;
        const px = (this.seen[i * 3] - left) * scale, py = (this.seen[i * 3 + 1] - top) * scale;
        if (px < -9 || py < -9 || px > w + 9 || py > h + 9) continue;
        ctx.moveTo(px + radius, py);
        ctx.arc(px, py, radius, 0, 7);
      }
      ctx.fill();
    }

    if (this.look.labels) this.names(ctx, w, (x, y) => [(x - left) * scale, (y - top) * scale]);
    return count;
  }

  /** The names of the cities, above their centre or below it. A name with no room is left out. */
  private names(ctx: CanvasRenderingContext2D, w: number, place: (x: number, y: number) => [number, number]) {
    const size = w < 640 ? 13 : 17, taken: [number, number, number][] = [];
    ctx.font = `750 ${size}px "Anybody Variable", sans-serif`;
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = YELLOW;
    ctx.fillStyle = NAVY;
    for (const [name, [cx, cy]] of Object.entries(this.net.cities)) {
      const [px, py] = place(cx, cy), half = ctx.measureText(name).width / 2 + 3;
      const y = [py - 12, py + size + 10].find(y => taken.every(([tx, ty, th]) => Math.abs(tx - px) > th + half || Math.abs(ty - y) > size + 1));
      if (y === undefined) continue;
      taken.push([px, y, half]);
      ctx.strokeText(name, px, y);
      ctx.fillText(name, px, y);
    }
  }
}
