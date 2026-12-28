# Auto-École Autonome — guide pour Claude

Site web et agents IA de l'Auto-École Autonome (248 rue de la République, 69400 Villefranche-sur-Saône).
Langue de travail : **français**. Le propriétaire n'est pas développeur : expliquer simplement, sans jargon.

## Structure
- `index.html`, `formations.html`, … : pages du site (Vite multi-pages). Les blocs communs sont dans `src/partials/` et inclus via `<!-- @include nom -->`.
- `src/css/main.css` : design inspiré d'Apple/Spotify (Inter, fonds noir/gris clair, cartes arrondies) ; titres géants en Barlow Condensed (`--font-geant`, fichiers dans `public/fonts/`). Le bloc `.hero` est le haut de l'accueil : la photo de la BMW de l'école à droite, le texte à gauche, la bande d'informations en bas (sur téléphone : texte, voiture entière, bande ; ses seuils de colonnes et celui du bouton rond du Copilote sont en « em », pour suivre la taille de texte réglée par le visiteur) ; la taille de la photo et du titre y est calculée pour que tout tienne dans le premier écran sans que le texte passe sur la voiture ; le titre y porte un halo bleu nuit, nécessaire pour que le rouge se lise sur la photo (ne pas le retirer sans relancer le contrôle). **Couleur de la marque : rouge #e30613 (jamais d'orange)**, avec le noir ; logos rouges dans `public/images/marque/`.
- `public/images/site/` : photos du site, branchées automatiquement par nom (voir `LISEZMOI.md` du dossier). `hero-bmw.webp` est la photo du haut de l'accueil, fournie par le gérant : ne pas la retoucher (un test vérifie son empreinte). Si elle change, tout ce qui a été relevé sur cette image est à refaire : le test, la place de la voiture (36–96 % de la largeur, 36–80 % de la hauteur : nombres du bloc `.hero` de `main.css` et constante `VOITURE` de `outils/verifier-accueil.cjs`), le dégradé de `.hero__decor` (les couleurs de son bord gauche) et les pourcentages des fondus.
- `src/js/` : `liquide.js` (bord liquide de la carte « 4 questions » : surface à ressorts testée), `quiz.js` (panneau 3D), `slider.js`, `chat.js` (widget du Copilote ; en page d'accueil, son bouton attend que la bande d'informations soit montée à sa hauteur, pour ne pas se poser sur la voiture de la photo : sur ordinateur c'est immédiat), `simulateur.js` (« Mon parcours en 4 questions »), `annonces.js`. Le haut de l'accueil lui-même n'a pas de script.
- `src/build/` : ce qui se calcule à la construction du site (`vite.config.js`) : `titres.js` (taille des titres géants, celui de l'accueil compris, et espace entre leurs lignes, d'après les mesures de la police dans `chasses-barlow-900.json`), `avis.js`, `base.js`.
- Pages intérieures : en-tête `.page-hero` avec un `<h1 class="titre-geant">` découpé en `<span class="titre-geant__ligne">` (la dernière porte `titre-geant__ligne--rouge`). **Changer un titre est permis** : modifier ces lignes, la taille et l'espacement se recalculent seuls. Une ligne ne contient que du texte (pas de balise) ; sinon la construction s'arrête avec un message. Pour ces dix pages, les tests ne figent pas les mots des titres, seulement leur structure (celui de l'accueil, « À vous le volant. », est fixé par `tests/accueil.test.js`, avec les autres textes du haut de l'accueil : le repère, la phrase, les quatre informations de la bande, la description de partage, et la ligne de `content/connaissances.md` sur la BMW ; changer l'un d'eux est permis, en changeant ce test en même temps). Relancer ensuite `npm test` et `node outils/verifier-pages.cjs`.
- `outils/` : `verifier-accueil.cjs` (contrôle du haut de l'accueil dans un vrai navigateur : tailles d'écran, voiture entière, visible comme dans le fichier et jamais recouverte, contraste réel des textes, bouton du Copilote, police ou photo absente, zoom, texte agrandi, impression, sans JavaScript, et aucun titre de la page coupé au milieu d'un mot), `verifier-webkit.cjs` (rejoue les mesures et les règles de `verifier-accueil.cjs` dans WebKit, le moteur de Safari et des iPhone ; demande `apt-get install -y webkit2gtk-driver xvfb`), `verifier-pages.cjs` (contrôle du titre géant des dix pages intérieures), `mesurer-police.cjs` (mesure la largeur des lettres de la police des titres). Ils demandent Playwright.
- `public/documents/` : documents officiels (règlement intérieur, procédés, handicap, réclamations…) repris du site officiel et passés en rouge.
- `content/connaissances.md` : **source unique de vérité** des informations de l'auto-école (horaires, formations, financement…), à jour du site officiel https://autoecoleautonome.com/. L'agent Copilote répond à partir de ce fichier.
- `content/avis.json`, `content/quiz.json` : avis du livre d'or, questions du « panneau du jour ».
- `agents/faq/` : agent « Questions des élèves » (`/api/chat`, fonction Netlify `netlify/functions/chat.mjs`).
- `agents/planning/` : agent planning hebdomadaire (CSV ou iCal → annonces publiques + brief équipe + e-mails élèves).
- `agents/compta/` : agent comptabilité mensuelle (relevé bancaire CSV → rapport, journal, TVA estimée).
- `.github/workflows/` : exécutions automatiques (planning lundi + soirs, compta le 2 du mois, CI).

## Commandes
- `npm run dev` : site en local (http://localhost:5173), avec `/api/chat`.
- `npm test` : tests (doivent passer avant tout commit).
- `npm run build` : version de production dans `dist/`.
- `node outils/verifier-accueil.cjs` : contrôle visuel automatique du haut de l'accueil (lancer avant `npm run build` puis `npx vite preview --port 4173`). **À relancer après toute retouche du haut de l'accueil** (`index.html`, bloc `.hero` de `main.css`, photo `hero-bmw.webp`), puis `node outils/verifier-webkit.cjs` pour le moteur de Safari (la plupart des visiteurs sont sur iPhone).
- `node outils/verifier-pages.cjs` : même contrôle pour les en-têtes des pages intérieures. **À relancer après toute retouche d'un titre de page ou du bloc `.page-hero` / `.titre-geant` de `main.css`.**
- `npm run agent:faq -- "question"`, `npm run agent:planning -- --mode recap --csv fichier.csv`, `npm run agent:compta -- --mois AAAA-MM --releve fichier.csv`.

## Règles
- Toute information pratique modifiée (horaire, tarif, équipe…) se met à jour **à la fois** dans `content/connaissances.md` et dans les pages HTML concernées (skill `mettre-a-jour-infos`).
- Ne jamais publier de nom d'élève ni de donnée personnelle sur le site : `public/data/annonces.json` est public.
- Les données privées (`data/prive/`, `etat/`, `sorties/`, `.env`) sont ignorées par git. Ne pas les commiter.
- Les montants comptables sont calculés par le code (`agents/compta/index.js`), jamais par le modèle.
- Modèle Claude par défaut : `claude-opus-5-5` (surchargeable avec `CLAUDE_MODEL`).
- Les skills de développement (Superpowers : brainstorming, plans, TDD, débogage, revue) sont dans `.claude/skills/` : les utiliser pour toute évolution du code.
