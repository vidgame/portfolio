// Measures the projects shown on the page and writes src/data/projects.json and src/data/tree.json.
//
//   node tools/stats.mjs                         clones the public repositories, asks GitHub for the releases
//   node tools/stats.mjs --local track=../Track  uses a clone already on this machine (repeatable)
//
// A project that cannot be read (Voxline until its beta, a network failure) keeps the numbers already in projects.json,
// so the page always builds.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const PROJECTS = { track: "norlide/Track", letec: "vidgame/letec-plus", octet: "norlide/octet", voxline: "norlide/voxline" };
const nameOf = slug => slug.split("/")[1];
/** Files whose bytes count as code. Lock files, images, data and prose do not. */
const CODE = /\.(kts?|java|rs|tsx?|m?js|cjs|cs|xaml|py|ps1|psm1|sh|cmd|css|html|rules)$/i;

/** One automated test: Kotlin and Rust attributes, node:test and Playwright calls, Python methods, xUnit attributes. */
const TEST = String.raw`^\s*(@Test\b|#\[(tokio::)?test\]|test\(["'\`]|def test_|\[(Fact|Theory))`;

const root = resolve(import.meta.dirname, "..");
const statsFile = resolve(root, "src/data/projects.json");
const treeFile = resolve(root, "src/data/tree.json");
const read = (file, fallback) => existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback;
const git = (dir, ...args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 ** 2 });

const local = {};
process.argv.forEach((arg, i, all) => {
  if (arg !== "--local") return;
  const [id, path] = all[i + 1].split("=");
  local[id] = resolve(path);
});

async function api(path) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "portfolio-stats" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const answer = await fetch(`https://api.github.com/${path}`, { headers });
  if (answer.status === 404) return null;
  if (!answer.ok) throw new Error(`GitHub answered ${answer.status} for ${path}`);
  return answer.json();
}

/** The files of the last commit as nested arrays: ["name", bytes] for a file, ["name", [children]] for a folder. */
function treeOf(name, files) {
  const folder = () => ({ files: [], folders: new Map() });
  const top = folder();
  for (const { path, size } of files) {
    const parts = path.split("/");
    let at = top;
    for (const part of parts.slice(0, -1)) {
      if (!at.folders.has(part)) at.folders.set(part, folder());
      at = at.folders.get(part);
    }
    at.files.push([parts.at(-1), size]);
  }
  const pack = node => [...[...node.folders].map(([n, child]) => [n, pack(child)]), ...node.files];
  return [name, pack(top)];
}

/** Commits per day, the oldest first: the activity shown under the presentation. */
function daysOf(dir) {
  const days = new Map();
  for (const day of git(dir, "log", "--format=%as").split("\n").filter(Boolean)) days.set(day, (days.get(day) ?? 0) + 1);
  return [...days].sort(([a], [b]) => a < b ? -1 : 1);
}

/** The last changes worth telling: neither merges nor robots. src/news.ts asks GitHub for the same list in the browser. */
function newsOf(dir) {
  return git(dir, "log", "--no-merges", "-80", "--format=%H%x09%aI%x09%an%x09%s").split("\n").filter(Boolean)
    .map(line => { const [sha, date, author, ...text] = line.split("\t"); return { sha: sha.slice(0, 7), date: new Date(date).toISOString(), author, text: text.join(" ") }; })
    .filter(({ author }) => !author.endsWith("[bot]")).slice(0, 3).map(({ sha, date, text }) => ({ sha, date, text }));
}

const before = read(statsFile, { projects: {} });
const trees = new Map(read(treeFile, []).map(tree => [tree[0], tree]));
const projects = {};
const cache = resolve(root, ".cache/repos");

for (const [id, slug] of Object.entries(PROJECTS)) {
  const repo = nameOf(slug);
  const known = before.projects[id];
  try {
    // undefined: GitHub did not answer. With a clone at hand, the rest can still be measured.
    const info = await api(`repos/${slug}`).catch(error => { if (local[id]) return undefined; throw error; });
    const isPublic = info === undefined ? known?.public ?? id !== "voxline" : !!info && !info.private;
    let dir = local[id];
    if (!dir) {
      if (!isPublic) throw new Error("not public yet");
      dir = resolve(cache, repo);
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(cache, { recursive: true });
      execFileSync("git", ["clone", "-q", "--single-branch", `https://github.com/${slug}`, dir], { stdio: "inherit" });
    }
    const files = git(dir, "ls-tree", "-r", "-l", "-z", "HEAD").split("\0").filter(Boolean).map(line => {
      const [meta, path] = line.split("\t");
      return { path, size: Number(meta.trim().split(/\s+/)[3]) || 0 };
    });
    // The latest full release, or the newest beta while there is only that.
    const release = info === undefined ? undefined : !isPublic ? null
      : await api(`repos/${slug}/releases/latest`) ?? (await api(`repos/${slug}/releases?per_page=5`))?.find(r => !r.draft) ?? null;
    projects[id] = {
      repo: slug,
      public: isPublic,
      bytes: files.filter(f => CODE.test(f.path)).reduce((sum, f) => sum + f.size, 0),
      files: files.length,
      tests: git(dir, "grep", "-hcE", TEST, "HEAD").split("\n").reduce((sum, n) => sum + Number(n), 0),
      commits: Number(git(dir, "rev-list", "--count", "HEAD")),
      days: daysOf(dir),
      // What a private repository is working on stays private too.
      news: isPublic ? newsOf(dir) : [],
      release: release === undefined ? known?.release ?? null
        : release && { version: release.tag_name.replace(/^v/, ""), date: release.published_at.slice(0, 10) },
    };
    // The file names of a private repository never leave it.
    if (isPublic) trees.set(repo, treeOf(repo, files)); else trees.delete(repo);
  } catch (error) {
    if (!known) throw error;
    console.warn(`${repo}: ${error.message}; keeping the numbers already written`);
    projects[id] = known;
  }
}

const text = JSON.stringify({ measured: new Date().toISOString().slice(0, 10), projects }, null, 2)
  .replace(/\[\s+("\d{4}-\d\d-\d\d"),\s+(\d+)\s+\]/g, "[$1, $2]"); // one day per line
writeFileSync(statsFile, text + "\n");
writeFileSync(treeFile, JSON.stringify(Object.values(PROJECTS).map(nameOf).filter(repo => trees.has(repo)).map(repo => trees.get(repo))) + "\n");
console.table(Object.fromEntries(Object.entries(projects).map(([id, { days, news, release, ...p }]) => [id, { ...p, days: days?.length, news: news?.length, release: release?.version }])));
