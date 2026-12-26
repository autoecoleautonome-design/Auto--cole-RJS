// Contrôle le haut de l'accueil dans un vrai navigateur : rien de coupé, rien qui déborde,
// et les modes dégradés (police absente, vieux navigateur, zoom, 3D absente ou perdue, sans JavaScript).
// Les tests de `npm test` ne voient pas la mise en page : ce script le fait.
//
//   npm run build && npx vite preview --port 4173 &
//   node outils/verifier-accueil.cjs [adresse] [séries]
//
// adresse : par défaut http://localhost:4173/ — séries : lettres à lancer, par défaut toutes (ABCDEFGHIJK)
//
// Il lui faut Playwright (présent dans les sessions Claude ; non requis pour `npm test`).
const { chromium } = require("playwright");

const URL_SITE = process.argv[2] || "http://localhost:4173/";
const SERIES = (process.argv[3] || "ABCDEFGHIJK").toUpperCase();

// Tailles de fenêtre réelles : écrans d'ordinateur courants (navigateur ouvert), tablettes, téléphones,
// puis quelques formats inhabituels (fenêtre très basse, carrée, écran ultra-large).
// Pour n'essayer que certaines tailles : FENETRES="800x500,500x500" node outils/verifier-accueil.cjs … A
const FENETRES = process.env.FENETRES ? process.env.FENETRES.split(",").map((t) => t.split("x").map(Number)) : [
  [1920, 947], [1920, 1080], [2560, 1300], [1680, 907], [1536, 738], [1512, 857], [1440, 764], [1366, 651],
  [1280, 720], [1280, 800], [1024, 768], [820, 1180], [600, 960], [430, 739], [390, 664], [390, 844],
  [360, 640], [344, 750], [320, 568], [740, 360], [844, 390], [568, 320],
  [800, 500], [600, 490], [1024, 520], [500, 500], [1280, 560], [3440, 1300],
];

const echecs = [];
let controles = 0;
const verifier = (ok, message) => { controles++; if (!ok) echecs.push(message); };

/** Mesures prises dans la page, pour la phrase `etape`. */
const mesurer = (etape) => {
  const boites = (el) => {
    if (!el || getComputedStyle(el).display === "none" || getComputedStyle(el).visibility === "hidden") return [];
    const r = document.createRange();
    r.selectNodeContents(el);
    return [...r.getClientRects()].filter((b) => b.width > 0 && b.height > 0).map((b) => ({ g: b.left, d: b.right, h: b.top, b: b.bottom }));
  };
  const rect = (el) => { const b = el.getBoundingClientRect(); return { g: b.left, d: b.right, h: b.top, b: b.bottom, l: b.width }; };
  const q = (s) => document.querySelector(s);
  return {
    largeur: innerWidth,
    defilementH: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    etape: q("[data-hero]").dataset.etape,
    scene: rect(q(".hero__scene")),
    panneau: rect(q(".hero__panneau")),
    sujet: rect(q(".hero__sujet")),
    titre: parseFloat(getComputedStyle(q(".hero__composition")).fontSize),
    phrase: boites(q(`.hero__phrase[data-pour="${etape}"]`)),
    intro: boites(q(".hero__intro")),
    texte: boites(q(`.hero__textes [data-pour="${etape}"]`)),
    lien: boites(q(".hero__lien-parcours")),
    fait: boites(q(`.hero__fait[data-pour="${etape}"]`)),
    portrait: matchMedia("(orientation: portrait)").matches,
    petit: parseFloat(getComputedStyle(q(".hero__panneau span")).fontSize),
    bouton: rect(q(".copilote__fab")),
    logo: rect(q(".brand__logo")),
  };
};

/** Bords gauche et droit, à l'écran, de la voiture elle-même (3D ou image fixe), sans ses marges transparentes. */
const lireVoiture = () => new Promise((fini) => requestAnimationFrame(() => {
  const sujet = document.querySelector(".hero__sujet");
  const est3d = sujet.classList.contains("is-3d");
  let L, H, px, r;
  if (est3d) {
    // Lu juste après le dessin de l'image en cours (la 3D ne garde pas son image d'une fois sur l'autre)
    const toile = sujet.querySelector(".hero__canvas");
    const gl = toile.getContext("webgl2") || toile.getContext("webgl");
    L = gl.drawingBufferWidth; H = gl.drawingBufferHeight;
    px = new Uint8Array(L * H * 4);
    gl.readPixels(0, 0, L, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    r = toile.getBoundingClientRect();
  } else {
    const img = sujet.querySelector(".hero__affiche");
    L = 400; H = 200;
    const c = document.createElement("canvas");
    c.width = L; c.height = H;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0, L, H);
    px = ctx.getImageData(0, 0, L, H).data;
    r = img.getBoundingClientRect();
  }
  let g = L, d = -1;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < L; x++) if (px[(y * L + x) * 4 + 3] > 60) { if (x < g) g = x; if (x > d) d = x; }
  if (d < 0) return fini(null);
  const ech = r.width / L;
  fini({ est3d, gauche: r.left + g * ech, droite: r.left + (d + 1) * ech });
}));

/** Attend que la voiture ait fini de tourner, puis donne ses bords à l'écran. */
async function bordsVoiture(page) {
  let m = await page.evaluate(lireVoiture);
  for (let i = 0; i < 24 && m; i++) {
    await page.waitForTimeout(300);
    const n = await page.evaluate(lireVoiture);
    if (!n) break;
    const stable = Math.abs(n.droite - m.droite) <= 2 && Math.abs(n.gauche - m.gauche) <= 2;
    m = n;
    if (stable) break;
  }
  return m;
}

/**
 * La voiture ne doit pas être coupée par le bord de l'écran.
 * Écran couché : toute sa boîte tient dans l'écran, donc la voiture aussi, quelle que soit sa rotation.
 * Écran debout : la voiture est volontairement grande ; on mesure la voiture elle-même, à l'arrêt.
 */
async function controlerVoiture(page, m, nom) {
  const boiteDedans = m.sujet.d <= m.largeur + 0.5 && m.sujet.g >= -0.5;
  if (!m.portrait) {
    return verifier(boiteDedans, `${nom} : la voiture peut être coupée par le bord de l'écran (sa boîte dépasse de ${Math.round(Math.max(m.sujet.d - m.largeur, -m.sujet.g))} px)`);
  }
  if (boiteDedans) return verifier(true, "");
  const v = await bordsVoiture(page);
  verifier(v !== null, `${nom} : la voiture n'a pas pu être mesurée`);
  if (v) verifier(v.droite <= m.largeur + 1 && v.gauche >= -1, `${nom} : à l'arrêt, la voiture dépasse de l'écran de ${Math.round(Math.max(v.droite - m.largeur, -v.gauche))} px (${v.est3d ? "3D" : "image fixe"})`);
}

async function allerALEtape(page, etape) {
  const fait = await page.evaluate((e) => {
    const hero = document.querySelector("[data-hero]");
    const scene = hero.querySelector(".hero__scene");
    const course = hero.offsetHeight - scene.offsetHeight;
    if (course <= 1) return e === 0;
    const colle = parseFloat(getComputedStyle(scene).top) || 0;
    window.scrollTo({ top: hero.offsetTop - colle + course * [0.02, 0.5, 0.98][e], behavior: "instant" });
    return true;
  }, etape);
  if (fait) await page.waitForTimeout(950);
  return fait;
}

function controlerMiseEnPage(m, nom, { policeAbsente = false } = {}) {
  const dans = (b, zone, marge = 0.6) => b.h >= zone.h - marge && b.b <= zone.b + marge;
  const croise = (a, b) => a.g < b.d - 1 && a.d > b.g + 1 && a.h < b.b - 1 && a.b > b.h + 1;
  verifier(m.defilementH <= 0, `${nom} : la page défile horizontalement (${m.defilementH} px)`);
  for (const [quoi, boites] of [["l'introduction", m.intro], ["la phrase", m.texte], ["le lien parcours", m.lien], ["le fait chiffré", m.fait]]) {
    for (const b of boites) {
      verifier(dans(b, m.scene), `${nom} : ${quoi} est coupé(e) par le bas ou le haut de la scène (${Math.round(Math.max(b.b - m.scene.b, m.scene.h - b.h))} px)`);
      verifier(b.g >= -0.6 && b.d <= m.largeur + 0.6, `${nom} : ${quoi} sort de l'écran en largeur (${Math.round(b.d - m.largeur)} px)`);
      verifier(!croise(b, m.panneau), `${nom} : ${quoi} passe sous le panneau rond`);
    }
  }
  verifier(m.fait.length > 0, `${nom} : le fait chiffré est absent`);
  if (!policeAbsente) {
    for (const b of m.phrase) verifier(b.d <= m.largeur + 0.6, `${nom} : le titre sort de l'écran (${Math.round(b.d - m.largeur)} px)`);
  }
  verifier(m.titre >= 32, `${nom} : titre trop petit (${Math.round(m.titre)} px)`);
  verifier(m.petit >= 12, `${nom} : « gratuite » est écrit en ${m.petit.toFixed(1)} px sur le panneau (12 au moins)`);
  for (const b of m.fait) verifier(!croise(b, m.bouton), `${nom} : le fait chiffré passe sous le bouton « Une question ? »`);
  if (!m.portrait && m.largeur >= 1300 && m.intro.length) {
    verifier(Math.abs(m.intro[0].g - m.logo.g) <= 2, `${nom} : le texte n'est pas aligné sur le logo du menu (écart de ${Math.round(m.intro[0].g - m.logo.g)} px)`);
  }
}

(async () => {
  const navigateur = await chromium.launch();
  const ouvrir = async (largeur, hauteur, options = {}) => {
    const contexte = await navigateur.newContext({ viewport: { width: largeur, height: hauteur }, ...options });
    const page = await contexte.newPage();
    return { contexte, page };
  };

  // A. Balayage des tailles de fenêtre, aux trois phrases
  if (SERIES.includes("A")) {
    for (const [l, h] of FENETRES) {
      const { contexte, page } = await ouvrir(l, h);
      await page.goto(URL_SITE, { waitUntil: "load" });
      await page.waitForTimeout(700);
      for (const etape of [0, 1, 2]) {
        if (!(await allerALEtape(page, etape))) continue;
        const m = await page.evaluate(mesurer, etape);
        const nom = `${l}×${h} phrase ${etape + 1}`;
        verifier(m.etape === String(etape), `${nom} : la phrase affichée est la ${Number(m.etape) + 1}`);
        controlerMiseEnPage(m, nom);
        await controlerVoiture(page, m, nom);
      }
      await contexte.close();
    }
  }

  // B. Police du titre absente (réseau lent, Google Fonts bloqué) : les textes restent lisibles
  if (SERIES.includes("B")) {
    for (const [l, h] of [[390, 664], [390, 844], [1280, 800]]) {
      const { contexte, page } = await ouvrir(l, h);
      await page.route(/\.woff2?(\?|$)|fonts\.googleapis\.com|fonts\.gstatic\.com/, (r) => r.abort());
      await page.goto(URL_SITE, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1500);
      controlerMiseEnPage(await page.evaluate(mesurer, 0), `${l}×${h} sans la police du titre`, { policeAbsente: true });
      await contexte.close();
    }
  }

  // C. Navigateur qui ne connaît ni l'unité « svh » ni les unités de conteneur (anciens Safari et Android)
  if (SERIES.includes("C")) {
    for (const [l, h, titreMin] of [[1280, 800, 100], [390, 844, 60]]) {
      const { contexte, page } = await ouvrir(l, h);
      await page.route(/\.css(\?|$)/, async (route) => {
        const reponse = await route.fetch();
        const css = (await reponse.text()).replace(/svh/g, "zzz").replace(/cqh/g, "zzq").replace(/container-type/g, "x-container-type");
        await route.fulfill({ response: reponse, body: css });
      });
      await page.goto(URL_SITE, { waitUntil: "load" });
      await page.waitForTimeout(900);
      const m = await page.evaluate(mesurer, 0);
      const nom = `${l}×${h} ancien navigateur`;
      verifier(Math.abs(m.scene.b - m.scene.h - (h - 52)) <= 2, `${nom} : la scène fait ${Math.round(m.scene.b - m.scene.h)} px de haut au lieu de ${h - 52}`);
      verifier(m.titre >= titreMin, `${nom} : titre de ${Math.round(m.titre)} px (au moins ${titreMin} attendu)`);
      controlerMiseEnPage(m, nom);
      await contexte.close();
    }
  }

  // D. Zoom à 400 % sur un portable (fenêtre équivalente : 320 × 200) : le titre reste là, rien n'est rogné
  if (SERIES.includes("D")) {
    const { contexte, page } = await ouvrir(320, 200);
    await page.goto(URL_SITE, { waitUntil: "load" });
    await page.waitForTimeout(700);
    const m = await page.evaluate(mesurer, 0);
    const rogne = await page.evaluate(() => { const s = document.querySelector(".hero__scene"); return s.scrollHeight - s.clientHeight; });
    verifier(m.titre >= 32, `zoom 400 % : titre de ${Math.round(m.titre)} px`);
    verifier(rogne <= 1, `zoom 400 % : ${rogne} px de contenu rognés dans la scène`);
    verifier(m.defilementH <= 0, `zoom 400 % : défilement horizontal (${m.defilementH} px)`);
    await contexte.close();
  }

  // E. Perte de la 3D en cours de route (téléphone qui reprend la mémoire) : l'image fixe revient
  if (SERIES.includes("E")) {
    const { contexte, page } = await ouvrir(1280, 800);
    await page.goto(URL_SITE, { waitUntil: "load" });
    await page.waitForSelector(".hero__sujet.is-3d", { timeout: 20000 }).catch(() => {});
    const perdu = await page.evaluate(async () => {
      const canvas = document.querySelector(".hero__canvas");
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      const ext = gl && gl.getExtension("WEBGL_lose_context");
      if (!ext) return null;
      ext.loseContext();
      await new Promise((r) => setTimeout(r, 400));
      return document.querySelector(".hero__sujet").classList.contains("is-3d");
    });
    verifier(perdu !== null, "perte de la 3D : extension de test indisponible");
    verifier(perdu === false, "perte de la 3D : l'image fixe de la voiture ne revient pas");
    await contexte.close();
  }

  // F. L'outil « 4 questions » fonctionne même si le fichier de l'effet liquide ne se charge pas
  if (SERIES.includes("F")) {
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

  // G. Sans JavaScript : la zone rouge de l'outil ne recouvre pas les questions
  if (SERIES.includes("G")) {
    for (const [l, h] of [[1000, 900], [390, 844]]) {
      const { contexte: c2, page: p } = await ouvrir(l, h, { javaScriptEnabled: false });
      await p.goto(URL_SITE, { waitUntil: "load" });
      const n = await p.evaluate(() => {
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
      const caches = await p.evaluate(() => [...document.querySelectorAll("main section, main .reveal")].filter((el) => getComputedStyle(el).opacity === "0").length);
      verifier(caches === 0, `${l}×${h} sans JavaScript : ${caches} bloc(s) de la page restent invisibles`);
      await c2.close();
    }
  }

  // H. Appareil sans 3D : l'image fixe de la voiture tient dans l'écran, aux trois phrases
  if (SERIES.includes("H")) {
    for (const [l, h] of [[1920, 1080], [1440, 900], [1280, 800], [1024, 768], [820, 1180], [390, 844]]) {
      const { contexte, page } = await ouvrir(l, h);
      await contexte.addInitScript(() => {
        const origine = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...reste) { return /webgl/.test(type) ? null : origine.call(this, type, ...reste); };
      });
      await page.goto(URL_SITE, { waitUntil: "load" });
      await page.waitForTimeout(1200);
      for (const etape of [0, 1, 2]) {
        if (!(await allerALEtape(page, etape))) continue;
        const m = await page.evaluate(mesurer, etape);
        const nom = `${l}×${h} sans 3D, phrase ${etape + 1}`;
        const est3d = await page.evaluate(() => document.querySelector(".hero__sujet").classList.contains("is-3d"));
        verifier(est3d === false, `${nom} : la 3D est restée active (contrôle sans effet)`);
        await controlerVoiture(page, m, nom);
      }
      await contexte.close();
    }
  }

  // I. Fenêtre qu'on redimensionne : la voiture ne disparaît pas le temps d'une image
  if (SERIES.includes("I")) {
    const { contexte, page } = await ouvrir(1280, 800);
    await page.goto(URL_SITE, { waitUntil: "load" });
    await page.waitForSelector(".hero__sujet.is-3d", { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      // Créé après celui du site, cet observateur passe juste après lui, avant l'affichage de l'image
      const toile = document.querySelector(".hero__canvas");
      window.__vides = [];
      let premier = true;
      new ResizeObserver(() => {
        if (premier) { premier = false; return; }
        const gl = toile.getContext("webgl2") || toile.getContext("webgl");
        const L = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
        const px = new Uint8Array(L * H * 4);
        gl.readPixels(0, 0, L, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let pleins = 0;
        for (let i = 3; i < px.length; i += 4 * 97) if (px[i] > 60) pleins++;
        window.__vides.push(pleins === 0);
      }).observe(toile);
    });
    await page.waitForTimeout(300);
    for (const [l, h] of [[1180, 800], [1100, 780], [1240, 800]]) {
      await page.setViewportSize({ width: l, height: h });
      await page.waitForTimeout(350);
    }
    const vides = await page.evaluate(() => window.__vides);
    verifier(vides.length >= 2, `redimensionnement : la taille de la voiture n'a pas changé (${vides.length} fois ; contrôle sans effet)`);
    verifier(vides.every((v) => !v), `redimensionnement : la voiture disparaît pendant que la fenêtre change de taille (${vides.filter(Boolean).length} image(s) vide(s) sur ${vides.length})`);
    await contexte.close();
  }

  // J. Animations réduites : faire défiler le reste de la page ne redessine pas la voiture pour rien
  if (SERIES.includes("J")) {
    const { contexte, page } = await ouvrir(1280, 800, { reducedMotion: "reduce" });
    await contexte.addInitScript(() => {
      window.__dessins = 0;
      for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
        if (!C) continue;
        for (const nom of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced", "drawRangeElements"]) {
          const origine = C.prototype[nom];
          if (!origine) continue;
          C.prototype[nom] = function (...a) {
            if (this.canvas && this.canvas.classList && this.canvas.classList.contains("hero__canvas")) window.__dessins++;
            return origine.apply(this, a);
          };
        }
      }
    });
    await page.goto(URL_SITE, { waitUntil: "load" });
    await page.waitForSelector(".hero__sujet.is-3d", { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(600);
    await page.evaluate(() => window.scrollTo({ top: document.querySelector("[data-hero]").offsetHeight + 600, behavior: "instant" }));
    await page.waitForTimeout(500);
    const avant = await page.evaluate(() => window.__dessins);
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 240);
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(200);
    const apres = await page.evaluate(() => window.__dessins);
    verifier(avant > 0, "animations réduites : la voiture n'a jamais été dessinée (contrôle sans effet)");
    verifier(apres === avant, `animations réduites : la voiture, hors de l'écran, est redessinée en faisant défiler la page (${apres - avant} tracés)`);
    await contexte.close();
  }

  // K. À l'impression (où les fonds ne sont pas imprimés), le mot rouge du titre reste écrit
  if (SERIES.includes("K")) {
    const { contexte, page } = await ouvrir(1280, 800);
    await page.goto(URL_SITE, { waitUntil: "load" });
    await page.emulateMedia({ media: "print" });
    const style = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('.hero__phrase[data-pour="0"] .hero__accent'));
      return { couleur: s.color, fond: s.backgroundImage };
    });
    verifier(style.couleur === "rgb(227, 6, 19)" && style.fond === "none", `impression : le mot rouge du titre ne s'imprime pas (couleur ${style.couleur}, fond ${style.fond.slice(0, 20)})`);
    await contexte.close();
  }

  await navigateur.close();
  console.log(`${controles} contrôles, ${echecs.length} échec(s).`);
  for (const e of [...new Set(echecs)]) console.log("  ✗ " + e);
  process.exit(echecs.length ? 1 : 0);
})();
