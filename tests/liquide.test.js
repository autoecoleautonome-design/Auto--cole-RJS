import { test } from "node:test";
import assert from "node:assert/strict";
import { creerSurface, impulsion, avancer, auRepos, profil, bordPolygone, centreSecousse } from "../src/js/liquide.js";

const simuler = (s, secondes, pas = 1 / 60) => {
  for (let t = 0; t < secondes; t += pas) avancer(s, pas);
};

test("une surface neuve est au repos et y reste", () => {
  const s = creerSurface(24);
  assert.equal(s.x.length, 24);
  assert.ok(auRepos(s));
  simuler(s, 1);
  assert.ok(s.x.every((x) => x === 0));
});

test("une impulsion pousse la surface dans le sens de la force", () => {
  const s = creerSurface(24);
  impulsion(s, 0.5, 900);
  assert.equal(auRepos(s), false);
  simuler(s, 0.1);
  assert.ok(s.x[12] > 5, `déplacement au centre : ${s.x[12]}`);

  const inverse = creerSurface(24);
  impulsion(inverse, 0.5, -900);
  simuler(inverse, 0.1);
  assert.ok(inverse.x[12] < -5, `déplacement au centre : ${inverse.x[12]}`);
});

test("l'impulsion est localisée autour de son centre", () => {
  const s = creerSurface(24);
  impulsion(s, 0.2, 900);
  simuler(s, 0.05);
  assert.ok(Math.abs(s.x[5]) > Math.abs(s.x[18]) * 5, `près : ${s.x[5]}, loin : ${s.x[18]}`);
});

test("la surface revient au repos en moins de 6 secondes", () => {
  const s = creerSurface(24);
  impulsion(s, 0.5, 900);
  simuler(s, 6);
  assert.ok(auRepos(s));
});

test("les extrémités restent fixées", () => {
  const s = creerSurface(24);
  impulsion(s, 0.02, 5000);
  impulsion(s, 0.98, 5000);
  for (let i = 0; i < 120; i++) {
    avancer(s, 1 / 60);
    assert.equal(s.x[0], 0);
    assert.equal(s.x[23], 0);
  }
});

test("le déplacement est plafonné, même après des secousses répétées", () => {
  const s = creerSurface(24, { max: 46 });
  for (let i = 0; i < 50; i++) {
    impulsion(s, 0.5, 1e6);
    avancer(s, 1 / 60);
  }
  assert.equal(s.x.length, 24);
  assert.ok(Math.max(...s.x.map(Math.abs)) > 40, "la secousse a bien déplacé la surface");
  assert.ok(s.x.every((x) => Math.abs(x) <= 46));
  assert.ok(s.v.every(Number.isFinite));
});

test("un très long intervalle (onglet resté en arrière-plan) ne fait pas diverger", () => {
  const s = creerSurface(24);
  impulsion(s, 0.5, 900);
  avancer(s, 5);
  assert.ok(Math.abs(s.x[12]) > 1, "la surface a bougé");
  assert.ok(s.x.every((x) => Number.isFinite(x) && Math.abs(x) <= s.max));
});

test("profil : la valeur des nœuds aux nœuds, une courbe entre deux, 0 au repos", () => {
  const s = creerSurface(5);
  assert.equal(profil(s, 0.37), 0);
  s.x.set([0, 4, 10, 4, 0]);
  assert.equal(profil(s, 0.5), 10);
  assert.equal(profil(s, 0.25), 4);
  const entre = profil(s, 0.375);
  assert.ok(entre > 4 && entre < 10.5, `entre deux nœuds : ${entre}`);
  assert.equal(profil(s, -1), 0);
  assert.equal(profil(s, 2), 0);
});

test("bordPolygone : le bord gauche, puis les deux coins de droite", () => {
  const surface = creerSurface(8);
  assert.equal(
    bordPolygone({ cote: "gauche", largeur: 400, hauteur: 600, base: 30, repos: () => 0, surface, points: 3 }),
    "polygon(30px 0px, 30px 300px, 30px 600px, 400px 600px, 400px 0px)",
  );
});

test("bordPolygone : le bord haut, puis les deux coins du bas", () => {
  const surface = creerSurface(8);
  assert.equal(
    bordPolygone({ cote: "haut", largeur: 400, hauteur: 600, base: 30, repos: () => 0, surface, points: 3 }),
    "polygon(0px 30px, 200px 30px, 400px 30px, 400px 600px, 0px 600px)",
  );
});

test("bordPolygone : forme de repos et déplacement s'additionnent, arrondis à 0,1 px", () => {
  const surface = creerSurface(3);
  surface.x.set([0, 7.26, 0]);
  assert.equal(
    bordPolygone({ cote: "gauche", largeur: 100, hauteur: 100, base: 20, repos: (t) => 10 * t, surface, points: 3 }),
    "polygon(20px 0px, 32.3px 50px, 30px 100px, 100px 100px, 100px 0px)",
  );
});

test("centreSecousse : à la hauteur de la question modifiée quand le bord est à gauche", () => {
  const zone = { left: 600, top: 100, width: 500, height: 400 };
  assert.equal(centreSecousse("gauche", zone, { left: 40, top: 280, width: 300, height: 40 }), 0.5);
});

test("centreSecousse : à l'aplomb de l'option touchée quand le bord est en haut", () => {
  const zone = { left: 0, top: 900, width: 300, height: 500 };
  assert.equal(centreSecousse("haut", zone, { left: 60, top: 700, width: 60, height: 40 }), 0.3);
});

test("centreSecousse : reste dans le bord, même si la question est plus haut ou plus bas que la zone", () => {
  const zone = { left: 600, top: 500, width: 500, height: 400 };
  assert.equal(centreSecousse("gauche", zone, { left: 40, top: 100, width: 300, height: 40 }), 0.08);
  assert.equal(centreSecousse("gauche", zone, { left: 40, top: 2000, width: 300, height: 40 }), 0.92);
});

test("un intervalle négatif (horloges décalées) ne fait pas reculer la simulation", () => {
  const s = creerSurface(24);
  impulsion(s, 0.5, 900);
  const avant = Array.from(s.x);
  avancer(s, -0.05);
  assert.deepEqual(Array.from(s.x), avant);
});

test("une impulsion sans position valide est ignorée (zone de taille nulle)", () => {
  const s = creerSurface(24);
  impulsion(s, NaN, 900);
  impulsion(s, 0.5, NaN);
  assert.ok(auRepos(s));
  simuler(s, 0.2);
  assert.ok(s.x.every((x) => x === 0));
});
