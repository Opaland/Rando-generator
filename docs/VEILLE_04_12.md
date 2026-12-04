# Veille du 04/12/2026 : ce qui manque, au-delà du besoin initial

Demande de Cédric (04/12) : le besoin initial (savoir quelle part d'un
itinéraire balisé on a parcourue) est résolu ; que font les projets voisins,
et que manquerait-il ? Les autres applications sont presque toutes libres ou
gratuites : ce ne sont pas des concurrents, ce sont des pistes.

Fait suite à `CONCURRENTS_27_08.md` et `VEILLE_CONCURRENTIELLE_17_10.md`.
Les limites de `FEUILLE_DE_ROUTE.md` (« Ce qu'on ne fera pas ») tiennent :
pas de navigation, pas de compte ni de serveur, pas de télémétrie, pas de
classement ni de comparaison entre personnes. Chaque piste ci-dessous a été
taillée pour y tenir ; celles qui pourraient en sortir portent le libellé
`question`.

## Ce que font les voisins en 2026

| Projet | Ce qui est neuf | Ce que Sentiers en retient |
|---|---|---|
| Wandrer | champ de données Garmin qui compte les chemins nouveaux pendant la sortie (nov. 2026) ; tracé qui couvre le plus de routes nouvelles ; « Biggest Blob » ; mode « cette année » ; EuroVelo | #801, #802, #803, #807, #808 ; commentaire sur #152 |
| Via (libre) | suivi de grands itinéraires dans sept pays, sur les données de Waymarked Trails | #808 |
| Trailmarker, Waypoint | regroupement des segments OSM par nom ; pourcentage le long d'un sentier en direct | déjà couvert par la progression |
| MaRando → Suricate | signalement officiel d'un problème de balisage | #800 |
| Comités FFRandonnée | fermetures et déviations de GR publiées en pages HTML, sans flux (GR 52A, GR 653A, GR 7, GR 34, GR 5) | #804 (`question`) |
| Geotrek | plus de 170 structures, plus de 10 000 itinéraires de référence, schéma national en cours | #806 (`question`), englobe #88 |
| Peakbagging (Peakbagger, Summitry, TopOut), Club des Cent Cols | collections de sommets et de cols, souvent sans compte | #805 (`question`) |
| Visorando, Komoot, AllTrails | cartes hors ligne, envoi vers la montre | déjà ouvert : #14, #93 ; #801 pour l'export |

## Les issues ouvertes

| Issue | Piste | Priorité | Décision attendue |
|---|---|---|---|
| #800 | Signaler un problème de balisage (lien vers Suricate) | P2 | non |
| #801 | Exporter en GPX ce qu'il reste d'un objectif | P2 | non |
| #802 | Proposer la portion qui fait le plus avancer un objectif | P2 | non |
| #803 | Progression sur une période | P3 | non |
| #804 | Fermetures et déviations de GR | P1 | **oui** : la source |
| #805 | Collections : sommets, cols, refuges | P3 | **oui** : périmètre, distance |
| #806 | Geotrek au-delà du Pilat | P2 | **oui** : licences, ordre |
| #807 | Plus grand morceau d'un seul tenant | P3 | **oui** : écart de contact (§2) |
| #808 | Itinéraires européens (`iwn`) | P3 | non (mesurer d'abord) |

## Ce que cette veille ne vaut pas

Elle repose sur des pages publiques lues le 04/12, pas sur un usage des
applications citées. Les chiffres de Geotrek et de Suricate sont ceux que
leurs éditeurs publient. Aucune API publique de Suricate ni aucun flux de
fermetures n'a été trouvé : c'est une absence constatée, pas une preuve
d'absence. Et l'utilité de chaque piste reste à éprouver avec une vraie
personne (§10).
