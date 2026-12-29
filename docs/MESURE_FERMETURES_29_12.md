# Fermetures de GR dans OpenStreetMap : la mesure du 29/12

Issue #1100, première partie de #804. Relevé du 29/12/2026 sur un miroir
public d'Overpass (données du 22/12), par `scripts/fermetures-de-gr.mjs`.
Données © les contributeurs d'OpenStreetMap, ODbL.

## Ce qui est mesuré

GR et réseau international (`network` à `nwn` ou `iwn`) par département, puis
quatre GR entiers. Un chemin peut compter dans un département et dans un GR.
« GR 7 » prend aussi le GR 7 espagnol, qui porte le même numéro.

| Lieu | Chemins | `access=no` | dont ouverts par `foot` | `foot=no` | `highway=construction` | `access=private` | `access:conditional` | Retenus fermés à pied |
|---|---|---|---|---|---|---|---|---|
| Alpes-Maritimes | 3 704 | 9 | 7 | 0 | 2 | 0 | 5 | 0 |
| Hérault | 2 323 | 6 | 5 | 0 | 0 | 0 | 0 | 0 |
| Finistère | 7 414 | 15 | 4 | 3 | 0 | 4 | 9 | 9 |
| Hautes-Alpes | 3 277 | 3 | 2 | 0 | 0 | 0 | 6 | 0 |
| Isère | 3 982 | 12 | 8 | 6 | 0 | 6 | 13 | 2 |
| GR 52A | 651 | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| GR 653A | 1 921 | 2 | 2 | 0 | 0 | 2 | 0 | 0 |
| GR 7 | 9 127 | 17 | 15 | 1 | 0 | 9 | 0 | 2 |
| GR 34 | 10 971 | 103 | 74 | 6 | 0 | 12 | 11 | 23 |

`foot:conditional` : aucun. `abandoned:highway` et `disused:highway` : six
chemins en tout.

**29 chemins distincts sont retenus, un seul porte un `check_date`**, et 11 une
note écrite. Environ deux chemins sur mille au plus : peu, mais ce sont de vraies
fermetures.

- GR 34, cap Fréhel : trois chemins fermés après l'incendie, avec l'adresse de
  l'avis de la commune.
- Isère, dent de Crolles : le sentier du Trou du Glaz, fermé après l'éboulement
  de novembre 2025, avec l'avis du parc.
- GR 34, marais du Pusmen : « accès définitivement interdit ».

Les cas cités dans #804 ne ressortent pas tous. Rien sur le GR 52A, le GR 653A
ni la partie française du GR 7 dans l'Hérault : OpenStreetMap ne sait pas tout,
et l'application devra le dire.

## La liste retenue

Un chemin est fermé à pied quand `foot` ne l'ouvre pas (`yes`, `designated`,
`permissive`, `destination`, `official`) **et** que l'une de ces lignes est
vraie :

1. `highway=construction` ;
2. `foot=no` sur un chemin où l'on marche (`path`, `footway`, `track`, `steps`,
   `bridleway`) ;
3. `access=no` sur un tel chemin, sans qu'un vélo, un cheval, un bus ou une
   voiture y soit admis.

Ce qui est écarté, après lecture des chemins un à un :

| Étiquette | Pourquoi |
|---|---|
| `foot=no` sur une route ou une piste cyclable | Il parle de la chaussée : rue Général de Gaulle (D 523a), piste des Jeux olympiques à Grenoble. |
| `access=no` avec `motor_vehicle=yes` ou `bicycle=designated` | Il règle les véhicules : boucles de Carantec, voies cyclables. |
| `highway=construction` avec `foot=yes` | Contradictoire (piste de Théoule) : on suit `foot`, qui parle du marcheur. |
| `access=private` | Un GR passe souvent chez quelqu'un avec son accord, que l'étiquette ne dit pas. |
| `access:conditional` | Surtout des cols fermés l'hiver aux voitures. Une exception utile : huit chemins du Finistère interdits du 15 décembre au 15 mars par arrêté. À reprendre à part, avec la lecture des dates. |
| `abandoned:highway`, `disused:highway` | Ce qu'était la voie avant de devenir un sentier. |

## Ce que la mesure ne dit pas

- Aucun chemin n'a été vérifié sur place. Dix-sept des 29 ne portent ni note ni
  date : on ne sait pas s'ils sont encore fermés.
- Un cas au moins est périmé : un chemin du golfe du Morbihan dit « fermé
  jusqu'au 31/12/2024 ». La date de dernière modification du chemin devra
  accompagner l'avis (#1101).
- Les extraits de zone ne gardent ni `access` ni `foot`. Depuis #1101, ils
  gardent la fermeture qu'on en a lue, son motif et sa date.
