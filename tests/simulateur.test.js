import { test } from "node:test";
import assert from "node:assert/strict";
import { FORFAITS, recommander } from "../src/js/simulateur.js";

// Les 24 combinaisons du « parcours en 4 questions », relevées sur le site officiel
// (autoecoleautonome.com, décembre 2026) : âge | boîte | code obtenu | accompagnateur.
const RECO = "Notre recommandation";
const SOUS_CONDITION = "Conduite accompagnée, sous condition";
const CLASSIQUE = "Permis B classique";
const attendus = [
  ["15-16", "manuelle", "non", "oui", RECO, "aac", null],
  ["15-16", "manuelle", "non", "non", SOUS_CONDITION, "aac", "sans-accompagnateur"],
  ["15-16", "manuelle", "oui", "oui", RECO, "aac", "aac-code"],
  ["15-16", "manuelle", "oui", "non", SOUS_CONDITION, "aac", "sans-accompagnateur"],
  ["15-16", "auto", "non", "oui", RECO, "aac-auto", null],
  ["15-16", "auto", "non", "non", SOUS_CONDITION, "aac-auto", "sans-accompagnateur"],
  ["15-16", "auto", "oui", "oui", RECO, "aac-auto", "aac-code"],
  ["15-16", "auto", "oui", "non", SOUS_CONDITION, "aac-auto", "sans-accompagnateur"],
  ["17", "manuelle", "non", "oui", RECO, "aac", null],
  ["17", "manuelle", "non", "non", CLASSIQUE, "b", null],
  ["17", "manuelle", "oui", "oui", RECO, "aac", "aac-code"],
  ["17", "manuelle", "oui", "non", CLASSIQUE, "b-sans-code", null],
  ["17", "auto", "non", "oui", RECO, "aac-auto", null],
  ["17", "auto", "non", "non", CLASSIQUE, "auto", null],
  ["17", "auto", "oui", "oui", RECO, "aac-auto", "aac-code"],
  ["17", "auto", "oui", "non", CLASSIQUE, "auto-sans-code", null],
  ["18+", "manuelle", "non", "oui", CLASSIQUE, "b", "supervisee"],
  ["18+", "manuelle", "non", "non", CLASSIQUE, "b", null],
  ["18+", "manuelle", "oui", "oui", CLASSIQUE, "b-sans-code", "supervisee"],
  ["18+", "manuelle", "oui", "non", CLASSIQUE, "b-sans-code", null],
  ["18+", "auto", "non", "oui", CLASSIQUE, "auto", "supervisee"],
  ["18+", "auto", "non", "non", CLASSIQUE, "auto", null],
  ["18+", "auto", "oui", "oui", CLASSIQUE, "auto-sans-code", "supervisee"],
  ["18+", "auto", "oui", "non", CLASSIQUE, "auto-sans-code", null],
];

for (const [age, boite, code, accomp, titre, forfait, note] of attendus) {
  test(`parcours ${age} / ${boite} / code ${code} / accompagnateur ${accomp}`, () => {
    const r = recommander({ age, boite, code, accomp });
    assert.equal(r.titre, titre);
    assert.equal(r.forfait.id, forfait);
    assert.equal(r.noteId, note);
  });
}

test("les textes suivent ceux du site officiel", () => {
  assert.match(recommander({ age: "17", boite: "manuelle", code: "non", accomp: "oui" }).texte, /3 000 km.*74 %/);
  assert.match(recommander({ age: "17", boite: "manuelle", code: "non", accomp: "non" }).texte, /dès 17 ans/);
  assert.match(recommander({ age: "18+", boite: "auto", code: "non", accomp: "non" }).texte, /fin de la formation/);
  assert.match(recommander({ age: "15-16", boite: "auto", code: "non", accomp: "non" }).note, /permis B classique à 17 ans/);
  assert.match(recommander({ age: "18+", boite: "manuelle", code: "non", accomp: "oui" }).note, /conduite supervisée/);
});

test("chaque échéancier tombe juste sur le prix du forfait", () => {
  for (const f of Object.values(FORFAITS)) {
    const total = f.echeancier.reduce((s, e) => s + e.montant * (e.fois || 1), 0);
    assert.equal(total, f.prix, f.id);
  }
});

test("les six forfaits et leurs prix TTC", () => {
  const prix = Object.fromEntries(Object.values(FORFAITS).map((f) => [f.id, f.prix]));
  assert.deepEqual(prix, { b: 1350, "b-sans-code": 1200, auto: 1070, "auto-sans-code": 900, aac: 1600, "aac-auto": 1300 });
});
