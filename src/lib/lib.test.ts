import assert from "node:assert/strict";
import { test } from "node:test";
import { inset, sessions, spot } from "./bench.ts";
import { worthTelling, type Commit } from "./changes.ts";
import { estimatedOneRepMax, loadFor, platesFor } from "./e1rm.ts";
import { brusselsMinute, edges, pace, parse, positions } from "./network.ts";
import { bytes, entries, largest, layout, unpack } from "./treemap.ts";

test("layout: every box has the area of its size, and they tile the whole surface", () => {
  const sizes = [3346038, 1390053, 330804, 139281];
  for (const [w, h] of [[1440, 600], [390, 560]]) {
    const boxes = layout(sizes, w, h);
    const total = sizes.reduce((a, b) => a + b);
    boxes.forEach((b, i) => assert.ok(Math.abs(b.w * b.h - w * h * sizes[i] / total) < 0.5));
    boxes.forEach(b => assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= w + 1e-6 && b.y + b.h <= h + 1e-6));
  }
  assert.deepEqual(layout([1], 10, 5), [{ x: 0, y: 0, w: 10, h: 5 }]);
  assert.deepEqual(layout([], 10, 5), []);
});

test("tree: folder sizes, sorting, dust gathered", () => {
  const root = unpack(["repo", [["a.ts", 10], ["src", [["b.ts", 50], ["c.ts", 40]]], ["empty", 0]]]);
  assert.equal(root.size, 100);
  assert.equal(root.files, 4);
  assert.deepEqual(root.children!.map(c => c.name), ["src", "a.ts", "empty"]);
  assert.equal(root.children![0].children![0].path, "repo\\src\\b.ts");
  assert.deepEqual(largest(root, 2).map(f => f.name), ["b.ts", "c.ts"]);
  const many = unpack(["r", Array.from({ length: 40 }, (_, i) => [`f${i}`, 100 - i] as [string, number])]);
  const shown = entries(many);
  assert.equal(shown.length, 29);
  assert.equal(shown.at(-1)!.count, 12);
  assert.equal(shown.reduce((s, e) => s + e.size, 0), many.size);
});

test("sizes are written as in Octet: 1 Mo, never 1000 Ko", () => {
  assert.equal(bytes(999_999, "fr"), "1\u00a0Mo");
  assert.equal(bytes(3_346_038, "fr"), "3,3\u00a0Mo");
  assert.equal(bytes(3_346_038, "en"), "3.3\u00a0MB");
  assert.equal(bytes(512, "fr"), "512\u00a0o");
});

test("estimated 1RM: the reference cases of Track", () => {
  assert.equal(estimatedOneRepMax(100, 1), 100);
  assert.ok(Math.abs(estimatedOneRepMax(100, 10)! - 133.3333) < 1e-3);
  assert.equal(estimatedOneRepMax(100, 12), 140);
  assert.equal(estimatedOneRepMax(100, 13), null);
  assert.equal(estimatedOneRepMax(100, 5, 2), estimatedOneRepMax(100, 7)); // 100 × 5 at RIR 2 counts as 100 × 7
  assert.equal(estimatedOneRepMax(100, 1, 8), estimatedOneRepMax(100, 5)); // at most 4 in reserve
  assert.equal(estimatedOneRepMax(50, 12, 1), estimatedOneRepMax(50, 12)); // 12 in total
  assert.ok(Math.abs(loadFor(estimatedOneRepMax(75, 9)!, 9) - 75) < 1e-9);
});

test("plates: every load from 20 to 200 kg can be put on the bar", () => {
  assert.deepEqual(platesFor(20), []);
  assert.deepEqual(platesFor(100), [25, 15]);
  for (let load = 20; load <= 200; load += 2.5) assert.equal(20 + 2 * platesFor(load).reduce((a, b) => a + b, 0), load);
});

/** Three stops in a row, one trip of 10 minutes at 08:00 and one that ends after midnight. */
function tinyNetwork(): ArrayBuffer {
  const arrays: [string, Uint8Array | Uint16Array][] = [
    ["x", Uint16Array.of(0, 100, 100)], ["y", Uint16Array.of(0, 0, 200)], ["length", Uint8Array.of(3)], ["metro", Uint8Array.of(1)],
    ["stops", Uint16Array.of(0, 1, 2)], ["shares", Uint8Array.of(0, 51, 255)],
    ["start", Uint16Array.of(480, 1430)], ["pattern", Uint16Array.of(0, 0)], ["duration", Uint16Array.of(10, 20)],
  ];
  const header = JSON.stringify({ day: "2026-12-22", width: 100, height: 200, cities: {},
    arrays: arrays.map(([n, a]) => [n, a instanceof Uint8Array ? "u8" : "u16", a.length]) });
  const head = Buffer.from(header.padEnd(Math.ceil(header.length / 4) * 4));
  const length = Buffer.alloc(4); length.writeUInt32LE(head.length);
  const body = arrays.map(([, a]) => { const b = Buffer.alloc(Math.ceil(a.byteLength / 4) * 4); Buffer.from(a.buffer).copy(b); return b; });
  const all = Buffer.concat([length, head, ...body]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer;
}

test("network: a vehicle is between the right stops, before and after midnight", () => {
  const net = parse(tinyNetwork()), out = new Float32Array(30);
  assert.equal(positions(net, 479, out), 0);
  assert.equal(positions(net, 481, out), 1); // a tenth of the trip: half of the first stretch
  assert.deepEqual([...out.slice(0, 3)], [50, 0, 1]);
  assert.equal(positions(net, 486, out), 1); // 60 %: half of the second one
  assert.deepEqual([...out.slice(0, 3)], [100, 100, 1]);
  assert.equal(positions(net, 495, out), 0);
  assert.equal(positions(net, 5, out), 1); // 00:05, the 23:50 trip is still running
  assert.equal(positions(net, 12, out), 0);
  assert.deepEqual([...edges(net)], [0, 1, 1, 1, 2, 1]);
});

test("the clock is the one of Brussels", () => {
  assert.equal(brusselsMinute(new Date("2026-12-23T09:30:00Z")), 630);
  assert.equal(brusselsMinute(new Date("2026-07-01T22:15:00Z")), 15);
});

test("the empty hours of the night go by quickly, the rest of the day at its own pace", () => {
  assert.equal(pace(1.6, 800), 1.6);
  assert.equal(pace(1.6, 60), 1.6);
  assert.ok(pace(1.6, 0) > 15);
  assert.ok(pace(1.6, 30) < pace(1.6, 5));
});

test("bench press: 72 workouts, the best set of each, and every point on the chart", () => {
  assert.equal(sessions.length, 72);
  const last = sessions.at(-1)!;
  assert.deepEqual([last.date, last.max, last.sets[last.best]], ["2026-12-16", 97.5, [75, 9]]);
  let highest = 0;
  for (const { max, record } of sessions) { assert.equal(record, max > highest); highest = Math.max(highest, max); }
  sessions.forEach((session, i) => {
    const [x, y] = spot(i);
    assert.ok(inset(x) > 0 && inset(x) < 1 && y > 0 && y < 1);
    const loaded = platesFor(session.sets[session.best][0]).reduce((a, b) => a + b, 0) * 2 + 20;
    assert.equal(loaded, session.sets[session.best][0]);
  });
});

test("latest changes: merges and robots are left out, only the title is kept", () => {
  const commit = (sha: string, message: string, parents: number, type = "User", name = "vidgame"): Commit =>
    ({ sha: sha.repeat(40), commit: { message, author: { date: "2026-12-23T14:19:06Z", name } }, author: { type }, parents: new Array(parents).fill({}) });
  assert.deepEqual(worthTelling([
    commit("a", "Merge pull request #1", 2), commit("b", "Version 1.0.1\n\nDetails", 1), commit("c", "Bump vite", 1, "Bot"), commit("d", "Bump three", 1, "User", "dependabot[bot]"),
    { ...commit("e", "First", 0), author: null },
  ]).map(({ sha, text }) => [sha, text]), [["bbbbbbb", "Version 1.0.1"], ["eeeeeee", "First"]]);
});
