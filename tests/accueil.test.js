// Le haut de la page d'accueil : la photo de la BMW de l'école au crépuscule, « À vous le volant. »
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const racine = new URL("../", import.meta.url);
const html = readFileSync(new URL("index.html", racine), "utf8");
const hero = /<section class="hero"[\s\S]*?<\/section>/.exec(html)?.[0] ?? "";
const texte = (h) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, "\u00a0").replace(/&amp;/g, "&").replace(/[ \t\r\n]+/g, " ").trim();

test("le haut de l'accueil est une section à part entière", () => {
  assert.ok(hero.length > 200, 'une <section class="hero"> dans index.html');
});

test("le titre de l'accueil se lit « À vous le volant. », en deux lignes, la seconde en rouge", () => {
  const titres = [...html.matchAll(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/g)];
  assert.equal(titres.length, 1, "un seul titre h1 dans la page");
  assert.ok(hero.includes(titres[0][0]), "le titre est dans le haut de page");
  assert.match(titres[0][1], /class="titre-geant"/);
  assert.equal(texte(titres[0][2]), "À vous le volant.");
  const lignes = [...titres[0][2].matchAll(/<span class="(titre-geant__ligne[^"]*)">([^<]*)<\/span>/g)];
  assert.deepEqual(lignes.map((l) => l[2]), ["À vous le", "volant."]);
  assert.deepEqual(lignes.map((l) => l[1].includes("titre-geant__ligne--rouge")), [false, true]);
});

test("la photo est celle fournie par l'auto-école, non retouchée, et chargée en priorité", () => {
  const fichier = readFileSync(new URL("public/images/site/hero-bmw.webp", racine));
  assert.equal(fichier.length, 169454);
  assert.equal(createHash("sha256").update(fichier).digest("hex"), "a006b635ff3b076d8a064895b9e19384e607c0f09f9ac57673f3865cf9d74847");
  const img = /<img class="hero__photo"[^>]*>/.exec(hero)?.[0] ?? "";
  assert.match(img, /src="\/images\/site\/hero-bmw\.webp"/);
  assert.match(img, /width="1586" height="992"/, "dimensions réservées : la page ne saute pas à l'arrivée de la photo");
  assert.match(img, /alt="[^"]*BMW Série 1[^"]*"/, "texte alternatif décrivant la photo");
  assert.match(img, /fetchpriority="high"/);
  assert.doesNotMatch(img, /loading="lazy"/);
  // décodée avec le reste de la page : décodée à part (async), elle arrivait parfois près d'une seconde après le texte
  assert.match(img, /decoding="sync"/, "la photo s'affiche en même temps que le texte, pas après");
});

test("les textes de la maquette sont dans la page, en HTML", () => {
  const t = texte(hero);
  for (const attendu of [
    "Permis B",
    "Auto-école Autonome",
    "Du premier démarrage au créneau en ville, progressez à votre rythme.",
    "Formation",
    "Véhicule",
    "BMW Série 1",
    "Boîte de vitesses",
    "Manuelle",
    "Contact",
    "04 74 62 38 62",
  ]) {
    assert.ok(t.includes(attendu), `« ${attendu} »`);
  }
});

test("la bande d'informations est une liste de quatre couples libellé / valeur", () => {
  const fiche = /<dl class="hero__fiche">([\s\S]*?)<\/dl>/.exec(hero)?.[1] ?? "";
  const couples = [...fiche.matchAll(/<dt>([^<]*)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)].map((m) => [m[1], texte(m[2])]);
  assert.deepEqual(couples, [
    ["Formation", "Permis B"],
    ["Véhicule", "BMW Série 1"],
    ["Boîte de vitesses", "Manuelle"],
    ["Contact", "04 74 62 38 62"],
  ]);
});

test("les liens du haut de page mènent aux vraies pages du site", () => {
  const liens = [...hero.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map((m) => m[1]);
  assert.ok(liens.includes("tel:+33474623862"), "le téléphone est cliquable");
  assert.ok(liens.includes("/formations.html#permis-b"), "« Permis B » mène à la formation");
  assert.ok(liens.includes("https://autoecoleautonome.com/pre-inscription.html"), "pré-inscription");
  assert.ok(liens.includes("#mon-parcours"), "le parcours en 4 questions, plus bas dans la page");
  // Les ancres visées existent bien
  assert.match(readFileSync(new URL("formations.html", racine), "utf8"), /id="permis-b"/);
  assert.match(html, /id="mon-parcours"/);
  assert.ok(!liens.some((l) => l.includes("autoecoleautonome.fr")), "pas de lien vers l'ancien site");
});

test("l'en-tête du site n'est pas dupliqué dans le haut de page, et la maquette n'apporte pas son habillage", () => {
  for (const interdit of ["<header", "<nav", "<dialog", "logo", "data-tone", "Ambiance", "Nous appeler"]) {
    assert.ok(!hero.includes(interdit), `le haut de page ne doit pas contenir « ${interdit} »`);
  }
});

test("le rouge de la marque, jamais l'orange de la maquette", () => {
  const css = readFileSync(new URL("src/css/main.css", racine), "utf8").toLowerCase();
  for (const orange of ["#ff5a1f", "#f15a24", "orange"]) assert.ok(!css.includes(orange), `pas de « ${orange} » dans le style`);
  assert.ok(!hero.toLowerCase().includes("orange"));
});

test("l'ancien haut de page (trois phrases au défilement, voiture 3D) a été retiré avec son code", () => {
  for (const reste of ["data-hero", "hero__canvas", "hero__phrase", "hero__panneau", "hero__jalons", "hero-voiture.webp"]) {
    assert.ok(!html.includes(reste), `index.html ne doit plus contenir « ${reste} »`);
  }
  for (const fichier of ["src/js/hero.js", "src/js/hero3d.js", "src/js/car.js", "public/images/site/hero-voiture.webp", "outils/affiche-voiture.cjs"]) {
    assert.ok(!existsSync(new URL(fichier, racine)), `${fichier} supprimé`);
  }
  assert.doesNotMatch(readFileSync(new URL("src/js/main.js", racine), "utf8"), /hero/i, "main.js ne branche plus de script pour le haut de page");
});

test("la police du titre géant est hébergée sur le site et chargée en priorité sur toutes les pages", () => {
  const tete = readFileSync(new URL("src/partials/head.html", racine), "utf8");
  assert.match(tete, /<link rel="preload" href="\/fonts\/barlow-condensed-900\.woff2" as="font" type="font\/woff2" crossorigin/);
  assert.doesNotMatch(tete, /googleapis[^"]*Barlow/, "plus de Barlow Condensed demandé à Google Fonts");
  for (const graisse of [700, 900]) {
    const fichier = readFileSync(new URL(`public/fonts/barlow-condensed-${graisse}.woff2`, racine));
    assert.equal(fichier.subarray(0, 4).toString("latin1"), "wOF2", `barlow-condensed-${graisse}.woff2 est un fichier de police`);
  }
});

test("la description de partage reprend le nouveau titre", () => {
  assert.match(html, /<meta property="og:description" content="À vous le volant\./);
});

test("ce que la bande annonce (véhicule, boîte, téléphone) est aussi dans la base de connaissances du Copilote", () => {
  const base = readFileSync(new URL("content/connaissances.md", racine), "utf8");
  const lignesVehicule = base.split("\n").filter((l) => l.includes("BMW Série 1"));
  assert.ok(lignesVehicule.length >= 1, "la base de connaissances cite la BMW Série 1");
  for (const ligne of lignesVehicule) {
    assert.match(ligne, /boîte manuelle/i, "… en précisant qu'elle est à boîte manuelle");
    // L'école a toute une flotte (photo sur l'accueil) : la BMW n'est pas présentée comme sa seule voiture
    assert.match(ligne, /plusieurs voitures/i, "… et que l'école a plusieurs voitures");
  }
  assert.ok(base.includes("04 74 62 38 62"), "le téléphone de la bande est celui de la base");
});
