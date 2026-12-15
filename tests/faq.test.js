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
    const [titre, ...corps] = r.split("\n");
    assert.ok(corps.join("").replace("Pour toute précision : 04 74 62 38 62.", "").trim().length > 20, `rubrique vide pour « ${question} » (${titre})`);
  }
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
