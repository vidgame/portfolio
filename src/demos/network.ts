// LETEC+: a day of the whole network, minute by minute.
import { brusselsMinute, pace } from "../lib/network.ts";
import { NetView, network } from "../netview.ts";
import { animate, byId, calm, page, press } from "../page.ts";

const KM = 330; // about, in units of the network
const PLACES: Record<string, number> = { Charleroi: 26, Liège: 26, Namur: 24, Mons: 26 };

export async function startNetwork(): Promise<void> {
  const root = byId("network"), status = byId("net-status"), canvas = byId<HTMLCanvasElement>("net-canvas");
  const source = await network().catch(() => null);
  if (!source) {
    status.textContent = page.failed;
    return;
  }
  status.remove();
  root.classList.remove("waiting");
  await document.fonts.load('750 17px "Anybody Variable"').catch(() => []);

  const { net } = source, view = new NetView(canvas, source, { labels: true, dots: 2.1, cover: false, fade: () => [0, 28, 28] });
  const time = byId<HTMLInputElement>("net-time"), clock = byId("net-clock"), counter = byId("net-count"), play = byId<HTMLButtonElement>("net-play");
  const number = new Intl.NumberFormat(page.lang);
  let minute = brusselsMinute(), playing = !calm.matches, vehicles = 0, said = "";

  const text = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;
  const draw = () => {
    vehicles = view.draw(minute);
    const now = `${text(minute)} ${vehicles}`;
    if (now === said) return;
    said = now;
    clock.textContent = text(minute);
    counter.textContent = number.format(vehicles);
    if (document.activeElement !== time || playing) time.value = String(Math.floor(minute));
    time.setAttribute("aria-valuetext", text(minute));
  };
  const wake = animate(canvas, seconds => {
    if (playing) minute = (minute + seconds * pace(1.6, vehicles)) % 1440;
    if (view.moving) view.advance(seconds);
    draw();
  }, () => playing || view.moving);
  view.onpicture = () => { if (!playing && !view.moving) draw(); };
  draw();
  new ResizeObserver(draw).observe(canvas);

  // The shape of the day, under the slider: how many vehicles are out at each minute.
  const top = Math.max(...source.day);
  byId("net-histogram").innerHTML = `<path d="M0 100${source.day.map((n, i) => `L${i * 10} ${(100 - 100 * n / top).toFixed(1)}`).join("")}L1440 100Z"/>`;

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
    const shape = Math.max(1, canvas.clientWidth / canvas.clientHeight);
    view.go(city ? { x: city[0], y: city[1], span: PLACES[name] * KM * shape } : null, calm.matches ? 1 : 0);
    if (calm.matches) draw(); else wake();
  });
}
