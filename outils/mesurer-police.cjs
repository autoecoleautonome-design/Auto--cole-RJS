// Mesure chaque caractère de la police des titres géants (Barlow Condensed 900) et l'écrit dans
// src/build/chasses-barlow-900.json : sa largeur, et de combien il dépasse au-dessus des capitales
// (accents) ou sous la ligne d'écriture (cédille, queue du Q, virgule).
// Le site s'en sert, à sa construction, pour régler la taille de chaque titre et l'espace entre
// ses lignes (src/build/titres.js). À relancer seulement si le fichier de police change.
//
//   node outils/mesurer-police.cjs
//
// Il lui faut Playwright (présent dans les sessions Claude).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const racine = path.join(__dirname, "..");
const police = fs.readFileSync(path.join(racine, "public/fonts/barlow-condensed-900.woff2")).toString("base64");
// Les titres sont écrits en capitales : lettres (avec accents), chiffres, ponctuation française.
const CARACTERES =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ0123456789 \u00a0\u202f.,;:!?'’\"«»()/&€%+-–—·°";

(async () => {
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage();
  await page.setContent(`<style>@font-face{font-family:"T";font-weight:900;src:url(data:font/woff2;base64,${police}) format("woff2")}</style><p style="font:900 100px T">A</p>`);
  const chasses = await page.evaluate(async (caracteres) => {
    await document.fonts.load('900 1000px "T"');
    await document.fonts.ready;
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = '900 1000px "T"';
    const table = {}, monte = {}, descend = {};
    const capitale = ctx.measureText("H").actualBoundingBoxAscent / 1000; // hauteur d'une capitale
    for (const c of caracteres) {
      const m = ctx.measureText(c);
      table[c] = Math.round(m.width) / 1000;
      // Ce qui dépasse de plus de 3 % du corps : au-dessus des capitales, ou sous la ligne d'écriture
      const haut = Math.round(m.actualBoundingBoxAscent) / 1000 - capitale;
      const bas = Math.round(m.actualBoundingBoxDescent) / 1000;
      if (haut > 0.03) monte[c] = Math.round(haut * 1000) / 1000;
      if (bas > 0.03) descend[c] = Math.round(bas * 1000) / 1000;
    }
    return { table, monte, descend, capitale: Math.round(capitale * 1000) / 1000, chargee: document.fonts.check('900 1000px "T"') };
  }, CARACTERES);
  await navigateur.close();
  if (!chasses.chargee) throw new Error("La police n'a pas pu être chargée.");
  const valeurs = Object.values(chasses.table);
  const sortie = {
    police: "Barlow Condensed 900",
    unite: "em",
    defaut: Math.round((valeurs.reduce((a, b) => a + b, 0) / valeurs.length) * 1000) / 1000,
    capitale: chasses.capitale,
    chasses: chasses.table,
    monte: chasses.monte,
    descend: chasses.descend,
  };
  const fichier = path.join(racine, "src/build/chasses-barlow-900.json");
  fs.writeFileSync(fichier, JSON.stringify(sortie, null, 2) + "\n");
  console.log(`Écrit : ${fichier} (${valeurs.length} caractères, largeur moyenne ${sortie.defaut} em)`);
})().catch((e) => { console.error(e.message); process.exit(1); });
