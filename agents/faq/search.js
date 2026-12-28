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
const SUITE = "\n\nPour toute précision : 04 74 62 38 62.";

/** Réponse de secours : la section la plus pertinente, sans IA. */
export function fallbackAnswer(question, md) {
  const q = tokens(question);
  // La question posée est (presque mot pour mot) l'une des questions fréquentes de la base : sa réponse courte suffit
  if (q.length) {
    const proches = sections(md).flatMap((s) => s.lignes.map((l) => QUESTION_REPONSE.exec(l)).filter(Boolean)).map(([, demande, reponse]) => {
      const mots = tokens(demande);
      return { demande, reponse, part: q.filter((w) => mots.includes(w)).length / Math.max(q.length, mots.length) };
    }).sort((a, b) => b.part - a.part);
    if (proches.length && proches[0].part >= 0.6) return `${proches[0].demande}\n${proches[0].reponse}${SUITE}`;
  }
  let best = null, bestScore = 0;
  for (const s of sections(md)) {
    if (!s.lignes.length) continue; // un titre seul n'est pas une réponse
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
    return "Je n'ai pas trouvé la réponse dans nos informations. Le plus simple est d'appeler l'agence au 04 74 62 38 62 (mardi à samedi) ou d'écrire à autoecole.autonome@gmail.com.";
  }
  // La rubrique gagnante est une liste de questions-réponses (« - **Question ?** réponse ») : on ne récite
  // pas toute la liste, on rend la question la plus proche de celle posée (deux en cas d'égalité).
  const paires = best.lignes.map((l) => QUESTION_REPONSE.exec(l)).filter(Boolean);
  if (paires.length >= 3 && paires.length === best.lignes.length) {
    const notees = paires.map(([, demande, reponse]) => {
      const mots = tokens(demande), suite = tokens(reponse);
      return { demande, reponse, note: q.reduce((n, w) => n + (mots.includes(w) ? 3 : 0) + (suite.includes(w) ? 1 : 0), 0) };
    }).sort((a, b) => b.note - a.note);
    if (notees[0].note > 0) {
      const gardees = notees.filter((x, i) => i === 0 || (i === 1 && x.note === notees[0].note));
      return `${gardees.map((x) => `${x.demande}\n${x.reponse}`).join("\n\n")}${SUITE}`;
    }
  }
  const sep = (l) => /^\|[-\s|:]+\|$/.test(l);
  const body = best.lignes
    .filter((l, i, all) => !sep(l) && !sep(all[i + 1] || ""))
    .map((l) => l.replace(/\*\*/g, "").replace(/^\|\s*|\s*\|$/g, "").replace(/\s*\|\s*/g, " : "))
    .slice(0, 14)
    .join("\n");
  return `${best.titre}\n${body}${SUITE}`;
}
