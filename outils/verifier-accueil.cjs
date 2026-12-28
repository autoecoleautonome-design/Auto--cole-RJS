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
// adresse : par défaut http://localhost:4173/ — séries : lettres à lancer, par défaut toutes (ABCDEFGHIJKLMNOPQ)
// Pour n'essayer que certaines tailles : FENETRES="800x500,500x500" node outils/verifier-accueil.cjs … A
// Pour vérifier qu'il sait échouer, on peut lui faire abîmer le style : CSS_AJOUTER='.hero__fiche{margin-top:-60px}' node …
// Pour voir les mesures de contraste une par une : DETAIL=1 node outils/verifier-accueil.cjs … M
//
// Il lui faut Playwright (présent dans les sessions Claude ; non requis pour `npm test`).
// Les mêmes mesures et les mêmes règles servent au contrôle dans le moteur de Safari : outils/verifier-webkit.cjs.

const URL_SITE = process.argv[2] || "http://localhost:4173/";
const SERIES = (process.argv[3] || "ABCDEFGHIJKLMNOPQ").toUpperCase();

// Tailles de fenêtre réelles : écrans d'ordinateur courants (navigateur ouvert), tablettes, téléphones,
// puis quelques formats inhabituels (fenêtre très basse, carrée, écran ultra-large).
const FENETRES = process.env.FENETRES ? process.env.FENETRES.split(",").map((t) => t.split("x").map(Number)) : [
  [1920, 947], [1920, 1080], [2560, 1300], [1680, 907], [1536, 738], [1512, 857], [1440, 764], [1440, 900], [1366, 651],
  [1280, 720], [1280, 800], [1024, 768], [820, 1180], [768, 1024], [600, 960], [430, 739], [390, 664], [390, 844],
  [360, 640], [344, 750], [320, 568], [740, 360], [844, 390], [667, 375], [568, 320],
  [800, 500], [600, 490], [1024, 520], [500, 500], [1280, 560], [3440, 1300],
  // aux limites de ce qui est garanti : fenêtres couchées de 510 px de haut (dessous, le haut de page peut
  // dépasser un peu de l'écran), téléphones juste assez hauts pour montrer la voiture entière
  [1008, 510], [1100, 510], [1274, 510], [861, 510], [1008, 480],
  [320, 573], [350, 604], [412, 669], [480, 740],
  // de part et d'autre de 520 px de large, où le bouton du Copilote change de forme et la bande de règle
  [519, 900], [520, 900], [521, 900],
];
// À partir de cette hauteur de fenêtre, en écran couché, tout le haut de page tient dans le premier écran.
const HAUTEUR_PREMIER_ECRAN = 510;
// Sur téléphone tenu debout, la voiture entière se voit sans défiler dès que l'écran est assez haut pour sa
// largeur. Mesuré de 320 à 520 px de large (la plus petite hauteur qui montre les roues) : 566 px à 320 de
// large, 640 px à 390, 682 px à 430. La règle demande cinq à sept pixels de plus.
const hauteurPourVoirLaVoiture = (largeur) => 1.05 * largeur + 236;

// Où se trouve la voiture dans la photo fournie, en fractions de sa largeur et de sa hauteur :
// du pare-chocs avant (36 %) à l'arrière (96 %), du toit (36 %) au bas des roues (80 %).
const VOITURE = { g: 0.36, d: 0.96, h: 0.36, b: 0.8 };

// Écart moyen toléré entre la voiture affichée et le fichier de la photo (0 à 255 par couleur). Affichée
// normalement, elle mesure moins de 4 ; masquée, effacée, assombrie ou déformée, plus de 20.
const ECART_VOITURE_MAX = 10;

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
    // écran couché assez large : texte à gauche, voiture à droite (la même condition que dans main.css) ; sinon empilé
    empile: !matchMedia("(min-width: 761px) and (min-aspect-ratio: 1001/1000)").matches,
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
    copiloteVisible: (() => { const b = q(".copilote__fab"); if (!b) return false; const s = getComputedStyle(b); return s.display !== "none" && s.visibility !== "hidden" && parseFloat(s.opacity) > 0.1; })(),
    // Tailles réellement affichées, en pixels : la taille déclarée, corrigée de ce qui rapetisserait l'élément
    // à l'écran (une transformation) ; et la hauteur des boutons
    tailles: (() => {
      const taille = (el) => (el ? parseFloat(getComputedStyle(el).fontSize) * (el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1) : 0);
      const mini = (s, f = taille) => Math.min(...[...hero.querySelectorAll(s)].map(f));
      return { titre: taille(titre), repere: mini(".hero__repere, .hero__repere b"), phrase: mini(".hero__accroche"), boutons: mini(".hero__actions a"),
        hauteurBoutons: mini(".hero__actions a", (a) => a.getBoundingClientRect().height), libelles: mini(".hero__fiche dt"), valeurs: mini(".hero__fiche dd") };
    })(),
    // Le verre dépoli : le menu du haut et la fenêtre du Copilote floutent ce qui passe derrière eux
    flous: [["le menu du haut", ".site-header"], ["la fenêtre du Copilote", ".copilote__panel"]].map(([nom, s]) => { const el = q(s); const st = el && getComputedStyle(el); return { nom, flou: st ? st.backdropFilter || st.webkitBackdropFilter || "none" : "absent" }; }),
    // Les fonds qui portent la couleur de la marque
    fonds: [["la bande d'informations", ".hero__fiche"], ["l'étiquette « Permis B »", ".hero__repere b"], ["le bouton principal", ".hero__actions .btn--red"]]
      .map(([nom, s]) => { const el = hero.querySelector(s); const st = el && getComputedStyle(el); return { nom, couleur: st ? st.backgroundColor : "absent", image: st ? st.backgroundImage : "" }; }),
    // Les rangées de texte de la phrase et de chaque bouton (pour vérifier qu'elles ne s'écrivent pas l'une sur l'autre)
    paragraphes: [["la phrase", boites(hero.querySelector(".hero__accroche"))], ...[...hero.querySelectorAll(".hero__actions a")].map((a, i) => [`le bouton n° ${i + 1}`, boites(a)])],
    // Chaque texte est-il bien au-dessus, là où il s'affiche ? (au centre de chacune de ses boîtes visibles à
    // l'écran, l'élément le plus haut doit être ce texte ou l'un des siens)
    couverts: (() => {
      const liste = [];
      const essai = (nom, el) => {
        for (const b of boites(el)) {
          const x = (b.g + b.d) / 2, y = (b.h + b.b) / 2;
          if (x < 0 || y < 0 || x >= document.documentElement.clientWidth || y >= innerHeight) continue;
          const dessus = document.elementFromPoint(x, y);
          if (dessus && !(el.contains(dessus) || dessus.contains(el))) { liste.push(`${nom}, sous <${dessus.tagName.toLowerCase()}${dessus.className && dessus.className.split ? "." + dessus.className.split(" ")[0] : ""}>`); break; }
        }
      };
      essai("le repère", hero.querySelector(".hero__repere"));
      titre.querySelectorAll(".titre-geant__ligne").forEach((el, i) => essai(`la ligne n° ${i + 1} du titre`, el));
      essai("la phrase", hero.querySelector(".hero__accroche"));
      hero.querySelectorAll(".hero__actions a").forEach((el, i) => essai(`le bouton n° ${i + 1}`, el));
      hero.querySelectorAll(".hero__fiche dt, .hero__fiche dd").forEach((el) => essai(`« ${el.textContent.trim()} » dans la bande`, el));
      return liste;
    })(),
    conteneur: rect(hero.querySelector(".hero__texte")),
    libelles: [...hero.querySelectorAll(".hero__fiche dt")].map((dt) => ({ texte: boites(dt), case: rect(dt.parentElement) })),
    corpsBande: { libelles: [...hero.querySelectorAll(".hero__fiche dt")].map((el) => parseFloat(getComputedStyle(el).fontSize)), valeurs: [...hero.querySelectorAll(".hero__fiche dd")].map((el) => parseFloat(getComputedStyle(el).fontSize)) },
    // Ce qui doit rester pleinement visible : la photo et ce qui la contient, les textes, la bande
    voiles: [[".hero", hero], [".hero__scene", hero.querySelector(".hero__scene")], [".hero__decor", hero.querySelector(".hero__decor")], [".hero__photo", photo],
      [".hero__texte", hero.querySelector(".hero__texte")], [".hero__repere", hero.querySelector(".hero__repere")], ["h1", titre], [".hero__accroche", hero.querySelector(".hero__accroche")],
      [".hero__actions", hero.querySelector(".hero__actions")], [".hero__fiche", hero.querySelector(".hero__fiche")]]
      .filter(([, el]) => el).map(([nom, el]) => { const s = getComputedStyle(el); return { nom, opacite: parseFloat(s.opacity), visible: s.visibility === "visible" && s.display !== "none", filtre: s.filter, rognage: s.clipPath }; }),
    // Chaque ligne du titre : sur combien de lignes d'écran elle s'affiche réellement
    rangeesDuTitre: [...titre.querySelectorAll(".titre-geant__ligne")].map((el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].filter((b) => b.width > 0).map((b) => Math.round(b.top))).size; }),
    // Les blocs du haut de page, pour vérifier qu'aucun n'empiète sur un autre (le titre : sa boîte de mise
    // en page, sans la marge de peinture de sa dernière ligne)
    blocs: (() => {
      const derniere = titre.querySelector(".titre-geant__ligne:last-child");
      const t = rect(titre);
      const liste = [["le repère", rect(hero.querySelector(".hero__repere"))], ["le titre", { ...t, b: t.b - (derniere ? parseFloat(getComputedStyle(derniere).paddingBottom) : 0) }], ["la phrase", rect(hero.querySelector(".hero__accroche"))]];
      hero.querySelectorAll(".hero__actions a").forEach((a, i) => liste.push([`le bouton n° ${i + 1}`, rect(a)]));
      if (hero.querySelector(".hero__fiche")) liste.push(["la bande d'informations", rect(hero.querySelector(".hero__fiche"))]);
      hero.querySelectorAll(".hero__fiche > div").forEach((d, i) => liste.push([`la case n° ${i + 1} de la bande`, rect(d), "case"]));
      return liste;
    })(),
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

/**
 * Cherche, dans le mot rouge du titre, des traits clairs verticaux : le rouge y est peint par un dessin répété
 * côte à côte, et certains navigateurs (le moteur de Safari) laissent voir ce qu'il y a dessous à la jonction de
 * deux répétitions. Un point de couture est un point nettement plus clair que le rouge, entre deux points rouges.
 * Rend le nombre de points de la pire colonne (0 : aucun trait).
 */
async function coutures(page, zone) {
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
    const rouge = (k) => px[k] > 200 && px[k + 1] < 45 && px[k + 2] < 60;
    const clair = (k) => px[k] > 200 && px[k + 1] > 70 && px[k + 2] > 70;
    let pire = 0, colonne = -1;
    for (let x = 2; x < c.width - 2; x++) {
      let n = 0;
      for (let y = 0; y < c.height; y++) {
        const k = 4 * (y * c.width + x);
        // clair, avec du rouge franc à gauche et à droite (à un ou deux points) : pas un bord de lettre
        if (clair(k) && (rouge(k - 4) || rouge(k - 8)) && (rouge(k + 4) || rouge(k + 8))) n++;
      }
      if (n > pire) { pire = n; colonne = x; }
    }
    return { points: pire, colonne };
  }, image.toString("base64"));
}

/**
 * La voiture se voit-elle vraiment, telle qu'elle est sur la photo ? On photographie l'endroit de la page
 * où elle doit être et on le compare, sur une grille de points, à la même zone du fichier de la photo.
 * Rend l'écart moyen par couleur (0 : identique ; une voiture masquée, effacée ou assombrie dépasse 20).
 */
async function ecartVoiture(page) {
  // display et non visibility : sur l'accueil, le bouton s'efface en fondu et resterait un quart de seconde sur la photo
  await page.addStyleTag({ content: ".copilote { display: none !important; }" });
  // La photo est chargée, mais le navigateur peut ne pas l'avoir encore dessinée (elle est décodée à part) :
  // on attend qu'elle le soit, sinon on photographierait le dégradé qui l'attend
  await page.evaluate(async () => {
    const img = document.querySelector("section.hero .hero__photo");
    try { await img.decode(); } catch (e) { /* photo absente : la comparaison le dira */ }
    await new Promise((suite) => requestAnimationFrame(() => requestAnimationFrame(suite)));
  });
  const z = await page.evaluate((V) => {
    const img = document.querySelector("section.hero .hero__photo");
    const p = img.getBoundingClientRect();
    const g = p.left + V.g * p.width + scrollX, d = p.left + V.d * p.width + scrollX, largeurPage = document.documentElement.clientWidth;
    return { x: Math.max(0, g), y: p.top + V.h * p.height + scrollY, width: Math.min(largeurPage, d) - Math.max(0, g), height: (V.b - V.h) * p.height,
      part: (Math.min(largeurPage, d) - Math.max(0, g)) / (d - g), debut: (Math.max(0, g) - g) / (d - g), src: img.currentSrc || img.src };
  }, VOITURE);
  if (!(z.width > 20 && z.height > 20 && z.y >= 0)) return { ecart: 255, raison: "la zone de la voiture est hors de la page" };
  const comparer = async () => {
    const vue = await page.screenshot({ clip: { x: z.x, y: z.y, width: z.width, height: z.height }, fullPage: true });
    return page.evaluate(async ({ donnees, z, V }) => {
      const charger = (u) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error("image illisible")); i.src = u; });
      let vu, photo;
      try { [vu, photo] = await Promise.all([charger("data:image/png;base64," + donnees), charger(z.src)]); } catch (e) { return { ecart: 255, raison: "le fichier de la photo ne se charge pas" }; }
      const L = 72, H = 36;
      const grille = (img, sx, sy, sl, sh) => { const t = document.createElement("canvas"); t.width = L; t.height = H; const x = t.getContext("2d"); x.drawImage(img, sx, sy, sl, sh, 0, 0, L, H); return x.getImageData(0, 0, L, H).data; };
      const a = grille(vu, 0, 0, vu.width, vu.height);
      const lv = (V.d - V.g) * photo.naturalWidth;
      const b = grille(photo, V.g * photo.naturalWidth + z.debut * lv, V.h * photo.naturalHeight, z.part * lv, (V.b - V.h) * photo.naturalHeight);
      let somme = 0, avant = 0, nAvant = 0;
      for (let k = 0; k < a.length; k += 4) {
        const e = Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]);
        somme += e;
        // l'avant de la voiture : le premier sixième de sa longueur (pare-chocs, calandre, phare gauche)
        if (z.debut === 0 && ((k / 4) % L) < L / 6) { avant += e; nAvant++; }
      }
      return { ecart: somme / (L * H * 3), avant: nAvant ? avant / (nAvant * 3) : 0 };
    }, { donnees: vue.toString("base64"), z, V: VOITURE });
  };
  // Il arrive que la première photo soit prise un instant avant que le navigateur ait peint l'image (on ne
  // voit alors que le dégradé) : on recommence quelques fois avant de conclure. Une voiture vraiment masquée,
  // effacée ou déformée le reste à chaque essai.
  let v;
  for (let essai = 1; essai <= 8; essai++) {
    v = { ...(await comparer()), essais: essai };
    if (v.raison || (v.ecart <= ECART_VOITURE_MAX && v.avant <= ECART_VOITURE_MAX)) break;
    await page.waitForTimeout(350);
  }
  return v;
}

// Les textes du haut de page dont on mesure le contraste, avec le minimum exigé (règles d'accessibilité
// WCAG, niveau AA : 3 pour 1 pour un très grand texte, 4,5 pour 1 pour un texte courant).
const TEXTES_A_CONTRASTER = [
  ["la première ligne du titre", ".hero .titre-geant__ligne:not(.titre-geant__ligne--rouge)", 3, "capitales"],
  ["la ligne rouge du titre", ".hero .titre-geant__ligne--rouge", 3, "capitales"],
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
  .hero .titre-geant__ligne--rouge { background: none !important; animation: none !important; }`;

/**
 * Contraste réel de chaque texte du haut de page avec ce qui est peint autour de ses lettres (la photo, un
 * dégradé, un fond rouge, ou le halo sombre qui entoure les lettres du titre).
 * On photographie la page avec les lettres, puis sans : là où l'image a changé se trouvent les lettres, et
 * leur couleur est la plus fréquente au cœur des traits. Le fond est mesuré de deux façons, et on garde,
 * point par point, ce que voit l'œil :
 *   - textes courants : ce qui est peint sous les lettres (la photo sans les lettres) ;
 *   - lignes du titre (« capitales ») : ce qui touche les lettres, sur une couronne de 3 à 6 px autour
 *     d'elles, dans la photo AVEC les lettres — c'est là que se trouve leur halo, qui disparaîtrait avec elles.
 * Rend la médiane et le 5e centile (95 % des points font mieux).
 */
async function contrastes(page) {
  // Le bouton flottant du Copilote ne doit figurer sur aucune des deux photos
  await page.addStyleTag({ content: ".copilote { display: none !important; }" });
  // Les boîtes de chaque texte, en coordonnées de la page entière (la bande peut être sous le premier écran).
  // « texte direct » : seulement le texte posé directement dans l'élément, pas celui de ses enfants.
  // « capitales » (lignes du titre, dont les boîtes se chevauchent) : seulement la bande des capitales de
  // chaque rangée, du haut des lettres à leur pied, sans les lettres de la ligne voisine.
  const zones = await page.evaluate((liste) => liste.map(([nom, selecteur, mini, mode]) => {
    const boites = [];
    for (const el of document.querySelectorAll(selecteur)) {
      const noeuds = mode === "texte direct" ? [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()) : [el];
      const corps = parseFloat(getComputedStyle(el).fontSize);
      for (const n of noeuds) {
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const b of r.getClientRects()) {
          const g = Math.max(0, b.left), d = Math.min(document.documentElement.clientWidth, b.right);
          // Barlow Condensed : la boîte d'une rangée fait 1,2 corps ; les capitales (0,70 corps) y commencent à 0,30 corps du haut
          const haut = mode === "capitales" ? b.top + 0.31 * corps : b.top, hauteur = mode === "capitales" ? 0.68 * corps : b.height;
          if (d - g >= 2 && hauteur >= 2) boites.push({ x: Math.floor(g + scrollX), y: Math.floor(haut + scrollY), width: Math.ceil(d - g), height: Math.ceil(hauteur) });
        }
      }
    }
    return { nom, mini, couronne: mode === "capitales", boites };
  }), TEXTES_A_CONTRASTER);
  const photos = async () => { const t = []; for (const z of zones) t.push(await Promise.all(z.boites.map((b) => page.screenshot({ clip: b, fullPage: true })))); return t; };
  const avec = await photos();
  await page.addStyleTag({ content: STYLE_SANS_LETTRES });
  const sans = await photos();
  return page.evaluate(async ({ zones, avec, sans }) => {
    const image = async (donnees) => {
      const img = new Image();
      img.src = "data:image/png;base64," + donnees;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);
      return { l: img.width, h: img.height, px: ctx.getImageData(0, 0, c.width, c.height).data };
    };
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const lum = (r, v, b) => 0.2126 * lin(r) + 0.7152 * lin(v) + 0.0722 * lin(b);
    const mediane = (t) => [...t].sort((x, y) => x - y)[Math.floor(t.length / 2)];
    const resultats = [];
    for (let i = 0; i < zones.length; i++) {
      const paires = [];
      for (let j = 0; j < zones[i].boites.length; j++) paires.push([await image(avec[i][j]), await image(sans[i][j])]);
      // 1. Les lettres : là où l'image change quand on les retire ; leur couleur : la médiane du cœur des traits
      const candidats = [];
      for (const [a, s] of paires) for (let k = 0; k < a.px.length; k += 4) {
        const ecart = Math.abs(a.px[k] - s.px[k]) + Math.abs(a.px[k + 1] - s.px[k + 1]) + Math.abs(a.px[k + 2] - s.px[k + 2]);
        if (ecart > 90) candidats.push([a.px[k], a.px[k + 1], a.px[k + 2], ecart]);
      }
      if (candidats.length < 30) { resultats.push({ nom: zones[i].nom, mini: zones[i].mini, points: candidats.length }); continue; }
      const coeur = [...candidats].sort((x, y) => y[3] - x[3]).slice(0, Math.max(10, Math.round(candidats.length / 4)));
      const couleur = [0, 1, 2].map((n) => mediane(coeur.map((p) => p[n])));
      const lt = lum(...couleur);
      const estLettre = (px, k) => Math.abs(px[k] - couleur[0]) + Math.abs(px[k + 1] - couleur[1]) + Math.abs(px[k + 2] - couleur[2]) < 60;
      // 2. Le fond, point par point
      const fonds = [];
      for (const [a, s] of paires) {
        if (!zones[i].couronne) {
          // sous les lettres
          for (let k = 0; k < a.px.length; k += 4) if (estLettre(a.px, k)) fonds.push(lum(s.px[k], s.px[k + 1], s.px[k + 2]));
          continue;
        }
        // autour des lettres : distance (en pixels) de chaque point à la lettre la plus proche, par deux balayages
        const d = new Uint16Array(a.l * a.h).fill(999);
        for (let y = 0; y < a.h; y++) for (let x = 0; x < a.l; x++) if (estLettre(a.px, 4 * (y * a.l + x))) d[y * a.l + x] = 0;
        for (let y = 0; y < a.h; y++) for (let x = 0; x < a.l; x++) {
          const q = y * a.l + x;
          if (x > 0) d[q] = Math.min(d[q], d[q - 1] + 1);
          if (y > 0) d[q] = Math.min(d[q], d[q - a.l] + 1);
        }
        for (let y = a.h - 1; y >= 0; y--) for (let x = a.l - 1; x >= 0; x--) {
          const q = y * a.l + x;
          if (x < a.l - 1) d[q] = Math.min(d[q], d[q + 1] + 1);
          if (y < a.h - 1) d[q] = Math.min(d[q], d[q + a.l] + 1);
        }
        for (let q = 0; q < d.length; q++) if (d[q] >= 3 && d[q] <= 6) fonds.push(lum(a.px[4 * q], a.px[4 * q + 1], a.px[4 * q + 2]));
      }
      if (fonds.length < 30) { resultats.push({ nom: zones[i].nom, mini: zones[i].mini, points: fonds.length }); continue; }
      const rapports = fonds.map((lf) => (Math.max(lt, lf) + 0.05) / (Math.min(lt, lf) + 0.05)).sort((x, y) => x - y);
      resultats.push({ nom: zones[i].nom, mini: zones[i].mini, points: fonds.length, couleur: `rgb(${couleur.join(", ")})`, mediane: rapports[Math.floor(rapports.length / 2)], p05: rapports[Math.floor(rapports.length * 0.05)] });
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
// Le titre ne descend jamais sous cette taille (en pixels) : en dessous, ses lignes se replient.
const TITRE_MIN = 44;
function controler(m, nom, { policeAbsente = false, photoAbsente = false, texteAgrandi = false, hautDePageSeul = false } = {}) {
  // Avec la police de secours (plus large, le titre se replie) ou un texte agrandi par le visiteur,
  // on n'exige plus que tout tienne dans le premier écran : seulement que rien ne se chevauche ni ne déborde
  const premierEcran = !policeAbsente && !texteAgrandi;
  verifier(!m.absent, `${nom} : le haut de page n'a pas ${m.absent}`);
  if (m.absent) return false;
  // hautDePageSeul : on ne juge que le haut de page (ses textes et sa bande restent contrôlés un par un plus bas)
  if (!hautDePageSeul) verifier(m.defilementH <= 0, `${nom} : la page défile horizontalement (${m.defilementH} px)`);
  if (!photoAbsente) verifier(m.photoChargee, `${nom} : la photo de la voiture n'est pas chargée`);
  // La photo garde ses proportions (1586 × 992), et rien n'est rendu transparent, caché, filtré ou rogné
  verifier(Math.abs(m.photo.l / m.photo.ht - 1586 / 992) < 0.01, `${nom} : la photo est déformée (${(m.photo.l / m.photo.ht).toFixed(3)} de large pour 1 de haut, au lieu de 1,599)`);
  for (const v of m.voiles) {
    verifier(v.visible && v.opacite > 0.99, `${nom} : « ${v.nom} » est caché ou en partie transparent (opacité ${v.opacite})`);
    // Seul filtre voulu : le halo du titre (des ombres portées, rien d'autre)
    const halo = v.nom === "h1" && /^(drop-shadow\([^()]*(\([^()]*\))?[^()]*\)\s*)+$/.test(v.filtre);
    verifier((v.filtre === "none" || halo) && v.rognage === "none", `${nom} : « ${v.nom} » est filtré ou rogné (${v.filtre !== "none" ? v.filtre : v.rognage})`);
  }
  // Aucun bloc du haut de page n'empiète sur un autre (les cases de la bande : entre elles seulement)
  for (let i = 0; i < m.blocs.length; i++) for (let j = i + 1; j < m.blocs.length; j++) {
    const [na, a, ta] = m.blocs[i], [nb, b, tb] = m.blocs[j];
    if ((ta === "case") !== (tb === "case")) continue;
    verifier(!croise(a, b, 1), `${nom} : ${na} et ${nb} se chevauchent`);
  }

  // Le bouton du Copilote, s'il est affiché au chargement, n'est posé ni sur la voiture ni sur un texte
  if (m.copilote && m.copiloteVisible) {
    verifier(!croise(m.copilote, m.voiture, 1), `${nom} : le bouton du Copilote est posé sur la voiture`);
    for (const [quoi, boites] of m.textes) verifier(!boites.some((b) => croise(m.copilote, b, 1)), `${nom} : le bouton du Copilote est posé sur ${quoi}`);
  }
  // Chaque texte est au-dessus de tout, là où il s'affiche
  verifier(m.couverts.length === 0, `${nom} : un texte est recouvert par autre chose (${m.couverts.slice(0, 2).join(" ; ")})`);
  // Le menu du haut et la fenêtre du Copilote sont en verre dépoli : sans ce flou, le titre et la bande se lisent au travers
  for (const f of m.flous) verifier(/blur\(/.test(f.flou), `${nom} : ${f.nom} n'a pas son verre dépoli (flou d'arrière-plan : ${f.flou}) : la page se lit au travers`);
  // La couleur de la marque : le rouge #e30613, et rien d'autre, sur la bande, l'étiquette et le bouton principal
  for (const f of m.fonds) verifier(f.couleur === "rgb(227, 6, 19)" && f.image === "none", `${nom} : ${f.nom} n'est pas au rouge de la marque (${f.couleur}${f.image !== "none" ? ", " + f.image.slice(0, 30) : ""})`);
  // Tailles minimales des textes (les plus petites d'aujourd'hui : repère 14,4 px, phrase 16,8, boutons 15, libellés
  // de la bande 12,8, valeurs 17,6) et des boutons (45 px de haut)
  for (const [quoi, taille, mini] of [["le repère", m.tailles.repere, 13.5], ["la phrase", m.tailles.phrase, 16], ["le texte des boutons", m.tailles.boutons, 14],
    ["les libellés de la bande", m.tailles.libelles, 12], ["les valeurs de la bande", m.tailles.valeurs, 15.9], ["la hauteur des boutons", m.tailles.hauteurBoutons, 40]]) {
    verifier(taille >= mini, `${nom} : ${quoi} : ${taille.toFixed(1)} px, il en faut ${String(mini).replace(".", ",")} au moins`);
  }
  // Dans la phrase et dans les boutons, les rangées de texte ne s'écrivent pas l'une sur l'autre
  for (const [quoi, boites] of m.paragraphes) {
    const rangees = [...boites].sort((a, b) => a.h - b.h).reduce((r, b) => { if (r.length && b.h < r[r.length - 1].h + 2) r[r.length - 1].b = Math.max(r[r.length - 1].b, b.b); else r.push({ h: b.h, b: b.b }); return r; }, []);
    for (let i = 1; i < rangees.length; i++) verifier(rangees[i - 1].b - rangees[i].h <= 0.3 * (rangees[i].b - rangees[i].h), `${nom} : dans ${quoi}, deux rangées de texte s'écrivent l'une sur l'autre`);
  }

  // La voiture : entière en largeur (les deux pare-chocs), jamais sous un texte, roues au-dessus de la bande
  verifier(m.voiture.g >= -1 && m.voiture.d <= m.largeur + 1, `${nom} : la voiture est coupée par le bord de l'écran (de ${Math.round(Math.max(-m.voiture.g, m.voiture.d - m.largeur))} px)`);
  verifier(m.voiture.h >= m.hero.h - 1, `${nom} : le toit de la voiture sort du haut de page (${Math.round(m.hero.h - m.voiture.h)} px)`);
  // … et en grand : sur écran debout elle occupe presque toute la largeur (88,8 % aujourd'hui) ; sur écran couché,
  // plus du tiers de la largeur (38 % au moins aujourd'hui, 58 % sur un portable), sauf fenêtre très basse où c'est
  // la hauteur qui la limite. La photo reste calée sur le bord droit de l'écran.
  if (!texteAgrandi) {
    const l = m.voiture.d - m.voiture.g, attendu = m.empile ? 0.85 * m.largeur : Math.min(0.36 * m.largeur, m.hauteur);
    verifier(l >= attendu, `${nom} : la voiture est trop petite (${Math.round(l)} px de long, soit ${Math.round(100 * l / m.largeur)} % de la largeur ; il en faut ${Math.round(attendu)})`);
    verifier(m.photo.d >= m.largeur - 1 && m.photo.d <= m.largeur * 1.005 + 1.5, `${nom} : la photo n'est pas calée sur le bord droit de l'écran (écart de ${Math.round(m.photo.d - m.largeur)} px)`);
  }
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
      verifier(v.texte.length >= 1, `${nom} : une information de la bande n'est pas affichée`);
      for (const b of v.texte) verifier(b.g >= v.case.g - 0.6 && b.d <= v.case.d + 0.6, `${nom} : une information dépasse de sa case dans la bande (${Math.round(b.d - v.case.d)} px)`);
      if (!policeAbsente && !texteAgrandi) verifier(lignes(v.texte) === 1, `${nom} : une information de la bande passe sur ${lignes(v.texte)} lignes`);
    }
    for (const v of m.libelles) for (const b of v.texte) verifier(b.g >= v.case.g - 0.6 && b.d <= v.case.d + 0.6, `${nom} : un libellé de la bande dépasse de sa case (${Math.round(b.d - v.case.d)} px)`);
    // Dans une même rangée, les valeurs sont à la même hauteur (même si un libellé voisin passe sur deux lignes)
    const rangees = new Map();
    for (const v of m.valeurs) if (v.texte.length) { const cle = Math.round(v.case.h); rangees.set(cle, [...(rangees.get(cle) || []), Math.max(...v.texte.map((b) => b.b))]); }
    for (const bas of rangees.values()) verifier(Math.max(...bas) - Math.min(...bas) <= 1.5, `${nom} : dans la bande, deux valeurs d'une même rangée ne sont pas à la même hauteur (${Math.round(Math.max(...bas) - Math.min(...bas))} px d'écart)`);
    // Dans chaque case, le libellé est au-dessus de sa valeur, sans la toucher
    m.valeurs.forEach((v, i) => {
      const lib = m.libelles[i];
      if (!lib || !lib.texte.length || !v.texte.length) return;
      const bas = Math.max(...lib.texte.map((b) => b.b)), haut = Math.min(...v.texte.map((b) => b.h));
      verifier(bas <= haut + 1, `${nom} : dans la bande, un libellé empiète sur sa valeur (de ${Math.round(bas - haut)} px)`);
    });
    const boutonRond = m.copilote ? m.copilote.l < 100 : m.largeur <= 520;
    if (boutonRond) verifier(Math.abs(m.fiche.l - m.conteneur.l) <= 1, `${nom} : la bande ne prend pas toute la largeur du contenu (${Math.round(m.fiche.l)} px au lieu de ${Math.round(m.conteneur.l)})`);
    // Le bouton du Copilote reste fixé en bas à droite de l'écran pendant qu'on fait défiler : où que soit la
    // bande, il ne doit pouvoir cacher aucun de ses textes. Grand bouton (texte « Une question ? ») : la bande
    // s'arrête avant lui. Petit bouton rond (téléphone) : les textes de la bande s'arrêtent avant lui.
    if (m.copilote) {
      if (!boutonRond) verifier(m.fiche.d <= m.copilote.g, `${nom} : le bouton du Copilote peut passer sur la bande d'informations (elle dépasse de ${Math.round(m.fiche.d - m.copilote.g)} px sous lui)`);
      else for (const b of m.ficheTextes) verifier(b.d <= m.copilote.g - 2, `${nom} : le bouton du Copilote peut cacher un texte de la bande (${Math.round(b.d - m.copilote.g + 2)} px)`);
    }
  }

  // Le titre : celui du site, en très grand, dernière ligne rouge
  verifier(m.tailles.titre >= TITRE_MIN - 0.5, `${nom} : titre trop petit (${Math.round(m.tailles.titre)} px, ${TITRE_MIN} au moins)`);
  // … et il est géant : sur un écran debout, un cinquième de la largeur (20 % au moins aujourd'hui) ; sur un écran
  // couché d'au moins 600 px de haut, un vingtième (5,6 % au moins aujourd'hui) ; 104 px sur un portable courant
  if (premierEcran) {
    const part = m.tailles.titre / m.largeur;
    if (m.empile && m.hauteur >= m.largeur) verifier(part >= 0.19, `${nom} : le titre n'est pas géant (${Math.round(m.tailles.titre)} px, soit ${(100 * part).toFixed(1)} % de la largeur ; il en faut 19)`);
    if (!m.empile && m.hauteur >= 600) verifier(part >= 0.05, `${nom} : le titre n'est pas géant (${Math.round(m.tailles.titre)} px, soit ${(100 * part).toFixed(1)} % de la largeur ; il en faut 5)`);
    if (m.largeur === 1366 && m.hauteur === 651) verifier(m.tailles.titre >= 95, `${nom} : le titre fait ${Math.round(m.tailles.titre)} px (95 au moins sur cet écran)`);
    if (m.largeur === 1920 && m.hauteur === 947) verifier(m.tailles.titre >= 105, `${nom} : le titre fait ${Math.round(m.tailles.titre)} px (105 au moins sur cet écran)`);
  }
  // Avec sa police, chacune des deux lignes du titre tient sur une seule ligne d'écran
  if (!policeAbsente && !texteAgrandi) verifier(m.rangeesDuTitre.every((n) => n === 1), `${nom} : une ligne du titre se replie (${m.rangeesDuTitre.join(" + ")} lignes d'écran au lieu de 1 + 1)`);
  verifier(m.casse === "uppercase" && m.graisse === "900", `${nom} : le titre n'est pas en capitales grasses`);
  if (!policeAbsente) verifier(/^"?Barlow Condensed/.test(m.police) && m.policeChargee, `${nom} : la police du titre n'est pas chargée`);
  verifier(m.lignes.length === 2 && !m.lignes[0].rouge && m.lignes[1].rouge, `${nom} : le titre doit avoir deux lignes, la seconde rouge`);

  if (m.empile) {
    // Téléphone, écran debout : la voiture sous le texte
    const basDuTexte = Math.max(...m.textes.flatMap(([, boites]) => boites.map((b) => b.b)));
    verifier(m.voiture.h >= basDuTexte - 2, `${nom} : la voiture n'est pas sous le texte (elle commence ${Math.round(basDuTexte - m.voiture.h)} px trop haut)`);
    // Sur un téléphone tenu debout, la voiture entière se voit sans faire défiler
    if (premierEcran && m.hauteur >= hauteurPourVoirLaVoiture(m.largeur)) verifier(m.voiture.b <= m.hauteur, `${nom} : les roues sont sous le bas de l'écran (${Math.round(m.voiture.b - m.hauteur)} px)`);
  } else {
    // Écran couché : le texte à gauche de la voiture, et tout dans le premier écran
    const droiteDuTexte = Math.max(...m.textes.flatMap(([, boites]) => boites.map((b) => b.d)));
    verifier(droiteDuTexte <= m.voiture.g + 1, `${nom} : le texte n'est pas à gauche de la voiture (il dépasse de ${Math.round(droiteDuTexte - m.voiture.g)} px)`);
    if (premierEcran && m.hauteur >= HAUTEUR_PREMIER_ECRAN) verifier(m.hero.b <= m.hauteur + 1, `${nom} : le haut de page ne tient pas dans le premier écran (il dépasse de ${Math.round(m.hero.b - m.hauteur)} px)`);
    if (m.largeur >= 1300 && m.logo && m.textes[0][1].length) {
      verifier(Math.abs(m.textes[0][1][0].g - m.logo.g) <= 2, `${nom} : le texte n'est pas aligné sur le logo du menu (écart de ${Math.round(m.textes[0][1][0].g - m.logo.g)} px)`);
    }
  }
  return true;
}

/** Où en est le bouton du Copilote : affiché ou en retrait, sa place à l'écran, et ce qu'il ne doit pas recouvrir. */
const etatCopilote = (page) => page.evaluate((VOITURE) => {
  const rect = (el) => { const b = el.getBoundingClientRect(); return { g: b.left, d: b.right, h: b.top, b: b.bottom }; };
  const boites = (el) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].filter((b) => b.width > 0 && b.height > 0).map((b) => ({ g: b.left, d: b.right, h: b.top, b: b.bottom })); };
  const hero = document.querySelector("section.hero");
  const bouton = document.querySelector(".copilote__fab");
  const style = getComputedStyle(bouton);
  const p = hero.querySelector(".hero__photo").getBoundingClientRect();
  return {
    visible: style.visibility !== "hidden" && parseFloat(style.opacity) > 0.9,
    cache: style.visibility === "hidden" || parseFloat(style.opacity) < 0.1,
    aLeFocus: document.activeElement === bouton,
    hautDeLaBande: hero.querySelector(".hero__fiche").getBoundingClientRect().top,
    // ce qui reçoit un clic au milieu de la place du bouton : rien du Copilote tant que le bouton est caché
    arreteLesClics: (() => { const b = bouton.getBoundingClientRect(); const x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2; const el = x >= 0 && y >= 0 && y < innerHeight ? document.elementFromPoint(x, y) : null; return Boolean(el && el.closest(".copilote")); })(),
    // sa place à l'écran quand il est montré (sans le petit décalage qu'il a quand il est en retrait)
    bouton: (() => { const c = rect(bouton.parentElement), b = rect(bouton); return { g: b.g, d: b.d, h: c.b - (b.b - b.h), b: c.b }; })(),
    voiture: { g: p.left + VOITURE.g * p.width, d: p.left + VOITURE.d * p.width, h: p.top + VOITURE.h * p.height, b: p.top + VOITURE.b * p.height },
    textes: [
      ["le titre", [...hero.querySelectorAll(".titre-geant__ligne")].flatMap(boites)],
      ["la phrase", boites(hero.querySelector(".hero__accroche"))],
      ["un bouton", [...hero.querySelectorAll(".hero__actions a")].map(rect)],
      ["un texte de la bande", [...hero.querySelectorAll(".hero__fiche dt, .hero__fiche dd")].flatMap(boites)],
    ],
  };
}, VOITURE);
/** Ce que le bouton du Copilote recouvre (la voiture, un texte), ou rien. */
const geneDuCopilote = (e) => croise(e.bouton, e.voiture, 1) ? "la voiture" : (e.textes.find(([, bs]) => bs.some((b) => croise(e.bouton, b, 1))) || [null])[0];

async function principal() {
  const { chromium } = require("playwright");
  const navigateur = await chromium.launch();
  // Le même navigateur avec la barre de défilement classique des ordinateurs sous Windows (elle prend
  // une quinzaine de pixels sur la largeur ; par défaut, le navigateur de contrôle la masque)
  const navigateurAvecBarre = SERIES.includes("K") ? await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] }) : null;
  const ouvrir = async (largeur, hauteur, options = {}, { style = "", avecBarre = false, dans = null } = {}) => {
    const contexte = await (dans || (avecBarre ? navigateurAvecBarre : navigateur)).newContext({ viewport: { width: largeur, height: hauteur }, ...options });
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
      const ok = controler(m, nom);
      if (ok) {
        // Une fois le rouge monté : la seconde ligne est rouge, la première blanche. À deux tailles on attend la
        // fin de l'animation ; aux autres on l'amène tout de suite à son terme.
        if ((l === 1280 && h === 800) || (l === 390 && h === 844)) await page.waitForTimeout(2700);
        else await page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) { /* animation sans fin (le bandeau défilant) */ } }));
        const [blanche, rouge] = [await couleurs(page, m.lignes[0].zone), await couleurs(page, m.lignes[1].zone)];
        verifier(blanche.blanc > 300 && blanche.rouge === 0, `${nom} : la première ligne du titre n'est pas blanche (${blanche.blanc} points blancs, ${blanche.rouge} rouges)`);
        verifier(rouge.rouge > 300 && rouge.blanc < rouge.rouge / 50, `${nom} : la seconde ligne du titre n'est pas rouge (${rouge.rouge} points rouges, ${rouge.blanc} blancs)`);
        const trait = await coutures(page, m.lignes[1].zone);
        verifier(trait.points < 4, `${nom} : un trait clair vertical traverse le mot rouge du titre (${trait.points} points à ${trait.colonne} px du bord gauche du mot)`);
      }
      // La voiture se voit réellement, telle qu'elle est dans le fichier de la photo
      if (ok) {
        const v = await ecartVoiture(page);
        verifier(v.ecart <= ECART_VOITURE_MAX, `${nom} : la voiture ne se voit pas comme sur la photo (${v.raison || `écart de ${v.ecart.toFixed(1)} avec le fichier après ${v.essais} essais, ${ECART_VOITURE_MAX} au plus : masquée, effacée, assombrie ou déformée`})`);
        if (!v.raison) verifier(v.avant <= ECART_VOITURE_MAX, `${nom} : l'avant de la voiture (pare-chocs, phare) ne se voit pas comme sur la photo (écart de ${v.avant.toFixed(1)}, ${ECART_VOITURE_MAX} au plus) : quelque chose l'assombrit ou le recouvre`);
        if (process.env.DETAIL) console.log(`  ${nom} voiture : écart ${v.ecart.toFixed(2)}, avant ${(v.avant || 0).toFixed(2)}, ${v.essais} essai(s)`);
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

  // L. Texte agrandi par le visiteur (le réglage « taille du texte » de son navigateur, à 150 % puis 200 %) :
  //    rien ne déborde, rien ne se chevauche, rien ne passe sur la voiture, et aucun texte de la bande ne
  //    devient plus petit qu'avec le réglage normal ; le haut de page peut alors dépasser le premier écran
  if (SERIES.includes("L")) {
    for (const [pourcent, corps, fenetres] of [[150, 24, [[320, 568], [390, 844], [768, 1024], [820, 1180], [1024, 768], [1366, 651], [1920, 947]]], [200, 32, [[320, 568], [768, 1024], [1366, 651]]]]) {
      const agrandi = await chromium.launch({ args: [`--blink-settings=defaultFontSize=${corps}`] });
      for (const [l, h] of fenetres) {
        const nom = `${l}×${h} texte agrandi à ${pourcent} %`;
        const normal = await ouvrir(l, h);
        await charger(normal.page);
        const reference = await normal.page.evaluate(mesurer, VOITURE);
        await normal.contexte.close();
        const { contexte, page } = await ouvrir(l, h, {}, { dans: agrandi });
        await charger(page);
        const m = await page.evaluate(mesurer, VOITURE);
        const racine = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
        verifier(Math.abs(racine - corps) < 0.5, `${nom} : le réglage n'a pas pris (texte de base à ${racine} px) : le contrôle ne vérifie rien`);
        // À 200 %, le reste de la page (cartes de l'équipe, pied de page, menu) déborde encore de côté : défaut
        // antérieur à ce haut de page, noté à part ; ici on ne juge alors que le haut de page
        if (controler(m, nom, { texteAgrandi: true, hautDePageSeul: pourcent > 150 }) && !reference.absent) {
          const plusPetit = (a, b) => a.some((t, i) => t < b[i] - 0.5);
          verifier(!plusPetit(m.corpsBande.valeurs, reference.corpsBande.valeurs), `${nom} : une valeur de la bande est plus petite qu'avec le réglage normal (${m.corpsBande.valeurs.map((t) => t.toFixed(1)).join(", ")} px contre ${reference.corpsBande.valeurs.map((t) => t.toFixed(1)).join(", ")})`);
          verifier(!plusPetit(m.corpsBande.libelles, reference.corpsBande.libelles), `${nom} : un libellé de la bande est plus petit qu'avec le réglage normal`);
        }
        await contexte.close();
      }
      await agrandi.close();
    }
  }

  // M. Contraste : chaque texte se lit sur ce qui est réellement peint derrière lui (la photo du crépuscule,
  //    le rouge de la bande…), une fois le rouge monté dans le titre
  if (SERIES.includes("M")) {
    // … dont des fenêtres presque carrées (la moitié d'un grand écran) : le titre y est énorme et descend sur la photo
    for (const [l, h] of process.env.FENETRES ? FENETRES : [[1920, 947], [1536, 738], [1366, 651], [1280, 720], [1024, 768], [2560, 1300], [1024, 520], [1600, 600], [2560, 800],
      [820, 1180], [390, 844], [320, 568], [1280, 1310], [1200, 1199], [1024, 1100], [900, 950], [761, 760],
      [412, 915], [430, 932], [600, 960], [700, 900]]) {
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

  // N. Le bouton du Copilote (fixé en bas à droite de l'écran) ne se pose ni sur la voiture ni sur un texte du
  //    haut de page, à aucun moment du défilement, sur téléphone, tablette et petit écran couché ; il est là
  //    dès qu'il ne gêne plus, et toujours une fois le haut de page passé, même après un saut direct
  if (SERIES.includes("N")) {
    const finDuHaut = (page) => page.evaluate(() => Math.ceil(document.querySelector("section.hero").getBoundingClientRect().bottom + scrollY));

    // 1. En faisant défiler pas à pas : téléphones, tablettes debout, fenêtres étroites, petit écran couché
    for (const [l, h] of [[390, 664], [390, 844], [412, 915], [393, 852], [360, 740], [360, 640], [430, 739], [430, 932], [344, 750], [320, 568], [520, 900],
      [768, 954], [810, 1010], [600, 800], [540, 720], [960, 1000], [720, 400], [844, 390]]) {
      const { contexte, page } = await ouvrir(l, h);
      await charger(page);
      const fin = await finDuHaut(page);
      let dernier = null;
      for (let y = 0; y <= fin + 240; y += 40) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await page.waitForTimeout(450);
        let e = await etatCopilote(page);
        // Le bouton apparaît en fondu : s'il doit être là et n'y est pas encore, on lui laisse le temps de finir.
        // Un bouton resté caché pour de bon échoue toujours.
        for (let k = 0; k < 5 && !e.visible && e.hautDeLaBande <= e.bouton.h - 12; k++) { await page.waitForTimeout(300); e = await etatCopilote(page); }
        const quoi = geneDuCopilote(e);
        if (!e.cache) verifier(!quoi, `${l}×${h}, défilé de ${y} px : le bouton du Copilote passe sur ${quoi}`);
        else verifier(!e.arreteLesClics, `${l}×${h}, défilé de ${y} px : caché, le bouton du Copilote arrête encore les clics à sa place (ce qui est dessous ne répond plus)`);
        // il ne reste pas caché sans raison : dès que la bande est nettement montée à sa hauteur, il est là
        if (e.hautDeLaBande <= e.bouton.h - 12) verifier(e.visible, `${l}×${h}, défilé de ${y} px : la bande est montée à la hauteur du bouton du Copilote, et il est encore caché`);
        dernier = e;
      }
      verifier(dernier.visible, `${l}×${h} : une fois le haut de page passé, le bouton du Copilote n'est pas revenu`);
      await contexte.close();
    }

    // 2. Sauts directs (animations réduites : pas de défilement animé) : le bouton du haut de page mène à l'outil
    //    « 4 questions » d'un coup ; le bouton du Copilote doit être là à l'arrivée, puis se retirer si on
    //    revient d'un coup tout en haut
    for (const [l, h] of [[390, 664], [320, 568], [768, 954]]) {
      const { contexte, page } = await ouvrir(l, h, { reducedMotion: "reduce" });
      await charger(page);
      await page.click('section.hero a[href$="#mon-parcours"]');
      await page.waitForTimeout(700);
      let e = await etatCopilote(page);
      verifier(e.visible, `${l}×${h}, animations réduites : après le saut vers « 4 questions », le bouton du Copilote n'est pas là`);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(700);
      e = await etatCopilote(page);
      verifier(e.visible, `${l}×${h}, animations réduites : en bas de la page, le bouton du Copilote n'est pas là`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(700);
      e = await etatCopilote(page);
      if (!e.cache) verifier(!geneDuCopilote(e), `${l}×${h}, animations réduites : revenu d'un coup en haut, le bouton du Copilote passe sur ${geneDuCopilote(e)}`);
      await contexte.close();
    }

    // 3. Clavier : on ouvre le Copilote plus bas, on remonte tout en haut, on le ferme avec Échap : le repère de
    //    saisie revient sur son bouton, qui reste alors visible (un bouton caché ne peut pas garder le repère)
    for (const [l, h, options] of [[390, 664, {}], [320, 256, {}], [390, 664, { reducedMotion: "reduce" }]]) {
      const { contexte, page } = await ouvrir(l, h, options);
      await charger(page);
      await page.evaluate(() => window.scrollTo(0, document.querySelector("section.hero").getBoundingClientRect().bottom + scrollY + 300));
      await page.waitForTimeout(600);
      await page.focus(".copilote__fab");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(300);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(600);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(600);
      const e = await etatCopilote(page);
      verifier(e.aLeFocus && !e.cache, `${l}×${h}, clavier${options.reducedMotion ? ", animations réduites" : ""} : après avoir fermé le Copilote en haut de page, le repère de saisie est perdu (bouton ${e.cache ? "caché" : "visible"}, ${e.aLeFocus ? "avec" : "sans"} le repère)`);
      await contexte.close();
    }

    // 4. Ordinateur : le bouton est là dès le chargement
    for (const [l, h] of [[1366, 651], [1920, 947], [1024, 768]]) {
      const { contexte, page } = await ouvrir(l, h);
      await charger(page);
      await page.waitForTimeout(700);
      const e = await etatCopilote(page);
      verifier(e.visible && !geneDuCopilote(e), `${l}×${h} : au chargement, le bouton du Copilote ${e.visible ? `passe sur ${geneDuCopilote(e)}` : "n'est pas visible"}`);
      await contexte.close();
    }
  }

  // O. Le poids de la page : le haut de l'accueil n'a besoin d'aucun script lourd. La bibliothèque 3D du
  //    « panneau du jour » (plus de 700 Ko), tout en bas de la page, n'est demandée qu'à son approche.
  if (SERIES.includes("O")) {
    for (const [l, h] of [[1366, 651], [390, 844]]) {
      const { contexte, page } = await ouvrir(l, h);
      const demandes = [];
      page.on("request", (r) => { if (/three/i.test(r.url())) demandes.push(r.url()); });
      await charger(page);
      await page.waitForTimeout(1500);
      verifier(demandes.length === 0, `${l}×${h} : la bibliothèque 3D est chargée dès l'arrivée sur la page (${demandes.length} fichier(s))`);
      const panneau = page.locator("[data-quiz]");
      verifier((await panneau.count()) === 1, `${l}×${h} : le panneau du jour est absent de la page`);
      if ((await panneau.count()) === 1) {
        await panneau.scrollIntoViewIfNeeded();
        await page.waitForTimeout(2500);
        verifier(demandes.length >= 1, `${l}×${h} : arrivé au panneau du jour, la bibliothèque 3D n'est pas chargée`);
        const questions = await page.evaluate(() => document.querySelectorAll("[data-quiz] button").length);
        verifier(questions >= 2, `${l}×${h} : arrivé au panneau du jour, la question ne s'affiche pas (${questions} bouton(s))`);
      }
      await contexte.close();
    }
  }

  // P. Le reste de la page d'accueil, à la taille normale du texte : aucun titre n'est coupé au milieu d'un mot
  //    (« accompagné / e »), et l'anneau qui entoure un lien de la bande quand on y arrive au clavier ne
  //    barre pas le libellé écrit au-dessus
  if (SERIES.includes("P")) {
    for (const [l, h] of [[390, 844], [768, 1024], [1366, 651], [1920, 947]]) {
      const { contexte, page } = await ouvrir(l, h);
      await charger(page);
      const coupes = await page.evaluate(() => {
        const trouves = [];
        for (const titre of document.querySelectorAll("main h1, main h2, main h3, main h4")) {
          if (!titre.getClientRects().length || getComputedStyle(titre).visibility === "hidden") continue;
          const marcheur = document.createTreeWalker(titre, NodeFilter.SHOW_TEXT);
          for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
            // un mot peut passer à la ligne après un trait d'union, visible ou conditionnel : ce n'est pas une faute
            for (const mot of n.textContent.matchAll(/[^\s\u00a0\u00ad-]+/g)) {
              // la rangée de chaque lettre (sa dernière boîte : après un trait d'union conditionnel, la première est celle du trait)
              const rangees = new Set();
              for (let k = 0; k < mot[0].length; k++) {
                const r = document.createRange();
                r.setStart(n, mot.index + k); r.setEnd(n, mot.index + k + 1);
                const boites = [...r.getClientRects()].filter((b) => b.width > 0);
                if (boites.length) rangees.add(Math.round(boites[boites.length - 1].top));
              }
              if (rangees.size > 1) trouves.push(`« ${mot[0]} » dans « ${titre.textContent.trim().replace(/\s+/g, " ").slice(0, 40)} »`);
            }
          }
        }
        return trouves;
      });
      verifier(coupes.length === 0, `${l}×${h} : mot coupé en deux dans un titre de la page : ${coupes.slice(0, 3).join(" ; ")}`);
      // Aucun lien de la page ne touche un bord de l'écran (il lui faut la marge du reste de la page)
      const colles = await page.evaluate(() => {
        const L = document.documentElement.clientWidth, trouves = [];
        for (const a of document.querySelectorAll("main a.link-arrow")) {
          const r = document.createRange(); r.selectNodeContents(a);
          for (const b of r.getClientRects()) if (b.width > 0 && (b.left < 12 || b.right > L - 12)) { trouves.push(`« ${a.textContent.trim().slice(0, 30)} » (de ${Math.round(b.left)} à ${Math.round(b.right)} px sur ${L})`); break; }
        }
        return trouves;
      });
      verifier(colles.length === 0, `${l}×${h} : un lien touche le bord de l'écran : ${colles.slice(0, 2).join(" ; ")}`);
      // … et aucun de ces liens courts n'est coupé en deux lignes au milieu de sa phrase
      const coupesEnDeux = await page.evaluate(() => [...document.querySelectorAll("main a.link-arrow")].filter((a) => { const r = document.createRange(); r.selectNodeContents(a); return new Set([...r.getClientRects()].filter((b) => b.width > 0).map((b) => Math.round(b.top))).size > 1; }).map((a) => `« ${a.textContent.trim().slice(0, 30)} »`));
      verifier(coupesEnDeux.length === 0, `${l}×${h} : un lien est coupé en deux lignes : ${coupesEnDeux.slice(0, 2).join(" ; ")}`);
      // Les deux liens de la bande, atteints au clavier
      for (const selecteur of ['.hero__fiche a[href*="formations"]', '.hero__fiche a[href^="tel:"]']) {
        const present = await page.locator(selecteur).count();
        verifier(present === 1, `${l}×${h} : lien de la bande introuvable (${selecteur})`);
        if (present !== 1) continue;
        for (let i = 0; i < 60; i++) {
          await page.keyboard.press("Tab");
          if (await page.evaluate((s) => document.activeElement === document.querySelector(s), selecteur)) break;
        }
        const a = await page.evaluate((s) => {
          const lien = document.querySelector(s);
          if (document.activeElement !== lien) return null;
          const st = getComputedStyle(lien), marge = parseFloat(st.outlineOffset) + parseFloat(st.outlineWidth);
          const b = lien.getBoundingClientRect();
          const r = document.createRange();
          r.selectNodeContents(lien.closest("div").querySelector("dt"));
          const t = r.getBoundingClientRect();
          return { anneau: st.outlineStyle !== "none" && parseFloat(st.outlineWidth) >= 2, hautAnneau: b.top - marge, basLibelle: t.bottom };
        }, selecteur);
        verifier(Boolean(a), `${l}×${h} : le lien ${selecteur} ne s'atteint pas au clavier`);
        if (a) {
          verifier(a.anneau, `${l}×${h} : le lien ${selecteur} n'a pas d'anneau visible quand on y arrive au clavier`);
          verifier(a.hautAnneau >= a.basLibelle - 0.5, `${l}×${h} : l'anneau de saisie du lien ${selecteur} barre le libellé au-dessus (${(a.basLibelle - a.hautAnneau).toFixed(1)} px)`);
        }
      }
      await contexte.close();
    }
  }

  // Q. La fenêtre du Copilote (les réponses viennent ici de la base de connaissances, comme sur le site hébergé
  //    sans serveur) : elle tient dans l'écran, son champ ne fait pas zoomer la page sur iPhone (16 px au moins),
  //    le clavier du téléphone ne sort pas d'office à l'ouverture, et une réponse longue se lit depuis son début
  if (SERIES.includes("Q")) {
    for (const [l, h, tactile] of [[390, 664, true], [390, 844, true], [1366, 651, false]]) {
      const nom = `${l}×${h} ${tactile ? "tactile" : "souris"}, fenêtre du Copilote`;
      const { contexte, page } = await ouvrir(l, h, tactile ? { hasTouch: true, isMobile: true } : {});
      await charger(page);
      await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; window.scrollTo(0, document.querySelector("section.hero").getBoundingClientRect().bottom + scrollY + 200); });
      await page.waitForTimeout(700);
      if (tactile) await page.tap(".copilote__fab"); else await page.click(".copilote__fab");
      await page.waitForTimeout(600);
      const o = await page.evaluate(() => {
        const p = document.querySelector("#copilote-panel"), champ = p.querySelector("input"), b = p.getBoundingClientRect();
        return { ouvert: !p.hidden, haut: b.top, bas: b.bottom, gauche: b.left, droite: b.right, L: document.documentElement.clientWidth, H: innerHeight, corps: parseFloat(getComputedStyle(champ).fontSize),
          champActif: document.activeElement === champ, dansLaFenetre: p.contains(document.activeElement), survol: matchMedia("(hover: hover)").matches };
      });
      verifier(o.ouvert, `${nom} : elle ne s'ouvre pas`);
      verifier(o.haut >= 0 && o.gauche >= 0 && o.droite <= o.L && o.bas <= o.H, `${nom} : elle dépasse de l'écran (de ${Math.round(o.haut)} à ${Math.round(o.bas)} px de haut sur ${o.H})`);
      verifier(o.corps >= 16, `${nom} : son champ de saisie fait ${o.corps} px (sous 16 px, l'iPhone agrandit toute la page quand on y entre)`);
      if (tactile) {
        verifier(!o.survol, `${nom} : l'écran tactile n'est pas reconnu (le contrôle ne vérifie rien)`);
        verifier(!o.champActif, `${nom} : le champ de saisie est activé d'office à l'ouverture (le clavier du téléphone sortirait tout de suite)`);
        verifier(o.dansLaFenetre, `${nom} : à l'ouverture, le repère de lecture n'est pas placé dans la fenêtre`);
      } else verifier(o.champActif, `${nom} : à l'ouverture, le champ de saisie n'est pas prêt à recevoir la question`);
      // Deux questions : après la seconde (réponse longue), on voit la question et le début de sa réponse
      for (const question of ["Quels sont vos horaires ?", "Puis-je payer avec mon CPF ?"]) {
        await page.fill("#copilote-input", question);
        await page.press("#copilote-input", "Enter");
        await page.waitForFunction(() => { const m = [...document.querySelectorAll("[data-copilote-log] .msg--bot")].pop(); return m && !m.classList.contains("msg--typing") && m.textContent.length > 20; }, null, { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(300);
      }
      const r = await page.evaluate(() => {
        const zone = document.querySelector("[data-copilote-log]").getBoundingClientRect();
        const demandes = [...document.querySelectorAll("[data-copilote-log] .msg--user")], reponses = [...document.querySelectorAll("[data-copilote-log] .msg--bot")];
        const d = demandes.pop().getBoundingClientRect(), rep = reponses.pop();
        return { zoneHaut: zone.top, zoneBas: zone.bottom, demandeHaut: d.top, reponseHaut: rep.getBoundingClientRect().top, longueur: rep.textContent.length };
      });
      verifier(r.longueur > 600, `${nom} : la réponse d'essai est trop courte pour vérifier quoi que ce soit (${r.longueur} caractères)`);
      verifier(r.demandeHaut >= r.zoneHaut - 2 && r.reponseHaut <= r.zoneBas - 60, `${nom} : après une réponse longue, on ne voit pas la question et le début de la réponse (question à ${Math.round(r.demandeHaut - r.zoneHaut)} px du haut de la zone, réponse à ${Math.round(r.zoneBas - r.reponseHaut)} px de son bas)`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
      verifier(await page.evaluate(() => document.querySelector("#copilote-panel").hidden), `${nom} : la touche Échap ne la referme pas`);
      // Après un changement de page (ici : la page rechargée), la conversation rouverte se présente par sa fin
      await page.reload({ waitUntil: "load" });
      await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; window.scrollTo(0, document.querySelector("section.hero").getBoundingClientRect().bottom + scrollY + 200); });
      await page.waitForTimeout(700);
      if (tactile) await page.tap(".copilote__fab"); else await page.click(".copilote__fab");
      await page.waitForTimeout(600);
      const suite = await page.evaluate(() => { const zone = document.querySelector("[data-copilote-log]"); const dernier = [...zone.querySelectorAll(".msg")].pop(); return { messages: zone.querySelectorAll(".msg").length, reste: Math.round(zone.scrollHeight - zone.clientHeight - zone.scrollTop), basVisible: dernier ? dernier.getBoundingClientRect().bottom <= zone.getBoundingClientRect().bottom + 2 : false }; });
      verifier(suite.messages >= 4, `${nom} : la conversation n'a pas été gardée d'une page à l'autre (${suite.messages} messages)`);
      verifier(suite.basVisible, `${nom} : rouverte après un changement de page, la conversation repart de son début (il reste ${suite.reste} px à faire défiler pour voir la dernière réponse)`);
      await contexte.close();
    }
  }

  await navigateur.close();
  console.log(`${controles} contrôles, ${echecs.length} échec(s).`);
  for (const e of [...new Set(echecs)]) console.log("  ✗ " + e);
  process.exit(echecs.length ? 1 : 0);
}

if (require.main === module) principal().catch((e) => { console.error("ERREUR", e.message); process.exit(2); });
else module.exports = { VOITURE, ECART_VOITURE_MAX, mesurer, controler, couleurs, coutures, ecartVoiture, contrastes, etatCopilote, geneDuCopilote, verifier, bilan: () => ({ controles, echecs }) };
