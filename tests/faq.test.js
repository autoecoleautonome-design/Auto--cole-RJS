import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackAnswer, sections } from "../agents/faq/knowledge.js";
import { handleChat, validateMessages } from "../agents/faq/handler.js";

test("la base de connaissances est découpée en sections", () => {
  const titres = sections().map((s) => s.titre);
  assert.ok(titres.some((t) => /Horaires/.test(t)));
  assert.ok(titres.some((t) => /Financements/.test(t)));
  assert.ok(titres.some((t) => /tarifs/.test(t)));
});

test("réponse de secours pertinente sans IA", () => {
  assert.match(fallbackAnswer("Quels documents pour l'inscription ?"), /e-photo/);
  assert.match(fallbackAnswer("Puis-je payer avec mon CPF ?"), /Qualiopi/);
  assert.match(fallbackAnswer("xyzzy plugh"), /04 74 62 38 62/);
});

test("réponses de secours sur les questions fréquentes (jamais une rubrique vide)", () => {
  const cas = [
    ["Quels sont les horaires ?", /Mardi/],
    ["Quels sont les tarifs ?", /1 350 €/],
    ["Combien coûte le permis ?", /1 350 €/],
    ["Comment annuler une leçon ?", /règlement intérieur/],
    ["Mon argent est-il protégé si l'auto-école ferme ?", /CAMCA/],
    ["Y a-t-il une agence à Belleville ?", /Belleville/],
    ["Qui sont les moniteurs ?", /Mohamed/],
  ];
  for (const [question, attendu] of cas) {
    const r = fallbackAnswer(question);
    assert.match(r, attendu, question);
    assert.ok(r.replace("Pour toute précision : 04 74 62 38 62.", "").trim().length > 40, `réponse vide pour « ${question} » (${r.split("\n")[0]})`);
  }
});

test("à une question de la liste des questions fréquentes, la réponse de secours rend cette question, pas toute la liste", () => {
  const r = fallbackAnswer("Sur quelle voiture apprend-on ?");
  assert.match(r, /BMW Série 1/, "la réponse parle de la voiture");
  assert.match(r, /plusieurs voitures/);
  assert.ok(r.length < 450, `réponse trop longue pour une question simple (${r.length} caractères)`);
  assert.doesNotMatch(r, /Combien coûte le permis|Belleville|CAMCA/, "les autres questions de la liste ne sont pas récitées");
  assert.match(r, /04 74 62 38 62/, "le téléphone reste proposé");
  // Une question posée autrement : au plus deux réponses de la liste, jamais les douze
  const r2 = fallbackAnswer("Avez-vous une boîte automatique ?");
  assert.match(r2, /automatique/);
  assert.ok(r2.length < 900, `réponse trop longue (${r2.length} caractères)`);
  assert.doesNotMatch(r2, /Belleville|CAMCA|ObjectifCode/);
});

test("une question fréquente posée telle quelle reçoit sa réponse courte", () => {
  const cas = [
    ["Comment s'inscrire ?", /Pré-inscription en ligne/],
    ["Où commence la leçon ?", /parking privé/],
    ["Combien d'heures faut-il ?", /20 h/],
    ["À partir de quel âge ?", /15 ans/],
    ["Y a-t-il une agence à Belleville ?", /seconde agence/],
  ];
  for (const [question, attendu] of cas) {
    const r = fallbackAnswer(question);
    assert.doesNotMatch(r, /Je n'ai pas trouvé/, question);
    assert.match(r, attendu, question);
    assert.ok(r.length < 420, `réponse trop longue pour « ${question} » (${r.length} caractères)`);
  }
});

test("la réponse courte d'une question fréquente ne sert pas à une AUTRE question qui lui ressemble", () => {
  // Même tournure, autre sujet : c'est la rubrique concernée qui doit répondre
  assert.match(fallbackAnswer("Le permis peut-il être payé en plusieurs fois ?"), /échelonnés/);
  assert.doesNotMatch(fallbackAnswer("Le permis peut-il être payé en espèces ?"), /^(Le permis peut-il être payé avec le CPF|Oui \(sauf la conduite accompagnée)/);
  assert.doesNotMatch(fallbackAnswer("Où réserver l'examen de conduite ?"), /^(Où réserver l'examen du code|Sur SGS ObjectifCode)/);
  assert.match(fallbackAnswer("Où est l'agence de Belleville ?"), /Rosselli/, "les lieux de rendez-vous à Belleville");
  assert.doesNotMatch(fallbackAnswer("Quelles sont vos heures ?"), /Minimum légal 20 h/);
  assert.doesNotMatch(fallbackAnswer("Quand commence la leçon ?"), /^(Où commence la leçon|Sur le parking privé)/);
  assert.doesNotMatch(fallbackAnswer("Combien coûte le permis moto ?"), /^(Combien coûte le permis \?|Permis B manuelle code \+ conduite)/);
});

test("une question sur l'heure d'ouverture reçoit les horaires, pas des questions fréquentes sans rapport", () => {
  const r = fallbackAnswer("A quelle heure ouvre le bureau ?");
  assert.match(r, /Mardi/);
  assert.doesNotMatch(r, /Quelle formule choisir/);
});

test("la réponse courte ne répète ni la question ni le téléphone", () => {
  const r = fallbackAnswer("Sur quelle voiture apprend-on ?");
  assert.doesNotMatch(r, /^Sur quelle voiture/, "la question vient d'être posée : inutile de la recopier");
  assert.equal(r.match(/04 74 62 38 62/g).length, 1, "le téléphone une seule fois");
  // sans accent ni majuscule, comme on écrit sur un téléphone
  assert.match(fallbackAnswer("ou commence la lecon"), /parking privé/);
  assert.match(fallbackAnswer("a partir de quel age"), /15 ans/);
});

test("avant de répondre « je n'ai pas trouvé », une question fréquente voisine est proposée, avec son intitulé", () => {
  const r = fallbackAnswer("Où s'inscrire ?");
  assert.match(r, /^Comment s'inscrire \?\n/, "l'intitulé montre à quelle question on répond");
  assert.match(r, /Pré-inscription en ligne/);
  assert.match(fallbackAnswer("Quelle voiture ?"), /BMW Série 1/);
  assert.match(fallbackAnswer("xyzzy plugh"), /Je n'ai pas trouvé/, "rien de voisin : on le dit");
});

test("une rubrique de niveau 3 hérite du titre de sa section", () => {
  const md = "## Horaires\n\n### Bureau\n- Mardi 10h\n\n## Autre\n- texte";
  const s = sections(md);
  assert.equal(s.find((x) => x.titre === "Bureau").parent, "Horaires");
});

test("validation des messages", () => {
  assert.ok(validateMessages({}));
  assert.ok(validateMessages({ messages: [{ role: "assistant", content: "x" }] }));
  assert.ok(validateMessages({ messages: [{ role: "user", content: "x".repeat(2000) }] }));
  assert.equal(validateMessages({ messages: [{ role: "user", content: "Bonjour" }] }), null);
});

test("handleChat renvoie un flux SSE (mode sans clé)", async () => {
  const saved = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  const res = await handleChat(new Request("http://x/api/chat", { method: "POST", body: JSON.stringify({ messages: [{ role: "user", content: "horaires du bureau" }] }) }));
  if (saved) process.env.ANTHROPIC_API_KEY = saved;
  assert.equal(res.headers.get("content-type"), "text/event-stream; charset=utf-8");
  const text = await res.text();
  assert.match(text, /"type":"delta"/);
  assert.match(text, /"type":"done"/);
  const bad = await handleChat(new Request("http://x/api/chat", { method: "GET" }));
  assert.equal(bad.status, 405);
});

test("CORS : seule une origine autorisée reçoit les en-têtes", async () => {
  process.env.ALLOWED_ORIGINS = "https://autoecoleautonome-design.github.io";
  const ok = await handleChat(new Request("http://x/api/chat", { method: "OPTIONS", headers: { origin: "https://autoecoleautonome-design.github.io" } }));
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://autoecoleautonome-design.github.io");
  const ko = await handleChat(new Request("http://x/api/chat", { method: "OPTIONS", headers: { origin: "https://pirate.example" } }));
  assert.equal(ko.headers.get("access-control-allow-origin"), null);
  delete process.env.ALLOWED_ORIGINS;
});
