// Turns the copy and the measured numbers into the HTML of the page. Runs at build time (vite.config.ts): the page is
// complete before any script, and the scripts only add what moves.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { ink } from "../lib/fit.ts";
import { layout } from "../lib/treemap.ts";
import { en, fr, type Copy, type Lang, type ProjectId } from "./copy.ts";

/** Where the page is published: search engines and shared links need the full address. */
const SITE = "https://vidgame.github.io/portfolio/";

interface Project { repo: string; public: boolean; bytes: number; files: number; tests: number; commits: number; release: { version: string; date: string } | null }

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const NAMES: Record<ProjectId, string> = { track: "Track", letec: "LETEC+", voxline: "Voxline", octet: "Octet" };
const ORDER: ProjectId[] = ["track", "letec", "voxline", "octet"];
const LINES: ProjectId[] = ["letec", "track", "voxline", "octet"];

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const megabytes = (n: number, lang: Lang) => n >= 1e6
  ? `${(n / 1e6).toLocaleString(lang, { maximumFractionDigits: 1 })} ${lang === "fr" ? "Mo" : "MB"}`
  : `${Math.round(n / 1000)} ${lang === "fr" ? "Ko" : "KB"}`;
const date = (iso: string, lang: Lang) => new Date(`${iso}T12:00:00Z`)
  .toLocaleDateString(lang === "fr" ? "fr" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/^1 (?=.*\d{4}$)/, lang === "fr" ? "1er " : "1 ");

/** Heading that fills the page's width: the size follows from the word's width in em, wide letters on a computer, narrow on a phone. */
const heading = (id: ProjectId) => {
  const wide = ink(NAMES[id], 150), narrow = ink(NAMES[id], 72), em = (n: number) => n.toFixed(4);
  return `<h2 class="fit" style="--wide:${em(wide.width)};--wide-left:${em(-wide.left)}em;--narrow:${em(narrow.width)};--narrow-left:${em(-narrow.left)}em">${NAMES[id]}</h2>`;
};

/** The day of the timetable in public/data/network.bin. */
function networkDay(lang: Lang): string {
  const data = gunzipSync(readFileSync(new URL("../../public/data/network.bin", import.meta.url)));
  const { day } = JSON.parse(data.toString("utf8", 4, 4 + data.readUInt32LE(0)));
  const weekday = new Date(`${day}T12:00:00Z`).toLocaleDateString(lang === "fr" ? "fr" : "en-GB", { weekday: "long", timeZone: "UTC" });
  return `${weekday} ${date(day, lang)}`;
}

export function render(lang: Lang): { head: string; body: string } {
  const t: Copy = lang === "fr" ? fr : en;
  const { projects } = json("../data/projects.json") as { projects: Record<ProjectId, Project> };
  const base = lang === "fr" ? "" : "../";
  const img = (name: string, alt: string, w: number, h: number, extra = "") =>
    `<img src="${base}img/${name}" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy" decoding="async"${extra}>`;
  const button = (href: string, label: string, kind = "") => `<a class="btn${kind}" href="${href}">${label}</a>`;

  const order = [...ORDER].sort((a, b) => projects[b].bytes - projects[a].bytes);
  // Without scripts the map is still right: the boxes in percent, for a landscape screen.
  const still = layout(order.map(id => projects[id].bytes), 200, 100);

  const tile = (id: ProjectId, i: number) => {
    const p = projects[id], box = still[i];
    return `<a class="tile ${id}${box.y ? "" : " top"}" href="#${id}" data-id="${id}" data-word="${NAMES[id]}" data-bytes="${p.bytes}" data-commits="${p.commits}"
      style="left:${box.x / 2}%;top:${box.y}%;width:${box.w / 2}%;height:${box.h}%">
      <span class="tile-art" aria-hidden="true">${tileArt(id, order, still)}</span>
      <span class="tile-top"><span class="tile-tag">${t.projects[id].tag}</span>
        <span class="tile-size" data-bytes-text="${megabytes(p.bytes, lang)}" data-commits-text="${t.map.commitsUnit(p.commits)}">${megabytes(p.bytes, lang)}</span></span>
      <span class="tile-name">${NAMES[id]}</span></a>`;
  };

  const facts = (id: ProjectId) => {
    const p = projects[id], c = t.projects[id];
    const list: [string, string][] = [
      [t.facts.version, p.release ? `${p.release.version}, ${lang === "fr" ? "le " : ""}${date(p.release.date, lang)}` : c.unreleased],
      [t.facts.runsOn, c.runsOn], [t.facts.writtenIn, c.writtenIn], [t.facts.tests, t.map.tests(p.tests.toLocaleString(lang))],
    ];
    if (c.license) list.push([t.facts.license, c.license]);
    return `<dl class="facts wrap">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  };

  const world = (id: ProjectId, actions: string, body: string) => {
    const c = t.projects[id];
    return `<section class="world ${id}" id="${id}" aria-label="${NAMES[id]}">
      <header class="world-head wrap">${heading(id)}</header>
      <div class="wrap intro"><p class="lead">${c.lead}</p>
        <div class="about">${c.about.map(p => `<p>${p}</p>`).join("")}<div class="actions">${actions}</div></div></div>
      ${body}${facts(id)}</section>`;
  };
  const github = (id: ProjectId) => `https://github.com/${projects[id].repo}`;

  const slider = (id: string, label: string, min: number, max: number, step: number, value: number) =>
    `<label class="slider" for="${id}"><span>${label}</span><output for="${id}" id="${id}-out"></output>
      <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;

  const track = world("track",
    button(`${github("track")}/releases/latest`, t.track.apk) + button("https://vidgame.github.io/Track/", t.track.web, " line") + button(github("track"), t.code, " line"),
    `<div class="lab" id="lab">
      <div class="wrap lab-head"><h3>${t.track.labTitle}</h3><p>${t.track.labText}</p></div>
      <div class="barbell" id="barbell" role="img" aria-label="${t.track.barLabel}" data-label="${t.track.barLabel}"></div>
      <div class="wrap lab-grid">
        <div class="sliders">${slider("load", t.track.load, 20, 200, 2.5, 75)}${slider("reps", t.track.reps, 1, 12, 1, 9)}${slider("rir", t.track.rir, 0, 4, 1, 0)}</div>
        <p class="result"><span>${t.track.result}</span><output id="e1rm" for="load reps rir"></output></p>
        <div class="table"><p id="table-label">${t.track.table}</p><ol id="repmax" aria-labelledby="table-label"></ol></div>
      </div>
    </div>
    <figure class="shots wrap">
      <div class="shots-row">
        ${img("track-desk.webp", t.track.shotAlts[3], 2000, 1250, ' class="desk"')}
        ${img("track-phone-home.webp", t.track.shotAlts[0], 620, 1342, ' class="phone p1"')}
        ${img("track-phone-ex.webp", t.track.shotAlts[1], 620, 1342, ' class="phone p2"')}
        ${img("track-phone-rec.webp", t.track.shotAlts[2], 620, 1342, ' class="phone p3"')}
      </div>
      <figcaption>${t.track.shots}</figcaption></figure>`);

  const letec = world("letec",
    button(`${github("letec")}/releases/latest`, t.letec.apk) + button("https://vidgame.github.io/letec-plus/", t.letec.web, " line") + button(github("letec"), t.code, " line"),
    `<div class="network waiting" id="network">
      <div class="net-stage"><canvas id="net-canvas" role="img" aria-label="${t.letec.mapLabel}"></canvas>
        <p class="net-status" id="net-status">${t.letec.loading}</p>
        <div class="net-read wrap"><div><p class="net-clock" id="net-clock"> </p><p class="net-count"><strong id="net-count"></strong> ${t.letec.running}</p></div></div>
      </div>
      <div class="wrap net-controls">
        <button type="button" class="btn" id="net-play" data-play="${t.letec.play}" data-pause="${t.letec.pause}">${t.letec.pause}</button>
        <div class="net-day"><svg id="net-histogram" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true"></svg>
          <input type="range" id="net-time" min="0" max="1439" step="1" aria-label="${t.letec.time}"></div>
        <div class="segments" id="net-places" role="group" aria-label="${t.letec.places}">${["", "Charleroi", "Liège", "Namur", "Mons"].map(city =>
          `<button type="button" data-city="${city}" aria-pressed="${!city}">${city || t.letec.region}</button>`).join("")}</div>
      </div>
      <p class="wrap small"><span id="net-date">${t.letec.day} ${networkDay(lang)}.</span> ${t.letec.credit} ${t.letec.unofficial}</p>
    </div>
    <div class="phones wrap" role="group" aria-label="${t.letec.screensLabel}" tabindex="0">${t.letec.screens.map(([title, alt], i) =>
      `<figure><figcaption>${title}</figcaption>${img(`letec-${["near", "stop", "trip", "plan"][i]}.webp`, alt, 720, 1363)}</figure>`).join("")}</div>
    <p class="wrap small phones-note">${t.letec.screensNote}</p>`);

  const voxline = world("voxline",
    projects.voxline.public
      ? (projects.voxline.release ? button(`${github("voxline")}/releases`, t.voxline.released) : "") + button(github("voxline"), t.code, " line")
      : `<p class="soon">${t.voxline.soon}</p>`,
    `<div class="talk" id="talk" data-audio="${base}audio/dialogue" data-play="${t.voxline.play}" data-pause="${t.voxline.pause}">
      <div class="wrap talk-text"><p class="talk-who" id="talk-who"></p><p class="talk-line" id="talk-line" lang="fr"></p><p class="talk-en" id="talk-en" lang="en"></p></div>
      <div class="talk-wave"><canvas id="talk-canvas" aria-hidden="true"></canvas>
        <input type="range" id="talk-time" min="0" max="23" step="0.05" value="0" aria-label="${t.voxline.timeline}"></div>
      <div class="wrap talk-controls"><button type="button" class="btn" id="talk-play">${t.voxline.play}</button>
        <div class="segments" id="talk-lang" role="group" aria-label="${t.voxline.language}">
          <button type="button" data-mode="fr" aria-pressed="false">${t.voxline.original}</button><button type="button" data-mode="en" aria-pressed="false">${t.voxline.english}</button><button type="button" data-mode="both" aria-pressed="true">${t.voxline.both}</button></div>
        <ul class="talk-speakers"><li>${t.voxline.speakers[0]}</li><li>${t.voxline.speakers[1]}</li></ul></div>
      <p class="wrap small">${t.voxline.hint}</p>
    </div>
    <figure class="wrap window">${img("voxline-desk.webp", t.voxline.shotAlt, 2000, 1250)}<figcaption>${t.voxline.shot}</figcaption></figure>`);

  const octet = world("octet", button(github("octet"), t.code),
    `<div class="wrap"><p class="demo-label" id="octet-label">${t.octet.demo}</p>
      <div class="octet-app" id="octet-app" role="group" aria-labelledby="octet-label"></div></div>`);

  const shared = `<section class="shared" id="shared"><div class="wrap">
      <div class="shared-head"><h2>${t.shared.title}</h2><p>${t.shared.text}</p></div>
      <table class="strip"><caption class="sr">${t.shared.title}</caption>
        <thead><tr>${LINES.map(id => `<th scope="col" class="${id}"><a href="#${id}">${NAMES[id]}</a></th>`).join("")}<td></td></tr></thead>
        <tbody>${t.shared.stations.map((s, row) => `<tr>${LINES.map((id, col) => {
          const rows = t.shared.stations.map((x, i) => x.lines.includes(id) ? i : -1).filter(i => i >= 0);
          const last = rows.at(-1)!, here = s.lines.includes(id);
          const track = row > last ? "" : row === last ? " to" : " on";
          const opens = here && s.lines.length > 1 && !LINES.slice(0, col).some(other => s.lines.includes(other));
          return `<td class="${id}${track}${here ? " stop" : ""}">${opens ? `<i class="link" style="--n:${s.lines.length}"></i>` : ""}${here ? `<b></b><span class="sr">${NAMES[id]}</span>` : ""}</td>`;
        }).join("")}<th scope="row"><strong>${s.name}</strong> <span>${s.text}</span></th></tr>`).join("")}</tbody></table>
    </div></section>`;

  const total = ORDER.reduce((sum, id) => sum + projects[id].bytes, 0);
  const body = `<a class="skip" href="#track">${t.skip}</a>
  <header class="band" id="map">
    <h1 class="wordmark">vidgame</h1>
    <p class="band-intro">${t.intro}</p>
    <nav class="band-nav"><a href="https://github.com/vidgame">${t.github}</a><a href="${t.otherLang.href}" hreflang="${t.otherLang.lang}" lang="${t.otherLang.lang}">${t.otherLang.label}</a></nav>
  </header>
  <main>
    <nav class="mosaic" id="mosaic" aria-label="${t.map.label}">${order.map(tile).join("")}</nav>
    <div class="legend"><span id="by">${t.map.by}</span>
      <div class="segments" id="metric" role="group" aria-labelledby="by">
        <button type="button" data-metric="bytes" aria-pressed="true">${t.map.bytes}</button><button type="button" data-metric="commits" aria-pressed="false">${t.map.commits}</button><button type="button" data-metric="equal" aria-pressed="false">${t.map.equal}</button></div>
      <button type="button" class="quiet" id="freeze" data-play="${t.map.play}" data-pause="${t.map.pause}">${t.map.pause}</button></div>
    ${track}${letec}${voxline}${octet}${shared}
  </main>
  <footer class="end"><div class="wrap end-grid"><h2>${t.end.title}</h2><div><p>${t.end.text}</p>
      <div class="actions">${button("https://github.com/vidgame", t.end.profile)}${button("https://github.com/vidgame/portfolio", t.end.source, " line")}</div></div></div>
    <p class="wrap small">${t.end.credits} ${t.letec.credit}</p>
    <div class="scale" aria-hidden="true">${order.map(id => `<i class="${id}" style="flex:${(100 * projects[id].bytes / total).toFixed(2)}"></i>`).join("")}</div></footer>
  <nav class="minimap" id="minimap" aria-label="${t.minimap}" hidden>${ORDER.map(id => `<a class="${id}" href="#${id}" title="${NAMES[id]}"><span class="sr">${NAMES[id]}</span></a>`).join("")}<a class="up" href="#map" aria-label="${t.back}">${t.backShort}</a></nav>
  <script type="application/json" id="copy">${JSON.stringify({ lang, base, octet: t.octet, failed: t.letec.failed, speakers: t.voxline.speakers }).replace(/</g, "\\u003c")}</script>`;

  const url = `${SITE}${lang === "fr" ? "" : "en/"}`;
  const head = `<title>${esc(t.title)}</title>
  <meta name="description" content="${esc(t.description)}">
  <link rel="canonical" href="${url}">
  <link rel="alternate" hreflang="fr" href="${SITE}"><link rel="alternate" hreflang="en" href="${SITE}en/">
  <link rel="icon" href="${base}favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="website"><meta property="og:url" content="${url}"><meta property="og:title" content="${esc(t.title)}">
  <meta property="og:description" content="${esc(t.description)}"><meta property="og:image" content="${SITE}img/share.png">
  <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`;
  return { head, body: lang === "fr" ? body.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0") : body };
}

/** What each tile shows behind its name. LETEC+ and Voxline are drawn by the scripts. */
function tileArt(id: ProjectId, order: ProjectId[], still: { x: number; y: number; w: number; h: number }[]): string {
  if (id === "track") {
    // The bench press of Track's demo data: 72 workouts, best estimated performance of each.
    const values = json("../data/bench.json") as number[];
    const low = Math.min(...values), high = Math.max(...values);
    const points = values.map((v, i) => [i / (values.length - 1) * 1000, 960 - (v - low) / (high - low) * 860]);
    return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="none"><path pathLength="1" d="${curve(points)}"/></svg>`;
  }
  if (id === "octet") {
    return `<span class="mini">${order.map((other, i) =>
      `<i class="${other}" style="left:${still[i].x / 2}%;top:${still[i].y}%;width:${still[i].w / 2}%;height:${still[i].h}%"></i>`).join("")}</span>`;
  }
  return `<canvas id="tile-${id}"></canvas>`;
}

/** Monotone curve through the points, as on Track's charts: it never goes past a real value. */
function curve(points: number[][]): string {
  const n = points.length, slope: number[] = [], tangent: number[] = new Array(n);
  for (let i = 0; i < n - 1; i++) slope.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
  tangent[0] = slope[0]; tangent[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) tangent[i] = slope[i - 1] * slope[i] <= 0 ? 0 : 2 * slope[i - 1] * slope[i] / (slope[i - 1] + slope[i]);
  let d = `M${points[0].map(v => v.toFixed(1)).join(" ")}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i], [x1, y1] = points[i + 1], third = (x1 - x0) / 3;
    d += `C${[x0 + third, y0 + tangent[i] * third, x1 - third, y1 - tangent[i + 1] * third, x1, y1].map(v => v.toFixed(1)).join(" ")}`;
  }
  return d;
}
