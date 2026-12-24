import "@fontsource-variable/anybody/standard.css";
import "@fontsource-variable/hanken-grotesk/index.css";
import "./styles/page.css";
import "./styles/demos.css";
import "./styles/track.css";
import { gpu } from "./demos/gpu.ts";
import { startNews } from "./news.ts";
import { byId, calm } from "./page.ts";
import { startProjects } from "./projects.ts";

startProjects();
startNews();

// Decided at once, because it changes the height of the page: with 3D, the scene of Track stays in place while one scrolls.
const context = calm.matches || innerHeight < 520 ? null : gpu(byId<HTMLCanvasElement>("stage-canvas"));
byId("stage").classList.toggle("live", !!context);

/** Each demo is loaded a little before it comes into view. */
const demos: Record<string, () => Promise<unknown>> = {
  stage: () => import("./demos/stage.ts").then(m => m.startStage(context)),
  network: () => import("./demos/network.ts").then(m => m.startNetwork()),
  talk: () => import("./demos/talk.ts").then(m => m.startTalk()),
  "octet-app": () => import("./demos/octet.ts").then(m => m.startOctet()),
};
const near = new IntersectionObserver(seen => {
  for (const { isIntersecting, target } of seen) if (isIntersecting) { near.unobserve(target); void demos[target.id](); }
}, { rootMargin: "900px 0px" });
for (const id of Object.keys(demos)) near.observe(document.getElementById(id)!);

/** The corner menu appears once the four apps have gone up, and shows where the reader is. All that is below counts as in view:
    a jump from the top of the page straight to a project is then noticed too. */
const minimap = document.getElementById("minimap")!;
new IntersectionObserver(seen => { minimap.hidden = seen.at(-1)!.isIntersecting; }, { rootMargin: "-80px 0px 1000000px" }).observe(document.getElementById("lineup")!);
const here = new IntersectionObserver(seen => {
  for (const { isIntersecting, target } of seen) {
    const link = minimap.querySelector(`a[href="#${target.id}"]`)!;
    if (isIntersecting) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current");
  }
}, { rootMargin: "-50% 0px -50% 0px" });
document.querySelectorAll(".world").forEach(world => here.observe(world));
/** On a phone the menu is centred: it steps aside while a button passes at the bottom of the screen, instead of covering it. */
const covered = new Set<Element>();
const strip = new IntersectionObserver(seen => {
  for (const { isIntersecting, target } of seen) if (isIntersecting) covered.add(target); else covered.delete(target);
  minimap.classList.toggle("away", covered.size > 0);
}, { rootMargin: "-90% 0px 0px" });
document.querySelectorAll(".world .actions .btn").forEach(button => strip.observe(button));
