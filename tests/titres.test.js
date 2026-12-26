import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { largeurLigne, habillerTitres, INTERLETTRAGE, INTERLIGNE } from "../src/build/titres.js";

// Petite table inventée : les calculs se vérifient de tête.
// Entre deux lignes, la place libre est INTERLIGNE − capitale = 0.92 − 0.70 = 0.22 em.
const table = {
  defaut: 0.5,
  capitale: 0.7,
  chasses: { A: 0.5, B: 0.6, " ": 0.2, "\u00a0": 0.2, "&": 0.7, "É": 0.5, "À": 0.5, "Ç": 0.5, Q: 0.5, ",": 0.2, "’": 0.2 },
  monte: { "É": 0.19, "À": 0.19 },
  descend: { "Ç": 0.19, Q: 0.09, ",": 0.12 },
};
const ligne = (texte, rouge = false) => `<span class="titre-geant__ligne${rouge ? " titre-geant__ligne--rouge" : ""}">${texte}</span>`;
const h1 = (...lignes) => `<h1 class="titre-geant">${lignes.join(" ")}</h1>`;

// --- Largeur d'une ligne ---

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

// --- Variables --l et --n du titre ---

const titre = h1(ligne("ab"), ligne("a&amp;b&nbsp;a", true));

test("habillerTitres donne au titre sa ligne la plus longue et son nombre de lignes", () => {
  // « a&b a » : 0.5 + 0.7 + 0.6 + 0.2 + 0.5, moins 5 × 0.012 = 2.44 ; « ab » est plus courte
  assert.match(habillerTitres(titre, table), /<h1 class="titre-geant" style="--l:2\.44;--n:2">/);
});

test("habillerTitres peut repasser sur un titre déjà habillé sans rien changer", () => {
  const une = habillerTitres(h1(ligne("ab"), ligne("à b", true)), table);
  assert.match(une, /style="--l:/);
  assert.match(une, /style="--air:/);
  assert.equal(habillerTitres(une, table), une);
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

test("habillerTitres complète un attribut style déjà présent au lieu d'en ajouter un second", () => {
  // Deux attributs style : le navigateur ignore le second, et le titre perd sa taille
  const avec = titre.replace('<h1 class="titre-geant">', '<h1 class="titre-geant" style="color: red">');
  const sortie = habillerTitres(avec, table);
  assert.match(sortie, /<h1 class="titre-geant" style="color: red;--l:2\.44;--n:2">/);
  assert.equal(habillerTitres(sortie, table), sortie);
});

test("un titre sans ligne balisée compte pour une seule ligne", () => {
  assert.match(habillerTitres('<h1 class="titre-geant">ab</h1>', table), /style="--l:1\.08;--n:1"/);
});

// --- Espace entre les lignes : accents au-dessus, cédille et queues en dessous ---

const air = (html) => [...habillerTitres(html, table).matchAll(/<span class="titre-geant__ligne[^"]*"( style="--air:([\d.]+)em")?>/g)].map((m) => m[2] ?? null);

test("une ligne dont une capitale porte un accent reçoit de l'air, sauf si c'est la première", () => {
  // L'accent dépasse de 0.19 : 0.19 + 0.13 de marge − 0.22 de place libre = 0.10 em
  assert.deepEqual(air(h1(ligne("ÉA"), ligne("AB"), ligne("À B", true))), [null, null, "0.10"]);
});

test("une ligne placée sous une cédille reçoit de l'air : sinon la cédille se lit comme un accent", () => {
  // « FAÇONS » au-dessus de « PAS » se lisait « PÀS »
  assert.deepEqual(air(h1(ligne("AÇA"), ligne("AB"), ligne("AB", true))), [null, "0.10", null]);
});

test("quand une virgule surplombe une ligne accentuée, l'air couvre les deux à la fois", () => {
  // 0.12 + 0.19 + 0.07 − 0.22 = 0.16 em
  assert.deepEqual(air(h1(ligne("AB,"), ligne("À B", true))), [null, "0.16"]);
});

test("une queue de Q seule tient dans l'interligne : pas d'air inutile", () => {
  assert.deepEqual(air(h1(ligne("QA"), ligne("AB", true))), [null, null]);
});

test("l'air est recalculé quand le texte change", () => {
  const perime = h1(ligne("AB"), '<span class="titre-geant__ligne titre-geant__ligne--rouge" style="--air:0.55em">AB</span>');
  assert.deepEqual(air(perime), [null, null]);
});

// --- Écritures que le calcul ne sait pas mesurer : la construction s'arrête avec un message clair ---

test("les entités courantes et les codes numériques sont lus comme leur caractère", () => {
  const attendu = habillerTitres(h1(ligne("ab"), ligne("é’a", true)), table);
  for (const ecrit of ["&eacute;&rsquo;a", "&#233;&#8217;a", "&#xE9;&#x2019;a"]) {
    assert.equal(habillerTitres(h1(ligne("ab"), ligne(ecrit, true)), table).replace(ecrit, "é’a"), attendu, ecrit);
  }
});

test("une entité inconnue arrête la construction au lieu de fausser la taille du titre", () => {
  assert.throws(() => habillerTitres(h1(ligne("ab"), ligne("a&zzz;b", true)), table), /&zzz;/);
});

test("une balise dans une ligne de titre arrête la construction", () => {
  assert.throws(() => habillerTitres(h1(ligne("ab"), ligne("a <em>b</em>", true)), table), /que du texte/);
  assert.throws(() => habillerTitres(h1(ligne("ab"), ligne("a <span>b</span>", true)), table), /que du texte/);
  assert.throws(() => habillerTitres(h1(ligne("a<br>b"), ligne("ab", true)), table), /que du texte/);
});

test("du texte en dehors des lignes d'un titre arrête la construction", () => {
  assert.throws(() => habillerTitres(`<h1 class="titre-geant">${ligne("ab")} oubli ${ligne("ab", true)}</h1>`, table), /en dehors/);
  assert.throws(() => habillerTitres('<h1 class="titre-geant">a<br>b</h1>', table), /que du texte/);
});

// --- Le style et le calcul partagent deux réglages : ils doivent rester identiques ---

const css = readFileSync(new URL("../src/css/main.css", import.meta.url), "utf8");

test("l'interligne et l'interlettrage du style sont ceux du calcul", () => {
  // La règle de base du composant (en début de ligne), pas celles qui l'adaptent ailleurs
  const regle = /^\.titre-geant \{[^}]*\}/m.exec(css)?.[0] ?? "";
  assert.match(regle, new RegExp(`line-height: ${INTERLIGNE};`));
  assert.match(regle, new RegExp(`letter-spacing: ${INTERLETTRAGE}em;`));
  // Le haut de l'accueil calcule la hauteur de son titre avec le même interligne
  assert.match(css, new RegExp(`--interligne: ${INTERLIGNE};`));
  // … et, sous 1024 px de large, avec celui que le titre prend sur les écrans étroits
  const etroit = /@media \(max-width: 1023px\) \{ \.titre-geant \{ line-height: ([\d.]+); \} \}/.exec(css);
  assert.ok(etroit, "l'interligne du titre sur écran étroit est défini");
  assert.match(css, new RegExp(`--interligne: ${etroit[1]};`), "le haut de l'accueil utilise le même sous 1024 px");
});

// --- Les dix pages intérieures ---

const PAGES = ["formations", "code", "financement", "inscription", "planning", "qualite", "avis", "contact", "mentions-legales", "404"];
const lirePage = (nom) => readFileSync(new URL(`../${nom}.html`, import.meta.url), "utf8");
const vraieTable = JSON.parse(readFileSync(new URL("../src/build/chasses-barlow-900.json", import.meta.url), "utf8"));
const decoder = (html) => html.replace(/&amp;/g, "&").replace(/&nbsp;/g, "\u00a0");

for (const nom of PAGES) {
  test(`${nom}.html : un seul titre, géant, découpé en lignes de texte, la dernière en rouge`, () => {
    const titres = [...lirePage(nom).matchAll(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/g)];
    assert.equal(titres.length, 1, "un seul titre h1 dans la page");
    const [, attributs, contenu] = titres[0];
    assert.match(attributs, /class="titre-geant"/);
    const lignes = [...contenu.matchAll(/<span class="(titre-geant__ligne[^"]*)">([^<]*)<\/span>/g)];
    assert.ok(lignes.length >= 2, "au moins deux lignes");
    assert.deepEqual(
      lignes.map((l) => l[1].includes("titre-geant__ligne--rouge")),
      lignes.map((_, i) => i === lignes.length - 1),
      "seule la dernière ligne est rouge",
    );
    // Toutes ses lettres sont dans la table de la police : sa taille est calculée, pas estimée
    const absents = [...new Set(decoder(lignes.map((l) => l[2]).join("")).toLocaleUpperCase("fr"))].filter((c) => !(c in vraieTable.chasses));
    assert.deepEqual(absents, [], "caractères à ajouter dans outils/mesurer-police.cjs, puis relancer cet outil");
    // La construction du site sait l'habiller
    const m = /<h1 class="titre-geant" style="--l:([\d.]+);--n:(\d)">/.exec(habillerTitres(titres[0][0]));
    assert.ok(m, "titre habillé");
    assert.equal(Number(m[2]), lignes.length);
    assert.ok(Number(m[1]) > 1.5 && Number(m[1]) < 10, `largeur plausible (${m[1]} em)`);
  });
}

test("le titre de la page Code ne peut pas se couper entre « 24 » et « h/24 »", () => {
  // Sans espace insécable, d'anciens navigateurs coupaient « 130 SÉRIES. 24 / H/24. »
  assert.match(lirePage("code"), /<span class="titre-geant__ligne">130 séries\. 24&nbsp;h\/24\.<\/span>/);
});

test("la table de la police connaît la hauteur des capitales et ce qui en dépasse", () => {
  assert.ok(vraieTable.capitale > 0.6 && vraieTable.capitale < 0.8);
  assert.ok(vraieTable.monte["É"] > 0.1 && vraieTable.descend["Ç"] > 0.1);
});
