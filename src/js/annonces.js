// Annonces de la semaine (public/data/annonces.json, écrit par l'agent planning).

/**
 * Vrai tant que la semaine publiée n'est pas terminée (jusqu'au dimanche inclus).
 * Évite d'afficher sur le site les changements d'une semaine déjà passée.
 */
export function planningAJour(data, maintenant = new Date()) {
  const fin = data?.semaine?.fin;
  if (!fin) return true;
  const p = (n) => String(n).padStart(2, "0");
  const aujourdhui = `${maintenant.getFullYear()}-${p(maintenant.getMonth() + 1)}-${p(maintenant.getDate())}`;
  return aujourdhui <= fin;
}
