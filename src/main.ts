import "@fontsource-variable/anybody/standard.css";
import "@fontsource-variable/hanken-grotesk/index.css";
import "./styles/page.css";
import "./styles/demos.css";
import { startMosaic } from "./mosaic.ts";

startMosaic();

/** Each demo is loaded a little before it comes into view. */
const demos: Record<string, () => Promise<unknown>> = {
  lab: () => import("./demos/barbell.ts").then(m => m.startBarbell()),
  network: () => import("./demos/network.ts").then(m => m.startNetwork()),
  talk: () => import("./demos/talk.ts").then(m => m.startTalk()),
  "octet-app": () => import("./demos/octet.ts").then(m => m.startOctet()),
};
const near = new IntersectionObserver(seen => {
  for (const { isIntersecting, target } of seen) if (isIntersecting) { near.unobserve(target); void demos[target.id](); }
}, { rootMargin: "900px 0px" });
for (const id of Object.keys(demos)) near.observe(document.getElementById(id)!);

/** The corner map appears once the big one has gone, and shows where the reader is. */
const minimap = document.getElementById("minimap")!;
new IntersectionObserver(([entry]) => { minimap.hidden = entry.isIntersecting; }, { rootMargin: "-80px 0px 0px" }).observe(document.getElementById("mosaic")!);
const here = new IntersectionObserver(seen => {
  for (const { isIntersecting, target } of seen) {
    const link = minimap.querySelector(`a[href="#${target.id}"]`)!;
    if (isIntersecting) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current");
  }
}, { rootMargin: "-50% 0px -50% 0px" });
document.querySelectorAll(".world").forEach(world => here.observe(world));
