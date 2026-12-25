import { test } from "node:test";
import assert from "node:assert/strict";
import { etapeHero } from "../src/js/hero.js";

test("trois étapes égales sur la progression du défilement", () => {
  assert.deepEqual([0, 0.33, 0.34, 0.66, 0.67, 1].map((p) => etapeHero(p)), [0, 0, 1, 1, 2, 2]);
});

test("hors bornes ou invalide : on reste sur une étape existante", () => {
  assert.deepEqual([-0.2, 1.7, NaN, undefined].map((p) => etapeHero(p)), [0, 2, 0, 0]);
});

test("nombre d'étapes quelconque", () => {
  assert.equal(etapeHero(0.9, 1), 0);
  assert.equal(etapeHero(0.5, 4), 2);
});
