// Taille des titres géants des pages intérieures.
// Le style (src/css/main.css, .titre-geant) calcule la taille de chaque titre pour que sa ligne
// la plus longue remplisse la largeur de la page. Il lui faut deux nombres par titre :
//   --l : la largeur de la ligne la plus longue, en « em » (1 em = la hauteur du caractère)
//   --n : le nombre de lignes
// Ils sont calculés ici, à la construction du site, à partir de la largeur de chaque lettre
// de la police (chasses-barlow-900.json, produit par outils/mesurer-police.cjs).
// Une ligne de titre (<span class="titre-geant__ligne">) ne contient que du texte.
import { readFileSync } from "node:fs";

const TABLE = JSON.parse(readFileSync(new URL("./chasses-barlow-900.json", import.meta.url), "utf8"));

/** Interlettrage du titre, en em (le même que dans le style : letter-spacing: -0.012em). */
const INTERLETTRAGE = -0.012;

const ENTITES = { "&amp;": "&", "&nbsp;": "\u00a0", "&#39;": "'", "&apos;": "'", "&quot;": '"', "&lt;": "<", "&gt;": ">" };
const enTexte = (html) => html.replace(/<[^>]+>/g, "").replace(/&(?:amp|nbsp|#39|apos|quot|lt|gt);/g, (e) => ENTITES[e]);

/** Largeur, en em, d'un texte affiché en capitales dans la police des titres. */
export function largeurLigne(texte, table = TABLE) {
  let largeur = 0;
  for (const caractere of texte.toLocaleUpperCase("fr")) {
    largeur += (table.chasses[caractere] ?? table.defaut) + INTERLETTRAGE;
  }
  return largeur;
}

/** Ajoute à chaque <h1 class="titre-geant"> les variables --l et --n dont son style a besoin. */
export function habillerTitres(html, table = TABLE) {
  return html.replace(/<h1\b([^>]*\bclass="[^"]*\btitre-geant\b[^"]*"[^>]*)>([\s\S]*?)<\/h1>/g, (_, attributs, contenu) => {
    const lignes = [...contenu.matchAll(/<span\b[^>]*\bclass="[^"]*\btitre-geant__ligne\b[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => m[1]);
    const textes = (lignes.length ? lignes : [contenu]).map((l) => enTexte(l).trim());
    const largeur = Math.max(...textes.map((t) => largeurLigne(t, table)));
    const propres = attributs.replace(/\s*style="--l:[^"]*"/, "");
    return `<h1${propres} style="--l:${largeur.toFixed(2)};--n:${textes.length}">${contenu}</h1>`;
  });
}
