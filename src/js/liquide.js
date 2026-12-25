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
  if (!Number.isFinite(centre) || !Number.isFinite(force)) return;
  const dernier = s.x.length - 1;
  for (let i = 1; i < dernier; i++) {
    const ecart = (i / dernier - centre) / largeur;
    s.v[i] += force * Math.exp(-ecart * ecart);
  }
}

/** Avance la simulation de `dt` secondes. Les extrémités restent fixes, le déplacement est plafonné. */
export function avancer(s, dt) {
  if (!(dt > 0)) return;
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

/**
 * Où lancer la secousse (0 … 1 le long du bord) pour qu'elle parte de l'élément `cible` :
 * à sa hauteur si le bord est à gauche, à son aplomb si le bord est en haut.
 */
export function centreSecousse(cote, zone, cible) {
  const t = cote === "haut"
    ? (cible.left + cible.width / 2 - zone.left) / zone.width
    : (cible.top + cible.height / 2 - zone.top) / zone.height;
  return Math.min(0.92, Math.max(0.08, t));
}

// --- Affichage ---------------------------------------------------------------

/** Forme du bord au repos : une courbe douce, pas une ligne droite (px autour de la base). */
const formeRepos = (t) => 15 * Math.sin(2 * Math.PI * (0.1 + 0.9 * t)) + 6 * Math.sin(2 * Math.PI * 2.2 * t + 1.3);

/**
 * Donne un bord liquide à `zone`. Le style choisit le côté (`--bord: gauche | haut`) et la
 * place réservée au bord (`--debord`, en px). `gouttes` : conteneur facultatif de petites
 * gouttes projetées à chaque secousse.
 */
export function initBordLiquide(zone, { reducedMotion = false, gouttes = null } = {}) {
  const surface = creerSurface(24);
  let cote = "gauche";
  let base = 0;
  let raf = 0;
  let avant = 0;

  const dessiner = () => {
    const poly = bordPolygone({ cote, largeur: zone.offsetWidth, hauteur: zone.offsetHeight, base, repos: formeRepos, surface });
    zone.style.webkitClipPath = poly;
    zone.style.clipPath = poly;
  };
  const mesurer = () => {
    const style = getComputedStyle(zone);
    cote = style.getPropertyValue("--bord").trim() === "haut" ? "haut" : "gauche";
    base = parseFloat(style.getPropertyValue("--debord")) || 0;
    dessiner();
  };
  const animer = (maintenant) => {
    avancer(surface, (maintenant - avant) / 1000);
    avant = maintenant;
    dessiner();
    raf = auRepos(surface) ? 0 : requestAnimationFrame(animer);
  };
  const projeter = (centre) => {
    if (!gouttes) return;
    const carte = gouttes.getBoundingClientRect();
    const z = zone.getBoundingClientRect();
    const hasard = (min, max) => min + Math.random() * (max - min);
    for (const g of gouttes.children) {
      // Départ sur le bord, près de la secousse ; envol vers les questions, puis la goutte retombe
      const le_long = (cote === "haut" ? z.width : z.height) * centre + hasard(-46, 46);
      const x = cote === "haut" ? z.left - carte.left + le_long : z.left - carte.left + base;
      const y = cote === "haut" ? z.top - carte.top + base : z.top - carte.top + le_long;
      const loin = -hasard(26, 84);
      const cote_a_cote = hasard(-26, 34);
      g.style.setProperty("--x", `${x}px`);
      g.style.setProperty("--y", `${y}px`);
      g.style.setProperty("--dx", `${cote === "haut" ? cote_a_cote : loin}px`);
      g.style.setProperty("--dy", `${cote === "haut" ? loin : cote_a_cote}px`);
      g.style.setProperty("--d", `${hasard(5, 12)}px`);
      g.style.setProperty("--t", `${hasard(0, 0.12)}s`);
      g.classList.remove("part");
      void g.offsetWidth; // relance l'animation
      g.classList.add("part");
    }
  };

  new ResizeObserver(mesurer).observe(zone);
  mesurer();

  return {
    /** Fait onduler le bord : il avance vers l'extérieur de la zone, puis revient. */
    secouer(centre = 0.5, force = 700) {
      if (reducedMotion) return;
      impulsion(surface, centre, -force);
      projeter(centre);
      if (!raf) {
        avant = performance.now();
        raf = requestAnimationFrame(animer);
      }
    },
    /** Même chose, en partant de l'élément que la personne vient de modifier. */
    secouerVers(cible, force) {
      this.secouer(centreSecousse(cote, zone.getBoundingClientRect(), cible.getBoundingClientRect()), force);
    },
  };
}
