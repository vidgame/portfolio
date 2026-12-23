// The four apps on their devices. The screens light up one after the other when the picture comes into view; pointing at
// an app dims the others (page.css). A click opens its icon into its section, as on a phone.
import { byId, calm } from "./page.ts";

/** Time between two screens that light up, then the time the last one takes (also in page.css). */
const STEP = 260, WAKE = 700;

export function startProjects(): void {
  const lineup = byId("lineup"), screens = [...lineup.querySelectorAll<HTMLImageElement>(".lit")];

  // Asleep only if there is something to see: not on a phone, which shows a list, nor when the page opens further down.
  if (!calm.matches && screens[0].offsetWidth && lineup.getBoundingClientRect().top > innerHeight * .5) {
    lineup.classList.add("asleep");
    const arrival = new IntersectionObserver(async seen => {
      if (!seen.at(-1)!.isIntersecting) return;
      arrival.disconnect();
      await Promise.allSettled(screens.map(screen => screen.decode()));
      screens.forEach((screen, i) => { screen.style.transitionDelay = `${i * STEP}ms`; });
      lineup.classList.remove("asleep");
      setTimeout(() => { for (const screen of screens) screen.style.transitionDelay = ""; }, screens.length * STEP + WAKE);
    }, { threshold: .45 });
    arrival.observe(lineup);
  }

  // The names in the presentation open the projects too.
  const open = (link: HTMLElement, surface: HTMLElement, name: HTMLElement) => link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || !document.startViewTransition || calm.matches) return;
    event.preventDefault();
    grow(link.dataset.id!, surface, name);
  });
  for (const chip of document.querySelectorAll<HTMLElement>(".chip")) open(chip, chip, chip.querySelector("span")!);
  for (const link of lineup.querySelectorAll<HTMLElement>("a")) {
    const app = lineup.querySelector(`.app[data-id="${link.dataset.id}"]`)!;
    open(link, app.querySelector<HTMLElement>(".app-icon")!, app.querySelector("strong")!);
  }
}

/** The surface and the name that were clicked become the heading of the project. */
function grow(id: string, surface: HTMLElement, name: HTMLElement): void {
  const world = byId(id), head = world.querySelector<HTMLElement>(".world-head, .stage-pin")!, title = world.querySelector<HTMLElement>(".fit");
  surface.style.viewTransitionName = "world";
  if (title) name.style.viewTransitionName = "word";
  const transition = document.startViewTransition(() => {
    surface.style.viewTransitionName = name.style.viewTransitionName = "";
    head.style.viewTransitionName = "world";
    if (title) title.style.viewTransitionName = "word";
    history.pushState(null, "", `#${id}`);
    world.scrollIntoView({ behavior: "instant", block: "start" });
    world.tabIndex = -1;
    world.focus({ preventScroll: true });
  });
  void transition.finished.finally(() => { head.style.viewTransitionName = ""; if (title) title.style.viewTransitionName = ""; });
}
