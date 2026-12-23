// Shows the TEC network and its vehicles: in LETEC+'s tile, and large in its section. The lines are pictures drawn
// elsewhere (netmap.ts), laid under the canvas and moved by the browser. Each frame only draws the vehicles.
import { positions, type Network } from "./lib/network.ts";
import { cartographer, METRO, NAVY, YELLOW, type Frame, type Loaded, type MapOrder } from "./netmap.ts";
import { page, sharpen } from "./page.ts";

export type { Frame };
type Picture = ImageBitmap | HTMLCanvasElement;
export interface Source extends Loaded { draw: (order: MapOrder) => Promise<Picture> }

let shared: Promise<Source> | undefined;
/** The network, downloaded and read once for the whole page. */
export const network = () => shared ??= open().catch(error => { shared = undefined; throw error; });

async function open(): Promise<Source> {
  const url = new URL(`${page.base}data/network.bin`, document.baseURI).href;
  if (typeof OffscreenCanvas !== "undefined" && typeof Worker !== "undefined") {
    try { return await elsewhere(url); } catch { /* an old browser, or a blocked worker: the page does it itself */ }
  }
  const { loaded, draw } = await cartographer(url);
  return { ...loaded, draw: async order => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(order.w * order.dpr);
    canvas.height = Math.round(order.h * order.dpr);
    draw(order, canvas.getContext("2d", { alpha: false })!);
    return canvas;
  } };
}

async function elsewhere(url: string): Promise<Source> {
  const worker = new Worker(new URL("./net.worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, { resolve: (value: never) => void; reject: (reason: unknown) => void }>();
  let id = 0;
  const failed = (reason: unknown) => { for (const { reject } of waiting.values()) reject(reason); waiting.clear(); };
  worker.onmessage = ({ data }) => {
    const asked = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.error) asked?.reject(new Error(data.error)); else asked?.resolve(data.answer as never);
  };
  worker.onerror = failed;
  const ask = <T>(message: object) => new Promise<T>((resolve, reject) => {
    waiting.set(++id, { resolve, reject });
    worker.postMessage({ id, ...message });
  });
  try {
    const loaded = await ask<Loaded>({ url });
    return { ...loaded, draw: order => ask<ImageBitmap>({ order }) };
  } catch (error) { worker.terminate(); throw error; }
}

interface Look { labels: boolean; dots: number; /** Fill the canvas, even if the ends of the region are cut. */ cover: boolean;
  /** Heights over which the map fades: from the top (start, end) and at the bottom. */ fade: (width: number) => [number, number, number] }
interface Sheet { el: HTMLCanvasElement; frame: Frame; w: number; h: number }

/** Puts a picture on the page, at the size it was drawn for. */
function sheet(picture: Picture, w: number, h: number): HTMLCanvasElement {
  let el: HTMLCanvasElement;
  if (picture instanceof HTMLCanvasElement) el = picture; else {
    el = document.createElement("canvas");
    el.width = picture.width;
    el.height = picture.height;
    el.getContext("bitmaprenderer")!.transferFromImageBitmap(picture);
  }
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
  return el;
}

const same = (a: Frame, b: Frame) => a.x === b.x && a.y === b.y && a.span === b.span;

export class NetView {
  readonly canvas: HTMLCanvasElement;
  readonly net: Network;
  private source: Source;
  private look: Look;
  private seen: Float32Array;
  /** The whole region, and the last frame asked for: what is laid down while the camera moves. */
  private sheets = document.createElement("div");
  private whole: Sheet | null = null;
  private close: Sheet | null = null;
  private leaving: Sheet | null = null;
  private asking = false;
  private names: { name: string; at: [number, number]; half: number; height: number; image: HTMLCanvasElement }[] = [];
  private namesKey = "";
  private from: Frame | null = null;
  private to: Frame | null = null;
  private progress = 1;
  /** Called when a new picture is ready and nothing else is about to draw. */
  onpicture = () => {};

  constructor(canvas: HTMLCanvasElement, source: Source, look: Look) {
    this.canvas = canvas;
    this.source = source;
    this.net = source.net;
    this.look = look;
    this.seen = new Float32Array(source.net.start.length * 3);
    this.sheets.className = "net-sheets";
    canvas.before(this.sheets);
  }

  /** The frame that shows the whole region in a canvas of this shape. */
  region(w = this.canvas.clientWidth, h = this.canvas.clientHeight): Frame {
    const { width, height } = this.net, margin = this.look.cover ? 1.02 : 1.07;
    const byWidth = width * margin, byHeight = height * margin * w / h;
    const span = this.look.cover ? Math.min(byWidth, byHeight) : Math.max(byWidth, byHeight);
    // Uncut, the region sits at the top: the clock goes under it, in the corner Wallonia leaves empty.
    return { x: width / 2, y: this.look.cover ? height / 2 : span * h / w / 2 - height * (margin - 1) / 2, span };
  }

  /** Heads for a frame (null: the whole region). `advance` then moves the camera. */
  go(to: Frame | null, at = 0): void {
    this.from = this.camera();
    this.to = to;
    this.progress = at;
    if (this.close) {
      this.leaving?.el.remove();
      this.leaving = this.close;
    }
    this.close = null;
  }
  get moving(): boolean { return this.progress < 1; }
  advance(seconds: number): void { this.progress = Math.min(1, this.progress + seconds / .9); }

  private camera(w?: number, h?: number): Frame {
    const end = this.to ?? this.region(w, h), start = this.from;
    if (!start || this.progress >= 1) return end;
    const t = this.progress, k = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const span = Math.exp(Math.log(start.span) * (1 - k) + Math.log(end.span) * k); // a steady zoom
    const s = start.span === end.span ? k : (start.span - span) / (start.span - end.span);
    return { x: start.x + (end.x - start.x) * s, y: start.y + (end.y - start.y) * s, span };
  }

  /** Orders the pictures that are missing for this size and destination, one at a time. */
  private order(w: number, h: number, dpr: number): void {
    if (this.asking) return;
    const region = this.region(w, h);
    const fits = (sheet: Sheet | null, frame: Frame) => !!sheet && sheet.w === w && sheet.h === h && same(sheet.frame, frame);
    const slot = !fits(this.whole, region) ? "whole" : this.to && !fits(this.close, this.to) ? "close" : null;
    if (!slot) return;
    const frame = slot === "whole" ? region : this.to!;
    this.asking = true;
    this.source.draw({ w, h, dpr, frame, zoom: region.span / frame.span }).then(picture => {
      if (slot === "whole" || this.to && same(this.to, frame)) {
        this[slot]?.el.remove();
        this[slot] = { el: sheet(picture, w, h), frame, w, h };
        if (slot === "whole") this.sheets.prepend(this.whole!.el); else this.sheets.append(this.close!.el);
      }
      this.asking = false;
      this.onpicture();
    }, () => { this.asking = false; });
  }

  /** Draws the vehicles of that minute and says how many there are. */
  draw(minute: number): number {
    const count = positions(this.net, minute, this.seen);
    const { ctx, w, h, dpr } = sharpen(this.canvas);
    if (!w || !h) return count;
    this.order(w, h, dpr);
    const { x, y, span } = this.camera(w, h), scale = w / span, left = x - span / 2, top = y - h / scale / 2;
    const zoom = this.region(w, h).span / span;

    const lay = (sheet: Sheet | null, alpha: number) => {
      if (!sheet) return;
      const { frame, el } = sheet, size = frame.span * scale;
      const across = (frame.x - frame.span / 2 - left) * scale, down = (frame.y - top) * scale - size * sheet.h / sheet.w / 2;
      const transform = `translate(${across.toFixed(2)}px, ${down.toFixed(2)}px) scale(${(size / sheet.w).toFixed(5)})`, opacity = String(Math.max(0, Math.min(1, alpha)));
      if (el.style.transform !== transform) el.style.transform = transform;
      if (el.style.opacity !== opacity) el.style.opacity = opacity;
    };
    lay(this.whole, 1);
    if (this.progress < 1) lay(this.leaving, 1 - this.progress * 1.6);
    else if (this.leaving) { this.leaving.el.remove(); this.leaving = null; }
    lay(this.close, this.progress < 1 ? this.progress * 1.6 - .6 : 1);

    ctx.clearRect(0, 0, w, h);
    const radius = this.look.dots * Math.min(2.6, 1 + Math.log2(Math.max(1, zoom)) * .4);
    for (const metro of [0, 1]) {
      ctx.fillStyle = metro ? METRO : NAVY;
      ctx.beginPath();
      let drawn = 0;
      for (let i = 0; i < count; i++) {
        if (this.seen[i * 3 + 2] !== metro) continue;
        const px = (this.seen[i * 3] - left) * scale, py = (this.seen[i * 3 + 1] - top) * scale;
        if (px < -9 || py < -9 || px > w + 9 || py > h + 9) continue;
        ctx.moveTo(px + radius, py);
        ctx.arc(px, py, radius, 0, 7);
        if (++drawn % 60 === 0) { ctx.fill(); ctx.beginPath(); }
      }
      ctx.fill();
    }
    if (this.look.labels) this.label(ctx, w, dpr, (x, y) => [(x - left) * scale, (y - top) * scale]);
    this.fade(ctx, w, h);
    return count;
  }

  private fade(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const [start, end, bottom] = this.look.fade(w);
    const veil = (from: number, to: number, y: number, height: number) => {
      const shade = ctx.createLinearGradient(0, from, 0, to);
      shade.addColorStop(0, YELLOW);
      shade.addColorStop(1, "rgb(255 204 0 / 0)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, y, w, height);
    };
    if (end) veil(start, end, 0, end);
    if (bottom) veil(h, h - bottom, h - bottom, bottom);
  }

  /** The names of the cities, above their centre or below it. A name with no room is left out. */
  private label(ctx: CanvasRenderingContext2D, w: number, dpr: number, place: (x: number, y: number) => [number, number]): void {
    const size = w < 640 ? 13 : 17, key = `${size} ${dpr}`;
    if (key !== this.namesKey) {
      // Outlined letters are slow to draw: each name is drawn once, then copied.
      this.namesKey = key;
      this.names = Object.entries(this.net.cities).map(([name, at]) => {
        const image = document.createElement("canvas"), pen = image.getContext("2d")!, font = `750 ${size}px "Anybody Variable", sans-serif`;
        pen.font = font;
        const half = pen.measureText(name).width / 2 + 4, height = size * 1.7;
        image.width = Math.ceil(half * 2 * dpr);
        image.height = Math.ceil(height * dpr);
        pen.scale(dpr, dpr);
        Object.assign(pen, { font, textAlign: "center", lineJoin: "round", lineWidth: 5, strokeStyle: YELLOW, fillStyle: NAVY });
        pen.strokeText(name, half, size * 1.2);
        pen.fillText(name, half, size * 1.2);
        return { name, at, half, height, image };
      });
    }
    const taken: [number, number, number][] = [];
    for (const { at, half, height, image } of this.names) {
      const [px, py] = place(...at);
      const y = [py - 12, py + size + 10].find(y => taken.every(([tx, ty, th]) => Math.abs(tx - px) > th + half || Math.abs(ty - y) > size + 1));
      if (y === undefined) continue;
      taken.push([px, y, half]);
      ctx.drawImage(image, px - half, y - size * 1.2, half * 2, height);
    }
  }
}
