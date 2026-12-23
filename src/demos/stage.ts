// Track: one scene, crossed by scrolling. First the plate; then the camera steps back, and 72 workouts go by on the bar and
// on the curve. Scrolling is the only clock: the slider on the curve scrolls the page too, so both always agree.
import { platesFor } from "../lib/e1rm.ts";
import { inset, sessions, spot } from "../lib/bench.ts";
import { byId, calm, page } from "../page.ts";
import type { Stage } from "./stage3d.ts";

/** The share of the way at which the camera leaves and arrives, and the first and last workouts are shown. */
const LEAVE = .02, ARRIVE = .27, FIRST = .3, LAST = .94;
const part = (value: number, from: number, to: number) => Math.max(0, Math.min(1, (value - from) / (to - from)));

export async function startStage(context: WebGL2RenderingContext | null): Promise<void> {
  const root = byId("stage"), pin = root.querySelector<HTMLElement>(".stage-pin")!, day = byId<HTMLInputElement>("stage-day"), mark = byId("stage-mark");
  const lit = root.querySelector<SVGElement>(".curve-lit")!, date = byId("stage-date"), max = byId("stage-max"), sets = byId("stage-sets");
  const number = new Intl.NumberFormat(page.lang, { maximumFractionDigits: 1 }), locale = page.lang === "fr" ? "fr" : "en-GB";
  const long = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  let scene: Stage | null = null, shown = -1, flashed = 0;

  const show = (i: number) => {
    if (i === shown) return;
    const session = sessions[i], [x, y] = spot(i), when = long.format(new Date(`${session.date}T12:00:00Z`)), forward = i > shown && shown >= 0;
    shown = i;
    day.value = String(i);
    day.setAttribute("aria-valuetext", `${when}, ${number.format(session.max)} kg`);
    lit.style.clipPath = `inset(-20% ${100 - inset(x) * 100}% -20% 0)`;
    mark.style.left = `${inset(x) * 100}%`;
    mark.style.top = `${y * 100}%`;
    date.textContent = when;
    date.classList.toggle("record", session.record);
    max.textContent = `${number.format(session.max)} kg`;
    sets.replaceChildren(...session.sets.map(([weight, reps], n) => {
      const el = document.createElement(n === session.best ? "strong" : "span");
      el.textContent = `${number.format(weight)} kg × ${reps}`;
      return el;
    }));
    // The lightning lights up at a record, but never flickers.
    if (session.record && forward && performance.now() - flashed > 900) { flashed = performance.now(); scene?.flash(); }
  };

  const way = () => Math.max(1, root.offsetHeight - pin.offsetHeight), start = () => root.getBoundingClientRect().top + scrollY;
  const live = () => root.classList.contains("live");
  const go = (share: number) => scrollTo({ top: start() + share * way(), behavior: "instant" });
  const share = (i: number) => FIRST + (LAST - FIRST) * i / (sessions.length - 1);

  let frame = 0;
  const follow = () => {
    frame = 0;
    if (!live()) return;
    const at = part(scrollY - start(), 0, way());
    pin.style.setProperty("--first", String(1 - part(at, .02, .12)));
    pin.style.setProperty("--second", String(part(at, .17, .26)));
    pin.classList.toggle("bar", at > .12);
    show(Math.round(part(at, FIRST, LAST) * (sessions.length - 1)));
    scene?.view(part(at, LEAVE, ARRIVE), root.classList.contains("ready"));
    scene?.load(at < .2 ? [20] : platesFor(sessions[shown].sets[sessions[shown].best][0]), true);
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(follow); };

  if (live()) {
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    follow();
  } else show(sessions.length - 1);
  day.addEventListener("input", () => { const i = Number(day.value); if (live()) go(share(i)); show(i); });
  // What takes the focus comes into view: the links are at the start of the scene, the curve is further on.
  root.querySelector(".act-plate")!.addEventListener("focusin", () => { if (live() && pin.classList.contains("bar")) go(0); });
  day.addEventListener("focus", () => { if (live() && day.matches(":focus-visible") && scrollY < start() + FIRST * way()) go(share(0)); });

  startShows();
  startFilm();

  if (!context || !live()) return;
  const flat = () => { scene = null; root.classList.remove("live", "ready"); show(sessions.length - 1); };
  try {
    const { createStage } = await import("./stage3d.ts");
    scene = await createStage(byId<HTMLCanvasElement>("stage-canvas"), context);
    scene.load([20], false);
    follow();
    root.classList.add("ready");
    // The other plates are built one by one, while nothing else is going on.
    const later = window.requestIdleCallback ?? ((task: () => void) => setTimeout(task, 60));
    const missing = [...new Set(sessions.flatMap(({ sets, best }) => platesFor(sets[best][0])))];
    const build = () => { const weight = missing.pop(); if (weight && scene) { scene.prepare(weight); later(build); } };
    later(build);
    // The device can take the 3D away at any time (sleep, memory): the pictures take over.
    byId("stage-canvas").addEventListener("webglcontextlost", flat, { once: true });
  } catch { flat(); }
}

/** The screens of the app, one at a time; the neon takes the colour each one has in the app. */
function startShows(): void {
  const root = byId("shows"), tabs = [...root.querySelectorAll<HTMLButtonElement>("[role=tab]")], texts = root.querySelectorAll<HTMLElement>(".shows-text p");
  const open = (tab: HTMLButtonElement, focus = false) => {
    for (const other of tabs) {
      const chosen = other === tab;
      other.setAttribute("aria-selected", String(chosen));
      other.tabIndex = chosen ? 0 : -1;
      byId(other.getAttribute("aria-controls")!).classList.toggle("on", chosen);
      texts[tabs.indexOf(other)].hidden = !chosen;
    }
    root.dataset.tone = tab.dataset.tone;
    root.classList.toggle("wide", tab.dataset.tone === "white");
    if (focus) tab.focus({ preventScroll: true });
    tab.parentElement!.scrollTo({ left: tab.offsetLeft - 18, behavior: calm.matches ? "instant" : "smooth" });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => open(tab));
    tab.addEventListener("keydown", event => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      open(tabs[(i + step + tabs.length) % tabs.length], true);
    });
  });
}

function startFilm(): void {
  const film = byId<HTMLDialogElement>("film"), video = film.querySelector("video")!;
  byId("film-open").addEventListener("click", event => {
    event.preventDefault();
    film.showModal();
    void video.play().catch(() => { /* the visitor has the controls */ });
  });
  film.addEventListener("close", () => video.pause());
  film.addEventListener("click", event => { if (event.target === film) film.close(); });
}
