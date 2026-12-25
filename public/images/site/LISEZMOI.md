# Photos du site

Déposez vos photos dans ce dossier **avec exactement ces noms** : elles s'affichent automatiquement
au prochain `npm run build` (ou déploiement). Tant qu'une photo manque, un dégradé rouge ou l'initiale s'affiche.

| Fichier | Où | Format conseillé |
|---|---|---|
| `hero-voiture.webp` | Haut de l'accueil : image fixe de la voiture 3D, sur fond transparent (affichée tout de suite, puis remplacée par la 3D) | 1600 × 800 px, fond transparent. À refaire si la voiture 3D change : `node outils/affiche-voiture.cjs` (mode d'emploi en tête du fichier) |
| `flotte.jpg` | Accueil, grande tuile « Toute une flotte » + image de partage sur les réseaux | Paysage, 1600 px de large minimum |
| `flotte-960.jpg` | Galerie de la page Permis & tarifs (version allégée de `flotte.jpg`) | Paysage, 960 px de large |
| `parking.jpg` | Accueil, tuile « Rendez-vous sur le parking » + galerie | Paysage 3:2 |
| `salle-code.jpg` | Accueil, tuile « Le code en salle » + galerie | Paysage 4:3, 1200 × 900 px |
| `salle-code-affiche.jpg` | Page Code et galerie (affiche de la salle de code) | Portrait |
| `belleville.jpg` | Accueil, bloc Belleville-en-Beaujolais + galerie (affiche de la seconde agence) | Portrait |
| `equipe-toufik.jpg` | Accueil, cercle de l'équipe | Carré, 800 × 800 px, visage centré |
| `equipe-soraya.jpg` | idem | idem |
| `equipe-mohamed.jpg` | idem | idem |
| `equipe-malorie.jpg` | idem | idem |
| `equipe-bernadette.jpg` | idem | idem |
| `equipe-marie.jpg` | idem | idem |
| `equipe-soyifidine.jpg` | idem (**manquante** : l'initiale « S » s'affiche) | idem |
| `equipe-igor.jpg` | idem | idem |

Les portraits de l'équipe, la photo du parking, l'affiche de la salle de code et celle de Belleville viennent du site
officiel https://autoecoleautonome.com/ (décembre 2026).

Le logo (rouge, versions fond clair et fond sombre) est dans `public/images/marque/`, les logos des labels et
partenaires dans `public/images/partenaires/`.

Conseils : photos nettes et lumineuses, JPG de moins de 500 Ko (compressez sur squoosh.app),
et accord écrit des personnes photographiées.
