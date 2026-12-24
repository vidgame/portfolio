// Turns the copy and the measured numbers into the HTML of the page. Runs at build time (vite.config.ts): the page is
// complete before any script, and the scripts only add what moves.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { inset, sessions, spot } from "../lib/bench.ts";
import { ink } from "../lib/fit.ts";
import { en, fr, type Copy, type Lang, type ProjectId } from "./copy.ts";

/** Where the page is published: search engines and shared links need the full address. */
const SITE = "https://vidgame.github.io/portfolio/";

/** Where each app is in the picture, in percent, and the size of its picture alone (for phones). */
interface Lineup { ratio: [number, number]; apps: Record<ProjectId, { box: number[]; small: number; large: number; alone: [number, number] }> }

interface Project { repo: string; public: boolean; bytes: number; files: number; tests: number; commits: number; days: [string, number][]; news: { sha: string; date: string; text: string }[]; release: { version: string; date: string } | null }

const json = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const NAMES: Record<ProjectId, string> = { track: "Track", letec: "LETEC+", voxline: "Voxline", octet: "Octet" };
/** The icon of the Android app, with the ink and the ground of the page in place of its blue and white. */
const letecLogo = (label: string) => `<svg viewBox="18 18 72 72" width="132" height="132" role="img" aria-label="${label}"><path fill="var(--fg)" d="M18 18h72v72H18z"/>
  <path fill="var(--bg)" transform="translate(26.5 27.2) scale(.55)" d="M20,19 H71 V15.4 C71,14.3 72.2,13.8 73.1,14.4 L89.2,24.7 C90.2,25.3 90.2,26.7 89.2,27.3 L73.1,37.6 C72.2,38.2 71,37.7 71,36.6 V33 H58 C56.2,33 55,34.2 55,36 V73.2 C55,74.2 54.5,75.1 53.7,75.7 L44.3,82 C42.8,83 41,82 41,80.1 V36 C41,34.2 39.8,33 38,33 H12.4 C11.1,33 10.4,31.5 11.2,30.4 L18.1,20 C18.5,19.4 19.2,19 20,19 Z"/></svg>`;
const ORDER: ProjectId[] = ["track", "letec", "voxline", "octet"];
const LINES: ProjectId[] = ["letec", "track", "voxline", "octet"];

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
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
  const { projects, measured } = json("../data/projects.json") as { measured: string; projects: Record<ProjectId, Project> };
  const base = lang === "fr" ? "" : "../";
  const img = (name: string, alt: string, w: number, h: number, extra = "") =>
    `<img src="${base}img/${name}" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy" decoding="async"${extra}>`;
  const button = (href: string, label: string, kind = "") => `<a class="btn${kind}" href="${href}">${label}</a>`;

  const order = [...ORDER].sort((a, b) => projects[b].bytes - projects[a].bytes);
  // ---- the four apps on their devices (tools/lineup.py): one picture with the screens off, and each app's own screens over it
  const { ratio, apps: shots } = json("../data/lineup.json") as Lineup;
  const percent = ([x, y, w, h]: number[]) => `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
  // Each name starts where its app starts in the picture.
  const columns = ORDER.map((id, i) => `${(shots[id].box[0] - (i ? shots[ORDER[i - 1]].box[0] : 0)).toFixed(2)}%`).join(" ") + " 1fr";
  const own = (id: ProjectId) => id === "track" && lang === "en" ? "app-track-en" : `app-${id}`; // the only app with screens in English
  const srcset = (name: string, small: number, large: number) => `src="${base}img/${name}-1600.webp" srcset="${base}img/${name}-1600.webp ${small}w, ${base}img/${name}.webp ${large}w"`;
  const lineup = `<section class="apps" id="projects" aria-labelledby="projects-title"><div class="lineup" id="lineup" style="--left:${shots.track.box[0]}%;--right:${(100 - shots.octet.box[0] - shots.octet.box[2]).toFixed(2)}%;--columns:${columns}">
    <header><h2 id="projects-title">${t.apps.title}</h2><p>${t.apps.text}</p></header>
    <nav aria-labelledby="projects-title">
      <div class="shot" style="aspect-ratio:${ratio[0]}/${ratio[1]}">
        <img ${srcset("apps", 1600, ratio[0])} sizes="(max-width: 2000px) 110vw, 2200px" width="${ratio[0]}" height="${ratio[1]}" alt="${esc(t.apps.picture)}" loading="lazy" decoding="async">
        ${ORDER.map(id => `<img class="lit ${id}" style="${percent(shots[id].box)}" ${srcset(own(id), shots[id].small, shots[id].large)} sizes="${Math.round(shots[id].box[2])}vw" alt="" loading="lazy" decoding="async">`).join("")}
        ${ORDER.map(id => `<a class="hit ${id}" style="${percent(shots[id].box)}" href="#${id}" data-id="${id}" tabindex="-1" aria-hidden="true"></a>`).join("")}
      </div>
      <ul>${ORDER.map(id => `<li><a class="app ${id}" href="#${id}" data-id="${id}">
        <img class="app-alone" src="${base}img/${own(id)}-alone.webp" width="${shots[id].alone[0]}" height="${shots[id].alone[1]}" alt="" loading="lazy" decoding="async">
        <span class="app-name"><img class="app-icon" src="${base}img/icon-${id}.webp" width="144" height="144" alt="" loading="lazy" decoding="async"><strong>${NAMES[id]}</strong></span>
        <span>${t.projects[id].tag}</span><span class="app-where">${t.projects[id].runsOn}</span><span class="app-news">${projects[id].public ? "" : t.projects[id].unreleased}</span></a></li>`).join("")}</ul>
    </nav></div></section>`;

  const facts = (id: ProjectId) => {
    const p = projects[id], c = t.projects[id];
    const list: [string, string][] = [
      [t.facts.version, p.release ? `${p.release.version}, ${lang === "fr" ? "le " : ""}${date(p.release.date, lang)}` : c.unreleased],
      [t.facts.runsOn, c.runsOn], [t.facts.writtenIn, c.writtenIn], [t.facts.tests, t.facts.testsCount(p.tests.toLocaleString(lang))],
    ];
    if (c.license) list.push([t.facts.license, c.license]);
    return `<dl class="facts wrap">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  };

  /** The latest changes, as of the last publication. news.ts brings them up to date in the browser. */
  const news = (id: ProjectId) => {
    const p = projects[id];
    if (!p.public || !p.news.length) return "";
    return `<div class="news" data-project="${id}" data-repo="${p.repo}"><h3>${t.news.title}</h3><ul>${p.news.map(change =>
      `<li data-sha="${change.sha}"><a href="https://github.com/${p.repo}/commit/${change.sha}"><time datetime="${change.date}">${date(change.date.slice(0, 10), lang)}</time> <span lang="fr">${esc(change.text)}</span></a></li>`).join("")}</ul></div>`;
  };
  const screens = (id: "letec", names: [file: string, w: number, h: number][]) => {
    const { screens, screensLabel, screensNote } = t[id];
    return `<div class="phones wrap" role="group" aria-label="${screensLabel}" tabindex="0">${screens.map(([title, alt], i) =>
      `<figure><figcaption>${title}</figcaption>${img(names[i][0], alt, names[i][1], names[i][2])}</figure>`).join("")}</div>
    <p class="wrap small phones-note">${screensNote}</p>`;
  };

  const world = (id: ProjectId, actions: string, body: string) => {
    const c = t.projects[id];
    return `<section class="world ${id}" id="${id}" aria-label="${NAMES[id]}">
      <header class="world-head wrap">${heading(id)}</header>
      <div class="wrap intro"><div class="lead">${id === "letec" ? letecLogo(t.letec.logo) : ""}<p>${c.lead}</p></div>
        <div class="about">${c.about.map(p => `<p>${p}</p>`).join("")}<div class="actions">${actions}</div></div>${news(id)}</div>
      ${body}</section>`;
  };
  const github = (id: ProjectId) => `https://github.com/${projects[id].repo}`;

  // ---- Track: a scene, then the screens of the app, in the world of its own film
  const points = sessions.map((_, i) => { const [x, y] = spot(i); return [inset(x) * 1000, y * 1000]; }), line = curve(points);
  const still = (name: string, alt: string) => `<picture><source media="(max-aspect-ratio: 9/10)" srcset="${base}img/track-${name}-tall.webp" width="780" height="1688">${img(`track-${name}.webp`, alt, 1920, 1200)}</picture>`;
  const tones = ["cyan", "gold", "violet", "orange", "cyan", "white"], files = ["chart", "month", "records", "timer", "home", "desk"];
  const signal = `<svg viewBox="0 0 52 14" aria-hidden="true"><path d="M0 14 14 0v14zM19 5a12 12 0 0 1 16 0l-8 9zM41 2h2V0h4v2h2v12h-8z"/></svg>`;
  const track = `<section class="world track" id="track" aria-label="${NAMES.track}">
    <header class="world-head wrap">${heading("track")}</header>
    <div class="stage" id="stage"><div class="stage-pin">
      <canvas id="stage-canvas" aria-hidden="true"></canvas>
      <div class="act act-plate">${still("plate", t.track.stills[0])}
        <div class="wrap act-words"><h3>${t.track.first}</h3><p>${t.projects.track.lead}</p>
          <div class="actions">${button(`${github("track")}/releases/latest`, t.track.apk)}${button("https://vidgame.github.io/Track/", t.track.web, " line")}</div>
          <a class="film-open" id="film-open" href="${base}video/track-${lang}.mp4">${t.track.film}</a></div></div>
      <div class="act act-bar">${still("bar-75", t.track.stills[1])}
        <div class="curve"><svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path d="${line}"/></svg>
          <svg class="curve-lit" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${`<path d="${line}"/>`.repeat(6)}</svg>
          <input type="range" id="stage-day" min="0" max="${sessions.length - 1}" value="${sessions.length - 1}" aria-label="${t.track.dayLabel}"></div>
        <div class="wrap read"><h3>${t.track.second}</h3><p class="read-date" id="stage-date" data-record="${t.track.record}"></p>
          <p class="read-max"><output id="stage-weight" for="stage-day"></output> <span id="stage-side" data-text="${t.track.side}"></span></p><p class="read-sets" id="stage-sets"></p></div>
        <div class="curve-tag" aria-hidden="true"><i id="stage-mark"></i><b id="stage-max" data-text="${t.track.estimated}"></b></div>
        <p class="stage-hint">${t.track.hint}</p></div>
    </div></div>
    <dialog class="film" id="film" aria-label="${t.track.film}"><video src="${base}video/track-${lang}.mp4" poster="${base}img/track-film-${lang}.webp" width="720" height="1280" preload="none" controls playsinline></video>
      <form method="dialog"><button class="btn line">${t.track.close}</button></form></dialog>
    <div class="shows" id="shows" data-tone="cyan"><div class="wrap">
      <div class="shows-list" role="tablist" aria-label="${t.track.showsLabel}">${t.track.shows.map(([word, text], i) =>
        `<button role="tab" id="show-tab-${i}" aria-controls="show-${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}" data-tone="${tones[i]}"><strong>${word}</strong><span>${text}</span></button>`).join("")}</div>
      <div class="shows-text">${t.track.shows.map(([, text], i) => `<p${i ? " hidden" : ""}>${text}</p>`).join("")}</div>
      <div class="shows-room"><i class="tube" aria-hidden="true"></i><i class="tube" aria-hidden="true"></i>
        <div class="shows-row" id="shows-row" tabindex="0" role="group" aria-label="${t.track.showsLabel}">${t.track.shows.map(([, , alt], i) => `<div class="device ${files[i] === "desk" ? "desktop" : "phone"}${files[i] === "month" ? " gold" : ""}${i ? "" : " on"}" role="tabpanel" id="show-${i}" aria-labelledby="show-tab-${i}">${
          files[i] === "desk" ? `<picture><source media="(max-width: 640px)" srcset="${base}img/track-desk-tall.webp" width="1440" height="2256">${img("track-desk.webp", alt, 2048, 1280)}</picture>` : `<p class="phone-top" aria-hidden="true">18:42${signal}</p>${img(`track-${files[i]}-${lang}.webp`, alt, 900, 1898)}`}</div>`).join("")}</div></div>
      <p class="small shows-note">${t.track.note}</p></div></div>
    <div class="wrap intro track-about">${news("track")}<div class="about">${t.projects.track.about.map(p => `<p>${p}</p>`).join("")}<div class="actions">${button(`https://track-44dc4.web.app/${lang === "en" ? "en/" : ""}`, t.track.site, " line")}${button(github("track"), t.code, " line")}</div></div></div>
    ${facts("track")}</section>`;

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
    ${screens("letec", [["letec-near.webp", 900, 1898], ["letec-stop.webp", 900, 1898], ["letec-options.webp", 900, 1898], ["letec-plan.webp", 900, 1898]])}
    ${facts("letec")}`);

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
    <figure class="wrap window">${img("voxline-desk.webp", t.voxline.shotAlt, 2000, 1250)}<figcaption>${t.voxline.shot}</figcaption></figure>
    ${facts("voxline")}`);

  const octet = world("octet", button(github("octet"), t.code),
    `<div class="wrap"><p class="demo-label" id="octet-label">${t.octet.demo}</p>
      <div class="octet-app" id="octet-app" role="group" aria-labelledby="octet-label"></div></div>
    ${facts("octet")}`);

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
  // ---- who makes them, and the work of each day since the first commit
  const first = ORDER.map(id => projects[id].days[0][0]).sort()[0], count = ORDER.reduce((sum, id) => sum + projects[id].commits, 0);
  const days: string[] = [];
  for (let day = new Date(`${first}T12:00:00Z`); day.toISOString().slice(0, 10) <= measured; day = new Date(day.getTime() + 86_400_000)) days.push(day.toISOString().slice(0, 10));
  const per = Object.fromEntries(ORDER.map(id => [id, new Map(projects[id].days)])) as Record<ProjectId, Map<string, number>>;
  const work = days.slice(-90).map(day => ({ day, parts: ORDER.map(id => [id, per[id].get(day) ?? 0] as const).filter(([, n]) => n) }));
  const most = Math.max(...work.map(({ parts }) => parts.reduce((sum, [, n]) => sum + n, 0)));
  const chip = (id: ProjectId) => `<a class="chip ${id}" href="#${id}" data-id="${id}"><span>${NAMES[id]}</span></a>`;
  const me = `<section class="me" id="moi">
    <nav class="me-nav wrap"><a href="https://github.com/vidgame">${t.github}</a><a href="${t.otherLang.href}" hreflang="${t.otherLang.lang}" lang="${t.otherLang.lang}">${t.otherLang.label}</a></nav>
    <div class="wrap me-words"><h1>${t.me.hello}</h1> <p>${t.me.line.replace(/\{(\w+)\}/g, (_, id) => chip(id as ProjectId))}</p></div>
    <div class="wrap me-foot"><p>${t.me.how}</p><p class="now" id="now" hidden>${t.me.now} <a href="#projects"></a><span lang="fr"></span></p><a class="btn" href="#projects">${t.me.go}</a></div>
    <figure class="work"><figcaption class="wrap"><strong>${t.me.commits(count.toLocaleString(lang), date(first, lang))}</strong></figcaption>
      <div class="work-days" role="img" aria-label="${t.me.activity}">${work.map(({ day, parts }, i) =>
        `<span style="--i:${i}" title="${date(day, lang)}${parts.map(([id, n]) => `, ${NAMES[id]} ${n}`).join("")}">${parts.map(([id, n]) => `<i class="${id}" style="height:${(100 * n / most).toFixed(2)}%"></i>`).join("")}</span>`).join("")}</div></figure>
  </section>`;

  const body = `<a class="skip" href="#track">${t.skip}</a>
  <main>
  ${me}
  ${lineup}
    ${track}${letec}${voxline}${octet}${shared}
  </main>
  <footer class="end"><div class="wrap end-grid"><h2>${t.end.title}</h2><div><p>${t.end.text}</p>
      <div class="actions">${button("https://github.com/vidgame", t.end.profile)}${button("https://github.com/vidgame/portfolio", t.end.source, " line")}</div></div></div>
    <p class="wrap small">${t.end.credits} ${t.letec.credit}</p>
    <div class="scale" aria-hidden="true">${order.map(id => `<i class="${id}" style="flex:${(100 * projects[id].bytes / total).toFixed(2)}"></i>`).join("")}</div></footer>
  <nav class="minimap" id="minimap" aria-label="${t.minimap}" hidden>${ORDER.map(id => `<a class="${id}" href="#${id}" title="${NAMES[id]}"><span class="sr">${NAMES[id]}</span></a>`).join("")}<a class="up" href="#projects" aria-label="${t.back}">${t.backShort}</a></nav>
  <aside class="notice" id="notice" role="status" hidden><p>${t.news.since}</p><ul></ul><button type="button">${t.news.close}</button></aside>
  <script type="application/json" id="copy">${JSON.stringify({ lang, base, names: NAMES, news: t.news, octet: t.octet, failed: t.letec.failed, speakers: t.voxline.speakers }).replace(/</g, "\\u003c")}</script>`;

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
