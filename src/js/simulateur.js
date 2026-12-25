// « Mon parcours en 4 questions » : âge, boîte, code, accompagnateur → le forfait conseillé
// et son calendrier de paiement. Logique et textes repris du site officiel
// (autoecoleautonome.com) ; les prix sont ceux de content/connaissances.md.

const PRE_INSCRIPTION = "https://autoecoleautonome.com/pre-inscription.html";

export const FORFAITS = {
  b: {
    id: "b", nom: "Permis B", formule: "Code + conduite", prix: 1350, detail: "20 leçons · 1 examen de conduite",
    echeancier: [{ montant: 300, quand: "à l'inscription" }, { montant: 525, quand: "au code" }, { montant: 525, quand: "toutes les 10 h" }],
  },
  "b-sans-code": {
    id: "b-sans-code", nom: "Permis B", formule: "Sans code", prix: 1200, detail: "20 leçons · 1 examen de conduite",
    echeancier: [{ montant: 600, quand: "à l'inscription, 10 h" }, { montant: 600, quand: "les 10 leçons suivantes" }],
  },
  auto: {
    id: "auto", nom: "Boîte auto", formule: "Code + conduite", prix: 1070, detail: "13 leçons · 1 examen",
    echeancier: [{ montant: 300, quand: "à l'inscription" }, { montant: 385, quand: "au code" }, { montant: 385, quand: "à la 1ʳᵉ heure" }],
  },
  "auto-sans-code": {
    id: "auto-sans-code", nom: "Boîte auto", formule: "Sans code", prix: 900, detail: "13 leçons · 1 examen",
    echeancier: [{ montant: 450, quand: "à l'inscription, 6 h" }, { montant: 450, quand: "les 7 leçons suivantes" }],
  },
  aac: {
    id: "aac", nom: "AAC manuelle", formule: "Code inclus · examen offert", prix: 1600, detail: "20 leçons · examen de conduite offert",
    echeancier: [
      { montant: 300, quand: "à l'inscription" }, { montant: 550, quand: "au code" }, { montant: 550, quand: "à la 10ᵉ heure" },
      { montant: 100, quand: "RDV 6 mois" }, { montant: 100, quand: "RDV 1 an" },
    ],
  },
  "aac-auto": {
    id: "aac-auto", nom: "AAC automatique", formule: "Code inclus", prix: 1300, detail: "13 leçons · 2 RDV pédagogiques",
    echeancier: [
      { montant: 300, quand: "à l'inscription" }, { montant: 400, quand: "au code, 7 h" }, { montant: 400, quand: "à la 7ᵉ heure" },
      { montant: 100, fois: 2, quand: "aux RDV pédagogiques" },
    ],
  },
};

const NOTES = {
  "aac-code": "Le forfait AAC inclut le code. Code déjà obtenu : nous consulter pour l'ajuster.",
  "sans-accompagnateur": "Sans accompagnateur : permis B classique à 17 ans. Parlons-en à l'évaluation, un proche peut souvent devenir accompagnateur.",
  supervisee: "Avec un accompagnateur : conduite supervisée possible après la formation, sans durée ni kilométrage imposés.",
};

/** @param {{age: "15-16"|"17"|"18+", boite: "manuelle"|"auto", code: "oui"|"non", accomp: "oui"|"non"}} r */
export function recommander({ age, boite, code, accomp }) {
  const auto = boite === "auto";
  let titre, forfait, texte, noteId = null;
  if (age !== "18+" && (accomp === "oui" || age === "15-16")) {
    forfait = FORFAITS[auto ? "aac-auto" : "aac"];
    if (accomp === "oui") {
      titre = "Notre recommandation";
      texte = "Un an et 3 000 km avec votre accompagnateur, deux RDV pédagogiques, probatoire réduit à 2 ans. 74 % de réussite du premier coup (national).";
      if (code === "oui") noteId = "aac-code";
    } else {
      titre = "Conduite accompagnée, sous condition";
      texte = "Avant 17 ans, seule la conduite accompagnée est possible, et elle exige un accompagnateur.";
      noteId = "sans-accompagnateur";
    }
  } else {
    titre = "Permis B classique";
    forfait = FORFAITS[(auto ? "auto" : "b") + (code === "oui" ? "-sans-code" : "")];
    texte = age === "17" ? "Inscription et examen pratique possibles dès 17 ans." : "Examen pratique dès la fin de la formation.";
    if (age === "18+" && accomp === "oui") noteId = "supervisee";
  }
  return { titre, forfait, texte, noteId, note: noteId ? NOTES[noteId] : null };
}

const euros = (n) => `${n.toLocaleString("fr-FR").replace(/ | /g, " ")} €`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function renderReco(r, base = "/") {
  const f = r.forfait;
  const etapes = f.echeancier
    .map((e) => `<li><strong>${euros(e.montant)}${e.fois ? ` ×${e.fois}` : ""}</strong>${esc(e.quand)}</li>`)
    .join("");
  return `<p class="simu__kicker">${esc(r.titre)}</p>
    <h3>${esc(f.nom)} <small>${esc(f.formule)}</small></h3>
    <p>${esc(r.texte)}</p>
    <div class="prix"><span class="prix__montant">${euros(f.prix)}</span><span class="prix__detail">TTC · ${esc(f.detail)}</span></div>
    <p class="simu__kicker">Ce que vous payez, et quand</p>
    <ul class="echeancier">${etapes}</ul>
    ${r.note ? `<p class="simu__note">${esc(r.note)}</p>` : ""}
    <div class="simu__cta">
      <a class="btn btn--white" href="${PRE_INSCRIPTION}">Me pré-inscrire avec ce parcours</a>
      <a class="btn btn--ghost" href="${base}financement.html">Les aides pour payer</a>
    </div>`;
}

/** `onChange(event)` est appelé après chaque changement de réponse (pour animer la carte). */
export function initSimulateur(root, base = "/", { onChange } = {}) {
  const form = root.querySelector("[data-simu-form]");
  const out = root.querySelector("[data-simu-reco]");
  const update = () => {
    const d = new FormData(form);
    out.innerHTML = renderReco(recommander({ age: d.get("age"), boite: d.get("boite"), code: d.get("code"), accomp: d.get("accomp") }), base);
  };
  form.addEventListener("change", (event) => {
    update();
    onChange?.(event);
  });
  update();
}
