// Octet's map layout (Treemap.cs, Split): cut the list where both halves weigh about the same, cut the box across its
// longer side in the same proportion, repeat. The hero mosaic and the Octet demo both use it.

export interface Box { x: number; y: number; w: number; h: number }

/** One box per size, in the same order. Sizes are expected from the largest to the smallest, as in Octet. */
export function layout(sizes: readonly number[], width: number, height: number): Box[] {
  const boxes: Box[] = new Array(sizes.length);
  if (sizes.length && width > 0 && height > 0) {
    split(0, sizes.length, sizes.reduce((a, b) => a + b, 0), { x: 0, y: 0, w: width, h: height });
  }
  return boxes;

  function split(start: number, end: number, total: number, box: Box): void {
    if (end - start === 1) { boxes[start] = box; return; }
    let pivot = start + 1;
    let first = sizes[start];
    const half = total / 2;
    while (pivot < end - 1) {
      const next = first + sizes[pivot];
      if (Math.abs(next - half) >= Math.abs(first - half)) break;
      first = next;
      pivot++;
    }
    const fraction = first / total;
    if (box.w >= box.h) {
      const w = box.w * fraction;
      split(start, pivot, first, { ...box, w });
      split(pivot, end, total - first, { ...box, x: box.x + w, w: box.w - w });
    } else {
      const h = box.h * fraction;
      split(start, pivot, first, { ...box, h });
      split(pivot, end, total - first, { ...box, y: box.y + h, h: box.h - h });
    }
  }
}

/** tree.json: ["name", bytes] for a file, ["name", [children]] for a folder. */
export type Packed = [string, number | Packed[]];

export interface Item { name: string; size: number; path: string; files: number; children: Item[] | null; parent: Item | null }

/** The packed tree with the sizes of the folders added up, each folder sorted from the largest item to the smallest. */
export function unpack([name, content]: Packed, parent: Item | null = null): Item {
  const item: Item = { name, size: 0, path: parent?.path ? `${parent.path}\\${name}` : name, files: 0, children: null, parent };
  if (typeof content === "number") return Object.assign(item, { size: content, files: 1 });
  item.children = content.map(child => unpack(child, item)).sort((a, b) => b.size - a.size);
  for (const child of item.children) { item.size += child.size; item.files += child.files; }
  return item;
}

export interface Entry { item: Item | null; name: string; size: number; share: number; count: number }

/** What the map shows of a folder (Treemap.cs, Entries): 28 tiles at most, the dust gathered in one last tile. */
export function entries(folder: Item, limit = 28): Entry[] {
  const list: Entry[] = [];
  if (folder.size <= 0) return list;
  let otherSize = 0, otherCount = 0;
  for (const item of folder.children ?? []) {
    if (item.size <= 0) break;
    const share = 100 * item.size / folder.size;
    if (list.length === limit || (list.length >= 8 && share < 0.4)) { otherSize += item.size; otherCount++; continue; }
    list.push({ item, name: item.name, size: item.size, share, count: 1 });
  }
  if (otherCount) list.push({ item: null, name: "", size: otherSize, share: 100 * otherSize / folder.size, count: otherCount });
  return list;
}

/** Every file under a folder, largest first ("Gros fichiers"). */
export function largest(folder: Item, limit = 250): Item[] {
  const files: Item[] = [];
  const walk = (item: Item): void => { if (item.children) item.children.forEach(walk); else files.push(item); };
  walk(folder);
  return files.sort((a, b) => b.size - a.size).slice(0, limit);
}

/** Decimal units, as Octet writes them. */
export function bytes(size: number, lang: string): string {
  const units = lang === "fr" ? ["o", "Ko", "Mo", "Go"] : ["B", "KB", "MB", "GB"];
  let value = size, unit = 0;
  // 999.95 Ko would be written "1000 Ko": the next unit takes over a little earlier.
  while (value >= (unit ? 999.95 : 1000) && unit < units.length - 1) { value /= 1000; unit++; }
  return `${value.toLocaleString(lang, { maximumFractionDigits: unit && value < 100 ? 1 : 0 })}\u00a0${units[unit]}`;
}
