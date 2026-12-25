// Haut de la page d'accueil : étapes au défilement et branchement de la voiture 3D.

/** Étape active (0 … n−1) pour une progression de défilement p comprise entre 0 et 1. */
export function etapeHero(p, n = 3) {
  if (!(p > 0)) return 0;
  return Math.min(n - 1, Math.floor(p * n));
}
