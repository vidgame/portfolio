// Track: one scene. Scrolling only moves the camera, from the plate to the whole bar, over about one screen: it never touches
// the workouts. Those go by once on their own when the bar arrives, then belong to whoever slides along the curve.
import { platesFor } from "../lib/e1rm.ts";
import { inset, sessions, spot } from "../lib/bench.ts";
import { byId, calm, page } from "../page.ts";
import type { Stage } from "./stage3d.ts";

/** The share of the way at which the camera leaves and arrives. */
const LEAVE = .04, ARRIVE = .82;
/** How long the 72 workouts take to go by, in ms: under five seconds, so that nothing needs a pause button. */
const FILM = 4600;
/** The screens stand side by side, to be swiped, where there is little width or no mouse (same rule in track.css). */
const row = matchMedia("(max-aspect-ratio: 9/10), (hover: none)");
const part = (value: number, from: number, to: number) => Math.max(0, Math.min(1, (value - from) / (to - from)));

export async function startStage(context: WebGL2RenderingContext | null): Promise<void> {
  const root = byId("stage"), pin = root.querySelector<HTMLElement>(".stage-pin")!, day = byId<HTMLInputElement>("stage-day"), mark = byId("stage-mark"), curve = root.querySelector<HTMLElement>(".curve")!;
  const lit = root.querySelector<SVGElement>(".curve-lit")!, date = byId("stage-date"), max = byId("stage-max"), sets = byId("stage-sets");
  const number = new Intl.NumberFormat(page.lang, { maximumFractionDigits: 1 }), locale = page.lang === "fr" ? "fr" : "en-GB";
  const long = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  let scene: Stage | null = null, shown = -1;

  const show = (i: number) => {
    if (i === shown) return;
    const session = sessions[i], [x, y] = spot(i), when = long.format(new Date(`${session.date}T12:00:00Z`));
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
  };

  const way = () => Math.max(1, root.offsetHeight - pin.offsetHeight), start = () => root.getBoundingClientRect().top + scrollY;
  const live = () => root.classList.contains("live");
  const go = (share: number) => scrollTo({ top: start() + share * way(), behavior: "instant" });

  // ---- the bar: it changes for the workout one stops on, never for those that go by
  let plates = [20], resting = 0;
  const weights = sessions.map(({ sets, best }) => sets[best][0]), summit = weights.indexOf(Math.max(...weights));
  const load = (i: number) => {
    plates = platesFor(weights[i]);
    scene?.load(plates, true);
    if (sessions[i].record) scene?.flash();
  };

  // ---- the workouts go by, once. The bar waits, then takes the heaviest weight, the first day it was lifted.
  let film = 0, played = false;
  const stop = () => { played = true; cancelAnimationFrame(film); root.classList.remove("playing"); };
  const play = () => {
    played = true;
    root.classList.add("playing");
    const begin = performance.now();
    let loaded = false;
    const next = (now: number) => {
      const k = part(now - begin, 0, FILM), i = Math.round(k * (sessions.length - 1));
      show(i);
      if (i >= summit && !loaded) { loaded = true; load(summit); }
      if (k < 1) film = requestAnimationFrame(next); else { stop(); scene?.flash(); }
    };
    film = requestAnimationFrame(next);
  };

  let frame = 0;
  const follow = () => {
    frame = 0;
    if (!live()) return;
    const at = part(scrollY - start(), 0, way());
    pin.style.setProperty("--first", String(1 - part(at, .06, .34)));
    pin.style.setProperty("--second", String(part(at, .5, .78)));
    pin.classList.toggle("bar", at > .34);
    scene?.view(part(at, LEAVE, ARRIVE), root.classList.contains("ready"));
    if (!played && at > .7 && pin.getBoundingClientRect().bottom > innerHeight * .5) play();
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(follow); };

  if (live()) {
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    show(0);
    follow();
  } else show(sessions.length - 1);
  const choose = (i: number) => { stop(); show(i); clearTimeout(resting); resting = window.setTimeout(load, 170, i); };
  day.addEventListener("input", () => choose(Number(day.value)));
  // The slider itself only answers the keyboard and screen readers: under a finger it would move at every attempt to scroll.
  // Here a finger must go sideways, or tap; up and down is the page's.
  const pick = (x: number) => {
    const box = curve.getBoundingClientRect(), share = (x - box.left) / box.width;
    choose(Math.round(part(share, inset(0), inset(1)) * (sessions.length - 1)));
  };
  let held: { id: number; x: number; y: number; slides: boolean } | null = null;
  curve.addEventListener("pointerdown", event => {
    if (event.button) return;
    held = { id: event.pointerId, x: event.clientX, y: event.clientY, slides: event.pointerType === "mouse" };
    if (held.slides) { event.preventDefault(); curve.setPointerCapture(event.pointerId); pick(event.clientX); }
  });
  curve.addEventListener("pointermove", event => {
    if (held?.id !== event.pointerId) return;
    if (!held.slides) {
      const dx = Math.abs(event.clientX - held.x);
      if (dx < 8 || dx < Math.abs(event.clientY - held.y) * 1.3) return;
      held.slides = true;
      curve.setPointerCapture(event.pointerId);
    }
    pick(event.clientX);
  });
  for (const end of ["pointerup", "pointercancel"] as const) curve.addEventListener(end, () => { held = null; });
  curve.addEventListener("click", event => { if (event.detail) pick(event.clientX); });
  // What takes the focus comes into view: the links are at the start of the scene, the curve is further on.
  root.querySelector(".act-plate")!.addEventListener("focusin", () => { if (live() && pin.classList.contains("bar")) go(0); });
  day.addEventListener("focus", () => { if (live() && day.matches(":focus-visible") && scrollY < start() + ARRIVE * way()) go(.9); });

  startShows();
  startFilm();

  if (!context || !live()) return;
  const flat = () => { scene = null; stop(); root.classList.remove("live", "ready"); show(sessions.length - 1); };
  try {
    const { createStage } = await import("./stage3d.ts");
    scene = await createStage(byId<HTMLCanvasElement>("stage-canvas"), context);
    scene.load(plates, false);
    follow();
    root.classList.add("ready");
    // The other plates are built one by one, while nothing else is going on.
    const later = window.requestIdleCallback ?? ((task: () => void) => setTimeout(task, 60));
    const missing = [...new Set(weights.flatMap(platesFor))];
    const build = () => { const weight = missing.pop(); if (weight && scene) { scene.prepare(weight); later(build); } };
    later(build);
    // The device can take the 3D away at any time (sleep, memory): the pictures take over.
    byId("stage-canvas").addEventListener("webglcontextlost", flat, { once: true });
  } catch { flat(); }
}

/** The screens of the app, one at a time; the neon takes the colour each one has in the app. On a phone they are swiped. */
function startShows(): void {
  const root = byId("shows"), list = byId("shows-row"), tabs = [...root.querySelectorAll<HTMLButtonElement>("[role=tab]")], texts = root.querySelectorAll<HTMLElement>(".shows-text p");
  let shown = 0, goal = -1;
  const mark = (i: number) => {
    if (i === shown) return;
    shown = i;
    tabs.forEach((tab, n) => {
      tab.setAttribute("aria-selected", String(n === i));
      tab.tabIndex = n === i ? 0 : -1;
      byId(tab.getAttribute("aria-controls")!).classList.toggle("on", n === i);
      texts[n].hidden = n !== i;
    });
    root.dataset.tone = tabs[i].dataset.tone;
    root.classList.toggle("wide", tabs[i].dataset.tone === "white");
    const words = tabs[i].parentElement!;
    words.scrollTo({ left: tabs[i].offsetLeft - parseFloat(getComputedStyle(words).paddingLeft), behavior: calm.matches ? "instant" : "smooth" });
  };
  const slide = (i: number, behavior: ScrollBehavior) => { if (row.matches) list.scrollTo({ left: i * list.clientWidth, behavior }); };
  const open = (i: number, focus = false) => {
    goal = row.matches ? i : -1;
    mark(i);
    slide(i, calm.matches ? "instant" : "smooth");
    if (focus) tabs[i].focus({ preventScroll: true });
  };
  list.addEventListener("scroll", () => {
    if (!row.matches) return;
    const at = Math.round(list.scrollLeft / list.clientWidth);
    // On the way to a chosen screen, those passed over stay quiet.
    if (goal >= 0) { if (Math.abs(list.scrollLeft - goal * list.clientWidth) < 2) goal = -1; return; }
    mark(Math.max(0, Math.min(tabs.length - 1, at)));
  }, { passive: true });
  list.addEventListener("pointerdown", () => { goal = -1; });
  // Side by side, the keyboard can move them too; one at a time, there is nothing to stop on.
  const settle = () => { if (row.matches) list.tabIndex = 0; else list.removeAttribute("tabindex"); slide(shown, "instant"); };
  settle();
  new ResizeObserver(settle).observe(list);
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => open(i));
    tab.addEventListener("keydown", event => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      open((i + step + tabs.length) % tabs.length, true);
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
