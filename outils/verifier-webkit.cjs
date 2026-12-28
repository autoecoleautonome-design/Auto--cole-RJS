// Contrôle le haut de l'accueil dans WebKit, le moteur de Safari (celui des iPhone, des iPad et des Mac).
// L'autre contrôle (outils/verifier-accueil.cjs) tourne dans Chromium, le moteur de Chrome : celui-ci
// reprend ses mesures et ses règles, et les rejoue dans un autre moteur, là où l'affichage peut différer :
// tailles d'écran (rien ne déborde, voiture entière et visible comme dans le fichier, couleurs du titre),
// contraste réel des textes sur la photo (le halo du titre), bouton du Copilote pendant le défilement.
// Ce qu'il ne refait pas (propre à l'outil de Chromium) : police ou photo absente, impression, sans
// JavaScript, texte agrandi, animations réduites.
//
//   npm run build && npx vite preview --port 4173 &
//   node outils/verifier-webkit.cjs [adresse] [dossier où ranger les captures d'écran]
//
// Il lui faut WebKit et son pilote (sous Linux : apt-get install -y webkit2gtk-driver xvfb). C'est le
// WebKit de Linux, proche de celui d'Apple sans être Safari lui-même : un coup d'œil sur un vrai iPhone
// reste utile après une grosse retouche. Sa fenêtre ne descend pas sous 447 px de large : les tailles de
// téléphone sont essayées dans un cadre de la taille voulue (la page s'y met en page comme dans une
// fenêtre de cette taille).
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { VOITURE, ECART_VOITURE_MAX, mesurer, controler, couleurs, coutures, ecartVoiture, contrastes, etatCopilote, geneDuCopilote, verifier, bilan } = require("./verifier-accueil.cjs");

const URL_SITE = process.argv[2] || "http://localhost:4173/";
const DOSSIER = process.argv[3] || "";
// Pour ne lancer que certaines parties : PARTIES=4 node outils/verifier-webkit.cjs … (1 tailles, 2 contraste, 3 défilement, 4 forte densité)
const PARTIES = process.env.PARTIES || "1234";
const PORT = 4600 + (process.pid % 300);

// Téléphones, tablettes tenues debout, téléphone couché, ordinateurs
const FENETRES = process.env.FENETRES ? process.env.FENETRES.split(",").map((t) => t.split("x").map(Number)) : [
  [390, 844], [390, 664], [430, 932], [360, 640], [320, 568], [768, 954], [820, 1180], [600, 800], [844, 390],
  [1024, 768], [1280, 720], [1366, 651], [1440, 900], [1920, 947],
];
const CONTRASTES = [[390, 844], [768, 954], [1366, 651], [1920, 947]];
// Écrans à forte densité de points : une grande tablette tenue debout (2 points d'écran par point de la page), des
// téléphones (3). Le titre y est dessiné deux ou trois fois plus grand : son halo ne doit pas le faire disparaître.
const DENSITES = [[2, [[1024, 1366], [834, 1194], [390, 844]]], [3, [[768, 800], [430, 932]]]];
const DEFILEMENTS = [[390, 664], [768, 954], [844, 390]];

const trouver = (...chemins) => chemins.find((c) => c && fs.existsSync(c));
const PILOTE = trouver("/usr/bin/WebKitWebDriver", "/usr/local/bin/WebKitWebDriver");
const NAVIGATEUR = trouver(...["x86_64-linux-gnu", "aarch64-linux-gnu"].flatMap((a) => ["4.1", "4.0", "6.0"].map((v) => `/usr/lib/${a}/webkit2gtk-${v}/MiniBrowser`)), "/usr/libexec/webkit2gtk-4.1/MiniBrowser");
const ECRAN = trouver("/usr/bin/xvfb-run");
if (!PILOTE || !NAVIGATEUR || !ECRAN) {
  console.error("WebKit n'est pas installé sur cette machine. Sous Linux : apt-get install -y webkit2gtk-driver xvfb");
  process.exit(2);
}

const attendre = (ms) => new Promise((suite) => setTimeout(suite, ms));

/** Le pilote de WebKit : un petit serveur auquel on envoie des ordres (protocole WebDriver). */
async function ouvrirWebKit(densite = 1) {
  const port = PORT + densite;
  const processus = spawn(ECRAN, ["-a", "-s", `-screen 0 ${densite === 1 ? "2600x1700" : densite === 2 ? "4400x3000" : "3000x3400"}x24`, PILOTE, `--port=${port}`], {
    detached: true, stdio: "ignore",
    // le bac à sable de WebKit ne fonctionne pas dans une machine de contrôle (compte administrateur, pas d'écran) ;
    // GDK_SCALE : le nombre de points d'écran par point de la page
    env: { ...process.env, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: "1", WEBKIT_DISABLE_COMPOSITING_MODE: "1", GDK_SCALE: String(densite) },
  });
  const fermer = () => { try { process.kill(-processus.pid, "SIGTERM"); } catch (e) { /* déjà arrêté */ } };
  process.on("exit", fermer);
  const base = `http://127.0.0.1:${port}`;
  const appel = async (methode, chemin, corps) => {
    const reponse = await fetch(base + chemin, { method: methode, headers: { "content-type": "application/json" }, body: corps === undefined ? undefined : JSON.stringify(corps) });
    const donnees = await reponse.json();
    if (!reponse.ok) throw new Error(`WebKit : ${donnees.value && (donnees.value.message || donnees.value.error)} (${methode} ${chemin})`);
    return donnees.value;
  };
  for (let essai = 0; ; essai++) {
    try { await appel("GET", "/status"); break; } catch (e) { if (essai > 60) throw new Error("le pilote de WebKit ne démarre pas"); await attendre(250); }
  }
  const session = await appel("POST", "/session", { capabilities: { alwaysMatch: { browserName: "MiniBrowser", "webkitgtk:browserOptions": { binary: NAVIGATEUR, args: ["--automation"] } } } });
  const s = `/session/${session.sessionId}`;
  await appel("POST", `${s}/timeouts`, { script: 120000, pageLoad: 60000 });

  /** Exécute une fonction dans la page (comme page.evaluate de Playwright) et rend son résultat. */
  const evaluer = async (fonction, argument) => {
    const r = await appel("POST", `${s}/execute/async`, {
      script: `const fin = arguments[arguments.length - 1]; Promise.resolve().then(() => (${fonction.toString()})(arguments[0])).then((v) => fin({ v }), (e) => fin({ e: String((e && e.stack) || e) }));`,
      args: [argument === undefined ? null : argument],
    });
    if (r && r.e) throw new Error("dans la page : " + r.e);
    return r ? r.v : undefined;
  };
  const photoEcran = () => appel("GET", `${s}/screenshot`);

  // Les captures d'une zone se font une par une : il faut parfois faire défiler la page pour l'atteindre
  let file = Promise.resolve();
  const zone = async ({ clip, fullPage }) => {
    const e = await evaluer(() => ({ x: scrollX, y: scrollY, l: document.documentElement.clientWidth, h: innerHeight, max: document.documentElement.scrollHeight - innerHeight }));
    // clip : en coordonnées de la page entière (fullPage) ou de l'écran
    const haut = fullPage ? clip.y : clip.y + e.y;
    const dansEcran = haut >= e.y && haut + clip.height <= e.y + e.h;
    const defiler = !dansEcran || (fullPage && e.y > 0);
    const y = defiler ? Math.max(0, Math.min(e.max, Math.floor(haut))) : e.y;
    if (haut + clip.height > y + e.h + 1) throw new Error(`zone plus haute que la fenêtre (${Math.round(clip.height)} px)`);
    if (y !== e.y || y > 0) {
      // l'en-tête, fixé en haut de l'écran, ne doit pas figurer sur une zone prise plus bas dans la page
      await evaluer((y) => {
        if (!document.getElementById("controle-entete")) { const st = document.createElement("style"); st.id = "controle-entete"; st.textContent = ".site-header{visibility:hidden!important}"; document.head.appendChild(st); }
        document.documentElement.style.scrollBehavior = "auto";
        window.scrollTo(0, y);
        return new Promise((suite) => requestAnimationFrame(() => requestAnimationFrame(suite)));
      }, y);
      await attendre(120);
    }
    const image = await photoEcran();
    const decoupe = await evaluer(async ({ image, x, y, l, h }) => {
      const img = new Image();
      img.src = "data:image/png;base64," + image;
      await img.decode();
      const k = devicePixelRatio;   // points de l'image par point de l'écran
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(l)); c.height = Math.max(1, Math.round(h));
      c.getContext("2d").drawImage(img, x * k, y * k, l * k, h * k, 0, 0, c.width, c.height);
      return c.toDataURL("image/png").split(",")[1];
    }, { image, x: clip.x, y: haut - y, l: clip.width, h: clip.height });
    if (y !== e.y || y > 0) {
      await evaluer((y) => { const st = document.getElementById("controle-entete"); if (st) st.remove(); window.scrollTo(0, y); document.documentElement.style.scrollBehavior = ""; return new Promise((suite) => requestAnimationFrame(() => requestAnimationFrame(suite))); }, e.y);
    }
    return Buffer.from(decoupe, "base64");
  };

  // Ce que les mesures du contrôle attendent d'une « page »
  const page = {
    evaluate: evaluer,
    waitForTimeout: attendre,
    addStyleTag: ({ content }) => evaluer((css) => { const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st); }, content),
    screenshot: (options = {}) => {
      const suivant = file.then(async () => {
        const image = await zone(options.clip ? options : { clip: await evaluer(() => ({ x: 0, y: 0, width: document.documentElement.clientWidth, height: innerHeight })) });
        if (options.path) fs.writeFileSync(options.path, image);
        return image;
      });
      file = suivant.catch(() => {});
      return suivant;
    },
  };

  const tailleFenetre = async (largeur, hauteur) => {
    let l = largeur, h = hauteur + 40;   // la fenêtre du navigateur a aussi sa barre d'outils
    for (let essai = 0; essai < 5; essai++) {
      await appel("POST", `${s}/window/rect`, { width: l, height: h });
      await attendre(250);
      const vu = await evaluer(() => ({ l: innerWidth, h: innerHeight }));
      if (vu.l === largeur && vu.h === hauteur) return true;
      l += largeur - vu.l; h += hauteur - vu.h;
    }
    return false;
  };
  const attendrePage = () => evaluer(async () => {
    if (document.readyState !== "complete") await new Promise((suite) => addEventListener("load", suite, { once: true }));
    await document.fonts.ready;
    const img = document.querySelector("section.hero .hero__photo");
    if (img) { try { await img.decode(); } catch (e) { /* la mesure le dira */ } }
    await new Promise((suite) => requestAnimationFrame(() => requestAnimationFrame(suite)));
  });
  /**
   * Ouvre la page dans une fenêtre de la taille voulue. Si la fenêtre de WebKit ne peut pas la prendre
   * (elle ne descend pas sous 447 px de large), la page est ouverte dans un cadre de cette taille, posé
   * en haut à gauche d'une fenêtre plus grande. Rend « fenêtre », « cadre », ou rien si rien n'a marché.
   */
  const ouvrir = async (largeur, hauteur) => {
    await appel("POST", `${s}/frame`, { id: null });
    if (largeur >= 450 && (await tailleFenetre(largeur, hauteur))) {
      await appel("POST", `${s}/url`, { url: URL_SITE });
      await attendrePage();
      return "fenêtre";
    }
    await appel("POST", `${s}/url`, { url: "about:blank" });
    if (!(await tailleFenetre(Math.max(largeur + 40, 520), hauteur + 40))) return null;
    await appel("POST", `${s}/url`, { url: "data:text/html," + encodeURIComponent(`<!doctype html><body style="margin:0;background:#555"><iframe src="${URL_SITE}" style="display:block;border:0;width:${largeur}px;height:${hauteur}px"></iframe>`) });
    await appel("POST", `${s}/frame`, { id: 0 });
    await attendrePage();
    const vu = await evaluer(() => ({ l: innerWidth, h: innerHeight }));
    return vu.l === largeur && vu.h === hauteur ? "cadre" : null;
  };
  const quitter = async () => { try { await appel("DELETE", s); } catch (e) { /* fenêtre déjà fermée */ } fermer(); };
  return { page, ouvrir, quitter, version: session.capabilities && `${session.capabilities.browserName} ${session.capabilities.browserVersion}` };
}

(async () => {
  const webkit = await ouvrirWebKit();
  const { page } = webkit;
  if (DOSSIER) fs.mkdirSync(DOSSIER, { recursive: true });
  await webkit.ouvrir(1280, 720);
  const moteur = await page.evaluate(() => ({ agent: navigator.userAgent, a: CSS.supports("selector(:has(a))"), c: CSS.supports("width: 1cqw") }));
  console.log(`WebKit (${webkit.version}) — ${moteur.agent}`);
  verifier(/AppleWebKit/.test(moteur.agent) && !/Chrome|Chromium/.test(moteur.agent), "ce navigateur n'est pas WebKit : le contrôle ne vérifie rien");
  const nonEssayees = [];

  // 1. Les tailles d'écran : les mêmes règles que dans Chromium
  for (const [l, h] of PARTIES.includes("1") ? FENETRES : []) {
    const mode = await webkit.ouvrir(l, h);
    if (!mode) { nonEssayees.push(`${l}×${h}`); continue; }
    const nom = `WebKit ${l}×${h}${mode === "cadre" ? " (dans un cadre)" : ""}`;
    const m = await page.evaluate(mesurer, VOITURE);
    const ok = controler(m, nom);
    // Le rouge monté : la seconde ligne est rouge, la première blanche
    await page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) { /* animation sans fin */ } }));
    await attendre(300);
    if (DOSSIER) await page.screenshot({ path: path.join(DOSSIER, `webkit-${l}x${h}.png`) });
    if (!ok) continue;
    const [blanche, rouge] = [await couleurs(page, m.lignes[0].zone), await couleurs(page, m.lignes[1].zone)];
    verifier(blanche.blanc > 300 && blanche.rouge === 0, `${nom} : la première ligne du titre n'est pas blanche (${blanche.blanc} points blancs, ${blanche.rouge} rouges)`);
    verifier(rouge.rouge > 300 && rouge.blanc < rouge.rouge / 50, `${nom} : la seconde ligne du titre n'est pas rouge (${rouge.rouge} points rouges, ${rouge.blanc} blancs)`);
    // Pas de trait clair vertical dans le mot rouge (défaut propre à ce moteur quand le rouge est un dessin répété)
    const trait = await coutures(page, m.lignes[1].zone);
    verifier(trait.points < 4, `${nom} : un trait clair vertical traverse le mot rouge du titre (${trait.points} points à ${trait.colonne} px du bord gauche du mot)`);
    // La voiture se voit réellement, telle qu'elle est dans le fichier de la photo
    const v = await ecartVoiture(page);
    verifier(v.ecart <= ECART_VOITURE_MAX, `${nom} : la voiture ne se voit pas comme sur la photo (${v.raison || `écart de ${v.ecart.toFixed(1)} avec le fichier après ${v.essais} essais, ${ECART_VOITURE_MAX} au plus`})`);
    if (!v.raison) verifier(v.avant <= ECART_VOITURE_MAX, `${nom} : l'avant de la voiture ne se voit pas comme sur la photo (écart de ${v.avant.toFixed(1)}, ${ECART_VOITURE_MAX} au plus)`);
    if (process.env.DETAIL) console.log(`  ${nom} : titre ${Math.round(m.tailles.titre)} px, voiture écart ${v.ecart.toFixed(2)} (${v.essais} essai(s)), ${blanche.blanc} points blancs, ${rouge.rouge} rouges`);
  }

  // 2. Le contraste réel des textes, une fois le rouge monté (le halo du titre ne se dessine pas pareil d'un moteur à l'autre)
  for (const [l, h] of process.env.FENETRES || !PARTIES.includes("2") ? [] : CONTRASTES) {
    if (!(await webkit.ouvrir(l, h))) { nonEssayees.push(`${l}×${h} (contraste)`); continue; }
    await attendre(2700);
    for (const r of await contrastes(page)) {
      verifier(r.points >= 30, `WebKit ${l}×${h} : contraste non mesuré pour ${r.nom} (texte introuvable ou invisible)`);
      if (r.points >= 30) verifier(r.p05 >= r.mini, `WebKit ${l}×${h} : ${r.nom} manque de contraste (${r.p05.toFixed(2)} pour 1 aux endroits les moins lisibles, ${r.mediane.toFixed(2)} en médiane ; il faut ${String(r.mini).replace(".", ",")} — couleur ${r.couleur})`);
      if (process.env.DETAIL) console.log(`  WebKit ${l}×${h} ${r.nom} : ${r.points} points, ${r.couleur}, médiane ${r.mediane?.toFixed(2)}, 5e centile ${r.p05?.toFixed(2)} (minimum ${r.mini})`);
    }
  }

  // 3. Le bouton du Copilote pendant qu'on fait défiler : jamais sur la voiture ni sur un texte, et là ensuite
  for (const [l, h] of process.env.FENETRES ? (process.env.FENETRES_DEFILEMENT || "").split(",").filter(Boolean).map((t) => t.split("x").map(Number)) : PARTIES.includes("3") ? DEFILEMENTS : []) {
    if (!(await webkit.ouvrir(l, h))) { nonEssayees.push(`${l}×${h} (défilement)`); continue; }
    const fin = await page.evaluate(() => Math.ceil(document.querySelector("section.hero").getBoundingClientRect().bottom + scrollY));
    let dernier = null;
    for (let y = 0; y <= fin + 240; y += 80) {
      await page.evaluate((y) => { document.documentElement.style.scrollBehavior = "auto"; window.scrollTo(0, y); }, y);
      await attendre(450);
      let e = await etatCopilote(page);
      // Le bouton apparaît en fondu : s'il doit être là et n'y est pas encore, on lui laisse le temps de finir
      // (dans cet outil, l'affichage tourne parfois au ralenti). Un bouton resté caché pour de bon échoue toujours.
      for (let k = 0; k < 5 && !e.visible && e.hautDeLaBande <= e.bouton.h - 12; k++) { await attendre(300); e = await etatCopilote(page); }
      const quoi = geneDuCopilote(e);
      if (!e.cache) verifier(!quoi, `WebKit ${l}×${h}, défilé de ${y} px : le bouton du Copilote passe sur ${quoi}`);
      if (process.env.DETAIL) console.log(`  WebKit ${l}×${h}, défilé de ${y} px : bande à ${Math.round(e.hautDeLaBande)}, bouton de ${Math.round(e.bouton.h)} à ${Math.round(e.bouton.b)}, ${e.visible ? "affiché" : e.cache ? "caché" : "en fondu"}`);
      if (e.hautDeLaBande <= e.bouton.h - 12) verifier(e.visible, `WebKit ${l}×${h}, défilé de ${y} px : la bande est montée à la hauteur du bouton du Copilote, et il est encore caché`);
      dernier = e;
    }
    verifier(dernier.visible, `WebKit ${l}×${h} : une fois le haut de page passé, le bouton du Copilote n'est pas revenu`);
  }

  await webkit.quitter();

  // 4. À forte densité de points : le titre est toujours là (blanc puis rouge), sans trait clair, la voiture aussi
  for (const [densite, fenetres] of process.env.FENETRES || !PARTIES.includes("4") ? [] : DENSITES) {
    const dense = await ouvrirWebKit(densite);
    for (const [l, h] of fenetres) {
      const mode = await dense.ouvrir(l, h);
      if (!mode) { nonEssayees.push(`${l}×${h} à la densité ${densite}`); continue; }
      const nom = `WebKit ${l}×${h}, densité ${densite}${mode === "cadre" ? " (dans un cadre)" : ""}`;
      const reelle = await dense.page.evaluate(() => devicePixelRatio);
      verifier(reelle === densite, `${nom} : la densité de points n'a pas pris (${reelle}) : le contrôle ne vérifie rien`);
      const m = await dense.page.evaluate(mesurer, VOITURE);
      if (!controler(m, nom)) continue;
      await dense.page.evaluate(() => document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) { /* animation sans fin */ } }));
      await attendre(300);
      if (DOSSIER) await dense.page.screenshot({ path: path.join(DOSSIER, `webkit-${l}x${h}-densite${densite}.png`) });
      const [blanche, rouge] = [await couleurs(dense.page, m.lignes[0].zone), await couleurs(dense.page, m.lignes[1].zone)];
      verifier(blanche.blanc > 300 && blanche.rouge === 0, `${nom} : la première ligne du titre n'est pas là (${blanche.blanc} points blancs, ${blanche.rouge} rouges) : à cette taille, le halo fait disparaître le titre`);
      verifier(rouge.rouge > 300 && rouge.blanc < rouge.rouge / 50, `${nom} : la seconde ligne du titre n'est pas rouge (${rouge.rouge} points rouges, ${rouge.blanc} blancs)`);
      const trait = await coutures(dense.page, m.lignes[1].zone);
      verifier(trait.points < 4 * densite, `${nom} : un trait clair vertical traverse le mot rouge du titre (${trait.points} points)`);
      if (process.env.DETAIL) console.log(`  ${nom} : titre ${Math.round(m.tailles.titre)} px, ${blanche.blanc} points blancs, ${rouge.rouge} rouges`);
    }
    await dense.quitter();
  }

  const { controles, echecs } = bilan();
  if (nonEssayees.length) console.log(`Tailles que WebKit n'a pas pu prendre (non essayées) : ${nonEssayees.join(", ")}`);
  console.log(`${controles} contrôles, ${echecs.length} échec(s).`);
  for (const e of [...new Set(echecs)]) console.log("  ✗ " + e);
  process.exit(echecs.length ? 1 : 0);
})().catch((e) => { console.error("ERREUR", e.message); process.exit(2); });
