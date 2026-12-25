// Voiture 3D du haut de l'accueil, « détourée » : rendue sur fond transparent, sans décor,
// pour passer devant le titre géant. Le défilement de la page la fait tourner. Modèle : car.js.
import * as THREE from "three";
import { makeCar } from "./car.js";

const CHAMP = 22; // champ vertical de la caméra, en degrés (longue focale : peu de déformation)
const RAYON = 2.95; // rayon (m) du cercle au sol qui contient la voiture, marge comprise
const CIBLE_Y = 0.7; // hauteur visée : laisse de la place sous les roues les plus proches

export function initHero3D(canvas, { reducedMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio(), 0.02).texture;
  scene.environmentIntensity = 1;

  const camera = new THREE.PerspectiveCamera(CHAMP, 2, 0.1, 200);
  let distance = 8;

  // Éclairage de studio : une grande douche de lumière et un contre-jour
  const key = new THREE.SpotLight(0xffffff, 260, 34, 0.6, 0.85, 1.6);
  key.position.set(1.5, 10, 4);
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.5);
  rim.position.set(6, 3, -6);
  scene.add(rim);

  // Voiture + ombre de contact (l'ombre assombrit ce qui se trouve derrière : les lettres du titre)
  const rig = new THREE.Group();
  const car = makeCar();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 6.9),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  rig.add(car.group, shadow);
  scene.add(rig);
  const spins = [];
  rig.traverse((o) => { if (o.name === "spin") spins.push(o); });

  let progress = 0;
  let shown = 0;
  let running = true;
  let raf = 0;
  const souris = { x: 0, y: 0 }; // position visée (−1 … 1)
  const suivi = { x: 0, y: 0 }; // position amortie
  const clock = new THREE.Timer();
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Distance telle que la voiture tienne dans la largeur du cadre, quel que soit son angle
    const demiChampH = Math.atan(Math.tan(THREE.MathUtils.degToRad(CHAMP / 2)) * camera.aspect);
    distance = RAYON / Math.sin(demiChampH);
  }

  /** Calcule la pose du moment et dessine une image. */
  function rendre() {
    clock.update();
    const t = clock.getElapsed();
    // Le mouvement suit le défilement avec un léger amorti (effet « glissé »)
    shown += (progress - shown) * (reducedMotion ? 1 : 0.08);
    suivi.x += (souris.x - suivi.x) * 0.06;
    suivi.y += (souris.y - suivi.y) * 0.06;
    const p = ease(Math.min(1, Math.max(0, shown)));

    // Départ en vue trois-quarts avant, puis un tour presque complet ; la voiture suit un peu la souris
    rig.rotation.y = -1.95 + p * Math.PI * 1.7 + suivi.x * 0.09 + (reducedMotion ? 0 : Math.sin(t * 0.4) * 0.035);
    for (const s of spins) s.rotation.x = -p * 14 * s.parent.userData.dir;

    const elev = lerp(0.16, 0.1, p) - suivi.y * 0.03;
    const az = 0.55;
    camera.position.set(Math.sin(az) * distance * Math.cos(elev), CIBLE_Y + distance * Math.sin(elev), Math.cos(az) * distance * Math.cos(elev));
    camera.lookAt(0, CIBLE_Y, 0);

    renderer.render(scene, camera);
  }
  function frame() {
    rendre();
    if (running && !reducedMotion) raf = requestAnimationFrame(frame);
  }

  // Changer la taille efface l'image : on redessine aussitôt (sans lancer une seconde boucle)
  new ResizeObserver(() => { resize(); rendre(); }).observe(canvas);
  if (!reducedMotion) {
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      souris.x = (e.clientX / window.innerWidth) * 2 - 1;
      souris.y = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
  }
  const io = new IntersectionObserver(([entry]) => {
    const visible = entry.isIntersecting && !document.hidden;
    if (visible && !running) { running = true; frame(); }
    if (!visible) { running = false; cancelAnimationFrame(raf); }
  });
  io.observe(canvas);

  resize();
  frame();

  return {
    setProgress(p) {
      progress = p;
      if (reducedMotion) rendre();
    },
  };
}

/**
 * Studio photo virtuel : une pièce sombre et des boîtes à lumière. C'est ce que la
 * carrosserie reflète ; les longs reflets glissent sur la peinture quand la voiture tourne.
 */
function studio() {
  const env = new THREE.Scene();
  const light = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide });
  env.add(new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: 0x0b0b0d, side: THREE.BackSide })));
  const box = (w, h, mat, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(...pos);
    m.lookAt(0, 0.8, 0);
    env.add(m);
  };
  box(2, 16, light(6, 6, 6), [0, 9, 0]); // grande boîte au plafond
  box(1, 16, light(5, 5, 5.3), [-6, 8, 0]); // deux bandes fines de part et d'autre
  box(1, 16, light(5, 5, 5.3), [6, 8, 0]);
  box(14, 4, light(6, 5.6, 5.2), [-13, 3, 2]); // panneaux latéraux
  box(14, 4, light(5.2, 5.6, 6), [13, 3, -2]);
  box(20, 6, light(4.2, 4.2, 4.2), [7.5, 4, 12]); // derrière la caméra
  box(10, 2.5, light(3, 3, 3), [-4, 2.5, -14]); // contre-jour
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x151517 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.5;
  env.add(ground);
  return env;
}

/** Ombre de contact douce, à la forme de la voiture. */
function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 512;
  const ctx = c.getContext("2d");
  // Le rectangle est dessiné hors champ : seule son ombre floue est visible
  ctx.shadowColor = "rgba(0,0,0,0.95)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetX = 600;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.roundRect(-600 + 52, 60, 152, 392, 46);
  ctx.fill();
  ctx.fill();
  return new THREE.CanvasTexture(c);
}
