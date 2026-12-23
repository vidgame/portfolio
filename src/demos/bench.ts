// Track: 72 workouts under one's finger. The curve is the edge of the red; the bar is loaded as it was that day.
import { platesFor } from "../lib/e1rm.ts";
import { END, inset, sessions, spot, START } from "../lib/bench.ts";
import { animate, byId, calm, page } from "../page.ts";
import type { Bar } from "./bar3d.ts";

export async function startBench(): Promise<void> {
  const root = byId("bench"), day = byId<HTMLInputElement>("bench-day"), mark = byId("bench-mark"), chart = root.querySelector<HTMLElement>(".bench-chart")!;
  const date = byId("bench-date"), max = byId("bench-max"), sets = byId("bench-sets");
  const number = new Intl.NumberFormat(page.lang, { maximumFractionDigits: 1 }), locale = page.lang === "fr" ? "fr" : "en-GB";
  const long = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  let bar: Bar | null = null, shown = -1;

  const show = (i: number, animated = true) => {
    if (i === shown) return;
    shown = i;
    const session = sessions[i], [x, y] = spot(i), when = long.format(new Date(`${session.date}T12:00:00Z`));
    day.value = String(i);
    day.setAttribute("aria-valuetext", `${when}, ${number.format(session.max)} kg`);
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
    bar?.load(platesFor(session.sets[session.best][0]), animated && !calm.matches);
    bar?.turn(x * 2 - 1, animated && !calm.matches);
  };
  show(sessions.length - 1, false);

  // Once, when the chart comes into view, the months go by. Anything the visitor does takes over.
  let film = calm.matches ? 1 : 0;
  const stop = () => { film = 1; };
  if (film < 1) show(0, false);
  animate(chart, seconds => {
    film = Math.min(1, film + seconds / 4.6);
    show(Math.round((sessions.length - 1) * (1 - (1 - film) ** 2)));
  }, () => film < 1, .45);
  day.addEventListener("input", () => { stop(); show(Number(day.value)); });
  chart.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse") return;
    stop();
    const box = chart.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width - START) / (END - START);
    show(Math.round(Math.max(0, Math.min(1, x)) * (sessions.length - 1)));
  });
  day.addEventListener("focus", () => { if (day.matches(":focus-visible")) stop(); });

  // Without a graphics card 3D would freeze the page: the picture of the bar stays in place, and nothing more is downloaded.
  const canvas = byId<HTMLCanvasElement>("bench-canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  const engine = context && String(context.getParameter(context.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER));
  if (!context || /swiftshader|llvmpipe|softpipe|software|basic render/i.test(engine!)) { canvas.remove(); return; }
  try {
    await document.fonts.load('900 40px "Anybody Variable"').catch(() => []);
    const { createBar } = await import("./bar3d.ts");
    bar = await createBar(canvas, context);
    const now = shown;
    shown = -1;
    show(now, false);
    root.classList.add("solid");
  } catch { bar = null; canvas.remove(); }
}
