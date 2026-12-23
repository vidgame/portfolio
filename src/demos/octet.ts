// Octet, in the browser: the same map (layout, colours, 28 tiles at most) on the files of the public repositories.
import packed from "../data/tree.json";
import { bytes, entries, largest, layout, unpack, type Entry, type Item, type Packed } from "../lib/treemap.ts";
import { calm, byId, page, press } from "../page.ts";

/** Treemap.cs: the two ends of each tile's gradient, and its accent. */
const PALETTE = [["#354c8c", "#26345f", "#c2d0ff"], ["#235f59", "#1a4442", "#a0f1de"], ["#634a7b", "#423452", "#e8cbff"], ["#74483b", "#54352d", "#ffd1ba"],
  ["#2b5872", "#213f53", "#b2e4fc"], ["#704662", "#4f3249", "#f9c6e5"], ["#485d3c", "#35452f", "#d3eab4"], ["#6b5533", "#4d3e26", "#f5dca4"]];
type View = "map" | "list" | "files";

export function startOctet(): void {
  const t = page.octet;
  const app = byId("octet-app");
  app.innerHTML = `<div class="octet-bar"><button type="button" class="go" data-back>${t.back}</button><div class="crumbs"></div>
      <div class="octet-tabs"><button type="button" data-view="map" aria-pressed="true">${t.map}</button><button type="button" data-view="list" aria-pressed="false">${t.list}</button><button type="button" data-view="files" aria-pressed="false">${t.files}</button></div></div>
    <p class="octet-total" aria-live="polite"></p><div class="octet-view"></div>
    <div class="octet-status"><p>${t.select}</p><button type="button" class="go" data-copy hidden>${t.copy}</button></div>`;
  const find = <T extends HTMLElement>(selector: string) => app.querySelector<T>(selector)!;
  const back = find<HTMLButtonElement>("[data-back]"), crumbs = find(".crumbs"), tabs = find(".octet-tabs"), total = find(".octet-total"), stage = find(".octet-view");
  const status = find(".octet-status p"), copy = find<HTMLButtonElement>("[data-copy]");

  const root = unpack([t.root, packed as unknown as Packed[]]);
  for (const repo of root.children!) relabel(repo, repo.name);
  // Opens on the largest repository: a map with something to read. "Back" shows all three.
  let folder = root.children![0], view: View = "map";
  const past: Item[] = [root];
  const size = (n: number) => bytes(n, page.lang);
  const percent = (share: number) => (share / 100).toLocaleString(page.lang, { style: "percent", maximumFractionDigits: 1 });

  const select = (item: Item | null) => {
    status.textContent = item ? item.path : t.select;
    copy.hidden = !item;
    copy.textContent = t.copy;
  };
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(status.textContent!); copy.textContent = t.copied; } catch { /* the path stays on screen, to select by hand */ }
  });

  const open = (item: Item, from?: DOMRect) => {
    if (item === folder) return;
    past.push(folder);
    folder = item;
    show(from);
  };
  back.addEventListener("click", () => { const last = past.pop(); if (last) { folder = last; show(); } });
  tabs.addEventListener("click", event => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    press(tabs, button);
    view = button.dataset.view as View;
    show();
  });

  const show = (from?: DOMRect) => {
    back.disabled = !past.length;
    const way: Item[] = [];
    for (let at: Item | null = folder; at; at = at.parent) way.unshift(at);
    crumbs.replaceChildren(...way.map(item => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.name;
      if (item === folder) button.setAttribute("aria-current", "true");
      button.addEventListener("click", () => open(item));
      return button;
    }));
    total.innerHTML = `<strong>${size(folder.size)}</strong><span>${t.items[folder.files > 1 ? 1 : 0].replace("#", folder.files.toLocaleString(page.lang))}</span>`;
    select(folder === root ? null : folder);
    stage.classList.toggle("scroll", view !== "map");
    if (view === "map") showMap(from); else showRows(view === "list" ? folder.children!.filter(i => i.size) : largest(folder, 60));
  };

  let boxes: { el: HTMLElement; entry: Entry }[] = [];
  const arrange = () => {
    layout(boxes.map(b => b.entry.size), stage.clientWidth, stage.clientHeight).forEach(({ x, y, w, h }, i) => {
      const { el, entry } = boxes[i];
      Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      const [name, detail] = el.firstElementChild!.children as unknown as HTMLElement[];
      name.hidden = w < 46 || h < 36;
      detail.hidden = w < 74 || h < 58;
      el.title = `${entry.item?.name ?? t.other.replace("#", String(entry.count))}, ${size(entry.size)}, ${percent(entry.share)}`;
    });
  };
  const showMap = (from?: DOMRect) => {
    const list = entries(folder);
    boxes = list.map((entry, i) => {
      const el = document.createElement("button"), [a, b, c] = entry.item ? PALETTE[i % PALETTE.length] : ["#39485f", "#39485f", "#9fafc8"];
      el.type = "button";
      el.className = "box";
      el.style.cssText = `--a:${a};--b:${b};--c:${c}`;
      const inner = document.createElement("span"), name = document.createElement("strong"), detail = document.createElement("small");
      name.textContent = entry.item?.name ?? t.other.replace("#", String(entry.count));
      detail.textContent = `${size(entry.size)}, ${percent(entry.share)}`;
      inner.append(name, " ", detail);
      el.append(inner);
      el.setAttribute("aria-label", `${name.textContent} ${detail.textContent}`);
      el.addEventListener("click", () => {
        if (entry.item?.children) return open(entry.item, el.getBoundingClientRect());
        for (const other of boxes) other.el.removeAttribute("aria-pressed");
        el.setAttribute("aria-pressed", "true");
        select(entry.item);
      });
      return { el, entry };
    });
    const hadFocus = stage.contains(document.activeElement);
    stage.replaceChildren(...boxes.map(b => b.el));
    if (from && !calm.matches) {
      // The opened folder's tile spreads to the whole map, its content with it.
      const area = stage.getBoundingClientRect();
      layout(list.map(e => e.size), from.width, from.height).forEach(({ x, y, w, h }, i) =>
        Object.assign(boxes[i].el.style, { left: `${from.x - area.x + x}px`, top: `${from.y - area.y + y}px`, width: `${w}px`, height: `${h}px` }));
      stage.getBoundingClientRect();
    }
    arrange();
    if (hadFocus) boxes[0]?.el.focus({ preventScroll: true });
  };

  const showRows = (items: Item[]) => {
    const table = document.createElement("table");
    table.className = "octet-rows";
    table.innerHTML = `<thead><tr><th scope="col">${t.name}</th><th scope="col">${t.size}</th><th scope="col">${t.share}</th></tr></thead>`;
    const body = table.createTBody();
    for (const item of items) {
      const row = body.insertRow(), button = document.createElement("button");
      button.type = "button";
      button.textContent = item.name;
      if (view === "files") { const where = document.createElement("small"); where.textContent = item.parent!.path; button.append(where); }
      button.addEventListener("click", () => item.children ? open(item) : select(item));
      row.insertCell().append(button);
      row.insertCell().textContent = size(item.size);
      row.insertCell().textContent = percent(100 * item.size / folder.size);
    }
    stage.replaceChildren(table);
    stage.scrollTop = 0;
  };

  show();
  let width = stage.clientWidth;
  new ResizeObserver(() => { if (view === "map" && stage.clientWidth !== width) { width = stage.clientWidth; arrange(); } }).observe(stage);

  /** Paths start at the repository, not at the list of repositories. */
  function relabel(item: Item, path: string): void {
    item.path = path;
    item.children?.forEach(child => relabel(child, `${path}\\${child.name}`));
  }
}
