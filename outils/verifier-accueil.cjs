// Contrôle le haut de l'accueil dans un vrai navigateur : la photo de la BMW à droite, le texte à
// gauche (ou la voiture sous le texte sur téléphone), rien de coupé, rien qui déborde, la voiture
// entière et jamais recouverte, et les cas difficiles (police ou photo absente, zoom, impression,
// animations réduites, sans JavaScript, barre de défilement classique, texte agrandi, contraste des
// textes sur la photo). Il contrôle aussi l'outil « 4 questions » de la même page.
// Les tests de `npm test` ne voient pas la mise en page : ce script le fait.
//
//   npm run build && npx vite preview --port 4173 &
//   node outils/verifier-accueil.cjs [adresse] [séries]
//
// adresse : par défaut http://localhost:4173/ — séries : lettres à lancer, par défaut toutes (ABCDEFGHIJKLM)
// Pour n'essayer que certaines tailles : FENETRES="800x500,500x500" node outils/verifier-accueil.cjs … A
// Pour vérifier qu'il sait échouer, on peut lui faire abîmer le style : CSS_AJOUTER='.hero__fiche{margin-top:-60px}' node …
// Pour voir les mesures de contraste une par une : DETAIL=1 node outils/verifier-accueil.cjs … M
//
// Il lui faut Playwright (présent dans les sessions Claude ; non requis pour `npm test`).
const { chromium } = require("playwright");

const URL_SITE = process.argv[2] || "http://localhost:4173/";
const SERIES = (process.argv[3] || "ABCDEFGHIJKLM").toUpperCase();

// Tailles de fenêtre réelles : écrans d'ordinateur courants (navigateur ouvert), tablettes, téléphones,
// puis quelques formats inhabituels (fenêtre très basse, carrée, écran ultra-large).
const FENETRES = process.env.FENETRES ? process.env.FENETRES.split(",").map((t) => t.split("x").map(Number)) : [
  [1920, 947], [1920, 1080], [2560, 1300], [1680, 907], [1536, 738], [1512, 857], [1440, 764], [1440, 900], [1366, 651],
  [1280, 720], [1280, 800], [1024, 768], [820, 1180], [768, 1024], [600, 960], [430, 739], [390, 664], [390, 844],
  [360, 640], [344, 750], [320, 568], [740, 360], [844, 390], [667, 375], [568, 320],
  [800, 500], [600, 490], [1024, 520], [500, 500], [1280, 560], [3440, 1300],
];

// Où se trouve la voiture dans la photo fournie, en fractions de sa largeur et de sa hauteur :
// du pare-chocs avant (36 %) à l'arrière (96 %), du toit (36 %) au bas des roues (80 %).
const VOITURE = { g: 0.36, d: 0.96, h: 0.36, b: 0.8 };

const echecs = [];
let controles = 0;
const verifier = (ok, message) => { controles++; if (!ok) echecs.push(message); };

/** Mesures prises dans la page. */
const mesurer = (VOITURE) => {
  const q = (s) => document.querySelector(s);
  const hero = q("section.hero");
  const photo = hero && hero.querySelector(".hero__photo");
  const titre = hero && hero.querySelector("h1.titre-geant");
  if (!hero || !photo || !titre) return { absent: !hero ? "la section" : !photo ? "la photo" : "le titre géant" };
  const rect = (el) => { const b = el.getBoundingClientRect(); return { g: b.left, d: b.right, h: b.top, b: b.bottom, l: b.width, ht: b.height }; };
  const boites = (el) => {
    if (!el || getComputedStyle(el).display === "none" || getComputedStyle(el).visibility === "hidden") return [];
    const r = document.createRange();
    r.selectNodeContents(el);
    return [...r.getClientRects()].filter((b) => b.width > 0 && b.height > 0).map((b) => ({ g: b.left, d: b.right, h: b.top, b: b.bottom }));
  };
  const p = rect(photo);
  const style = getComputedStyle(titre);
  const corps = parseFloat(style.fontSize);
  return {
    largeur: document.documentElement.clientWidth,
    hauteur: innerHeight,
    defilementH: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    empile: matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)").matches,
    hero: rect(hero),
    photo: p,
    photoChargee: photo.complete && photo.naturalWidth === 1586,
    voiture: { g: p.g + VOITURE.g * p.l, d: p.g + VOITURE.d * p.l, h: p.h + VOITURE.h * p.ht, b: p.h + VOITURE.b * p.ht },
    textes: [
      ["le repère", boites(hero.querySelector(".hero__repere"))],
      ["le titre", [...titre.querySelectorAll(".titre-geant__ligne")].flatMap(boites)],
      ["la phrase", boites(hero.querySelector(".hero__accroche"))],
      ["les boutons", [...hero.querySelectorAll(".hero__actions a")].map(rect)],
    ],
    fiche: hero.querySelector(".hero__fiche") ? rect(hero.querySelector(".hero__fiche")) : null,
    valeurs: [...hero.querySelectorAll(".hero__fiche dd")].map((dd) => ({ texte: boites(dd), case: rect(dd.parentElement) })),
    copilote: q(".copilote__fab") ? rect(q(".copilote__fab")) : null,
    ficheTextes: [...hero.querySelectorAll(".hero__fiche dt, .hero__fiche dd")].flatMap(boites),
    police: style.fontFamily,
    policeChargee: document.fonts.check('900 40px "Barlow Condensed"'),
    graisse: style.fontWeight,
    casse: style.textTransform,
    corps,
    lignes: [...titre.querySelectorAll(".titre-geant__ligne")].map((el) => {
      const b = el.getBoundingClientRect();
      return {
        rouge: el.classList.contains("titre-geant__ligne--rouge"),
        animation: getComputedStyle(el).animationName,
        // bande au milieu des capitales, sans les lettres des lignes voisines
        zone: { g: b.left, h: b.top + parseFloat(getComputedStyle(el).paddingTop) + 0.3 * corps, l: b.width, ht: 0.35 * corps },
      };
    }),
    logo: q(".brand__logo") ? rect(q(".brand__logo")) : null,
  };
};

/** Compte, dans une zone de la page, les points rouges de la marque et les points blancs. */
async function couleurs(page, zone) {
  const image = await page.screenshot({ clip: { x: Math.max(0, zone.g), y: Math.max(0, zone.h), width: Math.max(2, zone.l), height: Math.max(2, zone.ht) } });
  return page.evaluate(async (donnees) => {
    const img = new Image();
    img.src = "data:image/png;base64," + donnees;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, c.width, c.height).data;
    let rouge = 0, blanc = 0, somme = 0;
    for (let i = 0; i < px.length; i += 4) {
      somme += px[i] + px[i + 1] + px[i + 2];
      if (px[i] > 200 && px[i + 1] < 45 && px[i + 2] < 60) rouge++;
      else if (px[i] > 225 && px[i + 1] > 225 && px[i + 2] > 225) blanc++;
    }
    return { rouge, blanc, clarte: somme / (3 * 255 * (px.length / 4)) };
  }, image.toString("base64"));
}

// Les textes du haut de page dont on mesure le contraste, avec le minimum exigé (règles d'accessibilité
// WCAG, niveau AA : 3 pour 1 pour un très grand texte, 4,5 pour 1 pour un texte courant).
const TEXTES_A_CONTRASTER = [
  ["la première ligne du titre", ".hero .titre-geant__ligne:not(.titre-geant__ligne--rouge)", 3],
  ["la ligne rouge du titre", ".hero .titre-geant__ligne--rouge", 3],
  ["l'étiquette « Permis B »", ".hero__repere b", 4.5],
  ["le repère « Auto-école Autonome »", ".hero__repere", 4.5, "texte direct"],
  ["la phrase", ".hero__accroche", 4.5],
  ["le bouton rouge", ".hero__actions .btn--red", 4.5],
  ["le bouton clair", ".hero__actions .btn--ghost", 4.5],
  ["les libellés de la bande", ".hero__fiche dt", 4.5],
  ["les valeurs de la bande", ".hero__fiche dd", 4.5],
];
// Pour photographier le fond seul : les lettres deviennent transparentes, les fonds restent.
const STYLE_SANS_LETTRES = `
  .hero .titre-geant__ligne, .hero__repere, .hero__repere b, .hero__accroche, .hero__actions .btn, .hero__fiche dt, .hero__fiche dd, .hero__fiche a {
    color: transparent !important; -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; text-shadow: none !important; }
  .hero .titre-geant__ligne--rouge { background-image: none !important; }`;

/**
 * Contraste réel de chaque texte du haut de page avec ce qui est peint derrière lui (la photo, un
 * dégradé, un fond rouge…). On photographie la page avec les lettres, puis sans : là où l'image a
 * changé se trouvent les lettres. Pour chaque texte : la couleur des lettres (la plus fréquente au
 * cœur des traits) et, point par point, le contraste avec le fond. Rend la médiane et le 5e centile
 * (95 % des points font mieux).
 */
async function contrastes(page) {
  // Le bouton flottant du Copilote ne doit figurer sur aucune des deux photos
  await page.addStyleTag({ content: ".copilote { visibility: hidden !important; }" });
  // Les boîtes de chaque texte, en coordonnées de la page entière (la bande peut être sous le premier écran).
  // « texte direct » : seulement le texte posé directement dans l'élément, pas celui de ses enfants.
  const zones = await page.evaluate((liste) => liste.map(([nom, selecteur, mini, mode]) => {
    const boites = [];
    for (const el of document.querySelectorAll(selecteur)) {
      const noeuds = mode === "texte direct" ? [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()) : [el];
      for (const n of noeuds) {
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const b of r.getClientRects()) {
          const g = Math.max(0, b.left), d = Math.min(document.documentElement.clientWidth, b.right);
          if (d - g >= 2 && b.height >= 2) boites.push({ x: Math.floor(g + scrollX), y: Math.floor(b.top + scrollY), width: Math.ceil(d - g), height: Math.ceil(b.height) });
        }
      }
    }
    return { nom, mini, boites };
  }), TEXTES_A_CONTRASTER);
  const photos = async () => { const t = []; for (const z of zones) t.push(await Promise.all(z.boites.map((b) => page.screenshot({ clip: b, fullPage: true })))); return t; };
  const avec = await photos();
  await page.addStyleTag({ content: STYLE_SANS_LETTRES });
  const sans = await photos();
  return page.evaluate(async ({ zones, avec, sans }) => {
    const points = async (donnees) => {
      const img = new Image();
      img.src = "data:image/png;base64," + donnees;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, c.width, c.height).data;
    };
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const lum = (r, v, b) => 0.2126 * lin(r) + 0.7152 * lin(v) + 0.0722 * lin(b);
    const resultats = [];
    for (let i = 0; i < zones.length; i++) {
      const lettres = [], fonds = [];
      for (let j = 0; j < zones[i].boites.length; j++) {
        const a = await points(avec[i][j]), s = await points(sans[i][j]);
        for (let k = 0; k < a.length; k += 4) {
          const ecart = Math.abs(a[k] - s[k]) + Math.abs(a[k + 1] - s[k + 1]) + Math.abs(a[k + 2] - s[k + 2]);
          if (ecart > 90) { lettres.push([a[k], a[k + 1], a[k + 2], ecart]); fonds.push(lum(s[k], s[k + 1], s[k + 2])); }
        }
      }
      if (lettres.length < 30) { resultats.push({ nom: zones[i].nom, mini: zones[i].mini, points: lettres.length }); continue; }
      // La couleur des lettres : médiane des points les plus éloignés du fond (le cœur des traits, sans les bords adoucis)
      const coeur = [...lettres].sort((x, y) => y[3] - x[3]).slice(0, Math.max(10, Math.round(lettres.length / 4)));
      const mediane = (t) => [...t].sort((x, y) => x - y)[Math.floor(t.length / 2)];
      const couleur = [0, 1, 2].map((n) => mediane(coeur.map((p) => p[n])));
      const lt = lum(...couleur);
      const rapports = fonds.map((lf) => (Math.max(lt, lf) + 0.05) / (Math.min(lt, lf) + 0.05)).sort((x, y) => x - y);
      resultats.push({ nom: zones[i].nom, mini: zones[i].mini, points: lettres.length, couleur: `rgb(${couleur.join(", ")})`, mediane: rapports[Math.floor(rapports.length / 2)], p05: rapports[Math.floor(rapports.length * 0.05)] });
    }
    return resultats;
  }, { zones, avec: avec.map((l) => l.map((b) => b.toString("base64"))), sans: sans.map((l) => l.map((b) => b.toString("base64"))) });
}

/** Nombre de lignes de texte parmi des boîtes (deux boîtes qui se chevauchent en hauteur sont sur la même ligne). */
const lignes = (boites) => {
  const tri = [...boites].sort((a, b) => a.h - b.h);
  let n = 0, bas = -Infinity;
  for (const b of tri) { if (b.h >= bas - 2) n++; bas = Math.max(bas, b.b); }
  return n;
};
const croise = (a, b, marge = 2) => a.g < b.d - marge && a.d > b.g + marge && a.h < b.b - marge && a.b > b.h + marge;

/** Ce qui doit être vrai à toutes les tailles. */
function controler(m, nom, { policeAbsente = false, photoAbsente = false, texteAgrandi = false, tailleMin = 44 } = {}) {
  // Avec la police de secours (plus large, le titre se replie) ou un texte agrandi par le visiteur,
  // on n'exige plus que tout tienne dans le premier écran : seulement que rien ne se chevauche ni ne déborde
  const premierEcran = !policeAbsente && !texteAgrandi;
  verifier(!m.absent, `${nom} : le haut de page n'a pas ${m.absent}`);
  if (m.absent) return false;
  verifier(m.defilementH <= 0, `${nom} : la page défile horizontalement (${m.defilementH} px)`);
  if (!photoAbsente) verifier(m.photoChargee, `${nom} : la photo de la voiture n'est pas chargée`);

  // La voiture : entière en largeur (les deux pare-chocs), jamais sous un texte, roues au-dessus de la bande
  verifier(m.voiture.g >= -1 && m.voiture.d <= m.largeur + 1, `${nom} : la voiture est coupée par le bord de l'écran (de ${Math.round(Math.max(-m.voiture.g, m.voiture.d - m.largeur))} px)`);
  verifier(m.voiture.h >= m.hero.h - 1, `${nom} : le toit de la voiture sort du haut de page (${Math.round(m.hero.h - m.voiture.h)} px)`);
  for (const [quoi, boites] of m.textes) {
    const pluriel = quoi.startsWith("les ");
    verifier(boites.length > 0, `${nom} : ${quoi} ${pluriel ? "sont absents" : "est absent"}`);
    for (const b of boites) {
      verifier(b.g >= -0.6 && b.d <= m.largeur + 0.6, `${nom} : ${quoi} ${pluriel ? "sortent" : "sort"} de l'écran (${Math.round(Math.max(b.d - m.largeur, -b.g))} px)`);
      verifier(!croise(b, m.voiture), `${nom} : ${quoi} ${pluriel ? "passent" : "passe"} sur la voiture`);
      if (m.fiche) verifier(!croise(b, m.fiche), `${nom} : ${quoi} ${pluriel ? "passent" : "passe"} sous la bande d'informations`);
    }
  }
  verifier(Boolean(m.fiche), `${nom} : la bande d'informations est absente`);
  if (m.fiche) {
    verifier(m.fiche.h >= m.voiture.b - 2, `${nom} : la bande d'informations cache les roues (${Math.round(m.voiture.b - m.fiche.h)} px)`);
    verifier(m.fiche.g >= -0.6 && m.fiche.d <= m.largeur + 0.6 && m.fiche.b <= m.hero.b + 1, `${nom} : la bande d'informations sort du haut de page`);
    verifier(m.valeurs.length === 4, `${nom} : la bande n'a pas ses quatre informations`);
    for (const v of m.valeurs) {
      for (const b of v.texte) verifier(b.g >= v.case.g - 0.6 && b.d <= v.case.d + 0.6, `${nom} : une information dépasse de sa case dans la bande (${Math.round(b.d - v.case.d)} px)`);
      if (!policeAbsente && !texteAgrandi) verifier(lignes(v.texte) === 1, `${nom} : une information de la bande passe sur ${lignes(v.texte)} lignes`);
    }
    // Le bouton du Copilote reste fixé en bas à droite de l'écran pendant qu'on fait défiler : où que soit la
    // bande, il ne doit pouvoir cacher aucun de ses textes. Grand bouton (texte « Une question ? ») : la bande
    // s'arrête avant lui. Petit bouton rond (téléphone) : les textes de la bande s'arrêtent avant lui.
    if (m.copilote) {
      if (m.largeur > 520) verifier(m.fiche.d <= m.copilote.g, `${nom} : le bouton du Copilote peut passer sur la bande d'informations (elle dépasse de ${Math.round(m.fiche.d - m.copilote.g)} px sous lui)`);
      else for (const b of m.ficheTextes) verifier(b.d <= m.copilote.g - 2, `${nom} : le bouton du Copilote peut cacher un texte de la bande (${Math.round(b.d - m.copilote.g + 2)} px)`);
    }
  }

  // Le titre : celui du site, en très grand, dernière ligne rouge
  verifier(m.corps >= tailleMin - 0.5, `${nom} : titre trop petit (${Math.round(m.corps)} px, ${tailleMin} au moins)`);
  verifier(m.casse === "uppercase" && m.graisse === "900", `${nom} : le titre n'est pas en capitales grasses`);
  if (!policeAbsente) verifier(/^"?Barlow Condensed/.test(m.police) && m.policeChargee, `${nom} : la police du titre n'est pas chargée`);
  verifier(m.lignes.length === 2 && !m.lignes[0].rouge && m.lignes[1].rouge, `${nom} : le titre doit avoir deux lignes, la seconde rouge`);

  if (m.empile) {
    // Téléphone, écran debout : la voiture sous le texte
    const basDuTexte = Math.max(...m.textes.flatMap(([, boites]) => boites.map((b) => b.b)));
    verifier(m.voiture.h >= basDuTexte - 2, `${nom} : la voiture n'est pas sous le texte (elle commence ${Math.round(basDuTexte - m.voiture.h)} px trop haut)`);
    // Sur un téléphone tenu debout, la voiture entière se voit sans faire défiler
    if (premierEcran && m.hauteur >= 1.6 * m.largeur) verifier(m.voiture.b <= m.hauteur, `${nom} : les roues sont sous le bas de l'écran (${Math.round(m.voiture.b - m.hauteur)} px)`);
  } else {
    // Écran couché : le texte à gauche de la voiture, et tout dans le premier écran
    const droiteDuTexte = Math.max(...m.textes.flatMap(([, boites]) => boites.map((b) => b.d)));
    verifier(droiteDuTexte <= m.voiture.g + 1, `${nom} : le texte n'est pas à gauche de la voiture (il dépasse de ${Math.round(droiteDuTexte - m.voiture.g)} px)`);
    if (premierEcran && m.hauteur >= 480) verifier(m.hero.b <= m.hauteur + 1, `${nom} : le haut de page ne tient pas dans le premier écran (il dépasse de ${Math.round(m.hero.b - m.hauteur)} px)`);
    if (m.largeur >= 1300 && m.logo && m.textes[0][1].length) {
      verifier(Math.abs(m.textes[0][1][0].g - m.logo.g) <= 2, `${nom} : le texte n'est pas aligné sur le logo du menu (écart de ${Math.round(m.textes[0][1][0].g - m.logo.g)} px)`);
    }
  }
  return true;
}

(async () => {
  const navigateur = await chromium.launch();
  // Le même navigateur avec la barre de défilement classique des ordinateurs sous Windows (elle prend
  // une quinzaine de pixels sur la largeur ; par défaut, le navigateur de contrôle la masque)
  const navigateurAvecBarre = SERIES.includes("K") ? await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] }) : null;
  const ouvrir = async (largeur, hauteur, options = {}, { style = "", avecBarre = false } = {}) => {
    const contexte = await (avecBarre ? navigateurAvecBarre : navigateur).newContext({ viewport: { width: largeur, height: hauteur }, ...options });
    const page = await contexte.newPage();
    page.setDefaultTimeout(30000);
    // Du style ajouté à celui du site (dans la feuille de style elle-même : cela marche aussi sans
    // JavaScript) : par une série (texte agrandi), ou pour vérifier que ce contrôle sait échouer (CSS_AJOUTER).
    const ajout = [style, process.env.CSS_AJOUTER].filter(Boolean).join("\n");
    if (ajout) {
      await page.route(/\.css(\?|$)/, async (route) => {
        const reponse = await route.fetch();
        await route.fulfill({ response: reponse, body: (await reponse.text()) + "\n" + ajout });
      });
    }
    return { contexte, page };
  };
  const charger = async (page, { attendrePolices = true } = {}) => {
    await page.goto(URL_SITE, { waitUntil: "load" });
    if (attendrePolices) await page.evaluate(() => document.fonts.ready);
    else await page.waitForTimeout(1200);
  };

  // A. Toutes les tailles de fenêtre
  if (SERIES.includes("A")) {
    for (const [l, h] of FENETRES) {
      const { contexte, page } = await ouvrir(l, h);
      await charger(page);
      const m = await page.evaluate(mesurer, VOITURE);
      const nom = `${l}×${h}`;
      if (controler(m, nom) && ((l === 1280 && h === 800) || (l === 390 && h === 844))) {
        // Une fois le rouge monté : la seconde ligne est rouge, la première blanche
        await page.waitForTimeout(2700);
        const [blanche, rouge] = [await couleurs(page, m.lignes[0].zone), await couleurs(page, m.lignes[1].zone)];
        verifier(blanche.blanc > 300 && blanche.rouge === 0, `${nom} : la première ligne du titre n'est pas blanche (${blanche.blanc} points blancs, ${blanche.rouge} rouges)`);
        verifier(rouge.rouge > 300 && rouge.blanc < rouge.rouge / 50, `${nom} : la seconde ligne du titre n'est pas rouge (${rouge.rouge} points rouges, ${rouge.blanc} blancs)`);
      }
      await contexte.close();
    }
  }

  // B. Police du titre absente (réseau lent) : la police de secours est plus large, rien ne doit déborder
  if (SERIES.includes("B")) {
    for (const [l, h] of [[390, 844], [320, 568], [1280, 800], [1366, 651]]) {
      const { contexte, page } = await ouvrir(l, h);
      await page.route(/\.woff2?(\?|$)|fonts\.googleapis\.com|fonts\.gstatic\.com/, (r) => r.abort());
      await charger(page, { attendrePolices: false });
      controler(await page.evaluate(mesurer, VOITURE), `${l}×${h} sans la police du titre`, { policeAbsente: true });
      await contexte.close();
    }
  }

  // C. Photo absente ou très lente : le texte reste lisible (fond sombre), la place de la photo est réservée
  if (SERIES.includes("C")) {
    for (const [l, h] of [[1280, 800], [390, 844]]) {
      const { contexte, page } = await ouvrir(l, h);
      await page.route(/hero-bmw[^/]*\.webp/, (r) => r.abort());
      await charger(page);
      const m = await page.evaluate(mesurer, VOITURE);
      const nom = `${l}×${h} sans la photo`;
      if (controler(m, nom, { photoAbsente: true })) {
        await page.waitForTimeout(2700);
        const fond = await couleurs(page, { g: m.textes[2][1][0].g, h: m.textes[2][1][0].h, l: 120, ht: 30 });
        verifier(fond.clarte < 0.45, `${nom} : le fond n'est pas sombre derrière le texte (clarté ${fond.clarte.toFixed(2)})`);
      }
      await contexte.close();
    }
  }

  // D. Zoom à 400 % sur un portable (fenêtre équivalente : 320 × 200)
  if (SERIES.includes("D")) {
    const { contexte, page } = await ouvrir(320, 200);
    await charger(page);
    const m = await page.evaluate(mesurer, VOITURE);
    verifier(!m.absent, `zoom 400 % : le haut de page n'a pas ${m.absent}`);
    if (!m.absent) {
      verifier(m.defilementH <= 0, `zoom 400 % : défilement horizontal (${m.defilementH} px)`);
      verifier(m.corps >= 32, `zoom 400 % : titre de ${Math.round(m.corps)} px`);
      for (const [quoi, boites] of m.textes) for (const b of boites) verifier(b.d <= m.largeur + 0.6, `zoom 400 % : ${quoi} ${quoi.startsWith("les ") ? "sortent" : "sort"} de l'écran`);
    }
    await contexte.close();
  }

  // E. Animations réduites : le rouge est là tout de suite, sans mouvement
  if (SERIES.includes("E")) {
    const { contexte, page } = await ouvrir(1280, 800, { reducedMotion: "reduce" });
    await charger(page);
    const m = await page.evaluate(mesurer, VOITURE);
    if (controler(m, "animations réduites")) {
      verifier(m.lignes[1].animation === "none", `animations réduites : la seconde ligne du titre est encore animée (${m.lignes[1].animation})`);
      const c = await couleurs(page, m.lignes[1].zone);
      verifier(c.rouge > 300, `animations réduites : la seconde ligne n'est pas rouge d'emblée (${c.rouge} points rouges)`);
    }
    await contexte.close();
  }

  // F. À l'impression (où les fonds ne sont pas imprimés) : tout le texte reste écrit, en foncé ou en
  //    rouge, et la photo ne passe pas dessous
  if (SERIES.includes("F")) {
    for (const [l, h, nom] of [[794, 1123, "impression (feuille debout)"], [1123, 794, "impression (feuille couchée)"]]) {
      const { contexte, page } = await ouvrir(l, h);
      await charger(page);
      await page.emulateMedia({ media: "print" });
      const m = await page.evaluate(() => {
        const hero = document.querySelector("section.hero");
        const rect = (el) => { const b = el.getBoundingClientRect(); return { g: b.left, d: b.right, h: b.top, b: b.bottom }; };
        const clarte = (couleur) => { const [r, v, b] = couleur.match(/[\d.]+/g).map(Number); return (0.2126 * r + 0.7152 * v + 0.0722 * b) / 255; };
        const style = (s) => getComputedStyle(hero.querySelector(s));
        const rouge = style(".titre-geant__ligne--rouge");
        return {
          rouge: rouge.color, fondRouge: rouge.backgroundImage,
          clartes: [".titre-geant__ligne", ".hero__repere", ".hero__repere b", ".hero__accroche", ".hero__fiche dt", ".hero__fiche dd", ".hero__fiche a"].map((s) => [s, clarte(style(s).color)]),
          fonds: [hero, hero.querySelector(".hero__fiche"), hero.querySelector(".hero__decor")].map((el) => getComputedStyle(el).backgroundImage + " " + getComputedStyle(el).backgroundColor),
          photo: rect(hero.querySelector(".hero__photo")),
          textes: [".titre-geant", ".hero__repere", ".hero__accroche", ".hero__fiche"].map((s) => [s, rect(hero.querySelector(s))]),
          largeur: document.documentElement.clientWidth,
        };
      });
      verifier(m.rouge === "rgb(227, 6, 19)" && m.fondRouge === "none", `${nom} : la ligne rouge du titre ne s'imprime pas (${m.rouge})`);
      for (const [quoi, c] of m.clartes) verifier(c < 0.35, `${nom} : le texte « ${quoi} » est trop clair pour une feuille blanche (clarté ${c.toFixed(2)})`);
      for (const fond of m.fonds) verifier(/^none rgba\(0, 0, 0, 0\)$/.test(fond), `${nom} : un fond coloré reste à l'impression (${fond.slice(0, 50)})`);
      verifier(m.photo.g >= -1 && m.photo.d <= m.largeur + 1 && m.photo.d - m.photo.g > 200, `${nom} : la photo n'est pas entière sur la feuille (de ${Math.round(m.photo.g)} à ${Math.round(m.photo.d)} px)`);
      for (const [quoi, b] of m.textes) verifier(!croise(b, m.photo, 1), `${nom} : la photo passe sous « ${quoi} »`);
      await contexte.close();
    }
  }

  // G. Sans JavaScript : le haut de page est le même (il n'en a pas besoin)
  if (SERIES.includes("G")) {
    for (const [l, h] of [[1280, 800], [390, 844]]) {
      const { contexte, page } = await ouvrir(l, h, { javaScriptEnabled: false });
      await charger(page);
      controler(await page.evaluate(mesurer, VOITURE), `${l}×${h} sans JavaScript`);
      await contexte.close();
    }
  }

  // H. Le bouton « Mon parcours en 4 questions » mène bien à l'outil, plus bas dans la page
  if (SERIES.includes("H")) {
    const { contexte, page } = await ouvrir(1280, 800);
    await charger(page);
    const lien = page.locator('section.hero a[href$="#mon-parcours"]');
    verifier((await lien.count()) === 1, "lien vers le parcours en 4 questions : absent du haut de page");
    if ((await lien.count()) === 1) {
      await lien.click();
      await page.waitForTimeout(1200);
      const vu = await page.evaluate(() => { const r = document.querySelector("#mon-parcours").getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > 0; });
      verifier(vu, "lien vers le parcours en 4 questions : l'outil n'apparaît pas après le clic");
    }
    await contexte.close();
  }

  // I. L'outil « 4 questions » fonctionne même si le fichier de l'effet liquide ne se charge pas
  if (SERIES.includes("I")) {
    const { contexte, page } = await ouvrir(1280, 900);
    await page.route(/liquide[^/]*\.js/, (r) => r.abort());
    await page.goto(URL_SITE, { waitUntil: "load" });
    await page.waitForTimeout(600);
    await page.click('label.opt:has(input[value="18+"])');
    await page.click('label.opt:has(input[value="auto"])');
    await page.waitForTimeout(300);
    const texte = (await page.textContent("[data-simu-reco]")).replace(/\s+/g, " ");
    verifier(/Boîte auto/.test(texte) && /1 070 €/.test(texte), `4 questions sans l'effet liquide : la recommandation ne suit pas les réponses (« ${texte.slice(0, 60)}… »)`);
    await contexte.close();
  }

  // J. Sans JavaScript : la zone rouge de l'outil ne recouvre pas les questions, et toute la page reste visible
  if (SERIES.includes("J")) {
    for (const [l, h] of [[1000, 900], [390, 844]]) {
      const { contexte, page } = await ouvrir(l, h, { javaScriptEnabled: false });
      await page.goto(URL_SITE, { waitUntil: "load" });
      const n = await page.evaluate(() => {
        const zone = document.querySelector(".simu__reco");
        const z = zone.getBoundingClientRect();
        const style = getComputedStyle(zone);
        const rogne = /inset\(([^)]+)\)/.exec(style.clipPath);
        const [haut, , , gauche] = rogne ? rogne[1].split(/\s+/).map(parseFloat) : [0, 0, 0, 0];
        const visible = { g: z.left + (gauche || 0), h: z.top + (haut || 0), d: z.right, b: z.bottom };
        let touches = 0;
        for (const el of document.querySelectorAll(".simu__hint, .simu__q legend, .opt")) {
          const range = document.createRange();
          range.selectNodeContents(el);
          for (const b of range.getClientRects()) if (b.left < visible.d - 1 && b.right > visible.g + 1 && b.top < visible.b - 1 && b.bottom > visible.h + 1) touches++;
        }
        return touches;
      });
      verifier(n === 0, `${l}×${h} sans JavaScript : la zone rouge recouvre ${n} ligne(s) des questions`);
      const caches = await page.evaluate(() => [...document.querySelectorAll("main section, main .reveal")].filter((el) => getComputedStyle(el).opacity === "0").length);
      verifier(caches === 0, `${l}×${h} sans JavaScript : ${caches} bloc(s) de la page restent invisibles`);
      await contexte.close();
    }
  }

  // K. Avec la barre de défilement classique (ordinateurs sous Windows) : l'écran utile est plus étroit
  //    que la fenêtre, les calculs en « largeur de fenêtre » ne doivent rien décaler
  if (SERIES.includes("K")) {
    for (const [l, h] of [[1366, 651], [1280, 720], [1920, 947], [1536, 738], [1024, 768], [820, 1180]]) {
      const { contexte, page } = await ouvrir(l, h, {}, { avecBarre: true });
      await charger(page);
      const barre = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
      verifier(barre >= 10, `${l}×${h} avec barre de défilement : la barre n'est pas apparue (le contrôle ne vérifie rien)`);
      controler(await page.evaluate(mesurer, VOITURE), `${l}×${h} avec barre de défilement`);
      await contexte.close();
    }
    await navigateurAvecBarre.close();
  }

  // L. Texte agrandi à 150 % par le visiteur (réglage du navigateur ou du téléphone) : rien ne déborde,
  //    rien ne passe sur la voiture ; le haut de page peut alors dépasser le premier écran
  if (SERIES.includes("L")) {
    for (const [l, h] of [[320, 568], [390, 844], [820, 1180], [1024, 768], [1366, 651], [1920, 947]]) {
      const { contexte, page } = await ouvrir(l, h, {}, { style: "html{font-size:150%}" });
      await charger(page);
      controler(await page.evaluate(mesurer, VOITURE), `${l}×${h} texte agrandi à 150 %`, { texteAgrandi: true });
      await contexte.close();
    }
  }

  // M. Contraste : chaque texte se lit sur ce qui est réellement peint derrière lui (la photo du crépuscule,
  //    le rouge de la bande…), une fois le rouge monté dans le titre
  if (SERIES.includes("M")) {
    for (const [l, h] of [[1920, 947], [1536, 738], [1366, 651], [1280, 720], [1024, 768], [2560, 1300], [820, 1180], [390, 844], [320, 568]]) {
      const { contexte, page } = await ouvrir(l, h);
      await charger(page);
      await page.waitForTimeout(2700);
      for (const r of await contrastes(page)) {
        verifier(r.points >= 30, `${l}×${h} : contraste non mesuré pour ${r.nom} (texte introuvable ou invisible)`);
        if (r.points >= 30) verifier(r.p05 >= r.mini, `${l}×${h} : ${r.nom} manque de contraste (${r.p05.toFixed(2)} pour 1 aux endroits les moins lisibles, ${r.mediane.toFixed(2)} en médiane ; il faut ${String(r.mini).replace(".", ",")} — couleur ${r.couleur})`);
        if (process.env.DETAIL) console.log(`  ${l}×${h} ${r.nom} : ${r.points} points, ${r.couleur}, médiane ${r.mediane?.toFixed(2)}, 5e centile ${r.p05?.toFixed(2)} (minimum ${r.mini})`);
      }
      await contexte.close();
    }
  }

  await navigateur.close();
  console.log(`${controles} contrôles, ${echecs.length} échec(s).`);
  for (const e of [...new Set(echecs)]) console.log("  ✗ " + e);
  process.exit(echecs.length ? 1 : 0);
})().catch((e) => { console.error("ERREUR", e.message); process.exit(2); });
