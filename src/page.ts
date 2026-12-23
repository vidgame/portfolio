// What every part of the page needs: the words left for the scripts, the visitor's settings, crisp canvases.
import type { Copy, Lang } from "./site/copy.ts";

interface PageCopy { lang: Lang; base: string; octet: Copy["octet"]; failed: string; speakers: [string, string] }
export const page: PageCopy = JSON.parse(document.getElementById("copy")!.textContent!);

export const calm = matchMedia("(prefers-reduced-motion: reduce)");

export const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Sizes the canvas to its box, for the screen's density (2 at most: the rest is invisible and slow). */
export function sharpen(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number; dpr: number } {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h, dpr };
}

/** Calls `draw` at each frame while `canvas` is on screen and `wanted` says so. */
export function animate(canvas: Element, draw: (seconds: number) => void, wanted: () => boolean): () => void {
  let visible = false, last = 0, frame = 0;
  const step = (now: number) => {
    frame = 0;
    if (!visible || !wanted()) { last = 0; return; }
    draw(last ? Math.min(.1, (now - last) / 1000) : 0);
    last = now;
    frame = requestAnimationFrame(step);
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(step); };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); }).observe(canvas);
  return wake;
}

/** One pressed button in a group. */
export function press(group: HTMLElement, button: Element): void {
  for (const other of group.querySelectorAll("button")) other.setAttribute("aria-pressed", String(other === button));
}
