import { test } from "node:test";
import assert from "node:assert/strict";
import { etapeHero, progressionHero } from "../src/js/hero.js";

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

test("progression dans une section trois fois plus haute que la fenêtre", () => {
  const p = (haut) => progressionHero(haut, 3000, 1000);
  assert.deepEqual([200, 0, -1000, -2000, -2500].map(p), [0, 0, 0.5, 1, 1]);
});

test("section pas plus haute que la fenêtre : pas de récit, on reste au début", () => {
  assert.equal(progressionHero(-300, 900, 900), 0);
  assert.equal(progressionHero(-50, 800, 900), 0);
});
