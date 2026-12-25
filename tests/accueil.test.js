import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("le titre de l'accueil se lit correctement sans le style (moteurs de recherche, lecteurs)", () => {
  const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html);
  assert.ok(h1, "un titre h1 dans index.html");
  const texte = h1[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  assert.equal(texte, "Ton permis. Une équipe. Un dossier en ligne.");
});

test("la police du titre géant est hébergée sur le site et chargée en priorité", () => {
  assert.match(html, /<link rel="preload" href="\/fonts\/barlow-condensed-900\.woff2" as="font" type="font\/woff2" crossorigin/);
  const tete = readFileSync(new URL("../src/partials/head.html", import.meta.url), "utf8");
  assert.doesNotMatch(tete, /Barlow/, "plus de Barlow Condensed demandé à Google Fonts");
  for (const graisse of [700, 900]) {
    const fichier = readFileSync(new URL(`../public/fonts/barlow-condensed-${graisse}.woff2`, import.meta.url));
    assert.equal(fichier.subarray(0, 4).toString("latin1"), "wOF2", `barlow-condensed-${graisse}.woff2 est un fichier de police`);
  }
});
