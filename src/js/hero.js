// Haut de la page d'accueil : étapes au défilement et branchement de la voiture 3D.

/** Étape active (0 … n−1) pour une progression de défilement p comprise entre 0 et 1. */
export function etapeHero(p, n = 3) {
  if (!(p > 0)) return 0;
  return Math.min(n - 1, Math.floor(p * n));
}

/**
 * Progression (0 … 1) du défilement dans la section, dont le haut est à `haut` px du haut
 * de la fenêtre. Une section pas plus haute que la fenêtre n'a pas de récit : toujours 0.
 */
export function progressionHero(haut, hauteur, fenetre) {
  const course = hauteur - fenetre;
  if (!(course > 1)) return 0;
  return Math.min(1, Math.max(0, -haut / course));
}

function webglDisponible() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Branche le haut de l'accueil : la phrase affichée suit le défilement (attribut
 * `data-etape`, le style fait le reste) et la voiture 3D remplace l'affiche si possible.
 */
export function initHero(root, { reducedMotion = false } = {}) {
  const scene = root.querySelector(".hero__scene");
  const sujet = root.querySelector(".hero__sujet");
  const canvas = root.querySelector("[data-hero3d]");
  let scene3d = null;
  let transmise = -1; // dernière progression envoyée à la 3D

  const suivre = () => {
    // La scène reste collée sous le menu pendant que la section défile derrière elle
    const r = root.getBoundingClientRect();
    const colle = parseFloat(getComputedStyle(scene).top) || 0;
    const p = progressionHero(r.top - colle, r.height, scene.offsetHeight);
    root.dataset.etape = String(etapeHero(p));
    if (scene3d && p !== transmise) {
      transmise = p;
      scene3d.setProgress(p);
    }
  };
  addEventListener("scroll", suivre, { passive: true });
  addEventListener("resize", suivre);
  suivre();

  if (canvas && webglDisponible()) {
    // Un téléphone peut reprendre la mémoire de la 3D (onglet en arrière-plan) : l'image fixe revient,
    // et reste jusqu'à la fin de la visite (une 3D rétablie peut avoir perdu ses reflets)
    canvas.addEventListener("webglcontextlost", () => sujet.classList.remove("is-3d"));
    import("./hero3d.js")
      .then(({ initHero3D }) => {
        scene3d = initHero3D(canvas, { reducedMotion });
        sujet.classList.add("is-3d");
        suivre();
      })
      .catch((e) => console.warn("3D indisponible", e));
  }
}
