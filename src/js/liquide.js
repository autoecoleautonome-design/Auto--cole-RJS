// Bord « liquide » : une surface à ressorts amortis, comme une membrane tendue.
// Chaque nœud est rappelé vers sa position de repos, tiré par ses deux voisins, et freiné.
// Une secousse (impulsion) fait onduler le bord, qui se calme tout seul en une seconde environ.
// Le calcul est séparé de l'affichage : il se teste sans navigateur.

const RAIDEUR = 70; // rappel vers la position de repos
const TENSION = 210; // lien avec les nœuds voisins
const AMORTI = 10.5; // frein
const PAS = 1 / 120; // pas de calcul fixe, en secondes
const DT_MAX = 1 / 15; // au-delà (onglet resté en arrière-plan), on ne rattrape pas le temps perdu

export function creerSurface(n = 24, { max = 46 } = {}) {
  return { x: new Float32Array(n), v: new Float32Array(n), max };
}

/** Donne un élan (px/s) aux nœuds proches de `centre` (0 … 1 le long du bord). */
export function impulsion(s, centre, force, largeur = 0.18) {
  const dernier = s.x.length - 1;
  for (let i = 1; i < dernier; i++) {
    const ecart = (i / dernier - centre) / largeur;
    s.v[i] += force * Math.exp(-ecart * ecart);
  }
}

/** Avance la simulation de `dt` secondes. Les extrémités restent fixes, le déplacement est plafonné. */
export function avancer(s, dt) {
  const { x, v, max } = s;
  const dernier = x.length - 1;
  const duree = Math.min(dt, DT_MAX);
  const pas = Math.max(1, Math.ceil(duree / PAS));
  const h = duree / pas;
  for (let k = 0; k < pas; k++) {
    // Les vitesses d'abord (à partir des positions du pas précédent), puis les positions
    for (let i = 1; i < dernier; i++) {
      const force = -RAIDEUR * x[i] + TENSION * (x[i - 1] + x[i + 1] - 2 * x[i]);
      v[i] += (force - AMORTI * v[i]) * h;
    }
    for (let i = 1; i < dernier; i++) {
      x[i] += v[i] * h;
      if (x[i] > max) { x[i] = max; if (v[i] > 0) v[i] = 0; }
      else if (x[i] < -max) { x[i] = -max; if (v[i] < 0) v[i] = 0; }
    }
  }
}

export function auRepos(s, eps = 0.05) {
  return s.x.every((x) => Math.abs(x) < eps) && s.v.every((v) => Math.abs(v) < eps);
}

/** Déplacement à la position t (0 … 1), lissé entre les nœuds (courbe de Catmull-Rom). */
export function profil(s, t) {
  const { x } = s;
  const dernier = x.length - 1;
  const u = Math.min(1, Math.max(0, t)) * dernier;
  const i = Math.min(dernier - 1, Math.floor(u));
  const f = u - i;
  const p0 = x[Math.max(0, i - 1)], p1 = x[i], p2 = x[i + 1], p3 = x[Math.min(dernier, i + 2)];
  return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f);
}

/**
 * Découpe (clip-path) d'une zone de `largeur` × `hauteur` px dont un bord ondule :
 * le bord `cote` ("gauche" ou "haut") passe à `base` px + la forme de repos + le déplacement.
 */
export function bordPolygone({ cote, largeur, hauteur, base, repos, surface, points = 48 }) {
  const px = (n) => `${Math.round(n * 10) / 10}px`;
  const bord = [];
  for (let k = 0; k < points; k++) {
    const t = k / (points - 1);
    const d = base + repos(t) + profil(surface, t);
    bord.push(cote === "haut" ? `${px(t * largeur)} ${px(d)}` : `${px(d)} ${px(t * hauteur)}`);
  }
  const coins = cote === "haut"
    ? [`${px(largeur)} ${px(hauteur)}`, `${px(0)} ${px(hauteur)}`]
    : [`${px(largeur)} ${px(hauteur)}`, `${px(largeur)} ${px(0)}`];
  return `polygon(${[...bord, ...coins].join(", ")})`;
}
