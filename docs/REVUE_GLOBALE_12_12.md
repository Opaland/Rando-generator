# Revue globale du 12/12/2026

Demande de Cédric (12/12) : « une code review globale sur l'application ».
Revue de l'application entière sur `main` (675d2b6), pas des diffs (CLAUDE.md
§8). Précédente : `REVUE_GLOBALE_30_10.md`.

Quatre regards :
- les étapes mécaniques de la skill `revue-globale` ;
- une revue de code de `src/core`, `src/lib` et `src/store` (`code-review`, niveau `high`) ;
- l'agent `relecteur-de-promesses` (textes et personas) ;
- l'agent `chasseur-de-jumeaux` (règles écrites deux fois).

Les quatre constats high ont été revérifiés à la main dans le code avant d'ouvrir les issues (§1bis). Le reste est marqué « lu » dans les issues quand il n'a pas été rejoué.

## Déploiement

`main` est verte : CI, déploiement, et « Textes de la nuit » chaque nuit depuis le 08/12.

## Ce qui a été trouvé

| Issue | Constat | Gravité | État |
|---|---|---|---|
| #834 | Étapes calées sur un couchage : pourcentage, arrivée et cadrage de l'ancienne tranche | high | vérifié |
| #835 | Restauration : numéros perso non entiers (`-1e999` → `-Infinity`), déclarations collées au mauvais itinéraire, `times` non validé | high | vérifié (1, 2), lu (3) |
| #836 | Une trace de 150 000 points ou plus bloque tout le calcul (`push(...)`) | high | mesuré sous Node |
| #837 | Les points d'intérêt de l'ancienne zone restent après un changement de zone | medium | lu, à reproduire |
| #838 | Deux mesures de distance comparées dans le calage des couchages (§4ter) | medium | `question` (§2) |
| #839 | Le bilan d'une sortie, calculé autrement que la progression (§4ter) | medium | lu |
| #840 | « Aucune trace ne quitte votre appareil » contre les itinéraires importés envoyés à Overpass et à l'IGN ; six phrases périmées | medium et low | lu |
| #841 | Règles jumelles : `fichierPubliable` ne lit pas le registre, plafonds annoncés en dur, attente du focus de 300 s contre 2 × 180 s… | medium et low | mesuré |
| #842 | Constats low du code (`lienSortant`, restauration concurrente) | low | lu |

Aucun de ces défauts n'est récent. Les trois premiers touchent des calculs ou des données que la personne garde : ils passent avant la vague 2 de l'audit.

## Mesuré sans rien trouver

- **Injection**.
  - `setHTML` (le popup des points d'intérêt) échappe le nom, le type et la capacité.
  - Le crédit posé en `innerHTML` par MapLibre ne laisse passer que les sources embarquées connues.
  - Les liens dynamiques passent par `lienSortant` (`http(s)` seulement) ou sont des constantes.
  - Aucun `eval`, aucun `new Function`, aucun `dangerouslySetInnerHTML`.
- **`npm audit --omit=dev`** : 0 vulnérabilité.
- **Ce qui sort**. `deploy/csp.conf` et `journalSortant.ts` nomment les mêmes hôtes. Aucun appel réseau ajouté depuis le 30/10 n'est hors liste. Ni `sendBeacon`, ni `WebSocket`, ni `EventSource`.
- **Textes de la nuit**. La clé reste dans une seule étape, en lecture seule. Les textes sont sur leur propre branche, et le journal des dépenses n'est pas publié. Aucun texte n'est encore affiché (#796).
- **Plafonds Claude**. Les nombres annoncés et les constantes sont d'accord aujourd'hui : rien ne les garde, voir #841. `FLUX_A_CLE` nomme exactement les trois flux à clé.
- **Données PDIPR**. Les onze départements concordent dans le code, les données, les crédits, le README et `PERSONAS.md`. Aucun fichier PDIPR n'est précaché.
- **Surface d'API** :
  - `npm run ports` : 50 ports sur 9 tranches, toutes appelées ;
  - aucun export mort dans douze modules critiques. Le script avait signalé `JournalDeDepense` et `tronconsRestants` : vérifiés à la main, ils servent dans leur propre fichier ;
  - les exports qui ne servent qu'aux tests sont des parties pures testées seules.

## Dette, chiffrée

| Fichier | 30/10 | 12/12 |
|---|---|---|
| `appStore.ts` | 1 104 | 1 103 |
| `ItineraryDetail.tsx` | 779 | 789 (+1,3 %) |
| `matching.ts` | 747 | 747 |
| `overpass.ts` | 733 | 809 (+10,4 %) |

`src/` compte 34 693 lignes.

## Poids livré

| | 30/10 | 12/12 |
|---|---|---|
| `MapView-*.js` | 961 ko | 961 ko |
| `index-*.js` | 427 ko | 459 ko (+7,5 %) |
| `dist/` | 6,6 Mo | 17 Mo, dont 14 Mo de données PDIPR (non précachées) |
| `contours-de-zone.json` (précaché) | 284 ko, 84 ko compressés | 379 ko (+33,5 %), 114 ko compressés |
| Précache total | — | 20 fichiers, 3,09 Mo bruts |

Le SDK d'Anthropic (367 ko, 79 ko compressés) reste hors précache.

La croissance de `dist/` et des contours suit les départements ajoutés par la routine PDIPR. Elle se fait sans coût au premier chargement, sauf pour les contours, qui grossissent à chaque zone : à suivre si la routine continue sur toute la France.

## Ce que cette revue ne vaut pas

- Aucun test e2e n'a été lancé pour les constats lus.
- Les constats marqués « lu » doivent être reproduits avant tout correctif (§1).
- Le contraste du liseré sur les tuiles réelles et les parcours avec une vraie personne restent hors de portée (§10).
