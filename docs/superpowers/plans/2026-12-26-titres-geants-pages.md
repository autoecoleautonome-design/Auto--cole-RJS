# Titres géants sur les pages intérieures — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Donner aux dix pages intérieures (permis & tarifs, code, financements, inscription, planning, label, avis, contact, informations légales, 404) le même titre géant que l'accueil : lettres condensées en capitales, dernière ligne rouge qui se remplit comme un liquide.

**Architecture:** Du CSS pur à l'affichage. La taille de chaque titre est une formule CSS qui a besoin de deux nombres par titre (largeur de sa ligne la plus longue, nombre de lignes) : ils sont calculés à la construction du site par une fonction testée (`src/build/titres.js`) à partir d'une table de largeurs de lettres mesurée une fois sur la police (`src/build/chasses-barlow-900.json`). Aucun JavaScript dans la page.

**Tech Stack:** Vite 8 (plugin `partials()` de `vite.config.js`), CSS, tests `node --test`, contrôle navigateur Playwright (`outils/`).

**Spec:** pas de document séparé. Le gérant a répondu « Étendre aux pages » à la question « Voulez-vous le même style de titre géant sur les autres pages du site ? » ; la section « Design » ci-dessous fait foi. Référence visuelle : le haut de l'accueil (`index.html`, bloc `.hero` de `src/css/main.css`).

## Design

- **Ce que le gérant a demandé :** le même style de titre géant sur les autres pages.
- **Mes choix (à lui signaler) :**
  - Les titres gardent leurs mots, à la lettre près ; ils sont seulement découpés en 2 ou 3 lignes. La dernière ligne est rouge.
  - Pas de voiture ni d'image sur ces pages : elle reste la signature de l'accueil, et devant des titres-phrases elle cacherait des mots. La structure laisse la place d'en ajouter une plus tard.
  - Pas de panneau rond : le menu porte déjà le bouton rouge « Pré-inscription » sur chaque page.
  - Tout est aligné à gauche, sur le logo du menu, comme l'accueil (aujourd'hui : centré).
  - Le sous-titre passe du rouge au blanc cassé : le rouge est réservé à la dernière ligne du titre.
- **Composition d'un en-tête :** fil d'Ariane (petit, gris) → titre géant → sous-titre (blanc cassé, gras) → texte d'introduction (gris) → pastilles ou boutons existants.
- **Taille du titre :** la plus grande qui respecte trois limites — la ligne la plus longue tient dans la largeur du contenu ; le bloc ne dépasse pas 40 % de la hauteur de l'écran ; 300 px au plus. En dessous d'une taille plancher (`clamp(2.75rem, 13.5vw, 5rem)`), on ne réduit plus : les lignes se replient (téléphones).
- **Mouvement :** au chargement, le rouge monte une fois dans la dernière ligne (même vague que l'accueil). Rien si l'utilisateur a demandé moins d'animations.

### Découpage des titres (mots inchangés)

| Page | Lignes (la dernière en rouge) |
|---|---|
| `formations.html` | Permis / &amp; tarifs |
| `code.html` | 130 séries. 24 h/24. / Et un prof le mercredi. |
| `financement.html` | Huit façons / de ne pas payer / d'un coup. |
| `inscription.html` | S'inscrire, / pas à pas. |
| `planning.html` | Cette semaine / à l'agence |
| `qualite.html` | Ce qu'on nous demande / de prouver. / Et ce qu'on prouve. |
| `avis.html` | 89 avis. / Zéro retouche. |
| `contact.html` | Une question&nbsp;? / On répond. |
| `mentions-legales.html` | Les textes qu'on / lit rarement. |
| `404.html` | Demi- / tour (sans espace entre les deux lignes) |

## Global Constraints

- Textes en français ; aucun mot de titre, de sous-titre ou d'introduction n'est modifié.
- Couleur de marque `--rouge` (#e30613), jamais d'orange ; fond noir `--noir`.
- Police `--font-geant` (Barlow Condensed 900, `public/fonts/`), préchargée sur toutes les pages.
- Aucun défilement horizontal de 320 px à 3 440 px de large ; aucun titre coupé.
- L'accueil ne change pas : `node outils/verifier-accueil.cjs` reste vert.
- L'en-tête n'a besoin d'aucun JavaScript.
- `npm test` vert avant chaque commit ; le dépôt est public (aucune donnée privée).

## Review Focus

1. Titre modifié plus tard avec un caractère absent de la table (« Œ », emoji) : la construction ne plante pas, la largeur moyenne est utilisée — test `largeurLigne` « caractère inconnu » (tâche 1).
2. Police non chargée (réseau lent) : la police de secours est plus large ; les lignes se replient, rien ne déborde — série « police absente » du contrôle (tâche 2).
3. Écran de 320 px et zoom à 400 % (320 × 200) : pas de défilement horizontal, titre ≥ 32 px — contrôle (tâche 2).
4. Navigateur sans `min()`/`max()`/`clamp()` : une taille simple en `vw` est déclarée avant la formule — contrôle « ancien navigateur » (tâche 2).
5. Mot très long sur petit écran : `overflow-wrap: anywhere` — contrôle avec un titre injecté de 22 lettres (tâche 2).

---

### Task 1: Largeur des titres calculée à la construction

**Files:**
- Create: `outils/mesurer-police.cjs` (mesure la police → `src/build/chasses-barlow-900.json`), `src/build/chasses-barlow-900.json` (données générées), `src/build/titres.js`
- Modify: `vite.config.js` (appel dans `partials()`)
- Test: `tests/titres.test.js`

**Interfaces:**
- Produces:
  - `largeurLigne(texte: string, table = TABLE): number` — largeur en em du texte mis en capitales (`toLocaleUpperCase("fr")`), somme des largeurs de `table.chasses`, `table.defaut` pour un caractère inconnu, moins `0.012` par caractère (interlettrage du titre).
  - `habillerTitres(html: string, table = TABLE): string` — pour chaque `<h1 class="titre-geant…">`, ajoute `style="--l:<largeur de la ligne la plus longue, 2 décimales>;--n:<nombre de lignes>"`. Une ligne = un `<span class="titre-geant__ligne…">`. Entités `&amp;`, `&nbsp;`, `&#39;` décodées avant mesure. Les autres `h1` ne changent pas. Idempotent. Pose aussi `--air` (espace à ajouter au-dessus, en em) sur les lignes, hors la première, quand un accent, une cédille ou une virgule toucherait la ligne voisine ; et arrête la construction si une ligne contient une balise ou une entité inconnue (ajouts décidés en tâche 2 puis à la relecture finale, voir le journal).

- [ ] **Step 1: Écrire les tests** (`tests/titres.test.js`)

```js
const table = { defaut: 0.5, chasses: { A: 0.5, B: 0.6, " ": 0.2, "\u00a0": 0.2, "&": 0.7 } };
// largeurLigne
assert.equal(largeurLigne("ab a", table).toFixed(3), "1.752");          // 0.5+0.6+0.2+0.5 − 4×0.012
assert.equal(largeurLigne("AB", table), largeurLigne("ab", table));      // capitales
assert.equal(largeurLigne("a☺", table).toFixed(3), "0.976");            // inconnu → defaut
assert.equal(largeurLigne("", table), 0);
// habillerTitres
const h = '<h1 class="titre-geant"><span class="titre-geant__ligne">ab</span> <span class="titre-geant__ligne titre-geant__ligne--rouge">a&amp;b&nbsp;a</span></h1>';
assert.match(habillerTitres(h, table), /<h1 class="titre-geant" style="--l:2\.44;--n:2">/); // a&b a = 0.5+0.7+0.6+0.2+0.5 − 5×0.012
assert.equal(habillerTitres(habillerTitres(h, table), table), habillerTitres(h, table));   // idempotent
assert.equal(habillerTitres("<h1>Titre</h1>", table), "<h1>Titre</h1>");
// table réelle : tous les caractères des dix titres y figurent
```

- [ ] **Step 2: Les voir échouer** — Run: `node --test tests/titres.test.js` — Expected: FAIL (module absent).
- [ ] **Step 3: Écrire `src/build/titres.js`** (table lue avec `readFileSync(new URL("./chasses-barlow-900.json", import.meta.url))`, comme `src/build/avis.js`).
- [ ] **Step 4: Brancher** `out = habillerTitres(out)` dans le gestionnaire de `partials()` après les inclusions.
- [ ] **Step 5: Vérifier** — Run: `node --test tests/*.test.js` — Expected: tous verts.
- [ ] **Step 6: Commit** — `Titres géants : largeur calculée à la construction du site`.

### Task 2: En-têtes des dix pages

**Files:**
- Create: `outils/verifier-pages.cjs`
- Modify: `src/css/main.css` (bloc « En-tête des pages intérieures »), `src/partials/head.html` (préchargement de la police), `index.html` (retrait du préchargement devenu commun), les dix pages, `tests/accueil.test.js` (le préchargement est cherché dans `head.html`)
- Test: `tests/titres.test.js` (titres des pages), `outils/verifier-pages.cjs`

**Interfaces:**
- Consumes: `habillerTitres` (tâche 1) → variables CSS `--l`, `--n` sur `h1.titre-geant`.
- Produces: balisage

```html
<section class="page-hero">
  <div class="container">
    <p class="breadcrumb">…</p>
    <h1 class="titre-geant"><span class="titre-geant__ligne">…</span> <span class="titre-geant__ligne titre-geant__ligne--rouge">…</span></h1>
    <p class="page-hero__sous-titre">…</p>
    <p class="lead">…</p>
  </div>
</section>
```

- [ ] **Step 1: Test des titres** dans `tests/titres.test.js` : pour chaque page du tableau « Découpage », un seul `h1.titre-geant`, ses lignes dans l'ordre, la dernière avec `titre-geant__ligne--rouge`, et son texte (balises retirées, espaces normalisés) égal au titre d'origine (« Permis & tarifs », « 130 séries. 24 h/24. Et un prof le mercredi. », « Huit façons de ne pas payer d'un coup. », « S'inscrire, pas à pas. », « Cette semaine à l'agence », « Ce qu'on nous demande de prouver. Et ce qu'on prouve. », « 89 avis. Zéro retouche. », « Une question ? On répond. », « Les textes qu'on lit rarement. », « Demi-tour »). Plus : tous leurs caractères sont dans la table réelle. Run → FAIL.
- [ ] **Step 2: Écrire `outils/verifier-pages.cjs`** — `node outils/verifier-pages.cjs [adresse] [séries]`. Pour chaque page et chaque taille (1920×1080, 1440×900, 1366×651, 1280×800, 1280×720, 1024×768, 820×1180, 600×960, 390×844, 360×640, 320×568, 740×360, 3440×1300) :
  - A. pas de défilement horizontal ; titre en `Barlow Condensed`, capitales, taille ≥ 44 px ; chaque ligne dans l'écran ; à partir de 1 024 px de large en écran couché, chaque ligne tient sur une seule ligne et le bloc du titre fait au plus 42 % de la hauteur d'écran ; la ligne la plus longue occupe au moins 88 % de la largeur du contenu, sauf si la taille est plafonnée par la hauteur ou par 300 px ; fil d'Ariane, titre, sous-titre et introduction alignés à gauche sur le logo (± 2 px) ; dernière ligne rouge (`rgb(227, 6, 19)` au centre d'une lettre, animations terminées).
  - B. police bloquée : pas de défilement horizontal, lignes dans l'écran.
  - C. ancien navigateur (`min(`, `max(`, `clamp(` neutralisés dans le CSS servi) : titre ≥ 32 px, pas de défilement horizontal.
  - D. zoom 400 % (320 × 200) : idem.
  - E. mot de 22 lettres injecté dans le titre à 320 px : pas de défilement horizontal.
  - F. animations réduites : aucune animation sur le titre.
  Run sur le site actuel → FAIL (pas de `.titre-geant`).
- [ ] **Step 3: Balisage des dix pages** (tableau « Découpage ») ; retirer `style="justify-content: center"` des `.hero__cta` d'en-tête (`inscription.html`, `avis.html`).
- [ ] **Step 4: CSS** — remplacer les règles `.page-hero`, `.panneau`, `.breadcrumb` par le nouveau bloc ; valeurs imposées :
  - `.titre-geant` : `font-family: var(--font-geant); font-weight: 900; line-height: 0.92; letter-spacing: -0.012em; text-transform: uppercase; text-wrap: balance; overflow-wrap: anywhere;`
  - taille : `font-size: 13vw;` puis `font-size: max(clamp(2.75rem, 13.5vw, 5rem), min(var(--titre-w) * 0.97 / var(--l, 8), 40vh / var(--n, 2), 300px));` (sous `@supports (font-size: clamp(1px, 2vw, 3px))`) avec `--titre-w: min(100vw - 2 * var(--gutter) - 18px, var(--maxw))`
  - `.titre-geant__ligne { display: block; }` ; dernière ligne : même remplissage liquide que `.hero__accent` (vague SVG rouge sur fond blanc cassé, `background-clip: text`), animation propre `titre-monte` qui part de sous le bloc quelle que soit sa hauteur.
  - en-tête aligné à gauche ; `.page-hero__sous-titre` en `#f5f5f7`.
- [ ] **Step 5: Préchargement** de `barlow-condensed-900.woff2` déplacé de `index.html` vers `src/partials/head.html` ; adapter `tests/accueil.test.js`.
- [ ] **Step 6: Vérifier** — `node --test tests/*.test.js` verts ; `npm run build` ; `node outils/verifier-pages.cjs` → 0 échec ; `node outils/verifier-accueil.cjs` → 0 échec ; captures des dix pages (ordinateur et téléphone) regardées une par une.
- [ ] **Step 7: Commit** — `Pages intérieures : titres géants, dernière ligne en rouge liquide`.

### Task 3: Documentation, vérification finale, publication

**Files:**
- Modify: `README.md`, `CLAUDE.md`

- [ ] **Step 1:** README (« Le site », « Développement ») et CLAUDE.md (structure, commandes) : titres géants des pages, `src/build/titres.js`, `outils/verifier-pages.cjs`, `outils/mesurer-police.cjs`.
- [ ] **Step 2:** `node --test tests/*.test.js`, `BASE_PATH=/Auto--cole-RJS/ npm run build`, les deux contrôles navigateur, liens internes.
- [ ] **Step 3:** Commit — `Documentation : titres géants des pages intérieures`.
- [ ] **Step 4:** Relecture finale par un relecteur neuf, passe de corrections, puis publication et contrôle du site en ligne.
