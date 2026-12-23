// Track: load a bar, read the estimated 1RM. The formula is the app's (lib/e1rm.ts).
import { estimatedOneRepMax, loadFor, platesFor } from "../lib/e1rm.ts";
import { byId, page } from "../page.ts";

/** Height, width and colours of a plate: the competition colours, taken from the page's palette. */
const LOOK: Record<number, [h: number, w: number, fill: string, text: string]> = {
  25: [300, 50, "#e0123c", "#fff"], 20: [272, 44, "#3154c9", "#fff"], 15: [240, 38, "#ffcc00", "#1b2745"], 10: [206, 32, "#1d8a5b", "#fff"],
  5: [168, 26, "#ffffff", "#0b0f16"], 2.5: [128, 20, "#0b0f16", "#fff"], 1.25: [100, 16, "#8a92a1", "#0b0f16"],
};
const SVG = "http://www.w3.org/2000/svg";
const make = (tag: string, attributes: Record<string, string | number>, parent: Element) => {
  const el = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  parent.append(el);
  return el;
};

export function startBarbell(): void {
  const holder = byId("barbell");
  const [load, reps, rir] = ["load", "reps", "rir"].map(id => byId<HTMLInputElement>(id));
  const number = (value: number) => value.toLocaleString(page.lang, { maximumFractionDigits: 1 });

  const svg = make("svg", { "aria-hidden": "true" }, holder);
  const bar = make("g", {}, svg), sides = [make("g", {}, svg), make("g", {}, svg)], total = make("text", { fill: "#0b0f16" }, svg);
  let shown: { weight: number; els: SVGElement[] }[] = [];
  let width = 0, height = 0, unit = 1, collar = 0;

  const drawBar = () => {
    width = holder.clientWidth; height = holder.clientHeight;
    unit = Math.min(height / 312, width / 760);
    collar = Math.max(150 * unit, Math.min(width * .3, 470));
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    bar.replaceChildren();
    const y = height / 2;
    make("rect", { x: 0, y: y - 5 * unit, width, height: 10 * unit, fill: "#5d6678" }, bar);
    for (const x of [0, width - collar]) make("rect", { x, y: y - 9 * unit, width: collar, height: 18 * unit, fill: "#8a92a1" }, bar);
    for (const x of [collar, width - collar - 14 * unit]) make("rect", { x, y: y - 24 * unit, width: 14 * unit, height: 48 * unit, fill: "#0b0f16" }, bar);
    sides.forEach(side => side.replaceChildren());
    shown = [];
    total.setAttribute("x", String(width / 2));
    total.setAttribute("y", String(y - 52 * unit));
    total.setAttribute("font-size", String(56 * unit));
  };

  const drawPlates = (animated: boolean) => {
    const plates = platesFor(Number(load.value));
    let same = 0;
    while (same < plates.length && shown[same]?.weight === plates[same]) same++;
    for (const { els } of shown.splice(same)) els.forEach((el, side) => {
      el.classList.add("out");
      el.style.transform = `translateX(${side ? collar + 80 : -collar - 80}px)`;
      setTimeout(() => el.remove(), animated ? 320 : 0);
    });
    let offset = shown.reduce((sum, { weight }) => sum + (LOOK[weight][1] + 3) * unit, 0);
    for (const weight of plates.slice(same)) {
      const [h, w, fill, ink] = LOOK[weight], from = offset;
      offset += (w + 3) * unit;
      const els = sides.map((side, i) => {
        const g = make("g", { class: "plate" }, side) as SVGElement;
        const x = i ? width - collar + from : collar - from - w * unit;
        make("rect", { x, y: (height - h * unit) / 2, width: w * unit, height: h * unit, rx: 6 * unit, fill }, g);
        const label = make("text", { x: 0, y: 0, fill: ink, "font-size": Math.max(9, w * unit * .5), transform: `translate(${x + w * unit / 2} ${height / 2}) rotate(-90)` }, g);
        label.textContent = weight >= 5 ? String(weight) : "";
        if (animated) {
          g.style.transform = `translateX(${i ? collar + 80 : -collar - 80}px)`;
          g.getBoundingClientRect(); // the browser must see the start of the slide
          g.style.transform = "";
        }
        return g;
      });
      shown.push({ weight, els });
    }
  };

  const update = (animated: boolean) => {
    const kilos = Number(load.value), times = Number(reps.value), left = Number(rir.value);
    const max = estimatedOneRepMax(kilos, times, left)!;
    drawPlates(animated);
    total.textContent = `${number(kilos)} kg`;
    holder.setAttribute("aria-label", `${holder.dataset.label} ${number(kilos)} kg`);
    byId("load-out").textContent = `${number(kilos)} kg`;
    byId("reps-out").textContent = String(times);
    byId("rir-out").textContent = String(left);
    byId("e1rm").textContent = `${number(max)} kg`;
    const unitName = (n: number) => page.lang === "fr" ? `${n} rép.` : `${n} ${n === 1 ? "rep" : "reps"}`;
    const list = byId("repmax"), counts = [1, 3, 5, 8, 10, 12];
    if (!list.children.length) list.innerHTML = counts.map(n => `<li><span>${unitName(n)}</span><i></i><span></span></li>`).join("");
    counts.forEach((n, i) => {
      const value = loadFor(max, n), row = list.children[i];
      row.querySelector("i")!.style.transform = `scaleX(${value / max})`;
      row.lastElementChild!.textContent = `${number(value)} kg`;
    });
  };

  drawBar();
  update(false);
  for (const input of [load, reps, rir]) input.addEventListener("input", () => update(true));
  new ResizeObserver(() => { if (holder.clientWidth !== width || holder.clientHeight !== height) { drawBar(); update(false); } }).observe(holder);
}
