import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/css/main.css", import.meta.url), "utf8");

test("le flou d'arrière-plan (verre dépoli) s'écrit sans préfixe : la construction ajoute elle-même la ligne -webkit-", () => {
  // Écrites à la main l'une après l'autre, les deux lignes font perdre la ligne standard à la construction :
  // le menu du haut et la fenêtre du Copilote n'étaient alors plus floutés dans Chrome, Edge et Firefox.
  assert.doesNotMatch(css, /-webkit-backdrop-filter/, "retirer la ligne -webkit-backdrop-filter et garder backdrop-filter");
  for (const selecteur of [".site-header", ".copilote__panel"]) {
    const regle = new RegExp(`\\${selecteur} \\{[^}]*\\}`).exec(css)?.[0] ?? "";
    assert.match(regle, /backdrop-filter:[^;]*blur\(/, `${selecteur} garde son flou d'arrière-plan`);
  }
});
