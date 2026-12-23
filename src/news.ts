// The latest changes of each public project, asked to GitHub by the visitor's browser. The page is published with the
// list of the night before, so it already says something while GitHub answers, or if it does not.
import { worthTelling, type Change, type Commit } from "./lib/changes.ts";
import { page } from "./page.ts";

interface Kept { at: number; news: Record<string, Change[]> }

const FRESH = 10 * 60_000; // GitHub allows 60 questions an hour to each visitor: three every ten minutes at most
const CACHE = "portfolio.news", SEEN = "portfolio.seen";
const read = <T>(key: string): T | null => { try { return JSON.parse(localStorage.getItem(key)!) as T; } catch { return null; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private browsing */ } };

const relative = new Intl.RelativeTimeFormat(page.lang, { numeric: "auto" });
function ago(date: string): string {
  const minutes = Math.min(0, (Date.parse(date) - Date.now()) / 60_000);
  if (minutes > -60) return relative.format(Math.ceil(minutes), "minute");
  if (minutes > -60 * 24) return relative.format(Math.ceil(minutes / 60), "hour");
  if (minutes > -60 * 24 * 45) return relative.format(Math.ceil(minutes / 60 / 24), "day");
  return relative.format(Math.ceil(minutes / 60 / 24 / 30), "month");
}

const lists = [...document.querySelectorAll<HTMLElement>(".news[data-repo]")];
const names = page.names;
const news: Record<string, Change[]> = {};
for (const list of lists) {
  news[list.dataset.project!] = [...list.querySelectorAll("li")].map(li => ({ sha: li.dataset.sha!, date: li.querySelector("time")!.dateTime, text: li.querySelector("span")!.textContent! }));
}

/** What the visitor had already been shown the last time. */
const seen = read<Record<string, string>>(SEEN);
const isNew = (id: string, change: Change) => !!seen?.[id] && change.date > seen[id];

function draw(): void {
  for (const list of lists) {
    const id = list.dataset.project!, changes = news[id].slice(0, 3);
    list.querySelector("ul")!.replaceChildren(...changes.map(change => {
      const li = document.createElement("li"), link = document.createElement("a"), time = document.createElement("time"), text = document.createElement("span");
      li.dataset.sha = change.sha;
      li.classList.toggle("new", isNew(id, change));
      link.href = `https://github.com/${list.dataset.repo}/commit/${change.sha}`;
      time.dateTime = change.date;
      time.textContent = ago(change.date);
      text.lang = "fr"; // the language of my commits
      text.textContent = change.text;
      link.append(time, " ", text);
      li.append(link);
      return li;
    }));
    const tile = document.querySelector(`.tile.${id} .tile-news`);
    if (tile && changes[0]) tile.textContent = page.news.changed.replace("#", ago(changes[0].date));
  }
  const [id, last] = Object.entries(news).flatMap(([id, [first]]) => first ? [[id, first] as const] : []).sort(([, a], [, b]) => a.date < b.date ? 1 : -1)[0] ?? [];
  const now = document.getElementById("now");
  if (now && id && last) {
    const link = now.querySelector("a")!;
    link.href = `#${id}`;
    link.textContent = `${names[id]}, ${ago(last.date)}`;
    now.querySelector("span")!.textContent = last.text;
    now.hidden = false;
  }
}

/** For someone who comes back: which projects have moved in the meantime. */
function notify(): void {
  const notice = document.getElementById("notice")!;
  const moved = lists.map(list => list.dataset.project!).map(id => ({ id, count: news[id].filter(change => isNew(id, change)).length })).filter(({ count }) => count);
  if (moved.length) {
    notice.querySelector("ul")!.replaceChildren(...moved.map(({ id, count }) => {
      const li = document.createElement("li"), link = document.createElement("a"), name = document.createElement("strong");
      link.href = `#${id}`;
      link.className = id;
      name.textContent = names[id];
      link.append(name, " ", count === 1 ? page.news.one : page.news.many.replace("#", count >= 30 ? "30+" : String(count)));
      li.append(link);
      return li;
    }));
    notice.hidden = false;
  }
  write(SEEN, Object.fromEntries(Object.entries(news).filter(([, [first]]) => first).map(([id, [first]]) => [id, first.date])));
}

async function ask(): Promise<void> {
  const kept = read<Kept>(CACHE);
  let fresh = kept && Date.now() - kept.at < FRESH ? kept.news : null;
  if (!fresh) {
    const answers = await Promise.all(lists.map(async list => {
      const answer = await fetch(`https://api.github.com/repos/${list.dataset.repo}/commits?per_page=60`, { headers: { Accept: "application/vnd.github+json" } });
      if (!answer.ok) throw new Error(`GitHub: ${answer.status}`);
      return [list.dataset.project!, worthTelling(await answer.json() as Commit[])] as const;
    }));
    fresh = Object.fromEntries(answers);
    write(CACHE, { at: Date.now(), news: fresh } satisfies Kept);
  }
  for (const list of lists) if (fresh[list.dataset.project!]?.length) news[list.dataset.project!] = fresh[list.dataset.project!];
}

export function startNews(): void {
  draw();
  document.getElementById("notice")!.querySelector("button")!.addEventListener("click", () => { document.getElementById("notice")!.hidden = true; });
  document.getElementById("notice")!.querySelector("ul")!.addEventListener("click", () => { document.getElementById("notice")!.hidden = true; });
  const refresh = () => ask().then(draw, () => { /* the list of the night before stays */ });
  void refresh().then(notify);
  // A page left open catches up when the visitor comes back to it.
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void refresh(); });
}
