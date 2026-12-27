# Changelog

Deux parties, et les quatre mêmes rubriques dans chacune.

- **Moteur** : ce qui calcule et nourrit — matching, complétion, données et
  sources.
- **Applicatif** : ce qu'on voit et manipule — écrans, commandes, textes.

Les rubriques :

- **Nouveautés — features** : ce qu'une personne peut faire ou voir de plus.
- **Nouveautés — enablers** : ce qui prépare une feature sans changer encore
  l'usage.
- **Bugs corrigés**
- **Nouveautés — technical enablers** : outillage, CI, tests, dette.

Chaque PR ajoute sa ligne, avec son numéro. L'historique commence au
23/12 : ce qui précède se lit dans les PR fusionnées.

## Depuis le 23/12

### Moteur

#### Nouveautés — features

- Réseau PDIPR des Côtes-d'Armor en fond, avec sa zone (#888).
- Réseau PDIPR du Finistère en fond, avec sa zone (#902).
- Le réseau du Département est compté à part : ce que les traces en ont
  parcouru, en kilomètres, avec la règle d'appariement des itinéraires (#917).

#### Nouveautés — enablers

- Textes de la nuit : le découpage du GR 20 en étapes est écrit par Claude
  (#901), puis celui de trois parties du GR 70.

#### Bugs corrigés

- Le total en kilomètres du bilan et des réseaux est la longueur réelle
  des chemins : il la dépassait jusqu'à +26 % sur un sentier en tronçons
  courts. Le parcouru en est la part que dit le pourcentage, lequel ne
  change pas (#966).
- Points d'intérêt : les couchages sont demandés à part (#906).
- Export Strava : les parcours planifiés du dossier `routes/` ne sont plus
  importés comme des sorties (#910, première partie).
- Un GR découpé en relations de relations arrive entier : la recherche
  « GR 34 » ne rendait rien, le GR 70 avait un trou de deux étapes, le GR 5
  six tronçons sur vingt-sept (#912).
- Les tronçons sans nom d'un réseau de sentiers sont rangés sous leur
  réseau : l'Isère passe de 5 346 « itinéraires » à 434 (#911, la cause).

#### Nouveautés — technical enablers

_Rien pour l'instant._

### Applicatif

#### Nouveautés — features

- Pendant une sortie enregistrée, l'écran ne s'éteint plus tout seul quand
  le navigateur l'accepte, et l'écran de la sortie dit s'il l'a accepté
  (#913).
- « Je viens de Strava » : le chemin pas à pas pour récupérer son archive,
  déplié là où l'on importe (#914).
