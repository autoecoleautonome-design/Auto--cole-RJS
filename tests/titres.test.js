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
