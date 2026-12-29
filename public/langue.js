// Ouvre la page dans la langue du visiteur. Même fichier sur norlide.com, Track et le portfolio : modifier les trois.
// Chargé dans <head>, avant l'affichage. Seule une page française redirige, et jamais les robots des moteurs de recherche,
// qui se présentent en anglais : sinon les pages françaises disparaîtraient des résultats.
(() => {
  const shared = /(^|\.)norlide\.com$/.test(location.hostname);   // le choix vaut pour tous les sous-domaines
  const kept = () => document.cookie.match(/(?:^|; )norlide_lang=(fr|en)(?:;|$)/)?.[1];
  const detected = () => (navigator.languages ?? [navigator.language]).map(tag => tag.toLowerCase().split("-")[0]).find(tag => tag === "fr" || tag === "en") ?? "en";
  const robot = /bot\b|crawl|spider|slurp|inspectiontool|lighthouse|facebookexternalhit|preview/i.test(navigator.userAgent);
  const english = document.querySelector('link[rel="alternate"][hreflang="en"]');   // absente de la page d'erreur

  if (document.documentElement.lang === "fr" && english && !robot && location.hash !== "#fr" && (kept() ?? detected()) === "en")
    location.replace(new URL(english.href).pathname + location.search + location.hash);

  // Le cookie n'est écrit que sur un clic FR / EN et dure le temps de la session : au-delà, l'autorité belge demande un accord.
  // S'il est refusé, « #fr » évite d'être renvoyé vers l'anglais.
  const choose = event => {
    const link = event.target.closest?.("a[data-lang]");
    if (!link || event.button > 1) return;
    document.cookie = `norlide_lang=${link.dataset.lang}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}${shared ? "; Domain=norlide.com" : ""}`;
    if (link.dataset.lang === "fr" && kept() !== "fr") link.hash = "fr";
  };
  addEventListener("click", choose, true);
  addEventListener("auxclick", choose, true);
})();
