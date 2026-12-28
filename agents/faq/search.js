// Recherche par mots-clés dans la base de connaissances (sans IA).
// Module sans dépendance Node : utilisé par le serveur ET directement dans le navigateur
// quand le site est hébergé sans fonction serveur (GitHub Pages).

// --- Mode sans IA : recherche par mots-clés dans la base -------------------

const STOP = new Set("le la les un une des de du d l a au aux et ou en pour par sur dans est sont je j tu il on nous vous ce cet cette ces mon ma mes mes votre vos que qui quoi quel quelle quels quelles comment combien quand est-ce ai peut peux puis faut faire avec sans pas ne y".split(" "));

const norm = (s) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9€ ]+/g, " ");

const tokens = (s) => norm(s).split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
const stem = (w) => w.replace(/(ements|ement|ations|ation|ages|age|es|s|x)$/, "");

/** Découpe la base en sections « titre + contenu ». */
export function sections(md) {
  const out = [];
  let current = null;
  let section = ""; // titre de la section de niveau 2 en cours
  for (const line of md.split("\n")) {
    const h = line.match(/^(#{2,3})\s+(.*)/);
    if (h) {
      if (current) out.push(current);
      const titre = h[2].replace(/^\d+\.\s*/, "");
      if (h[1].length === 2) section = titre;
      // Une rubrique « ### » garde le titre de sa section : « Bureau » sous « Horaires ».
      current = { titre, parent: h[1].length === 3 ? section : "", lignes: [] };
    } else if (current && line.trim() && !line.startsWith(">")) current.lignes.push(line);
  }
  if (current) out.push(current);
  return out;
}

// Une ligne « - **Question ?** réponse » : une question fréquente et sa réponse courte.
const QUESTION_REPONSE = /^-\s+\*\*(.+?\?)\*\*\s*(.+)$/;
const TELEPHONE = "04 74 62 38 62";
// Le rappel du téléphone en fin de réponse, sauf si la réponse le donne déjà.
const avecRappel = (texte) => (texte.includes(TELEPHONE) ? texte : `${texte}\n\nPour toute précision : ${TELEPHONE}.`);

// Le mot interrogatif d'une question (où, quand, combien…) : « Où est l'agence de Belleville ? » n'est pas
// « Y a-t-il une agence à Belleville ? », bien que leurs autres mots soient les mêmes.
const INTERROGATIFS = { "où": "où", quand: "quand", combien: "combien", comment: "comment", pourquoi: "pourquoi", qui: "qui", quel: "quel", quelle: "quel", quels: "quel", quelles: "quel" };
const interrogatifs = (s) => {
  const mots = s.toLowerCase().split(/[^a-zàâçéèêëîïôöûùüÿœ]+/).filter(Boolean);
  if (mots[0] === "ou") mots[0] = "où"; // « ou commence la lecon » : écrit sans accent, en début de question
  return [...new Set(mots.map((w) => INTERROGATIFS[w]).filter(Boolean))].sort().join(" ");
};
const memesMots = (a, b) => { const x = [...new Set(a)], y = [...new Set(b)]; return x.length === y.length && x.every((w) => y.includes(w)); };
const questionsReponses = (lignes) => lignes.map((l) => QUESTION_REPONSE.exec(l)).filter(Boolean).map(([, demande, reponse]) => ({ demande, reponse }));
// Une rubrique faite d'une liste de questions-réponses (les « questions fréquentes »)
const estUneListe = (s) => { const n = questionsReponses(s.lignes).length; return n >= 3 && n === s.lignes.length; };

/** Réponse de secours : la section la plus pertinente, sans IA. */
export function fallbackAnswer(question, md) {
  const q = tokens(question);
  const toutes = sections(md);
  // 1. La question posée EST l'une des questions fréquentes de la base (mêmes mots utiles, même mot interrogatif) :
  //    sa réponse courte suffit, sans recopier la question. Une question seulement ressemblante passe son chemin.
  if (q.length) {
    const sosie = toutes.flatMap((s) => questionsReponses(s.lignes)).find((x) => memesMots(q, tokens(x.demande)) && interrogatifs(question) === interrogatifs(x.demande));
    if (sosie) return avecRappel(sosie.reponse);
  }
  // 2. Sinon, la rubrique la plus proche. Une liste de questions fréquentes ne concourt que si l'une de ses
  //    QUESTIONS partage un mot avec celle du visiteur : un mot croisé au hasard dans ses réponses ne suffit pas.
  const noteDesLignes = (s) => questionsReponses(s.lignes).map((x) => {
    const mots = tokens(x.demande), suite = tokens(x.reponse);
    return { ...x, dansLaQuestion: q.filter((w) => mots.includes(w)).length, note: q.reduce((n, w) => n + (mots.includes(w) ? 3 : 0) + (suite.includes(w) ? 1 : 0), 0) };
  }).sort((a, b) => b.note - a.note);
  let best = null, bestScore = 0;
  for (const s of toutes) {
    if (!s.lignes.length) continue; // un titre seul n'est pas une réponse
    if (estUneListe(s) && !noteDesLignes(s).some((x) => x.dansLaQuestion > 0)) continue;
    const titre = tokens(`${s.parent} ${s.titre}`);
    const corps = tokens(s.lignes.join(" "));
    let score = 0;
    for (const w of q) {
      if (titre.includes(w)) score += 3;
      score += corps.filter((c) => c === w).length;
    }
    if (score > bestScore) { bestScore = score; best = s; }
  }
  if (!best || bestScore < 2) {
    // Avant de renoncer : une question fréquente dont l'intitulé partage un mot avec la question posée
    const voisines = toutes.filter(estUneListe).flatMap(noteDesLignes).filter((x) => x.dansLaQuestion > 0).sort((x, y) => y.note - x.note);
    if (voisines.length) return avecRappel(`${voisines[0].demande}\n${voisines[0].reponse}`);
    return "Je n'ai pas trouvé la réponse dans nos informations. Le plus simple est d'appeler l'agence au 04 74 62 38 62 (mardi à samedi) ou d'écrire à autoecole.autonome@gmail.com.";
  }
  // La rubrique gagnante est une liste de questions-réponses : on ne récite pas toute la liste, on rend la
  // question la plus proche de celle posée (deux en cas d'égalité), avec son intitulé puisqu'il diffère.
  if (estUneListe(best)) {
    const notees = noteDesLignes(best).filter((x) => x.dansLaQuestion > 0);
    const gardees = notees.filter((x, i) => i === 0 || (i === 1 && x.note === notees[0].note));
    return avecRappel(gardees.map((x) => `${x.demande}\n${x.reponse}`).join("\n\n"));
  }
  const sep = (l) => /^\|[-\s|:]+\|$/.test(l);
  const body = best.lignes
    .filter((l, i, all) => !sep(l) && !sep(all[i + 1] || ""))
    .map((l) => l.replace(/\*\*/g, "").replace(/^\|\s*|\s*\|$/g, "").replace(/\s*\|\s*/g, " : "))
    .slice(0, 14)
    .join("\n");
  return avecRappel(`${best.titre}\n${body}`);
}
