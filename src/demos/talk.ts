// Voxline: its demo conversation, as the app transcribed it. The word being said lights up; the timeline can be dragged.
import dialogue from "../data/dialogue.json";
import { byId, page, press, sharpen } from "../page.ts";

type Word = [text: string, start: number, end: number, doubt?: number];
const { utterances, speakers, peaks, rate, duration } = dialogue;

export function startTalk(): void {
  const root = byId("talk"), who = byId("talk-who"), line = byId("talk-line"), english = byId("talk-en");
  const canvas = byId<HTMLCanvasElement>("talk-canvas"), slider = byId<HTMLInputElement>("talk-time"), play = byId<HTMLButtonElement>("talk-play");
  root.dataset.mode = "both";

  const audio = new Audio();
  audio.preload = "none";
  audio.src = `${root.dataset.audio}.${audio.canPlayType('audio/webm; codecs="opus"') ? "webm" : "m4a"}`;

  // Until someone presses play, the page shows a moment from the middle.
  let time = 18.45, touched = false, playing = false, shown = -1, frame = 0;

  const render = () => {
    let index = utterances.findLastIndex(u => time >= u.start - .15);
    if (index < 0) index = 0;
    const { speaker, words, en } = utterances[index];
    if (index !== shown) {
      shown = index;
      root.style.setProperty("--voice", speakers[speaker].color);
      who.textContent = page.speakers[speaker];
      english.textContent = en;
      line.replaceChildren(...(words as Word[]).flatMap(([text, start, , doubt]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = text;
        if (doubt) button.classList.add("doubt");
        button.addEventListener("click", () => seek(start + .01));
        return [button, " "];
      }));
    }
    const buttons = line.children;
    (words as Word[]).forEach(([, start, end], i) => {
      buttons[i].classList.toggle("said", time >= start);
      buttons[i].classList.toggle("now", time >= start && time < Math.max(end, start + .12));
    });
    slider.value = String(time);
    slider.setAttribute("aria-valuetext", `${Math.floor(time)} s, ${page.speakers[speaker]}`);
    draw();
  };

  const draw = () => {
    const { ctx, w, h } = sharpen(canvas);
    ctx.clearRect(0, 0, w, h);
    const x = (t: number) => t / duration * w, wave = h * .56, middle = wave / 2, gap = w < 640 ? 4 : 6, bar = gap - 2;
    for (let px = 0; px < w; px += gap) {
      const from = px / w * duration, k = Math.floor(from * rate), n = Math.max(1, Math.ceil(gap / w * duration * rate));
      let peak = 0;
      for (let i = k; i < k + n; i++) peak = Math.max(peak, peaks[i] ?? 0);
      const voice = utterances.find(u => from >= u.start - .05 && from <= u.end);
      ctx.globalAlpha = from <= time ? 1 : .4;
      ctx.fillStyle = voice ? speakers[voice.speaker].color : "#5d6678";
      const tall = Math.max(2, peak / 255 * wave * .92);
      ctx.fillRect(px, middle - tall / 2, bar, tall);
    }
    // One lane per voice, as in the app.
    const lane = (h - wave) / 2 - 4;
    ctx.textBaseline = "middle";
    ctx.font = `600 ${Math.min(17, lane * .42)}px "Hanken Grotesk Variable", sans-serif`;
    utterances.forEach(u => {
      const left = x(u.start), top = wave + u.speaker * (lane + 4), wide = x(u.end) - left, done = Math.min(1, Math.max(0, (time - u.start) / (u.end - u.start)));
      ctx.fillStyle = speakers[u.speaker].color;
      ctx.globalAlpha = .3; ctx.fillRect(left, top, wide, lane);
      ctx.globalAlpha = 1; ctx.fillRect(left, top, wide * done, lane);
      const text = u.words.map(word => word[0]).join(" ");
      for (const [from, to, colour] of [[0, done, "#0b0f16"], [done, 1, "#eef1f6"]] as const) {
        if (to <= from) continue;
        ctx.save();
        ctx.beginPath(); ctx.rect(left + wide * from, top, wide * (to - from), lane); ctx.clip();
        ctx.fillStyle = colour;
        ctx.fillText(text, left + 10, top + lane / 2 + 1);
        ctx.restore();
      }
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff";
    ctx.fillRect(x(time) - 1.5, 0, 3, h);
  };

  const label = () => { play.textContent = playing ? root.dataset.pause! : root.dataset.play!; };
  const step = () => {
    frame = 0;
    if (!playing) return;
    time = Math.min(duration, audio.currentTime);
    render();
    frame = requestAnimationFrame(step);
  };
  const stop = () => { playing = false; audio.pause(); label(); };
  const seek = (to: number) => {
    touched = true;
    time = Math.min(duration, Math.max(0, to));
    if (audio.readyState) audio.currentTime = time;
    render();
  };

  play.addEventListener("click", async () => {
    if (playing) return stop();
    if (!touched || time >= duration - .2) time = 0;
    touched = playing = true;
    label();
    try {
      await audio.play();
      audio.currentTime = time;
      if (!frame) step();
    } catch { stop(); }
  });
  audio.addEventListener("ended", () => { stop(); time = duration; render(); });
  slider.addEventListener("input", () => seek(Number(slider.value)));
  byId("talk-lang").addEventListener("click", event => {
    const button = (event.target as Element).closest("button");
    if (!button) return;
    press(byId("talk-lang"), button);
    root.dataset.mode = button.dataset.mode;
  });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && playing) stop(); }).observe(root);
  new ResizeObserver(draw).observe(canvas);
  void document.fonts.ready.then(draw);
  render();
}
