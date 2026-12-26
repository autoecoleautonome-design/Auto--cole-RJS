# Accueil : la BMW au crépuscule, « À vous le volant. » — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer le haut de l'accueil par le visuel 2D fourni par le gérant : la photo de la BMW Série 1 de l'école au crépuscule à droite, le titre « À vous le volant. » à gauche, une bande d'informations en bas.

**Architecture:** Une section statique, sans JavaScript : la photo fournie (`public/images/site/hero-bmw.webp`) en fond, le texte en HTML par-dessus. Le titre réutilise le composant « titre géant » des pages intérieures (dernière ligne rouge, taille calculée à la construction). L'ancien haut de page (trois phrases au défilement, voiture 3D dessinée par le code) est retiré avec son code.

**Tech Stack:** HTML, CSS, tests `node --test`, contrôle navigateur Playwright (`outils/verifier-accueil.cjs`, réécrit).

**Spec:** la notice du gérant, `POUR-CLAUDE.md` (dossier Drive « BMW Série 1 · Visuels 2D », message « fait avec ce modèle plutôt »), recopiée ici :

> Intègre ce visuel 2D dans l'accueil du site de l'auto-école Autonome. Reprends le cadrage de la démo, avec la voiture à droite et le titre « À vous le volant. » à gauche. Sur mobile, place la voiture sous le texte en conservant les deux pare-chocs, les roues et le marquage complet. Le bleu nuit et l'orange constituent le thème par défaut. Les variantes graphite et ivoire sont facultatives. Conserve les textes, les liens et les boutons en HTML. Adapte les styles à l'existant et raccorde la navigation aux vraies pages du site. Évite de dupliquer l'en-tête du site. Présente un aperçu sur mobile et ordinateur avant publication.

La maquette de référence (`index.html`, `style.css` du dossier) n'est pas copiée dans le site : seuls la photo et les textes le sont.

## Design

- **Cadrage.** Ordinateur : texte dans une colonne à gauche, voiture à droite, bande d'informations en bas ; tout tient dans le premier écran. La bande s'arrête avant le bouton « Une question ? » du Copilote (fixé en bas à droite de l'écran), pour que le téléphone ne soit jamais caché. La photo n'est jamais agrandie au point de couper la voiture : sa largeur est limitée par la hauteur disponible et par la place de la colonne de texte ; à sa gauche, un dégradé reprend les couleurs de son bord pour que la jonction ne se voie pas. Téléphone et écran debout : le texte, puis la voiture entière (les deux pare-chocs, les roues, le marquage), puis la bande.
- **Textes repris de la maquette** (en HTML) : repère « Permis B · Auto-école Autonome », titre « À vous le volant. », phrase « Du premier démarrage au créneau en ville, progressez à votre rythme. », bande « Formation : Permis B », « Véhicule : BMW Série 1 », « Boîte de vitesses : Manuelle », « Contact : 04 74 62 38 62 ».
- **Styles adaptés au site** (« Adapte les styles à l'existant ») : titre en capitales condensées (Barlow Condensed, comme toutes les pages), dernière ligne rouge qui se remplit comme un liquide ; texte en Inter ; boutons du site.
- **Couleur d'accent : le rouge de la marque, pas l'orange de la maquette.** La règle du gérant (« jamais d'orange », rappelée dans `CLAUDE.md`) prime sur le thème par défaut de la notice, écrite sans la connaître. La photo garde ses couleurs de crépuscule. La version à accents orange est montrée au gérant dans l'aperçu : c'est lui qui tranche.
- **En-tête non dupliqué.** Le logo, le menu « L'école / La voiture / Contact » et le bouton « Nous appeler » de la maquette ne sont pas repris : le menu du site (vraies pages, téléphone, pré-inscription) est déjà au-dessus. Les trois petites fenêtres de présentation de la maquette disparaissent avec ce menu.
- **Deux actions ajoutées** sous la phrase, absentes de la maquette mais présentes sur l'accueil actuel : « Pré-inscription gratuite » et « Mon parcours en 4 questions ».
- **Pas de sélecteur d'ambiance** (graphite, ivoire) : facultatif d'après la notice, sans utilité pour un visiteur.
- **Après la relecture** (voir le registre du chantier) : les lettres du titre portent un halo bleu nuit, pour que le rouge de la marque atteigne le contraste demandé sur le ciel de la photo (3 pour 1 ; il n'en faisait que 1,6 à 2,8) ; sur téléphone, le bouton rond du Copilote n'apparaît qu'une fois la voiture dégagée et les textes de la bande lui laissent un couloir ; la garantie « tout tient dans le premier écran » vaut à partir de 510 px de hauteur de fenêtre.
- **Rien n'est publié** avant l'accord du gérant sur l'aperçu (ordinateur et téléphone).

## Global Constraints

- Voiture à droite et titre « À vous le volant. » à gauche ; sur téléphone la voiture sous le texte, entière (pare-chocs avant et arrière, roues, marquage).
- Textes, liens et boutons en HTML ; aucun texte dans une image hormis le marquage de la voiture.
- Un seul en-tête : celui du site. Les liens mènent aux vraies pages.
- Couleur d'accent `#e30613` ; jamais d'orange dans l'interface (la photo n'est pas retouchée).
- La photo fournie n'est pas modifiée (empreinte vérifiée par un test) ; elle garde la plaque « AUTONOME ».
- Pas de défilement horizontal de 320 à 3 440 px ; sur ordinateur, tout le haut de page tient dans le premier écran.
- Aucune dépendance ajoutée, aucune requête vers un autre site.
- `npm test` vert avant chaque commit. **Aucun `git push` avant l'accord du gérant.**

## Review Focus

1. Fenêtres larges et basses (1366 × 651, 1536 × 738, téléphone couché) : la voiture reste entière, le texte ne passe ni sur elle ni sous la bande.
2. Très petits téléphones (320 × 568) et zoom à 400 % : pas de défilement horizontal, texte lisible, voiture entière en largeur.
3. Photo lente ou absente : le texte reste lisible sur le dégradé de fond ; la page ne saute pas à son arrivée (dimensions réservées).
4. Police du titre absente : rien ne déborde.
5. Impression et animations réduites : tout le texte du haut de page s'imprime (en foncé et en rouge), la photo rangée dessous ; aucun mouvement.

---

### Task 1: Le nouveau haut de l'accueil

**Files:**
- Create: `public/images/site/hero-bmw.webp` (photo fournie, inchangée)
- Modify: `index.html` (section `.hero`, balises de partage), `src/css/main.css` (bloc « Haut de l'accueil »), `src/js/main.js` (plus d'appel à `initHero`), `outils/verifier-accueil.cjs` (réécrit), `tests/accueil.test.js`
- Delete: `src/js/hero.js`, `src/js/hero3d.js`, `src/js/car.js`, `tests/hero.test.js`, `public/images/site/hero-voiture.webp`, `outils/affiche-voiture.cjs`

**Interfaces:**
- Consumes: le composant `titre-geant` (`src/build/titres.js` pose `--l` et `--n` sur le `h1`).
- Produces: balisage

```html
<section class="hero" aria-labelledby="hero-title">
  <div class="hero__scene">
    <div class="hero__decor">
      <img class="hero__photo" src="/images/site/hero-bmw.webp" width="1586" height="992" alt="BMW Série 1 noire aux couleurs de l'auto-école Autonome, au crépuscule" fetchpriority="high" decoding="async" />
    </div>
    <div class="hero__texte">
      <p class="hero__repere"><b>Permis B</b> Auto-école Autonome</p>
      <h1 class="titre-geant" id="hero-title"><span class="titre-geant__ligne">À vous le</span> <span class="titre-geant__ligne titre-geant__ligne--rouge">volant.</span></h1>
      <p class="hero__accroche">Du premier démarrage au créneau en ville, progressez à votre rythme.</p>
      <p class="hero__actions">…</p>
    </div>
  </div>
  <dl class="hero__fiche">… quatre couples dt/dd, chacun dans un div …</dl>
</section>
```

- [ ] **Step 1: Tests** (`tests/accueil.test.js`) : le titre se lit « À vous le volant. », en deux lignes de `titre-geant`, la seconde rouge ; la photo est le fichier fourni (taille 169 454 octets, empreinte SHA-256), avec texte alternatif, dimensions et priorité de chargement ; le repère, la phrase et les quatre informations de la bande sont dans la page ; le téléphone est un lien `tel:+33474623862`, « Permis B » mène à `/formations.html` ; la section ne contient ni `<header>`, ni logo, ni `<nav>`, ni sélecteur d'ambiance, ni `#ff5a1f` ; l'ancien haut de page n'existe plus (`data-hero`, `hero__canvas`, fichiers `hero.js`, `hero3d.js`, `car.js`). Run → FAIL.
- [ ] **Step 2: Contrôle navigateur** : réécrire `outils/verifier-accueil.cjs` pour le nouveau haut de page — sur une trentaine de tailles : pas de défilement horizontal ; sur écran couché, le haut de page tient dans le premier écran (fenêtre d'au moins 480 px de haut) ; la voiture (zone 36–96 % × 36–80 % de la photo) est entière dans l'écran, ni recouverte par le texte ni par la bande ; le texte ne sort pas de sa colonne ; titre en police géante, ≥ 44 px, rouge sur sa dernière ligne une fois l'animation finie ; alignement sur le logo ; photo chargée ; puis police absente, photo absente, zoom 400 %, animations réduites, impression, sans JavaScript, bouton du Copilote, et les contrôles existants de l'outil « 4 questions ». Run → FAIL. Une fois le haut de page construit : vérifier que le contrôle sait échouer en abîmant le style (`CSS_AJOUTER`).
- [ ] **Step 3: Implémenter** le balisage et le style ; retirer l'ancien haut de page et son code.
- [ ] **Step 4:** `node --test tests/*.test.js`, `npm run build`, `node outils/verifier-accueil.cjs`, `node outils/verifier-pages.cjs` → 0 échec ; captures regardées (ordinateur, portable bas, tablette, téléphones).
- [ ] **Step 5: Commit** — `Accueil : la BMW au crépuscule, « À vous le volant. »`.

### Task 2: Documentation, vérification, aperçu

**Files:**
- Modify: `README.md`, `CLAUDE.md`, `public/images/site/LISEZMOI.md`, `content/connaissances.md`, `outils/.gitignore`

- [ ] **Step 1: Test** : `content/connaissances.md` mentionne la BMW Série 1 à boîte manuelle (le Copilote doit pouvoir répondre comme la page). Run → FAIL, puis ajouter la ligne.
- [ ] **Step 2:** documentation à jour (haut de l'accueil, fichiers retirés, photo, outils).
- [ ] **Step 3:** tests, construction avec `BASE_PATH`, les deux contrôles navigateur, liens internes.
- [ ] **Step 4: Commit** — `Documentation : nouveau haut de l'accueil`.
- [ ] **Step 5: Aperçu** pour le gérant : ordinateur et téléphone, version rouge (construite) et version à accents orange (comme la maquette), maquette d'origine en regard. Relecture finale par un relecteur neuf. **Publication seulement après son accord.**
