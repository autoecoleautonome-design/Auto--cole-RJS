// Titres géants des pages intérieures : ce qui se calcule à la construction du site.
//
// Le style (src/css/main.css, .titre-geant) règle la taille de chaque titre pour que sa ligne la
// plus longue remplisse la largeur de la page, et écarte les lignes quand un accent, une cédille
// ou une virgule dépasserait sur la ligne voisine. Il lui faut, pour chaque titre :
//   --l   sur le titre : la largeur de sa ligne la plus longue, en « em » (1 em = le corps du caractère)
//   --n   sur le titre : son nombre de lignes
//   --air sur une ligne : l'espace à ajouter au-dessus d'elle, en em
// Ces nombres sont calculés ici d'après les mesures de la police (chasses-barlow-900.json, produit
// par outils/mesurer-police.cjs).
//
// Une ligne de titre (<span class="titre-geant__ligne">) ne contient que du texte. Ce que le calcul
// ne sait pas mesurer (balise dans une ligne, entité inconnue) arrête la construction avec un
// message : mieux vaut cela qu'un titre publié à la mauvaise taille.
import { readFileSync } from "node:fs";

const TABLE = JSON.parse(readFileSync(new URL("./chasses-barlow-900.json", import.meta.url), "utf8"));

/** Interlettrage et interligne du titre, en em : les mêmes que dans le style (un test le vérifie). */
export const INTERLETTRAGE = -0.012;
export const INTERLIGNE = 0.92;
/** Écart voulu entre ce qui dépasse d'une ligne (accent, cédille, virgule) et les lettres de la ligne voisine. */
const MARGE = 0.13;
/** Écart minimal quand un accent peut se trouver juste sous une cédille ou une virgule. */
const MARGE_DOUBLE = 0.07;

const ENTITES = {
  amp: "&", nbsp: "\u00a0", quot: '"', apos: "'", lt: "<", gt: ">",
  rsquo: "’", lsquo: "‘", laquo: "«", raquo: "»", hellip: "…", ndash: "–", mdash: "—", euro: "€", deg: "°", middot: "·",
  eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", agrave: "à", acirc: "â", ccedil: "ç", icirc: "î", iuml: "ï",
  ocirc: "ô", ugrave: "ù", ucirc: "û", uuml: "ü", oelig: "œ",
  Eacute: "É", Egrave: "È", Ecirc: "Ê", Agrave: "À", Acirc: "Â", Ccedil: "Ç", Icirc: "Î", Ocirc: "Ô", Ugrave: "Ù", Ucirc: "Û", OElig: "Œ",
};

/** Le texte d'une ligne tel qu'il s'affiche : entités remplacées par leur caractère. */
function enTexte(html) {
  if (html.includes("<")) {
    throw new Error(`Titre géant : une ligne ne doit contenir que du texte, sans balise (« ${html.trim()} »).`);
  }
  return html.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (entite, nom) => {
    if (nom[0] === "#") return String.fromCodePoint(/^#x/i.test(nom) ? parseInt(nom.slice(2), 16) : Number(nom.slice(1)));
    if (!(nom in ENTITES)) {
      throw new Error(`Titre géant : l'entité « ${entite} » est inconnue du calcul de taille. Écrire le caractère directement dans la page, ou l'ajouter à src/build/titres.js.`);
    }
    return ENTITES[nom];
  });
}

/** Largeur, en em, d'un texte affiché en capitales dans la police des titres. */
export function largeurLigne(texte, table = TABLE) {
  let largeur = 0;
  for (const caractere of texte.toLocaleUpperCase("fr")) {
    largeur += (table.chasses[caractere] ?? table.defaut) + INTERLETTRAGE;
  }
  return largeur;
}

/** De combien le texte dépasse, au plus : au-dessus des capitales (« monte ») ou sous la ligne d'écriture (« descend »). */
const depasse = (texte, sens, table) => Math.max(0, ...[...texte.toLocaleUpperCase("fr")].map((c) => table[sens]?.[c] ?? 0));

/** Espace à ajouter, en em, entre une ligne et celle du dessus pour que rien ne se touche. */
function airEntre(dessus, ligne, table) {
  const libre = INTERLIGNE - (table.capitale ?? 0.7); // entre le pied des lettres du dessus et le haut des capitales
  const bas = depasse(dessus, "descend", table);
  const haut = depasse(ligne, "monte", table);
  const besoin = Math.max(bas ? bas + MARGE : 0, haut ? haut + MARGE : 0, bas && haut ? bas + haut + MARGE_DOUBLE : 0);
  return Math.max(0, besoin - libre);
}

/** Réécrit l'attribut style d'une balise : retire nos variables, ajoute les nouvelles, garde le reste. */
function avecStyle(attributs, variables, declarations) {
  let reste = "";
  const sans = attributs.replace(/\s*style="([^"]*)"/, (_, contenu) => {
    reste = contenu.split(";").map((d) => d.trim()).filter((d) => d && !variables.some((v) => d.startsWith(`${v}:`))).join(";");
    return "";
  });
  const tout = [reste, declarations].filter(Boolean).join(";");
  return tout ? `${sans} style="${tout}"` : sans;
}

const TITRE = /<h1\b([^>]*\bclass="[^"]*\btitre-geant\b[^"]*"[^>]*)>([\s\S]*?)<\/h1>/g;
const LIGNE = /<span\b([^>]*\bclass="[^"]*\btitre-geant__ligne\b[^"]*"[^>]*)>([\s\S]*?)<\/span>/g;

/** Prépare chaque <h1 class="titre-geant"> pour son style : --l et --n sur le titre, --air sur ses lignes. */
export function habillerTitres(html, table = TABLE) {
  return html.replace(TITRE, (_, attributs, contenu) => {
    const lignes = [...contenu.matchAll(LIGNE)].map((m) => enTexte(m[2]).trim());
    if (lignes.length && contenu.replace(LIGNE, "").trim()) {
      throw new Error(`Titre géant : du texte ou une balise se trouve en dehors des lignes du titre (« ${contenu.replace(LIGNE, "").trim()} »).`);
    }
    const textes = lignes.length ? lignes : [enTexte(contenu).trim()];
    const largeur = Math.max(...textes.map((t) => largeurLigne(t, table)));
    let rang = 0;
    const aere = contenu.replace(LIGNE, (span, attributsLigne, texte) => {
      const air = rang > 0 ? airEntre(textes[rang - 1], textes[rang], table) : 0;
      rang++;
      return `<span${avecStyle(attributsLigne, ["--air"], air >= 0.015 ? `--air:${air.toFixed(2)}em` : "")}>${texte}</span>`;
    });
    return `<h1${avecStyle(attributs, ["--l", "--n"], `--l:${largeur.toFixed(2)};--n:${textes.length}`)}>${aere}</h1>`;
  });
}
