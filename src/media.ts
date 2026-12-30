/**
 * Cloudflare Worker for the film and the audio only (see run_worker_first in wrangler.jsonc). Static assets ignore the Range
 * header there, and Safari does not play a video without partial answers: this cuts the part asked for.
 */
interface Env { ASSETS: { fetch(request: Request): Promise<Response> } }

/** First and last byte asked for, null for the whole file, "invalid" when the part is outside of the file. */
export function parseRange(header: string | null, size: number): [number, number] | null | "invalid" {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) return Number(match[2]) && size ? [Math.max(0, size - Number(match[2])), size - 1] : "invalid";
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (match[2] && Number(match[2]) < start) return null;
  return start < size ? [start, end] : "invalid";
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 200) return asset;
    const headers = new Headers(asset.headers);
    headers.set("Accept-Ranges", "bytes");
    const range = request.headers.get("Range");
    const validator = request.headers.get("If-Range");
    if (request.method !== "GET" || !range || (validator && validator !== headers.get("ETag")))
      return new Response(asset.body, { headers });

    const file = await asset.arrayBuffer();
    const part = parseRange(range, file.byteLength);
    if (!part) return new Response(file, { headers });
    headers.delete("Content-Length");
    if (part === "invalid") {
      headers.set("Content-Range", `bytes */${file.byteLength}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${part[0]}-${part[1]}/${file.byteLength}`);
    return new Response(file.slice(part[0], part[1] + 1), { status: 206, headers });
  },
};
