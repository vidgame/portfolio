// The slow part of the TEC map: reading the network and drawing its thousands of lines. It runs away from the page
// (net.worker.ts), so that scrolling and buttons never wait for it.
import { edges, load, positions, type Network } from "./lib/network.ts";

/** Centre and width shown, in units of the network. */
export interface Frame { x: number; y: number; span: number }
export interface MapOrder { w: number; h: number; dpr: number; frame: Frame; /** How far in this frame is, 1 for the whole region. */ zoom: number }
export interface Loaded { net: Network; /** Vehicles on the road every ten minutes of the day. */ day: number[] }

export const NAVY = "#1b2745", METRO = "#6040a8", YELLOW = "#fc0";

export interface Cartographer { loaded: Loaded; draw: (order: MapOrder, ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) => void }

export async function cartographer(url: string): Promise<Cartographer> {
  const net = await load(url), lines = edges(net), { x, y } = net;
  const seen = new Float32Array(net.start.length * 3);
  const day = Array.from({ length: 145 }, (_, i) => positions(net, i * 10 % 1440, seen));

  const draw: Cartographer["draw"] = ({ w, h, dpr, frame, zoom }, ctx) => {
    const scale = w / frame.span * dpr, left = frame.x - frame.span / 2, top = frame.y - h * dpr / scale / 2;
    const right = left + frame.span, bottom = top + h * dpr / scale;
    ctx.fillStyle = YELLOW;
    ctx.fillRect(0, 0, w * dpr, h * dpr);
    ctx.lineJoin = ctx.lineCap = "round";
    for (const metro of [0, 1]) {
      // Plain colours, already mixed with the yellow: transparent lines would darken where two of them cross.
      ctx.strokeStyle = metro ? METRO : mix(Math.min(.55, .4 + zoom * .02));
      ctx.lineWidth = (metro ? Math.min(3.5, 1 + zoom * .16) : Math.min(2.2, .7 + zoom * .07)) * dpr;
      let count = 0;
      ctx.beginPath();
      for (let i = 0; i < lines.length; i += 3) {
        if (lines[i + 2] !== metro) continue;
        const a = lines[i], b = lines[i + 1];
        if (Math.max(x[a], x[b]) < left || Math.min(x[a], x[b]) > right || Math.max(y[a], y[b]) < top || Math.min(y[a], y[b]) > bottom) continue;
        ctx.moveTo((x[a] - left) * scale, (y[a] - top) * scale);
        ctx.lineTo((x[b] - left) * scale, (y[b] - top) * scale);
        // Many short paths draw faster than a single huge one.
        if (++count % 400 === 0) { ctx.stroke(); ctx.beginPath(); }
      }
      ctx.stroke();
    }
  };
  return { loaded: { net, day }, draw };
}

/** Navy laid on the yellow at this strength. */
function mix(alpha: number): string {
  const channel = (over: number, under: number) => Math.round(over * alpha + under * (1 - alpha));
  return `rgb(${channel(27, 255)} ${channel(39, 204)} ${channel(69, 0)})`;
}
