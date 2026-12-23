// The map at the top: one tile per project, sized by its code with Octet's algorithm. The names are stretched to fill
// their tile whatever its shape, and a click makes the tile grow into its project.
import { fit } from "./lib/fit.ts";
import { layout, type Box } from "./lib/treemap.ts";
import { animate, byId, calm, press, sharpen } from "./page.ts";
import dialogue from "./data/dialogue.json";

interface Tile { el: HTMLElement; name: HTMLElement; size: HTMLElement; word: string; bytes: number; commits: number; box: Box; lift: number; over: boolean }

type Metric = "bytes" | "commits" | "equal";
const ease = (t: number) => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;

export function startMosaic(): void {
  const mosaic = byId("mosaic");
  const tiles: Tile[] = [...mosaic.querySelectorAll<HTMLElement>(".tile")].map(el => ({
    el, name: el.querySelector(".tile-name")!, size: el.querySelector(".tile-size")!, word: el.dataset.word!,
    bytes: Number(el.dataset.bytes), commits: Number(el.dataset.commits), box: { x: 0, y: 0, w: 0, h: 0 }, lift: 0, over: false,
  }));
  let metric: Metric = "bytes";
  let from: Box[] = [], started = 0, duration = 0, frame = 0;

  const weights = () => tiles.map(t => metric === "equal" ? 1 : t[metric]);
  const target = () => layout(weights(), mosaic.clientWidth, mosaic.clientHeight);

  const place = (tile: Tile, box: Box) => {
    tile.box = box;
    const { el, name } = tile;
    Object.assign(el.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${Math.max(0, box.w)}px`, height: `${Math.max(0, box.h)}px` });
    el.classList.toggle("top", box.y < 1);
    const pad = Math.min(24, Math.max(8, box.w * .035));
    // Pointed at, a name stands up: taller letters, so narrower ones.
    const tallest = box.h * (.44 + .2 * tile.lift) / .69;
    const { size, stretch, left } = fit(tile.word, Math.max(1, box.w - 2 * pad), Math.min(tallest, box.h * .94));
    Object.assign(name.style, { fontSize: `${size}px`, fontStretch: `${stretch}%`, left: `${pad - left}px`, bottom: `${pad - size * .122}px`, padding: "0" });
  };

  const step = (now: number) => {
    frame = 0;
    const t = duration ? Math.min(1, (now - started) / duration) : 1;
    const to = target(), k = ease(t);
    let moving = t < 1;
    tiles.forEach((tile, i) => {
      const goal = tile.over ? 1 : 0;
      if (Math.abs(goal - tile.lift) > .004) { tile.lift += (goal - tile.lift) * (calm.matches ? 1 : .16); moving = true; } else tile.lift = goal;
      const a = from[i] ?? to[i], b = to[i];
      place(tile, { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k });
    });
    if (moving) wake(); else drawVoice();
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(step); };
  const go = (ms: number) => { from = tiles.map(t => t.box); started = performance.now(); duration = calm.matches ? 0 : ms; wake(); };

  // ---- the conversation in Voxline's tile
  const canvas = byId<HTMLCanvasElement>("tile-voxline");
  let playhead = .35;
  const drawVoice = () => {
    const { ctx, w, h } = sharpen(canvas);
    ctx.clearRect(0, 0, w, h);
    if (w < 60 || h < 60) return;
    const gap = 5, bars = Math.floor(w / gap), middle = h * .37, tall = h * .27;
    for (let i = 0; i < bars; i++) {
      const at = i / bars * dialogue.duration, k = Math.floor(at * dialogue.rate);
      const peak = Math.max(...dialogue.peaks.slice(k, k + 4), 6) / 255;
      const voice = dialogue.utterances.find(u => at >= u.start && at <= u.end);
      ctx.globalAlpha = i / bars < playhead ? 1 : .42;
      ctx.fillStyle = voice ? dialogue.speakers[voice.speaker].color : "#5d6678";
      ctx.fillRect(i * gap, middle - peak * tall / 2, 3, Math.max(2, peak * tall));
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff";
    ctx.fillRect(playhead * w - 1, middle - tall * .72, 2, tall * 1.44);
  };

  // ---- the page opens on Track alone, then the map is cut
  let alive = !calm.matches;
  if (calm.matches) go(0); else {
    const whole = layout([1, 1e-9, 1e-9, 1e-9], mosaic.clientWidth, mosaic.clientHeight);
    tiles.forEach((tile, i) => place(tile, whole[i]));
    // The map is below the presentation: it is cut when it comes into view.
    const arrival = new IntersectionObserver(seen => {
      if (!seen.at(-1)!.isIntersecting) return;
      arrival.disconnect();
      mosaic.classList.add("drawing");
      go(1300);
    }, { threshold: .3 });
    arrival.observe(mosaic);
  }
  let width = mosaic.clientWidth, height = mosaic.clientHeight;
  new ResizeObserver(() => {
    if (mosaic.clientWidth === width && mosaic.clientHeight === height) return;
    width = mosaic.clientWidth; height = mosaic.clientHeight;
    go(0);
  }).observe(mosaic);

  const wakeVoice = animate(canvas, seconds => { playhead = (playhead + seconds / dialogue.duration) % 1; if (!frame) drawVoice(); }, () => alive);

  // ---- buses in LETEC+'s tile, once the rest of the page has its data
  let wakeNetwork = () => {};
  const idle = window.requestIdleCallback ?? ((run: () => void) => setTimeout(run, 400));
  idle(() => void import("./netview.ts").then(async ({ NetView, network }) => {
    const { brusselsMinute, pace } = await import("./lib/network.ts");
    const view = new NetView(byId<HTMLCanvasElement>("tile-letec"), await network(), { labels: false, dots: 1.5, cover: true, fade: w => w < 330 ? [38, 74, 0] : [70, 108, 0] });
    let minute = brusselsMinute(), vehicles = 0;
    const draw = () => { vehicles = view.draw(minute); };
    draw();
    wakeNetwork = animate(view.canvas, seconds => { minute = (minute + seconds * pace(.75, vehicles)) % 1440; draw(); }, () => alive);
    view.onpicture = () => { if (!alive) draw(); };
    new ResizeObserver(() => { if (!alive) draw(); }).observe(view.canvas);
  }).catch(() => { /* the tile stays plain; the project's own section says what happened */ }));

  // ---- controls
  const group = byId("metric");
  group.addEventListener("click", event => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    press(group, button);
    metric = button.dataset.metric as Metric;
    for (const tile of tiles) tile.size.textContent = metric === "commits" ? tile.size.dataset.commitsText! : tile.size.dataset.bytesText!;
    go(700);
  });

  const freeze = byId<HTMLButtonElement>("freeze");
  const label = () => { freeze.textContent = alive ? freeze.dataset.pause! : freeze.dataset.play!; };
  label();
  freeze.addEventListener("click", () => { alive = !alive; label(); wakeVoice(); wakeNetwork(); });

  /** A plain click on a project's name anywhere opens it the same way. */
  const open = (el: HTMLElement, name: HTMLElement) => el.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || !document.startViewTransition || calm.matches) return;
    event.preventDefault();
    grow(el, name);
  });
  for (const chip of document.querySelectorAll<HTMLElement>(".chip")) open(chip, chip.querySelector("span")!);

  for (const tile of tiles) {
    const lift = (over: boolean) => () => { tile.over = over; wake(); };
    tile.el.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") lift(true)(); });
    tile.el.addEventListener("pointerleave", lift(false));
    tile.el.addEventListener("focus", () => { if (tile.el.matches(":focus-visible")) lift(true)(); });
    tile.el.addEventListener("blur", lift(false));
    open(tile.el, tile.name);
  }
}

/** The tile and its name become the heading of the project. */
function grow(el: HTMLElement, name: HTMLElement): void {
  const world = byId(el.dataset.id!), head = world.querySelector<HTMLElement>(".world-head, .stage-pin")!, title = world.querySelector<HTMLElement>(".fit");
  el.classList.add("growing");
  el.style.viewTransitionName = "world";
  if (title) name.style.viewTransitionName = "word";
  const transition = document.startViewTransition(() => {
    el.style.viewTransitionName = name.style.viewTransitionName = "";
    el.classList.remove("growing");
    head.style.viewTransitionName = "world";
    if (title) title.style.viewTransitionName = "word";
    history.pushState(null, "", `#${world.id}`);
    world.scrollIntoView({ behavior: "instant", block: "start" });
    world.tabIndex = -1;
    world.focus({ preventScroll: true });
  });
  void transition.finished.finally(() => { head.style.viewTransitionName = ""; if (title) title.style.viewTransitionName = ""; });
}
