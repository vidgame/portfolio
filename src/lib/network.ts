// Reads public/data/network.bin (tools/build_network.py) and says where every vehicle should be at a given minute.

export interface Network {
  day: string; width: number; height: number; cities: Record<string, [number, number]>;
  x: Uint16Array; y: Uint16Array;
  /** Per pattern: number of stops, metro or not, and where its stops begin in `stops` and `shares`. */
  length: Uint8Array; metro: Uint8Array; offset: Uint32Array;
  stops: Uint16Array; shares: Uint8Array;
  start: Uint16Array; pattern: Uint16Array; duration: Uint16Array;
  /** The longest trip, in minutes: no trip started before `now - longest` is still running. */
  longest: number;
}

export function parse(buffer: ArrayBuffer): Network {
  const headerLength = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headerLength)));
  let at = 4 + headerLength;
  const arrays: Record<string, Uint8Array | Uint16Array> = {};
  for (const [name, type, count] of header.arrays as [string, "u8" | "u16", number][]) {
    arrays[name] = type === "u8" ? new Uint8Array(buffer, at, count) : new Uint16Array(buffer, at, count);
    at += Math.ceil(arrays[name].byteLength / 4) * 4;
  }
  const length = arrays.length as unknown as Uint8Array;
  const offset = new Uint32Array(length.length);
  for (let i = 1; i < offset.length; i++) offset[i] = offset[i - 1] + length[i - 1];
  const duration = arrays.duration as Uint16Array;
  return { day: header.day, width: header.width, height: header.height, cities: header.cities, ...arrays, length, offset,
    longest: duration.reduce((a, b) => Math.max(a, b), 0) } as unknown as Network;
}

export async function load(url: string): Promise<Network> {
  const answer = await fetch(url);
  if (!answer.ok || !answer.body) throw new Error(`network.bin: ${answer.status}`);
  return parse(await new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

/**
 * Writes the position of every vehicle running at `minute` (0 to 1440) into `out` as x, y, metro triples, and returns how
 * many there are. Trips of the evening before still on the road after midnight are included.
 */
export function positions(net: Network, minute: number, out: Float32Array): number {
  let count = 0;
  for (const now of [minute, minute + 1440]) {
    let i = lowerBound(net.start, now - net.longest);
    for (; i < net.start.length && net.start[i] <= now; i++) {
      const elapsed = (now - net.start[i]) / net.duration[i];
      if (elapsed > 1) continue;
      if ((count + 1) * 3 > out.length) return count;
      const p = net.pattern[i], from = net.offset[p], to = from + net.length[p] - 1;
      const share = elapsed * 255;
      let s = from;
      while (s < to - 1 && net.shares[s + 1] <= share) s++;
      const a = net.shares[s], b = net.shares[s + 1];
      const t = b > a ? Math.min(1, Math.max(0, (share - a) / (b - a))) : 0;
      const m = net.stops[s], n = net.stops[s + 1];
      out[count * 3] = net.x[m] + (net.x[n] - net.x[m]) * t;
      out[count * 3 + 1] = net.y[m] + (net.y[n] - net.y[m]) * t;
      out[count * 3 + 2] = net.metro[p];
      count++;
    }
  }
  return count;
}

/** First index whose value is at least `value`, in a sorted array. */
function lowerBound(sorted: Uint16Array, value: number): number {
  let low = 0, high = sorted.length;
  while (low < high) { const mid = (low + high) >> 1; if (sorted[mid] < value) low = mid + 1; else high = mid; }
  return low;
}

/** Each stretch between two stops once, however many lines share it: [from, to, metro, from, to, metro…]. */
export function edges(net: Network): Uint32Array {
  const seen = new Map<number, number>();
  for (let p = 0; p < net.length.length; p++) {
    for (let s = net.offset[p]; s < net.offset[p] + net.length[p] - 1; s++) {
      const a = Math.min(net.stops[s], net.stops[s + 1]), b = Math.max(net.stops[s], net.stops[s + 1]);
      const key = a * 65536 + b;
      seen.set(key, Math.max(seen.get(key) ?? 0, net.metro[p]));
    }
  }
  const list = new Uint32Array(seen.size * 3);
  let i = 0;
  for (const [key, metro] of seen) { list[i++] = Math.floor(key / 65536); list[i++] = key % 65536; list[i++] = metro; }
  return list;
}

/** Minutes since midnight in Brussels, whatever the visitor's time zone. */
export function brusselsMinute(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const value = (type: string) => Number(parts.find(p => p.type === type)?.value);
  return value("hour") * 60 + value("minute");
}

/**
 * Minutes of timetable per second of animation. At night almost nothing runs: the hours go by faster until the first
 * buses, or the map would look frozen.
 */
export const pace = (day: number, vehicles: number) => day * (1 + 11 * Math.max(0, 1 - vehicles / 60));
