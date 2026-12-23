// Draws the TEC map outside the page's own thread. Messages: { id, url } once, then { id, order } for each drawing.
import { cartographer, type Cartographer, type MapOrder } from "./netmap.ts";

const scope = self as unknown as { onmessage: (event: MessageEvent) => void; postMessage: (message: unknown, move?: Transferable[]) => void };
let map: Cartographer;

scope.onmessage = async ({ data }: MessageEvent<{ id: number; url?: string; order?: MapOrder }>) => {
  const { id, url, order } = data;
  try {
    if (url) {
      map = await cartographer(url);
      scope.postMessage({ id, answer: map.loaded });
    } else {
      const canvas = new OffscreenCanvas(Math.round(order!.w * order!.dpr), Math.round(order!.h * order!.dpr));
      map.draw(order!, canvas.getContext("2d", { alpha: false })!);
      const answer = canvas.transferToImageBitmap();
      scope.postMessage({ id, answer }, [answer]);
    }
  } catch (error) {
    scope.postMessage({ id, error: String(error) });
  }
};
