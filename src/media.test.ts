import assert from "node:assert/strict";
import test from "node:test";
import media, { parseRange } from "./media.ts";

test("film: the part of the file asked for", () => {
  assert.deepEqual(parseRange("bytes=0-1", 10), [0, 1]);
  assert.deepEqual(parseRange("bytes=4-", 10), [4, 9]);
  assert.deepEqual(parseRange("bytes=4-99", 10), [4, 9]);
  assert.deepEqual(parseRange("bytes=-3", 10), [7, 9]);
  assert.equal(parseRange("bytes=10-", 10), "invalid");
  for (const whole of [null, "bytes=-", "bytes=5-2", "bytes=0-1,4-5"]) assert.equal(parseRange(whole, 10), null);
});

test("film: partial, whole and impossible answers", async () => {
  const env = { ASSETS: { fetch: async () => new Response("0123456789", { headers: { ETag: '"a"' } }) } };
  const ask = (headers: Record<string, string>) => media.fetch(new Request("https://example.test/video/a.mp4", { headers }), env);
  const part = await ask({ Range: "bytes=2-4" });
  assert.deepEqual([part.status, part.headers.get("Content-Range"), await part.text()], [206, "bytes 2-4/10", "234"]);
  assert.equal((await ask({ Range: "bytes=10-" })).status, 416);
  for (const headers of [{}, { Range: "bytes=2-4", "If-Range": '"b"' }]) {
    const whole = await ask(headers as Record<string, string>);
    assert.deepEqual([whole.status, await whole.text()], [200, "0123456789"]);
  }
});
