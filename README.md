# Auto-École Autonome : nouveau site et agents IA

Nouveau site de l'Auto-École Autonome (Villefranche-sur-Saône), à jour du site officiel https://autoecoleautonome.com/
(version de décembre 2026), aux couleurs de la marque (rouge #e30613 et noir), et trois agents IA (Claude) qui
automatisent une partie du travail de l'agence.

| | Ce que ça fait | Quand |
|---|---|---|
| **Le Copilote** | Répond aux questions des élèves et des parents, 24h/24, dans une bulle de discussion sur le site | En continu |
| **Agent planning** | Récapitulatif de la semaine, annonces des changements sur le site, brief de l'équipe, e-mail personnel à chaque élève | Lundi 6h + chaque soir du mardi au samedi |
| **Agent comptable** | Classe les opérations du relevé bancaire, calcule CA, charges, résultat et TVA estimée, rédige une analyse | Le 2 de chaque mois |

## Le site

- **Style** inspiré des pages produit Apple et de Spotify : grande typographie (Inter / Inter Tight), fonds noirs et gris
  clair, cartes très arrondies, navigation en verre dépoli, boutons pilule. **Les accents sont en rouge et noir**, les
  couleurs du logo (`public/images/marque/`, logo rouge en version claire et sombre) : aucune autre couleur d'accent.
  Seule la photo du haut de l'accueil apporte son bleu de crépuscule.
- **Haut de l'accueil : la voiture de l'école au crépuscule.** La photo de la BMW Série 1 aux couleurs de l'auto-école
  (`public/images/site/hero-bmw.webp`, fournie par le gérant, non retouchée) occupe la droite ; à gauche, le titre
  « À vous le volant. » en très grandes capitales (Barlow Condensed, police libre hébergée sur le site dans
  `public/fonts/`), dont la dernière ligne se remplit de rouge comme un liquide ; en bas, une bande rouge de quatre
  repères (formation, véhicule, boîte de vitesses, téléphone). Les lettres du titre portent un halo bleu nuit : sans
  lui, le rouge de la marque ne se lirait pas assez sur le ciel de la photo (le contraste est mesuré par le contrôle). Sur téléphone et écran debout : le texte, puis la voiture
  entière dessous (les deux pare-chocs, les roues, le marquage), puis la bande. Tout est du texte et des liens, sans
  script. La mise en page (`src/css/main.css`, bloc `.hero`) calcule la taille de la photo et du titre pour que, sur
  ordinateur, tout tienne dans le premier écran (dès 510 px de haut) sans que le texte passe sur la voiture. Le bouton
  du Copilote, fixé en bas à droite de l'écran, ne cache jamais le téléphone ni la voiture : sur ordinateur la bande
  s'arrête avant lui ; sur téléphone les textes de la bande lui laissent un couloir. Sur téléphone, tablette tenue
  debout et petit écran couché, où il se poserait sur la voiture, il n'apparaît qu'une fois la bande montée à sa
  hauteur (`src/js/chat.js`). Si le visiteur a agrandi le texte dans son navigateur, la bande passe à deux colonnes
  ou une seule plutôt que de rapetisser ses valeurs.
- **Pages intérieures : le même titre géant.** Chaque page (permis & tarifs, code, financements, inscription, planning,
  label, avis, contact, informations légales, page introuvable) ouvre sur son titre en très grandes capitales, découpé en
  deux ou trois lignes ; la dernière est rouge et se remplit comme un liquide au chargement. La taille, et l'espace entre
  les lignes quand un accent ou une cédille toucherait la ligne voisine, se règlent tout seuls d'après le texte
  (`src/build/titres.js`, calcul testé). Pour changer un titre, on modifie ses lignes dans la page ; une ligne ne contient
  que du texte, et si le calcul ne sait pas la mesurer, la construction du site s'arrête avec un message plutôt que de
  publier un titre à la mauvaise taille. Les titres s'impriment aussi (le rouge redevient une simple couleur).
  Pas de photo ici : la voiture reste la signature de l'accueil.
- **Slides dynamiques** : rangée des sept formations en cartes (façon Spotify), bandeau des chiffres clés, grille « bento »
  (façon Apple), parcours en onglets, avis en bandeau défilant sur deux rangées, galerie photos. Glisser à la souris ou au doigt, flèches, clavier.
- **Mon parcours en 4 questions** (accueil) : âge, boîte, code, accompagnateur → le forfait conseillé et son calendrier de
  paiement, avec la même logique que le site officiel (`src/js/simulateur.js`, testé sur les 24 combinaisons). La zone
  rouge a un **bord liquide** qui ondule vers la question modifiée à chaque réponse (`src/js/liquide.js`, calcul testé).
- **Panneau du jour** : un panneau en 3D qu'on peut faire tourner, avec une question de code (11 panneaux).
- **Photos** : déposez vos images dans `public/images/site/` avec les noms indiqués dans
  `public/images/site/LISEZMOI.md` ; elles s'affichent automatiquement (portraits de l'équipe, flotte, parking, salle de code).
- **Pages** : accueil, permis & tarifs (sept formations, prix, échéanciers, aides), code, financements (huit aides avec filtre,
  CPF en détail), inscription, planning, avis (89 avis du livre d'or), label & documents (douze documents officiels en rouge
  dans `public/documents/`, sept critères, handicap, réclamations), contact (carte, formulaire, Belleville), mentions légales
  et conditions, page 404.
- La pré-inscription se fait sur le formulaire du site officiel (https://autoecoleautonome.com/pre-inscription.html).
- Accessible (clavier, lecteurs d'écran, animations réduites si demandé), adapté au mobile, référencement local (JSON-LD),
  redirections des adresses du site officiel (`netlify.toml`).

Aperçu en local :

```bash
npm install
```

```bash
npm run dev
```

Puis ouvrir http://localhost:5173.

## Mise en ligne

### GitHub Pages (gratuit, déjà activé)
Le site doit être **construit** avant d'être publié : GitHub Pages ne doit donc pas publier les fichiers bruts de la branche.

1. Ouvrez *Settings → Pages* du dépôt : https://github.com/autoecoleautonome-design/Auto--cole-RJS/settings/pages
2. Dans *Build and deployment → Source*, choisissez **GitHub Actions** (au lieu de « Deploy from a branch »).
3. Onglet *Actions* → workflow « Site sur GitHub Pages » → *Run workflow*. Ensuite, chaque modification poussée est publiée automatiquement.

Adresse : https://autoecoleautonome-design.github.io/Auto--cole-RJS/ (ou votre domaine si vous en branchez un dans *Settings → Pages → Custom domain* ;
le chemin s'adapte tout seul).

Sur GitHub Pages, il n'y a pas de serveur : le Copilote répond alors en cherchant dans la base de connaissances
(`content/connaissances.md`), sans IA. Pour des réponses rédigées par Claude, hébergez en plus la fonction sur Netlify (ci-dessous),
puis dans *Settings → Secrets and variables → Actions → Variables*, ajoutez `VITE_CHAT_API` = `https://<votre-site>.netlify.app/api/chat`
et, sur Netlify, la variable `ALLOWED_ORIGINS` = `https://autoecoleautonome-design.github.io`.

### Netlify (site + IA au même endroit)
1. Sur [app.netlify.com](https://app.netlify.com) : *Add new site* → *Import an existing project* → GitHub → ce dépôt.
   Les réglages de build sont lus dans `netlify.toml`.
2. *Site configuration → Environment variables* : ajouter `ANTHROPIC_API_KEY` (clé créée sur [console.anthropic.com](https://console.anthropic.com)).
3. *Domain management* : brancher `autoecoleautonome.fr`. *Forms* : activer les notifications du formulaire « contact ».

## Les agents

### Le Copilote (questions des élèves)
- Code : `agents/faq/`. Il répond **uniquement** à partir de `content/connaissances.md` et des annonces de la semaine.
- Il n'invente ni tarif, ni date, ni horaire : sinon il renvoie vers le 04 74 62 38 62.
- Tester dans le terminal :

```bash
npm run agent:faq -- "Puis-je payer mon permis avec le CPF ?"
```

### Agent planning
- Source : l'agenda Google de l'agence (adresse secrète iCal) ou un export CSV.
  Convention dans Google Agenda : titre « Conduite - Prénom Nom », « Code en salle », « Examen - Prénom Nom », « Fermeture » ;
  dans la description, une ligne `email: …` et une ligne `moniteur: …`.
- Il compare avec le passage précédent, puis :
  1. publie sur le site (`public/data/annonces.json`) un résumé **sans aucun nom d'élève** ;
  2. rédige le brief de l'équipe (charge par enseignant, examens, annulations à recaser) ;
  3. prépare un e-mail personnel à chaque élève concerné (horaires insérés par le code, pas par l'IA).
- Essai avec les exemples fournis :

```bash
npm run agent:planning -- --mode recap --csv exemples/planning-v1.csv --date 2026-11-08
```

```bash
npm run agent:planning -- --mode changements --csv exemples/planning-v2.csv --date 2026-11-09
```

### Agent comptable
- Entrée : l'export CSV du relevé bancaire du mois.
- Classement par règles (URSSAF, CPF, carburant, loyer…), Claude pour les libellés inconnus ; les totaux sont **calculés par le code**.
- Sorties dans `sorties/compta/AAAA-MM/` : `rapport.md`, `journal.csv` (Excel), `synthese.json`. Comparaison avec le mois précédent.
- Outil de pilotage : à valider avec votre expert-comptable (taux de TVA et comptes par défaut dans `agents/compta/categories.js`).

```bash
npm run agent:compta -- --mois 2026-10 --releve exemples/releve-2026-10.csv
```

### Automatisation GitHub Actions
Dans *Settings → Secrets and variables → Actions* du dépôt, ajouter :

| Secret | Rôle |
|---|---|
| `ANTHROPIC_API_KEY` | Clé Claude |
| `PLANNING_ICS_URL` | Adresse secrète iCal de l'agenda Google (*Paramètres de l'agenda → Adresse secrète au format iCal*) |
| `PLANNING_EQUIPE_EMAIL` | Destinataire du brief de l'équipe |
| `PLANNING_ETAT_CLE` | Mot de passe long et aléatoire : chiffre le planning gardé d'une semaine à l'autre (indispensable, le dépôt étant public) |
| `COMPTA_DESTINATAIRE` | Destinataire du rapport comptable |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Envoi des e-mails (Gmail : `smtp.gmail.com`, `465`, mot de passe d'application) |

Les workflows planifiés ne tournent que sur la branche principale (`main`) : fusionnez ce travail dans `main` pour les activer.
Le dépôt étant **public**, aucune donnée d'élève n'est conservée en clair sur GitHub : l'état du planning est chiffré,
le brief et les e-mails sont seulement envoyés par e-mail. La comptabilité se lance **sur votre ordinateur** :
ne déposez jamais de relevé bancaire dans le dépôt (les fichiers `compta/releves/*.csv` sont ignorés par git).

## Claude Code : skills installés

Dans `.claude/skills/`, chargés automatiquement quand vous ouvrez ce dépôt avec Claude Code :

- **Métier (créés pour l'auto-école)** : `planning-semaine`, `compta-du-mois`, `mettre-a-jour-infos`, `repondre-aux-eleves`
  (brouillons de réponse dans Gmail à partir de la base de connaissances).
- **Superpowers** (ingénierie, licence MIT, [obra/superpowers](https://github.com/obra/superpowers)) : brainstorming, writing-plans,
  executing-plans, test-driven-development, systematic-debugging, verification-before-completion, requesting/receiving-code-review,
  subagent-driven-development, dispatching-parallel-agents, using-git-worktrees, finishing-a-development-branch, writing-skills…
- **Anthropic** (licence Apache 2.0, [anthropics/skills](https://github.com/anthropics/skills)) : frontend-design, webapp-testing,
  mcp-builder, skill-creator, claude-api, theme-factory, internal-comms, web-artifacts-builder.
- Les skills Word, Excel, PowerPoint et PDF d'Anthropic ne sont pas redistribuables : ils sont déjà intégrés à Claude
  (claude.ai et Claude Code). Pour recevoir les mises à jour de Superpowers, vous pouvez aussi l'installer en plugin :
  `/plugin marketplace add obra/superpowers-marketplace` puis `/plugin install superpowers@superpowers-marketplace`.

Exemples de demandes à Claude Code : « fais la compta d'octobre avec ce relevé », « prépare le planning de la semaine »,
« l'agence sera fermée le 24 décembre, mets le site à jour », « réponds aux mails des élèves ».

## À vérifier (différences relevées sur le site officiel, décembre 2026)

- **AAC manuelle** : l'accueil du site officiel indique 300 € + 550 € au code + 550 € à la 10e heure + 100 € + 100 €
  (total juste : 1 600 €) ; les pages Permis et Financements indiquent « 600 € au code puis toutes les 10 h ». Ce site reprend 550 / 550.
- **Code en ligne** : 130 séries sur le site, 150 dans le document « Modalités d'organisation ».
- **Âge d'inscription au permis B** : 16 ans sur la page Inscription, 17 ans sur la page Permis (examen pratique dès 17 ans partout).
- **Équipe** : la page Label et la page Réseaux du site officiel citent encore Philippe et David (« quatre enseignants »).
- **Photo de Soyifidine** : absente du site officiel ; son initiale s'affiche en attendant (`equipe-soyifidine.jpg`).
- **Documents officiels** : quelques mentions « à préciser » ont été complétées avec les informations du site lui-même
  (référent handicap, e-mail de contact, dates du label) ; le document conduite accompagnée parle encore d'examen à 17 ans et demi.

## Développement

```bash
npm test
```

```bash
npm run build
```

Le haut de l'accueil se contrôle dans un vrai navigateur : une quarantaine de tailles d'écran (rien ne déborde, la
voiture est entière, assez grande, et se voit comme dans le fichier de la photo, aucun texte ne passe dessus ni sur un
autre texte, aucun bloc n'empiète sur un autre, la bande ne cache pas les roues, tout tient dans le premier écran sur
ordinateur, le titre est géant, les textes ont une taille lisible, la bande et les boutons sont au rouge de la
marque), puis les cas difficiles :
police ou photo absente, zoom à 400 %, animations réduites, impression, sans JavaScript, barre de défilement classique,
texte agrandi à 150 % et 200 % (le vrai réglage du navigateur), contraste réel des textes sur la photo, bouton du
Copilote pendant le défilement (téléphone, tablette, saut direct dans la page, clavier), poids de la page, la fenêtre
du Copilote (elle tient dans l'écran, son champ ne fait pas zoomer l'iPhone, le clavier du téléphone ne sort pas
d'office, une réponse longue se lit depuis son début), le verre dépoli du menu, et sur toute la page d'accueil :
aucun titre coupé au milieu d'un mot, aucun lien collé au bord de l'écran, aucun trait clair dans le mot rouge.
À relancer après toute retouche du haut de page ; il faut Playwright, présent dans les sessions Claude :

```bash
npx vite preview --port 4173
```

```bash
node outils/verifier-accueil.cjs
```

Ce contrôle tourne dans le moteur de Chrome. Le même haut de page se contrôle aussi dans **WebKit, le moteur de Safari**
(celui des iPhone, des iPad et des Mac), avec les mêmes règles : tailles d'écran du téléphone à l'ordinateur, voiture
visible comme dans le fichier, contraste réel des textes (le halo du titre), bouton du Copilote pendant le défilement,
mot rouge sans trait clair, et les écrans à forte densité de points (grande tablette tenue debout, téléphones) où le
titre doit rester dessiné.
Il faut d'abord installer WebKit (une fois par session) :

```bash
apt-get install -y webkit2gtk-driver xvfb
```

```bash
node outils/verifier-webkit.cjs
```

C'est le WebKit de Linux, très proche de celui d'Apple sans être Safari lui-même : après une grosse retouche, un coup
d'œil sur un vrai iPhone reste utile.

Même principe pour le titre géant des dix pages intérieures (15 tailles d'écran par page, les mêmes cas difficiles, les
lignes qui ne doivent pas se toucher, l'impression, et sur téléphone avec un texte agrandi à 150 % : aucune page ne
défile de côté) :

```bash
node outils/verifier-pages.cjs
```

Les mesures de la police des titres (largeur de chaque lettre, hauteur des accents et des cédilles) sont dans
`src/build/chasses-barlow-900.json`. Elles ne se refont que si le fichier de police change :

```bash
node outils/mesurer-police.cjs
```

Structure détaillée et règles : voir `CLAUDE.md`.
