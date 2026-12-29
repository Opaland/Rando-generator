# Largeur des chemins dans OpenStreetMap : la mesure du 29/12

Issue #1115. Relevé du 29/12/2026 sur un miroir public d'Overpass, par
`scripts/largeur-des-chemins.mjs`. Données © les contributeurs
d'OpenStreetMap, ODbL.

Part de la **longueur** des chemins membres d'un itinéraire de randonnée
(`route=hiking` ou `foot`), par département. La dernière colonne ne compte que
les sentiers, chemins, allées et escaliers.

| Département | Longueur | `width` | `est_width` seul | `surface` | `width`, sentiers seuls |
|---|---|---|---|---|---|
| Loire | 1 019 km | 5,3 % | 0,0 % | 47,4 % | 2,7 % |
| Isère | 6 321 km | 8,0 % | 0,0 % | 47,2 % | 10,1 % |
| Finistère | 3 150 km | 14,5 % | 1,3 % | 54,0 % | 19,3 % |
| Vosges | 4 980 km | 6,7 % | 0,0 % | 39,3 % | 8,6 % |
| Yvelines | 1 052 km | 4,4 % | 0,0 % | 47,9 % | 5,4 % |

L'Hérault n'a pas répondu en huit essais.

## Ce qu'on en fait

- **Pas de filtre** : il trancherait sur 4 à 15 % de l'information en laissant
  croire qu'il tranche sur tout.
- **Une ligne sur la fiche**, sous le sol : la plus petite largeur connue,
  toujours avec la part de la longueur où elle l'est. Sans rien de connu, la
  ligne dit « largeur inconnue ».
- `est_width` n'est pas lu.

## Ce que la mesure ne dit pas

- Si les largeurs écrites sont justes : aucune n'a été vérifiée sur place.
- La part de la longueur illisible (« 2-3 », « <1 ») n'est pas comptée à part.
  L'application la range avec l'inconnu.
