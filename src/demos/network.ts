// LETEC+: a day of the whole network, minute by minute.
import { brusselsMinute, positions } from "../lib/network.ts";
import { NetView, network, type Frame } from "../netview.ts";
import { animate, byId, calm, page, press } from "../page.ts";

const KM = 330; // about, in units of the network
const PLACES: Record<string, number> = { Charleroi: 26, Liège: 26, Namur: 24, Mons: 26 };

export async function startNetwork(): Promise<void> {
  const root = byId("network"), status = byId("net-status"), canvas = byId<HTMLCanvasElement>("net-canvas");
  const net = await network().catch(() => null);
  if (!net) {
    status.textContent = page.failed;
    return;
  }
  status.remove();
  root.classList.remove("waiting");
  await document.fonts.load('750 17px "Anybody Variable"').catch(() => []);

  const view = new NetView(canvas, net, { labels: true, dots: 2.1, cover: false });
  const time = byId<HTMLInputElement>("net-time"), clock = byId("net-clock"), counter = byId("net-count"), play = byId<HTMLButtonElement>("net-play");
  let minute = brusselsMinute(), playing = !calm.matches;
  let move: { from: Frame; to: Frame; t: number; end: Frame | null } | null = null;

  const text = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;
  const draw = () => {
    const count = view.draw(minute);
    clock.textContent = text(minute);
    counter.textContent = count.toLocaleString(page.lang);
    if (document.activeElement !== time || playing) time.value = String(Math.floor(minute));
    time.setAttribute("aria-valuetext", text(minute));
  };
  const wake = animate(canvas, seconds => {
    if (playing) minute = (minute + seconds * 1.6) % 1440;
    if (move) {
      move.t = Math.min(1, move.t + seconds / .9);
      const k = move.t < .5 ? 4 * move.t ** 3 : 1 - (-2 * move.t + 2) ** 3 / 2, { from, to } = move;
      const span = Math.exp(Math.log(from.span) * (1 - k) + Math.log(to.span) * k); // a steady zoom
      const s = from.span === to.span ? k : (from.span - span) / (from.span - to.span);
      view.frame = { x: from.x + (to.x - from.x) * s, y: from.y + (to.y - from.y) * s, span };
      if (move.t === 1) { view.frame = move.end; move = null; }
    }
    draw();
  }, () => playing || !!move);
  draw();
  new ResizeObserver(draw).observe(canvas);

  // The shape of the day, under the slider: how many vehicles are out at each minute.
  const seen = new Float32Array(net.start.length * 3);
  const day = Array.from({ length: 145 }, (_, i) => positions(net, i * 10 % 1440, seen));
  const top = Math.max(...day);
  byId("net-histogram").innerHTML = `<path d="M0 100${day.map((n, i) => `L${i * 10} ${(100 - 100 * n / top).toFixed(1)}`).join("")}L1440 100Z"/>`;

  const label = () => { play.textContent = playing ? play.dataset.pause! : play.dataset.play!; };
  label();
  play.addEventListener("click", () => { playing = !playing; label(); wake(); });
  time.addEventListener("input", () => { minute = Number(time.value); playing = false; label(); draw(); });

  const places = byId("net-places");
  places.addEventListener("click", event => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    press(places, button);
    const name = button.dataset.city!, city = net.cities[name];
    const whole = view.whole(canvas.clientWidth, canvas.clientHeight);
    const end = city ? { x: city[0], y: city[1], span: PLACES[name] * KM * Math.max(1, canvas.clientWidth / canvas.clientHeight) } : null;
    if (calm.matches) { view.frame = end; draw(); return; }
    move = { from: view.frame ?? whole, to: end ?? whole, t: 0, end };
    wake();
  });
}
