// Contrôle le titre géant des pages intérieures dans un vrai navigateur : il tient dans la page,
// remplit la largeur sans déborder, reste lisible dans les cas difficiles (police absente,
// ancien navigateur, zoom, mot très long, sans JavaScript).
// Les tests de `npm test` ne voient pas la mise en page : ce script le fait.
//
//   npm run build && npx vite preview --port 4173 &
//   node outils/verifier-pages.cjs [adresse] [séries]
//
// adresse : par défaut http://localhost:4173/ — séries : lettres à lancer, par défaut toutes (ABCDEFG)
// Pour n'essayer que certaines pages : PAGES="code,avis" node outils/verifier-pages.cjs
//
// Il lui faut Playwright (présent dans les sessions Claude ; non requis pour `npm test`).
const { chromium } = require("playwright");

const URL_SITE = (process.argv[2] || "http://localhost:4173/").replace(/\/?$/, "/");
const SERIES = (process.argv[3] || "ABCDEFG").toUpperCase();
const PAGES = (process.env.PAGES || "formations,code,financement,inscription,planning,qualite,avis,contact,mentions-legales,404").split(",");
const FENETRES = [
  [1920, 1080], [1440, 900], [1366, 651], [1280, 800], [1280, 720], [1024, 768], [3440, 1300],
  [820, 1180], [600, 960], [390, 844], [360, 640], [320, 568], [740, 360],
];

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
      // Bande horizontale au milieu des capitales de la première ligne : sans les lettres des lignes voisines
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
    lignes,
    nombre: Number(style.getPropertyValue("--n")) || lignes.length,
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

/** Ce qui doit être vrai partout : rien ne déborde, le titre est bien un titre géant. */
function controlerBase(m, nom, { tailleMin = 44, policeAbsente = false } = {}) {
  verifier(!m.absent, `${nom} : pas de titre géant dans l'en-tête`);
  if (m.absent) return false;
  verifier(m.defilementH <= 0, `${nom} : la page défile horizontalement (${m.defilementH} px)`);
  verifier(m.taille >= tailleMin - 0.5, `${nom} : titre trop petit (${Math.round(m.taille)} px, ${tailleMin} au moins)`);
  verifier(m.casse === "uppercase" && m.graisse === "900", `${nom} : le titre n'est pas en capitales grasses (${m.casse}, ${m.graisse})`);
  if (!policeAbsente) verifier(/^"?Barlow Condensed/.test(m.police) && m.policeChargee, `${nom} : la police du titre n'est pas chargée (${m.police.slice(0, 30)})`);
  verifier(m.lignes.length >= 1 && m.lignes.at(-1).rouge && m.lignes.slice(0, -1).every((l) => !l.rouge), `${nom} : seule la dernière ligne doit être rouge`);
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
  verifier(m.titre.ht <= 0.42 * m.hauteur, `${nom} : le titre occupe ${Math.round((100 * m.titre.ht) / m.hauteur)} % de la hauteur d'écran (42 % au plus)`);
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
        const css = (await reponse.text()).replace(/\b(min|max|clamp)\(/g, "inconnu-$1(");
        await route.fulfill({ response: reponse, body: css });
      });
      for (const nom of PAGES) {
        await page.goto(adresse(nom), { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        const m = await page.evaluate(mesurer);
        const ou = `${nom} ${l}×${h} ancien navigateur`;
        verifier(!m.absent, `${ou} : pas de titre géant`);
        if (m.absent) continue;
        verifier(m.taille >= 32, `${ou} : titre de ${Math.round(m.taille)} px (32 au moins)`);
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

  await navigateur.close();
  console.log(`${controles} contrôles, ${echecs.length} échec(s).`);
  for (const e of [...new Set(echecs)]) console.log("  ✗ " + e);
  process.exit(echecs.length ? 1 : 0);
})().catch((e) => { console.error("ERREUR", e.message); process.exit(2); });
