# Accueil « titre géant » et panneau liquide — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refaire le haut de l'accueil dans l'esprit des deux vidéos fournies par le gérant (titre géant, sujet détouré devant les lettres, une seule couleur vive) et donner un bord liquide au panneau rouge de l'outil « Mon parcours en 4 questions ».

**Architecture:** La section `.story` devient `.hero` : une scène collante, trois phrases empilées, l'étape active choisie par une fonction pure à partir du défilement et affichée en CSS via `data-etape`. La voiture 3D est rendue sur fond transparent dans une « boîte sujet » placée en CSS, avec une affiche pré-rendue de la même vue en dessous (affichage immédiat, repli sans WebGL). Le bord liquide est une surface à ressorts (module pur, testé) qui écrit un `clip-path: polygon()` sur la zone rouge.

**Tech Stack:** Vite multi-pages, JavaScript natif (modules ES), Three.js 0.187, `node:test`, CSS.

**Spec:** pas de document séparé : le gérant a choisi de lancer sans phase de questions. La spécification est la section « Design » ci-dessous, tirée de ses deux vidéos de référence (`@smartduke_technologies` : trois pages d'accueil « deux couleurs de base + une couleur vive » ; `@meldroo.hq` : « Liquid sign-in »).

## Design

**Sujet :** auto-école de Villefranche-sur-Saône. Public : 15-25 ans et leurs parents, surtout sur téléphone. Rôle de la page : faire comprendre l'offre et mener à la pré-inscription.

**Couleurs** (jetons existants de `src/css/main.css`) : noir `#000` (scène), blanc cassé `#f5f5f7` (titre), rouge `#e30613` (seule couleur vive : voiture, mot clé, panneau), rouge vif `#ff2d3a` (petits textes rouges sur noir), gris clair `#a1a1a6` (texte secondaire).

**Typographie :** titre géant en **Barlow Condensed 900**, capitales (famille dessinée d'après les panneaux et plaques de la route). Le reste inchangé : Inter Tight pour les titres de section, Inter pour le texte.

**Mise en page (ordinateur) :** tout est aligné à gauche ; le titre géant sur deux lignes en bas à gauche ; la voiture à droite, devant la fin de la deuxième ligne ; une phrase d'introduction en haut à gauche ; le bouton principal en forme de panneau routier rond (disque blanc cerclé de rouge) en haut à droite ; un fait chiffré discret sous le titre.

```
┌──────────────────────────────────────────────────────────────┐
│ logo        Permis & tarifs  Code  …   04 74…  [Pré-inscr.]  │
│ Auto-école labellisée à Villefranche-sur-Saône      ╭─────╮  │
│ Une heure d'évaluation avant tout devis. …          │Pré- │  │
│                                                     │inscr│  │
│ TON                         ___________________     ╰─────╯  │
│ PERMIS.██████         _____/  voiture 3D       \___          │
│ ██████████████▓▓▓▓▓▓(o)───────────────────────(o)──          │
│ 1 350 € le permis B…  Voir les tarifs · 4 questions     ▬▬▬  │
└──────────────────────────────────────────────────────────────┘
```

**Téléphone :** même ordre, titre sur deux lignes en pleine largeur, voiture dessous qui mord sur le bas des lettres et déborde à droite, panneau rond à droite du mot « TON ».

**Principes :**
1. Une seule chose forte : la phrase géante traversée par la voiture. Tout le reste est petit et calme.
2. Le rouge est la seule couleur ; il arrive comme un liquide (il monte dans le mot clé au chargement et à chaque changement de phrase).
3. Les détails viennent de la route : bouton en panneau rond, caractères de signalisation.
4. Le mouvement répond à la personne : défiler fait tourner la voiture et change la phrase ; répondre à une question fait onduler le panneau rouge.

**Écarts assumés par rapport aux habitudes à éviter :** le mot coloré dans le titre et le fond noir à accent rouge sont demandés par les références et par la marque. En revanche : pas de sur-titre en capitales espacées, pas de numéros 01/02/03, pas de flèche ajoutée aux liens, pas de carte arrondie pour le fait chiffré.

**Textes (tous issus de `content/connaissances.md`) :**

| Étape | Titre | Phrase | Fait |
|---|---|---|---|
| 0 | Ton / permis. | Une heure d'évaluation avant tout devis. Vous repartez avec un parcours écrit et chiffré. | **1 350 €** le permis B, code et conduite. Lien « Voir les tarifs » → `/formations.html` |
| 1 | Une / équipe. | Sept enseignants, une seule fiche de suivi, cochée par l'enseignant du jour, quel qu'il soit. | **4,9/5** sur Google, 190 avis. Lien « Lire les avis » → `/avis.html` |
| 2 | Un dossier / en ligne. | Pré-inscription gratuite et sans engagement : la liste des pièces se fait toute seule. | **48 h** ouvrées : le délai de réponse de Soraya. Lien « Me pré-inscrire » → pré-inscription officielle |

Introduction fixe : « Auto-école labellisée à Villefranche-sur-Saône ». Panneau rond : « Pré-inscription » + « gratuite » → `https://autoecoleautonome.com/pre-inscription.html`. Lien fixe : « Mon parcours en 4 questions » → `#mon-parcours`.

## Global Constraints

- Langue : français, sans jargon dans les textes visibles ; aucun fait qui ne soit pas dans `content/connaissances.md`.
- Seule couleur vive : `--rouge` `#e30613` (et `--rouge-vif` `#ff2d3a` pour les petits textes sur noir). Jamais d'orange ni d'autre accent.
- Doit fonctionner sans JavaScript (étape 0 statique, pas de section de 300 vh), sans WebGL (affiche visible), et avec « réduire les animations » (états finaux, aucune animation).
- Téléphone d'abord : largeurs 360 à 430 px sans défilement horizontal ; paysage court (740 × 360) lisible.
- Liens internes en `/…` dans le HTML (le plugin `baseLinks` ajoute le chemin de base) ; en JS, `import.meta.env.BASE_URL`.
- `npm test` passe avant chaque commit ; `BASE_PATH=/Auto--cole-RJS/ npm run build` passe avant la publication.
- Messages de commit terminés par les deux lignes d'attribution de la session.

## Review Focus

1. Téléphone en paysage ou fenêtre très basse (740 × 360) : titre, voiture et panneau ne doivent pas se recouvrir au point d'être illisibles → tailles en `min(vw, svh)` ; capture à 740 × 360 (tâche 6).
2. Retour sur l'onglet après une longue pause (`dt` de plusieurs secondes) : la surface liquide ne doit pas partir à l'infini → test `avancer(s, 5)` (tâche 4).
3. Réponses changées très vite (dix secousses de suite) : le bord reste dans ses limites → test de plafonnement (tâche 4).
4. Passage ordinateur ↔ téléphone (redimensionnement, rotation) : le bord liquide change de côté sans laisser un ancien découpage → recalcul sur `ResizeObserver` ; captures aux deux largeurs après redimensionnement (tâche 6).
5. WebGL indisponible : l'affiche de la voiture reste visible, aucune erreur en console → capture avec `getContext` neutralisé (tâche 6).

---

### Task 1: Étape active au défilement

**Files:**
- Create: `src/js/hero.js`
- Test: `tests/hero.test.js`

**Interfaces:**
- Produces: `etapeHero(p: number, n = 3): number` — étape active (0…n−1) pour une progression `p` ∈ [0, 1].

- [ ] **Step 1: Write the failing test** (`tests/hero.test.js`)

```js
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
```

- [ ] **Step 2:** `node --test tests/hero.test.js` → FAIL (module absent).
- [ ] **Step 3:** Implement `etapeHero` in `src/js/hero.js`.
- [ ] **Step 4:** `node --test tests/hero.test.js` → PASS (3 tests).

### Task 2: Nouveau haut de l'accueil (structure, style, branchement)

**Files:**
- Modify: `index.html` (section `.story` → `.hero`), `src/partials/head.html` (police), `src/css/main.css` (bloc « Récit au défilement » remplacé), `src/js/main.js` (bloc « Récit au défilement » remplacé par un appel), `src/js/hero.js`

**Interfaces:**
- Consumes: `etapeHero` (tâche 1).
- Produces: `initHero(root: HTMLElement, { reducedMotion: boolean }): void` dans `src/js/hero.js` ; attributs `data-hero`, `data-etape="0|1|2"` sur la section, `data-pour="0|1|2"` sur chaque élément propre à une étape ; éléments `.hero__sujet` > `img.hero__affiche` + `canvas.hero__canvas[data-hero3d]` ; classe `is-3d` ajoutée à `.hero__sujet` quand la 3D a rendu sa première image ; classe `js` sur `<html>`.

- [ ] **Step 1:** Police : ajouter `family=Barlow+Condensed:wght@700;900` au lien Google Fonts de `head.html` ; jeton `--font-geant: "Barlow Condensed", "Arial Narrow", Impact, sans-serif`.
- [ ] **Step 2:** HTML : section `.hero[data-hero][data-etape="0"]` > `.hero__scene` > `.hero__sujet[aria-hidden]` (affiche + canvas) puis `.container.hero__contenu` avec, dans l'ordre : `p.hero__intro`, `.hero__textes` (3 × `p[data-pour]`), `h1.hero__titre#hero-title[aria-label="Ton permis. Une équipe. Un dossier en ligne."]` (3 × `span.hero__phrase[data-pour][aria-hidden]`, chacune = un `span` + un `span.hero__accent` ; la 3ᵉ porte `hero__phrase--longue`), `a.hero__panneau`, `.hero__faits` (3 × `p.hero__fait[data-pour]`), `a.hero__lien-parcours`, `.hero__jalons[aria-hidden]` (3 × `span`). Textes : tableau « Textes » ci-dessus.
- [ ] **Step 3:** CSS : scène collante `100svh` (repli `100vh`) dans une section de `300vh` seulement sous `html.js` et hors « réduire les animations » ; ordre d'empilement titre (1) < sujet (2) < intro, textes, panneau, faits, jalons (3), sans contexte d'empilement sur `.hero__contenu` ; éléments `[data-pour]` superposés dans la même cellule, seul celui de l'étape active est visible (`opacity` + `visibility`) ; titre `font-size: min(18vw, 30svh)` à régler sur capture, phrase longue à 0,66 ; remplissage liquide du mot rouge par `background-clip: text` (tuile SVG de vague rouge au-dessus d'un fond blanc cassé, animée en `background-position-x/-y`, état final direct si animations réduites, couleur rouge simple si non pris en charge) ; arrivée de `.hero__sujet` (léger glissement vers la droite + fondu, une seule fois) ; panneau rond : disque blanc, anneau rouge de 10 px, texte noir, états survol et focus visibles.
- [ ] **Step 4:** JS : `initHero` calcule la progression de la section (même formule que l'ancien `onStory`), écrit `data-etape` avec `etapeHero`, transmet la progression à la 3D (`setProgress`), et charge `hero3d.js` seulement si WebGL est disponible ; `main.js` ajoute la classe `js` à `<html>` et appelle `initHero`. Supprimer l'ancien code et les anciens styles `.story*` et `.h1--long` (garder `.hero__cta`, `.hero__facts`, `.eyebrow-red`, utilisés ailleurs).
- [ ] **Step 5:** `npm test` → PASS ; captures 1280 × 800 et 390 × 844 de `/` aux trois étapes (défilement 0, 50 %, 100 % de la section) : titre lisible, pas de débordement horizontal.

### Task 3: Voiture 3D détourée et affiche

**Files:**
- Modify: `src/js/hero3d.js`, `src/js/hero.js`
- Create: `public/images/site/hero-voiture.webp`

**Interfaces:**
- Consumes: `canvas.hero__canvas` (tâche 2).
- Produces: `initHero3D(canvas, { reducedMotion }) → { setProgress(p) }` (signature inchangée).

- [ ] **Step 1:** `hero3d.js` : rendu transparent (`alpha: true`, pas de fond), suppression du plateau et du reflet, ombre de contact conservée ; cadrage calculé pour que la longueur de la voiture tienne dans la largeur du canvas à tout angle (`distance = 2.95 / tan(hfov / 2)`, champ vertical 22°, cible `y = 0.72`) ; rotation au défilement conservée (`-1.95 + p · 1.7π`), sans zoom ; léger suivi de la souris (± 0,09 rad, amorti), ignoré si animations réduites.
- [ ] **Step 2:** Générer l'affiche : capture Playwright du seul canvas, fond transparent, animations réduites, boîte de 800 × 400 px à l'échelle 2 → `hero-voiture.webp` (1600 × 800, alpha).
- [ ] **Step 3:** Captures : l'affiche et la 3D se superposent sans saut visible (comparer avant/après `is-3d`) ; la voiture ne masque pas plus que la fin du mot rouge.

### Task 4: Surface liquide (module pur)

**Files:**
- Create: `src/js/liquide.js`
- Test: `tests/liquide.test.js`

**Interfaces:**
- Produces:
  - `creerSurface(n = 24, { max = 46 } = {}) → { x: Float32Array, v: Float32Array, max: number }`
  - `impulsion(s, centre: number /* 0…1 */, force: number /* px/s */, largeur = 0.18): void`
  - `avancer(s, dt: number /* s */): void`
  - `auRepos(s, eps = 0.05): boolean`
  - `profil(s, t: number /* 0…1 */): number`
  - `bordPolygone({ cote: "gauche" | "haut", largeur, hauteur, base, repos: (t) => number, surface, points = 48 }): string`

- [ ] **Step 1: Write the failing tests** — huit tests : repos stable ; une impulsion déplace le nœud central dans le sens de la force ; retour au repos en moins de 6 s simulées ; extrémités toujours à 0 ; plafonnement à `max` après 50 impulsions de 1e6 ; `avancer(s, 5)` reste fini et plafonné ; `profil` vaut la valeur du nœud aux positions `i / (n − 1)` et 0 au repos ; `bordPolygone` au repos avec `repos = () => 0`, `base = 30`, `largeur = 400`, `hauteur = 600`, `points = 3` donne exactement `polygon(30px 0px, 30px 300px, 30px 600px, 400px 600px, 400px 0px)` pour `gauche` et `polygon(0px 30px, 200px 30px, 400px 30px, 400px 600px, 0px 600px)` pour `haut`.
- [ ] **Step 2:** `node --test tests/liquide.test.js` → FAIL.
- [ ] **Step 3:** Implement. Modèle (celui de la vidéo de référence, « damped spring surface, 120 Hz ») : pour chaque nœud intérieur, `force = −70·x + 210·(gauche + droite − 2x)`, `v += (force − 10.5·v)·dt`, `x += v·dt`, par pas fixes de 1/120 s, `dt` plafonné à 1/15 s, `x` borné à ± `max`, extrémités fixées à 0. `profil` : interpolation de Catmull-Rom. Coordonnées du polygone arrondies à 0,1 px.
- [ ] **Step 4:** `node --test tests/liquide.test.js` → PASS.

### Task 5: Carte « 4 questions » à bord liquide

**Files:**
- Modify: `index.html` (bloc `.simu`), `src/css/main.css` (bloc « Mon parcours en 4 questions »), `src/js/liquide.js`, `src/js/simulateur.js`, `src/js/main.js`

**Interfaces:**
- Consumes: tâche 4.
- Produces: `initBordLiquide(zone: HTMLElement, { reducedMotion }) → { secouer(centre = 0.5, force = 900): void }` ; `initSimulateur(root, base, { onChange }?)` appelle `onChange(event)` après chaque changement de réponse.

- [ ] **Step 1:** CSS : `.simu` devient une seule carte blanche arrondie (`overflow: hidden`) ; la zone rouge va jusqu'aux bords de la carte, sans arrondi propre ni position collante, et empiète de 34 px sur la colonne des questions ; variable `--bord: gauche` (ordinateur) ou `haut` (≤ 880 px) lue par le JS ; gouttes `.simu__gouttes > span` animées à la secousse.
- [ ] **Step 2:** `initBordLiquide` : lit `--bord` et la taille de la zone (`ResizeObserver`), forme de repos `12·sin(2π(0,1 + 0,9t)) + 5·sin(2π·2,2t + 1,3)` autour d'une base de 34 px, écrit `clip-path`, anime tant que la surface n'est pas au repos ; rien d'animé si animations réduites.
- [ ] **Step 3:** Branchement : à chaque réponse, secousse centrée sur la question modifiée (hauteur relative en mode `gauche`, abscisse de l'option en mode `haut`).
- [ ] **Step 4:** `npm test` → PASS (les 27 tests du simulateur inchangés) ; captures de la carte au repos et 120 ms après un clic, à 1280 et 390 px.

### Task 6: Documentation, vérifications, publication

**Files:**
- Modify: `README.md`, `CLAUDE.md`, `public/images/site/LISEZMOI.md`

- [ ] **Step 1:** Documentation : nouveau haut de page, `hero.js`, `liquide.js`, `hero-voiture.webp` (capture de la voiture 3D, à refaire si le modèle change), police du titre.
- [ ] **Step 2:** `npm test` puis `BASE_PATH=/Auto--cole-RJS/ npm run build` → PASS.
- [ ] **Step 3:** Sur la version construite : captures 1280 × 800, 390 × 844, 740 × 360 ; sans WebGL ; avec animations réduites ; sans JavaScript ; liens internes ; aucune erreur en console.
- [ ] **Step 4:** Commit, push sur `claude/sleepy-volta-pbfrhy`, attendre le déploiement GitHub Pages, contrôler le site en ligne.
