// Contrôle le titre géant des pages intérieures dans un vrai navigateur : il tient dans la page,
// remplit la largeur sans déborder, ses lignes ne se touchent pas (accents, cédilles), il s'imprime,
// et il reste lisible dans les cas difficiles (police absente, ancien navigateur, zoom, mot très
// long, sans JavaScript).
// Les tests de `npm test` ne voient pas la mise en page : ce script le fait.
//
//   npm run build && npx vite preview --port 4173 &
//   node outils/verifier-pages.cjs [adresse] [séries]
//
// adresse : par défaut http://localhost:4173/ — séries : lettres à lancer, par défaut toutes (ABCDEFGHIJK)
// Pour n'essayer que certaines pages : PAGES="code,avis" node outils/verifier-pages.cjs
// Pour vérifier qu'un contrôle sait échouer, on peut abîmer exprès le style servi (expression régulière) :
//   CSS_RETIRER="font-size:13vw;" node outils/verifier-pages.cjs … C
//   CSS_RETIRER="color:#f5f5f7;letter" CSS_REMPLACER="color:#e30613;letter" node outils/verifier-pages.cjs … A
//
// Il lui faut Playwright (présent dans les sessions Claude ; non requis pour `npm test`).
const { chromium } = require("playwright");

const URL_SITE = (process.argv[2] || "http://localhost:4173/").replace(/\/?$/, "/");
const SERIES = (process.argv[3] || "ABCDEFGHIJK").toUpperCase();
const RETIRER = process.env.CSS_RETIRER ? new RegExp(process.env.CSS_RETIRER, "g") : null;
const muter = (css) => (RETIRER ? css.replace(RETIRER, process.env.CSS_REMPLACER || "") : css);
const PAGES = (process.env.PAGES || "formations,code,financement,inscription,planning,qualite,avis,contact,mentions-legales,404").split(",");
const FENETRES = [
  [1920, 1080], [1440, 900], [1366, 651], [1280, 800], [1280, 720], [1024, 768], [3440, 1300],
  [820, 1180], [600, 960], [390, 844], [360, 640], [320, 568], [740, 360], [667, 375], [568, 320],
];
// Écart minimal, en « em », entre l'encre de deux rangées du titre (accent sous une lettre, cédille sur une autre…)
const ECART_MIN = 0.06;

const echecs = [];
let controles = 0;
const verifier = (ok, message) => { controles++; if (!ok) echecs.push(message); };

/** Mesures prises dans la page. */
const mesurer = () => {
  const q = (s) => document.querySelector(s);
  const titre = q(".page-hero h1.titre-geant");
  if (!titre) return { absent: true };
  const boitesDe = (el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    return [...r.getClientRects()].filter((b) => b.width > 0 && b.height > 0).map((b) => ({ g: b.left, d: b.right, h: b.top, b: b.bottom }));
  };
  const rect = (el) => { const b = el.getBoundingClientRect(); return { g: b.left, d: b.right, h: b.top, b: b.bottom, l: b.width, ht: b.height }; };
  const style = getComputedStyle(titre);
  const corps = parseFloat(style.fontSize);
  const lignes = [...titre.querySelectorAll(".titre-geant__ligne")].map((el) => {
    const b = el.getBoundingClientRect();
    return {
      boites: boitesDe(el),
      rouge: el.classList.contains("titre-geant__ligne--rouge"),
      animation: getComputedStyle(el).animationName,
      // Bande horizontale au milieu des capitales (de la première rangée de cette ligne) : sans les lettres voisines
      zone: { g: b.left, h: b.top + parseFloat(getComputedStyle(el).paddingTop) + 0.3 * corps, l: b.width, ht: 0.35 * corps },
    };
  });
  return {
    largeur: innerWidth,
    hauteur: innerHeight,
    defilementH: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    police: style.fontFamily,
    policeChargee: document.fonts.check('900 40px "Barlow Condensed"'),
    graisse: style.fontWeight,
    casse: style.textTransform,
    taille: parseFloat(style.fontSize),
    titre: rect(titre),
    // Hauteur visible du titre : sans le débord de peinture, invisible, sous la dernière ligne
    hauteurTitre: titre.getBoundingClientRect().height - parseFloat(getComputedStyle(titre.querySelector(".titre-geant__ligne:last-child") || titre).paddingBottom),
    lignes,
    nombre: Number(style.getPropertyValue("--n")) || lignes.length,
    sousTitre: q(".page-hero__sous-titre") ? getComputedStyle(q(".page-hero__sous-titre")).color : null,
    contenu: rect(q(".page-hero .container")),
    logo: rect(q(".brand__logo")),
    gauches: [".page-hero .breadcrumb", ".page-hero .titre-geant__ligne", ".page-hero__sous-titre", ".page-hero .lead"]
      .map((s) => [s, q(s)])
      .filter(([, el]) => el)
      .map(([s, el]) => [s, boitesDe(el)[0]?.g]),
    paysage: matchMedia("(orientation: landscape)").matches,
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
    let rouge = 0, blanc = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i] > 200 && px[i + 1] < 45 && px[i + 2] < 60) rouge++;
      else if (px[i] > 225 && px[i + 1] > 225 && px[i + 2] > 225) blanc++;
    }
    return { rouge, blanc };
  }, image.toString("base64"));
}

/** Lit une capture et donne, pour chaque colonne, la première et la dernière rangée « encrée » (claire sur fond noir). */
async function encre(page, image, couleur = "claire") {
  return page.evaluate(async ([donnees, couleur]) => {
    const img = new Image();
    img.src = "data:image/png;base64," + donnees;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, c.width, c.height).data;
    const estEncre = couleur === "rouge" ? (i) => px[i] > 150 && px[i + 1] < 70 : couleur === "blanche" ? (i) => px[i] > 150 && px[i + 1] > 150 : (i) => px[i] > 110;
    const haut = new Array(c.width).fill(-1), bas = new Array(c.width).fill(-1);
    for (let x = 0; x < c.width; x++) {
      for (let y = 0; y < c.height; y++) {
        if (estEncre((y * c.width + x) * 4)) { if (haut[x] < 0) haut[x] = y; bas[x] = y; }
      }
    }
    return { haut, bas, plusBas: Math.max(...bas) };
  }, [image.toString("base64"), couleur]);
}

/**
 * Écarts verticaux, en em, entre les rangées successives du titre telles qu'elles s'affichent
 * (une ligne peut se replier). Chaque rangée est photographiée seule, puis on compare colonne par
 * colonne le bas de l'une et le haut de la suivante.
 */
async function ecartsEntreRangees(page) {
  // Le titre seul, en blanc uni sur fond noir : ni le sous-titre, ni le menu, ni le bouton flottant dans la photo
  await page.addStyleTag({
    content:
      ".titre-geant__ligne{animation:none!important;background:none!important;color:#fff!important;-webkit-text-fill-color:#fff!important}" +
      ".page-hero .container>:not(h1),.site-header{visibility:hidden!important}.copilote{display:none!important}" +
      "html,body{background:#000!important}",
  });
  const plan = await page.evaluate(() => {
    const titre = document.querySelector(".page-hero h1.titre-geant");
    const mots = [];
    for (const ligne of titre.querySelectorAll(".titre-geant__ligne")) {
      const morceaux = ligne.textContent.split(/( +)/); // les espaces insécables restent dans leur mot
      ligne.textContent = "";
      for (const m of morceaux) {
        if (!m) continue;
        if (/^ +$/.test(m)) { ligne.append(m); continue; }
        const mot = document.createElement("span");
        mot.textContent = m;
        mot.dataset.mot = String(mots.length);
        ligne.append(mot);
        mots.push(mot);
      }
    }
    const rangees = [];
    for (const [i, mot] of mots.entries()) {
      const haut = mot.getBoundingClientRect().top;
      const derniere = rangees.at(-1);
      if (derniere && Math.abs(derniere.haut - haut) <= 3) derniere.mots.push(i);
      else rangees.push({ haut, mots: [i] });
    }
    const corps = parseFloat(getComputedStyle(titre).fontSize);
    const r = titre.getBoundingClientRect();
    return {
      rangees: rangees.map((x) => x.mots),
      corps,
      clip: { x: Math.max(0, r.left + scrollX - 4), y: Math.max(0, r.top + scrollY - 0.35 * corps), width: Math.min(innerWidth, r.width + 8), height: r.height + 0.7 * corps },
    };
  });
  const masques = [];
  for (const rangee of plan.rangees) {
    await page.evaluate((visibles) => document.querySelectorAll("[data-mot]").forEach((mot) => (mot.style.visibility = visibles.includes(Number(mot.dataset.mot)) ? "visible" : "hidden")), rangee);
    masques.push(await encre(page, await page.screenshot({ clip: plan.clip, fullPage: true })));
  }
  const echelle = await page.evaluate(() => devicePixelRatio);
  const ecarts = [];
  for (let i = 0; i + 1 < masques.length; i++) {
    let min = Infinity;
    for (let x = 0; x < masques[i].bas.length; x++) {
      if (masques[i].bas[x] < 0 || masques[i + 1].haut[x] < 0) continue;
      min = Math.min(min, masques[i + 1].haut[x] - masques[i].bas[x] - 1);
    }
    ecarts.push(min === Infinity ? null : min / echelle / plan.corps);
  }
  return ecarts;
}

/** Ce qui doit être vrai partout : rien ne déborde, le titre est bien un titre géant. */
function controlerBase(m, nom, { tailleMin = 44, policeAbsente = false } = {}) {
  verifier(!m.absent, `${nom} : pas de titre géant dans l'en-tête`);
  if (m.absent) return false;
  verifier(m.defilementH <= 0, `${nom} : la page défile horizontalement (${m.defilementH} px)`);
  verifier(m.taille >= tailleMin - 0.5, `${nom} : titre trop petit (${Math.round(m.taille)} px, ${tailleMin} au moins)`);
  verifier(m.casse === "uppercase" && m.graisse === "900", `${nom} : le titre n'est pas en capitales grasses (${m.casse}, ${m.graisse})`);
  if (!policeAbsente) verifier(/^"?Barlow Condensed/.test(m.police) && m.policeChargee, `${nom} : la police du titre n'est pas chargée (${m.police.slice(0, 30)})`);
  verifier(m.lignes.length >= 1 && m.lignes.at(-1).rouge && m.lignes.slice(0, -1).every((l) => !l.rouge), `${nom} : seule la dernière ligne doit être rouge`);
  verifier(m.sousTitre === null || m.sousTitre === "rgb(245, 245, 247)", `${nom} : le sous-titre n'est pas en blanc cassé (${m.sousTitre}) ; le rouge est réservé à la dernière ligne du titre`);
  // Téléphone tenu couché : le titre ne doit pas remplir l'écran à lui seul
  if (m.paysage && m.hauteur <= 480 && m.hauteur >= 300) verifier(m.hauteurTitre <= 0.6 * m.hauteur, `${nom} : le titre occupe ${Math.round((100 * m.hauteurTitre) / m.hauteur)} % de la hauteur d'un écran couché (60 % au plus)`);
  for (const l of m.lignes) {
    for (const b of l.boites) {
      verifier(b.g >= -0.5 && b.d <= m.largeur + 0.5, `${nom} : une ligne du titre sort de l'écran (${Math.round(Math.max(b.d - m.largeur, -b.g))} px)`);
    }
  }
  return true;
}

/** Sur ordinateur : chaque ligne sur une seule ligne, largeur remplie, hauteur contenue, tout aligné à gauche. */
function controlerComposition(m, nom) {
  for (const [i, l] of m.lignes.entries()) {
    const rangs = new Set(l.boites.map((b) => Math.round(b.h)));
    verifier(rangs.size === 1, `${nom} : la ligne ${i + 1} du titre se replie sur ${rangs.size} lignes`);
    for (const b of l.boites) verifier(b.d <= m.contenu.d + 0.5, `${nom} : la ligne ${i + 1} dépasse la largeur du contenu de ${Math.round(b.d - m.contenu.d)} px`);
  }
  verifier(m.hauteurTitre <= 0.42 * m.hauteur, `${nom} : le titre occupe ${Math.round((100 * m.hauteurTitre) / m.hauteur)} % de la hauteur d'écran (42 % au plus)`);
  const plusLongue = Math.max(...m.lignes.flatMap((l) => l.boites.map((b) => b.d - b.g)));
  const plafonnee = Math.abs(m.taille - 300) < 1 || Math.abs(m.taille - (0.4 * m.hauteur) / m.nombre) < 1;
  verifier(plafonnee || plusLongue >= 0.88 * m.contenu.l, `${nom} : la ligne la plus longue ne remplit que ${Math.round((100 * plusLongue) / m.contenu.l)} % de la largeur`);
  for (const [quoi, gauche] of m.gauches) {
    verifier(Math.abs(gauche - m.logo.g) <= 2, `${nom} : « ${quoi} » n'est pas aligné sur le logo du menu (écart de ${Math.round(gauche - m.logo.g)} px)`);
  }
}

(async () => {
  const navigateur = await chromium.launch();
  const ouvrir = async (largeur, hauteur, options = {}) => {
    const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, ...options });
    const page = await contexte.newPage();
    page.setDefaultTimeout(30000);
    if (RETIRER) {
      await page.route(/\.css(\?|$)/, async (route) => {
        const reponse = await route.fetch();
        await route.fulfill({ response: reponse, body: muter(await reponse.text()) });
      });
    }
    return { contexte, page };
  };
  const adresse = (nom) => `${URL_SITE}${nom}.html`;

  // A. Les dix pages, sur toutes les tailles de fenêtre
  if (SERIES.includes("A")) {
    for (const [l, h] of FENETRES) {
      const { contexte, page } = await ouvrir(l, h);
      for (const nom of PAGES) {
        await page.goto(adresse(nom), { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        const m = await page.evaluate(mesurer);
        const ou = `${nom} ${l}×${h}`;
        if (!controlerBase(m, ou)) continue;
        if (m.paysage && l >= 1024 && h >= 600) controlerComposition(m, ou);
        if (l === 1280 && h === 800) {
          // Une fois le rouge monté : la dernière ligne est rouge, les autres blanches
          await page.waitForTimeout(2700);
          for (const [i, ligne] of m.lignes.entries()) {
            const c = await couleurs(page, ligne.zone);
            if (ligne.rouge) verifier(c.rouge > 400 && c.blanc < c.rouge / 50, `${ou} : la dernière ligne n'est pas rouge (${c.rouge} points rouges, ${c.blanc} blancs)`);
            else verifier(c.blanc > 400 && c.rouge === 0, `${ou} : la ligne ${i + 1} n'est pas blanche (${c.blanc} points blancs, ${c.rouge} rouges)`);
          }
        }
      }
      await contexte.close();
    }
  }

  // B. Police du titre absente (réseau lent) : la police de secours est plus large, rien ne doit déborder
  if (SERIES.includes("B")) {
    for (const [l, h] of [[390, 844], [320, 568], [1280, 800]]) {
      const { contexte, page } = await ouvrir(l, h);
      await page.route(/\.woff2?(\?|$)|fonts\.googleapis\.com|fonts\.gstatic\.com/, (r) => r.abort());
      for (const nom of PAGES) {
        await page.goto(adresse(nom), { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(500);
        controlerBase(await page.evaluate(mesurer), `${nom} ${l}×${h} sans la police`, { policeAbsente: true });
      }
      await contexte.close();
    }
  }

  // C. Ancien navigateur qui ne connaît pas min(), max() ni clamp() : le titre garde une taille simple
  if (SERIES.includes("C")) {
    for (const [l, h] of [[390, 844], [1280, 800]]) {
      const { contexte, page } = await ouvrir(l, h);
      await page.route(/\.css(\?|$)/, async (route) => {
        const reponse = await route.fetch();
        const css = muter(await reponse.text()).replace(/\b(min|max|clamp)\(/g, "inconnu-$1(");
        await route.fulfill({ response: reponse, body: css });
      });
      for (const nom of PAGES) {
        await page.goto(adresse(nom), { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        const m = await page.evaluate(mesurer);
        const ou = `${nom} ${l}×${h} ancien navigateur`;
        verifier(!m.absent, `${ou} : pas de titre géant`);
        if (m.absent) continue;
        // La taille de secours est 13 % de la largeur de l'écran : ni la taille par défaut du navigateur, ni rien d'autre
        verifier(Math.abs(m.taille - 0.13 * l) <= 1.5, `${ou} : titre de ${Math.round(m.taille)} px (${Math.round(0.13 * l)} attendus, soit 13 % de la largeur)`);
        verifier(m.defilementH <= 0, `${ou} : la page défile horizontalement (${m.defilementH} px)`);
        for (const ligne of m.lignes) for (const b of ligne.boites) verifier(b.d <= m.largeur + 0.5, `${ou} : une ligne du titre sort de l'écran (${Math.round(b.d - m.largeur)} px)`);
      }
      await contexte.close();
    }
  }

  // D. Zoom à 400 % sur un portable (fenêtre équivalente : 320 × 200)
  if (SERIES.includes("D")) {
    const { contexte, page } = await ouvrir(320, 200);
    for (const nom of PAGES) {
      await page.goto(adresse(nom), { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      controlerBase(await page.evaluate(mesurer), `${nom} zoom 400 %`, { tailleMin: 32 });
    }
    await contexte.close();
  }

  // E. Un mot très long dans un titre, sur le plus petit écran : il se coupe au lieu de déborder
  if (SERIES.includes("E")) {
    const { contexte, page } = await ouvrir(320, 568);
    await page.goto(adresse(PAGES[0]), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const present = await page.evaluate(() => {
      const ligne = document.querySelector(".page-hero .titre-geant__ligne");
      if (ligne) ligne.textContent = "Anticonstitutionnellement";
      return Boolean(ligne);
    });
    verifier(present, "mot très long : pas de titre géant où l'essayer");
    if (present) controlerBase(await page.evaluate(mesurer), "mot très long à 320 px");
    await contexte.close();
  }

  // F. Animations réduites : le rouge est là tout de suite, sans mouvement
  if (SERIES.includes("F")) {
    const { contexte, page } = await ouvrir(1280, 800, { reducedMotion: "reduce" });
    await page.goto(adresse(PAGES[0]), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(mesurer);
    if (controlerBase(m, "animations réduites")) {
      const derniere = m.lignes.at(-1);
      verifier(derniere.animation === "none", `animations réduites : la dernière ligne est encore animée (${derniere.animation})`);
      const c = await couleurs(page, derniere.zone);
      verifier(c.rouge > 400 && c.blanc < c.rouge / 50, `animations réduites : la dernière ligne n'est pas rouge d'emblée (${c.rouge} rouges, ${c.blanc} blancs)`);
    }
    await contexte.close();
  }

  // G. Sans JavaScript : l'en-tête est le même
  if (SERIES.includes("G")) {
    for (const [l, h] of [[1280, 800], [390, 844]]) {
      const { contexte, page } = await ouvrir(l, h, { javaScriptEnabled: false });
      for (const nom of PAGES) {
        await page.goto(adresse(nom), { waitUntil: "load" });
        const m = await page.evaluate(mesurer);
        const ou = `${nom} ${l}×${h} sans JavaScript`;
        if (controlerBase(m, ou, { policeAbsente: true }) && l >= 1024) controlerComposition(m, ou);
      }
      await contexte.close();
    }
  }

  // H. Les rangées du titre ne se touchent pas : ni un accent avec la ligne du dessus, ni une cédille avec celle du dessous
  if (SERIES.includes("H")) {
    for (const [l, h] of [[1920, 1080], [1280, 800], [820, 1180], [390, 844], [320, 568]]) {
      const { contexte, page } = await ouvrir(l, h, { deviceScaleFactor: 2 });
      for (const nom of PAGES) {
        await page.goto(adresse(nom), { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        const ecarts = await ecartsEntreRangees(page);
        verifier(ecarts.length >= 1, `${nom} ${l}×${h} : une seule rangée de titre, rien à comparer`);
        for (const [i, ecart] of ecarts.entries()) {
          if (ecart === null) continue; // aucune colonne commune aux deux rangées
          verifier(ecart >= ECART_MIN, `${nom} ${l}×${h} : les rangées ${i + 1} et ${i + 2} du titre se touchent presque (${ecart.toFixed(3)} em d'écart, ${ECART_MIN} au moins)`);
        }
      }
      // Un titre long dont les rangées repliées portent des accents (cas qu'aucun titre actuel ne présente)
      if (l <= 400) {
        await page.goto(adresse(PAGES[0]), { waitUntil: "load" });
        await page.evaluate(() => {
          const lignes = document.querySelectorAll(".page-hero .titre-geant__ligne");
          lignes[0].textContent = "Les élèves ont déjà été évalués";
          lignes[0].style.removeProperty("--air");
        });
        await page.evaluate(() => document.fonts.ready);
        const ecarts = (await ecartsEntreRangees(page)).slice(0, 2);
        verifier(ecarts.length === 2, `rangées repliées et accentuées ${l}×${h} : le titre d'essai ne s'est pas replié en trois rangées`);
        for (const ecart of ecarts) {
          if (ecart !== null) verifier(ecart >= ECART_MIN, `rangées repliées et accentuées ${l}×${h} : un accent touche presque la rangée du dessus (${ecart.toFixed(3)} em d'écart, ${ECART_MIN} au moins)`);
        }
      }
      await contexte.close();
    }
  }

  // I. À l'impression (où les fonds ne sont pas imprimés), la dernière ligne reste écrite, en rouge
  if (SERIES.includes("I")) {
    const { contexte, page } = await ouvrir(1280, 800);
    for (const nom of PAGES) {
      await page.goto(adresse(nom), { waitUntil: "load" });
      await page.emulateMedia({ media: "print" });
      const style = await page.evaluate(() => {
        const s = getComputedStyle(document.querySelector(".page-hero .titre-geant__ligne--rouge"));
        return { couleur: s.color, remplissage: s.webkitTextFillColor, fond: s.backgroundImage, animation: s.animationName };
      });
      verifier(style.couleur === "rgb(227, 6, 19)" && style.remplissage === "rgb(227, 6, 19)" && style.fond === "none", `${nom} à l'impression : la dernière ligne du titre ne s'imprime pas (couleur ${style.couleur}, fond ${style.fond.slice(0, 20)})`);
      await page.emulateMedia({ media: "screen" });
    }
    await contexte.close();
  }

  // J. Une cédille dans la ligne rouge est peinte en entier, comme dans une ligne blanche
  if (SERIES.includes("J")) {
    const { contexte, page } = await ouvrir(1280, 800, { deviceScaleFactor: 2 });
    await page.goto(adresse(PAGES[0]), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(2700);
    const zones = await page.evaluate(() => {
      const titre = document.querySelector(".page-hero h1.titre-geant");
      const corps = parseFloat(getComputedStyle(titre).fontSize);
      const lignes = [titre.querySelector(".titre-geant__ligne"), titre.querySelector(".titre-geant__ligne--rouge")];
      for (const ligne of lignes) ligne.textContent = "ÇÇÇ";
      return lignes.map((ligne) => {
        const b = ligne.getBoundingClientRect();
        const haut = b.top + parseFloat(getComputedStyle(ligne).paddingTop);
        // du milieu des capitales jusqu'à 0,25 em sous la ligne : la cédille est dedans
        return { x: b.left, y: haut + 0.5 * corps + scrollY, width: 1.6 * corps, height: (0.92 - 0.5 + 0.25) * corps, pied: (0.92 - 0.5) * corps };
      });
    });
    const dpr = 2;
    const descentes = [];
    for (const [i, zone] of zones.entries()) {
      const masque = await encre(page, await page.screenshot({ clip: zone, fullPage: true }), i === 0 ? "blanche" : "rouge");
      descentes.push(masque.plusBas / dpr - zone.pied); // de combien l'encre descend sous la ligne, en px
    }
    verifier(descentes[0] > 3, `cédille : la ligne blanche de référence n'en montre pas (${descentes[0].toFixed(1)} px sous la ligne)`);
    verifier(Math.abs(descentes[0] - descentes[1]) <= 1.2, `cédille dans la ligne rouge : coupée (elle descend de ${descentes[1].toFixed(1)} px sous la ligne, contre ${descentes[0].toFixed(1)} px dans une ligne blanche)`);
    await contexte.close();
  }

  // K. Sur téléphone, texte agrandi à 150 % par le visiteur (le réglage de son navigateur) : aucune page ne
  //    se met à défiler de côté à cause d'un mot trop long
  if (SERIES.includes("K")) {
    const agrandi = await chromium.launch({ args: ["--blink-settings=defaultFontSize=24"] });
    for (const [l, h] of [[390, 700], [360, 640], [320, 568]]) {
      const contexte = await agrandi.newContext({ viewport: { width: l, height: h } });
      const page = await contexte.newPage();
      for (const nom of PAGES) {
        await page.goto(adresse(nom), { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        const m = await page.evaluate(() => {
          const L = document.documentElement.clientWidth;
          const rogne = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/(hidden|clip|auto|scroll)/.test(getComputedStyle(p).overflowX)) return true; return false; };
          // l'étendue réelle du texte (un mot trop long dépasse de la boîte de son titre sans l'élargir)
          const droite = (el) => { const r = document.createRange(); r.selectNodeContents(el); return Math.max(0, ...[...r.getClientRects()].filter((x) => x.width > 0).map((x) => x.right)); };
          const coupables = [...document.querySelectorAll("main h1, main h2, main h3, main h4, main p, main li, main a, main label, main dt, main dd")].filter((el) => droite(el) > L + 1 && !rogne(el)).map((el) => `<${el.tagName.toLowerCase()}> « ${el.textContent.trim().replace(/\s+/g, " ").slice(0, 34)} » (jusqu'à ${Math.round(droite(el))} px sur ${L})`);
          return { racine: parseFloat(getComputedStyle(document.documentElement).fontSize), depasse: document.documentElement.scrollWidth - L, coupables };
        });
        verifier(Math.abs(m.racine - 24) < 0.5, `${nom} ${l}×${h} texte agrandi : le réglage n'a pas pris (le contrôle ne vérifie rien)`);
        verifier(m.coupables.length === 0, `${nom} ${l}×${h} texte agrandi à 150 % : un texte sort de l'écran et fait défiler la page de côté : ${m.coupables.slice(0, 2).join(" ; ")}`);
      }
      await contexte.close();
    }
    await agrandi.close();
  }

  await navigateur.close();
  console.log(`${controles} contrôles, ${echecs.length} échec(s).`);
  for (const e of [...new Set(echecs)]) console.log("  ✗ " + e);
  process.exit(echecs.length ? 1 : 0);
})().catch((e) => { console.error("ERREUR", e.message); process.exit(2); });
