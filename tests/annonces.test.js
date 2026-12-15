import { test } from "node:test";
import assert from "node:assert/strict";
import { planningAJour } from "../src/js/annonces.js";

const semaine = { semaine: { debut: "2026-11-09", fin: "2026-11-15" } };

test("le planning reste affiché jusqu'au dimanche de sa semaine", () => {
  assert.equal(planningAJour(semaine, new Date(2026, 10, 9, 8)), true);
  assert.equal(planningAJour(semaine, new Date(2026, 10, 15, 23, 30)), true);
});

test("un planning d'une semaine passée n'est plus affiché", () => {
  assert.equal(planningAJour(semaine, new Date(2026, 10, 16, 0, 5)), false);
  assert.equal(planningAJour(semaine, new Date(2026, 11, 15, 12)), false);
});

test("sans dates, on affiche ce qui est publié", () => {
  assert.equal(planningAJour({}, new Date(2026, 11, 15)), true);
  assert.equal(planningAJour(null, new Date(2026, 11, 15)), true);
});
