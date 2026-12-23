import Router from "next/router";

type Change = (method: string, url: string, as: string, options?: { shallow?: boolean }, forced?: unknown) => Promise<boolean>;

let changing = false;
/** Une page est en train d'en remplacer une autre : ne pas lancer un second fondu par-dessus. */
export const isChangingPage = () => changing;

const pause = (ms: number) => new Promise<void>((r) => { window.setTimeout(r, ms); });

/** Attend que la nouvelle page ait ses données : on ne montre jamais son écran de chargement s'il est bref. */
async function settled() {
  await pause(20);
  for (let waited = 0; waited < 900 && document.querySelector("[data-loading]"); waited += 16) await pause(16);
}

/**
 * Fondu entre les pages. L'ancienne reste affichée jusqu'à ce que la suivante soit prête.
 * Sans l'API View Transitions, la navigation reste celle de Next.
 */
export function installPageTransitions() {
  const router = Router.router as unknown as { change?: Change; __smooth?: boolean } | null;
  if (!router?.change || router.__smooth) return;
  const change = router.change.bind(router) as Change;
  router.__smooth = true;
  router.change = (method, url, as, options, forced) => {
    const next = () => change(method, url, as, options, forced);
    const samePage = new URL(as || url, window.location.href).pathname === document.documentElement.dataset.path;
    // À partir d'ici, les arrivées animées ne se rejouent plus à chaque page.
    if (!samePage && !options?.shallow) document.documentElement.dataset.moved = "";
    if (samePage || options?.shallow || !document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return next();
    return new Promise<boolean>((resolve, reject) => {
      changing = true;
      const t = document.startViewTransition(async () => {
        const going = next();
        going.then(resolve, reject);
        // Page lente : on rend la main plutôt que de figer l'écran.
        await Promise.race([going.then(settled, () => {}), pause(1500)]);
      });
      // Une transition interrompue par la suivante n'est pas une erreur.
      t.updateCallbackDone.catch(() => {}).finally(() => { changing = false; });
      t.ready.catch(() => {});
      t.finished.catch(() => {});
    });
  };
}
