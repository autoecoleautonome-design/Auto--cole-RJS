import { test } from "node:test";
import assert from "node:assert/strict";
import { largeurLigne, habillerTitres } from "../src/build/titres.js";

// Petite table inventée : les calculs se vérifient de tête.
const table = { defaut: 0.5, chasses: { A: 0.5, B: 0.6, " ": 0.2, "\u00a0": 0.2, "&": 0.7 } };

test("largeurLigne additionne les largeurs des lettres et retire l'interlettrage", () => {
  // 0.5 + 0.6 + 0.2 + 0.5, moins 4 × 0.012
  assert.equal(largeurLigne("AB A", table).toFixed(3), "1.752");
  assert.equal(largeurLigne("", table), 0);
});

test("largeurLigne mesure le texte tel qu'il s'affiche : en capitales", () => {
  assert.equal(largeurLigne("ab a", table).toFixed(3), "1.752");
});

test("largeurLigne prend la largeur moyenne pour un caractère absent de la table", () => {
  assert.equal(largeurLigne("a☺", table).toFixed(3), "0.976");
  assert.equal(largeurLigne("a🙂", table).toFixed(3), "0.976", "un emoji compte pour un seul caractère");
});

const titre =
  '<h1 class="titre-geant"><span class="titre-geant__ligne">ab</span> <span class="titre-geant__ligne titre-geant__ligne--rouge">a&amp;b&nbsp;a</span></h1>';

test("habillerTitres donne au titre sa ligne la plus longue et son nombre de lignes", () => {
  // « a&b a » : 0.5 + 0.7 + 0.6 + 0.2 + 0.5, moins 5 × 0.012 = 2.44 ; « ab » est plus courte
  assert.match(habillerTitres(titre, table), /<h1 class="titre-geant" style="--l:2\.44;--n:2">/);
});

test("habillerTitres peut repasser sur un titre déjà habillé sans rien changer", () => {
  const une = habillerTitres(titre, table);
  assert.match(une, /style="--l:/);
  assert.equal(habillerTitres(une, table), une);
  assert.equal(une.match(/style=/g).length, 1, "un seul attribut style");
});

test("habillerTitres recalcule un titre dont le texte a changé depuis", () => {
  const ancien = titre.replace('<h1 class="titre-geant">', '<h1 class="titre-geant" style="--l:9.99;--n:7">');
  assert.match(habillerTitres(ancien, table), /<h1 class="titre-geant" style="--l:2\.44;--n:2">/);
});

test("habillerTitres ne touche ni aux autres titres ni au reste de la page", () => {
  const page = `<h1>Titre</h1><p class="titre-geant">non</p>${titre}<h2 class="titre-geant">non</h2>`;
  const sortie = habillerTitres(page, table);
  assert.ok(sortie.startsWith('<h1>Titre</h1><p class="titre-geant">non</p><h1 class="titre-geant" style='));
  assert.ok(sortie.endsWith('<h2 class="titre-geant">non</h2>'));
  assert.equal(habillerTitres("<h1>Titre</h1>", table), "<h1>Titre</h1>");
});

test("habillerTitres garde les autres attributs du titre", () => {
  const avec = titre.replace('<h1 class="titre-geant">', '<h1 id="t" class="titre-geant titre-geant--court" data-x="1">');
  assert.match(habillerTitres(avec, table), /<h1 id="t" class="titre-geant titre-geant--court" data-x="1" style="--l:2\.44;--n:2">/);
});

test("un titre sans ligne balisée compte pour une seule ligne", () => {
  assert.match(habillerTitres('<h1 class="titre-geant">ab</h1>', table), /style="--l:1\.08;--n:1"/);
});

test("habillerTitres donne de l'air aux lignes qui portent un accent sur une capitale, sauf la première", () => {
  // Sous une ligne serrée, l'accent de « É » ou de « À » toucherait les lettres du dessus
  const html =
    '<h1 class="titre-geant"><span class="titre-geant__ligne">Été</span> <span class="titre-geant__ligne">ab</span> ' +
    '<span class="titre-geant__ligne titre-geant__ligne--rouge">à b</span></h1>';
  const sortie = habillerTitres(html, table);
  assert.match(sortie, /<span class="titre-geant__ligne">Été<\/span>/, "première ligne : rien au-dessus, pas besoin d'air");
  assert.match(sortie, /<span class="titre-geant__ligne">ab<\/span>/, "ligne sans accent : inchangée");
  assert.match(sortie, /<span class="titre-geant__ligne titre-geant__ligne--rouge titre-geant__ligne--accent">à b<\/span>/);
  assert.equal(habillerTitres(sortie, table), sortie, "sans effet la deuxième fois");
});

test("habillerTitres ne compte pas la cédille comme un accent : elle est sous la lettre", () => {
  const html = '<h1 class="titre-geant"><span class="titre-geant__ligne">ab</span> <span class="titre-geant__ligne titre-geant__ligne--rouge">ça</span></h1>';
  assert.doesNotMatch(habillerTitres(html, table), /--accent/);
});

// --- Les dix pages intérieures : mêmes mots qu'avant, découpés en lignes, la dernière en rouge ---
import { readFileSync } from "node:fs";

const PAGES = {
  formations: ["Permis", "& tarifs"],
  code: ["130 séries. 24 h/24.", "Et un prof le mercredi."],
  financement: ["Huit façons", "de ne pas payer", "d'un coup."],
  inscription: ["S'inscrire,", "pas à pas."],
  planning: ["Cette semaine", "à l'agence"],
  qualite: ["Ce qu'on nous demande", "de prouver.", "Et ce qu'on prouve."],
  avis: ["89 avis.", "Zéro retouche."],
  contact: ["Une question\u00a0?", "On répond."],
  "mentions-legales": ["Les textes qu'on", "lit rarement."],
  404: ["Demi-", "tour"],
};
// Les titres tels qu'ils étaient avant le découpage : aucun mot ne doit avoir changé.
const TITRES_D_ORIGINE = {
  formations: "Permis & tarifs",
  code: "130 séries. 24 h/24. Et un prof le mercredi.",
  financement: "Huit façons de ne pas payer d'un coup.",
  inscription: "S'inscrire, pas à pas.",
  planning: "Cette semaine à l'agence",
  qualite: "Ce qu'on nous demande de prouver. Et ce qu'on prouve.",
  avis: "89 avis. Zéro retouche.",
  contact: "Une question\u00a0? On répond.",
  "mentions-legales": "Les textes qu'on lit rarement.",
  404: "Demi-tour",
};
const decoder = (html) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, "\u00a0");
const lirePage = (nom) => readFileSync(new URL(`../${nom}.html`, import.meta.url), "utf8");

for (const [nom, lignes] of Object.entries(PAGES)) {
  test(`${nom}.html : titre géant découpé en lignes, mots inchangés, dernière ligne rouge`, () => {
    const titres = [...lirePage(nom).matchAll(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/g)];
    assert.equal(titres.length, 1, "un seul titre h1 dans la page");
    const [, attributs, contenu] = titres[0];
    assert.match(attributs, /class="titre-geant"/);
    const spans = [...contenu.matchAll(/<span class="(titre-geant__ligne[^"]*)">([\s\S]*?)<\/span>/g)];
    assert.deepEqual(spans.map((s) => decoder(s[2])), lignes);
    assert.deepEqual(
      spans.map((s) => s[1].includes("titre-geant__ligne--rouge")),
      lignes.map((_, i) => i === lignes.length - 1),
      "seule la dernière ligne est rouge",
    );
    // Lu sans le style (moteurs de recherche, lecteurs d'écran) : le titre d'origine, mot pour mot
    assert.equal(decoder(contenu).replace(/[ \t\r\n]+/g, " ").trim(), TITRES_D_ORIGINE[nom]);
  });
}

test("toutes les lettres des dix titres sont dans la table de la police", () => {
  const table = JSON.parse(readFileSync(new URL("../src/build/chasses-barlow-900.json", import.meta.url), "utf8"));
  const absents = new Set();
  for (const lignes of Object.values(PAGES)) {
    for (const c of lignes.join("").toLocaleUpperCase("fr")) if (!(c in table.chasses)) absents.add(c);
  }
  assert.deepEqual([...absents], []);
});

test("la construction du site habille le titre de chaque page", () => {
  for (const nom of Object.keys(PAGES)) {
    const sortie = habillerTitres(lirePage(nom));
    const m = /<h1 class="titre-geant" style="--l:([\d.]+);--n:(\d)">/.exec(sortie);
    assert.ok(m, `${nom}.html : titre habillé`);
    assert.equal(Number(m[2]), PAGES[nom].length, `${nom}.html : nombre de lignes`);
    assert.ok(Number(m[1]) > 1.5 && Number(m[1]) < 10, `${nom}.html : largeur plausible (${m[1]} em)`);
  }
});
