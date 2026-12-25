// Refait l'image fixe de la voiture (public/images/site/hero-voiture.webp) à partir de la 3D.
// À relancer chaque fois que le modèle (src/js/car.js) ou son cadrage (src/js/hero3d.js) change.
//
//   npm run dev &                                   (site en local, http://localhost:5173)
//   node outils/affiche-voiture.cjs [adresse]       → écrit outils/affiche-voiture.png
//   puis convertir en WebP 1600 × 800 avec transparence (squoosh.app, ou Pillow en Python) :
//   Image.open("outils/affiche-voiture.png").resize((1600, 800)).save("public/images/site/hero-voiture.webp", quality=88)
//
// Il lui faut Playwright (présent dans les sessions Claude).
const { chromium } = require("playwright");
const path = require("path");

(async () => {
  const adresse = process.argv[2] || "http://localhost:5173/";
  const navigateur = await chromium.launch();
  // Animations réduites : la voiture est immobile, dans sa pose de départ
  const contexte = await navigateur.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
  const page = await contexte.newPage();
  await page.goto(adresse, { waitUntil: "load" });
  await page.waitForSelector(".hero__sujet.is-3d", { timeout: 20000 });
  // On ne garde que le dessin de la voiture, sur fond transparent
  await page.addStyleTag({ content: `
    * { visibility: hidden !important; transition: none !important; animation: none !important; }
    html, body { background: transparent !important; }
    .hero__canvas { visibility: visible !important; opacity: 1 !important; }` });
  await page.waitForTimeout(800);
  const sortie = path.join(__dirname, "affiche-voiture.png");
  await page.locator(".hero__canvas").screenshot({ path: sortie, omitBackground: true });
  console.log("Écrit :", sortie);
  await navigateur.close();
})();
