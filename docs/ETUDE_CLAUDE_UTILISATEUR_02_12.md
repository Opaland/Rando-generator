# Claude pour l'utilisateur final : ce qui existe ailleurs, ce qui manque ici

Demande de Cédric (02/12) : maintenant que le dépôt a une clé, où un appel à
Claude apporterait-il **à l'utilisateur** des informations, des analyses,
« des choses en plus » ? Avec une veille du web et un audit de
l'application.

Cette note sert à décider, pas à promettre : rien n'y est livré, et chaque
piste retenue deviendra une issue **après** le choix de Cédric.

---

## 0. Ce que la clé du dépôt ne peut pas faire

La clé posée le 02/12 (`ANTHROPIC_API_KEY`, secret du dépôt) ne peut **jamais**
servir à un utilisateur au moment où il se sert de l'application :

- le site est statique et public : une clé envoyée au navigateur serait
  lisible par tous, et dépensée aux frais de Cédric ;
- un relais qui l'utiliserait pour tous serait un serveur, contre la promesse
  écrite en tête de l'écran (« aucun compte, aucun serveur ») et dans
  `public/pourquoi.html`.

Il reste donc deux formes, et deux seulement :

| Forme | Qui paie | Ce qui part | Exemple existant |
|---|---|---|---|
| **À la demande, avec la clé de chacun** | l'utilisateur, quelques centimes | sa question et des totaux, jamais une trace (`CeQuiSort.tsx`) | bilan de saison, récit de sortie, questions (#673) |
| **Généré une fois, en CI, avec la clé du dépôt** | Cédric, une fois | rien de l'utilisateur : des faits publics | — |

---

## 1. Ce qui existe ailleurs (veille du 02/12)

Sources citées par URL dans le rapport de veille ; [É] éditeur, [P] presse,
[U] utilisateurs.

| Application | Fonction d'IA | Ce qu'on en dit |
|---|---|---|
| **AllTrails Peak** (79,99 $/an) | modifier un itinéraire (raccourcir, moins de D+, « plus pittoresque »), découpage en étapes | [P] l'option pittoresque gonfle parfois D+ et distance ; les secours de Colombie-Britannique s'inquiètent d'une confiance aveugle |
| **AllTrails + Apple Intelligence** | questions sur un sentier (chiens, parking), **sur l'appareil, hors ligne** | aucun retour indépendant |
| **AllTrails, Komoot dans ChatGPT / Claude** | chercher un itinéraire en langage naturel | [P] BikeRadar, Rennrad-News : « utilité douteuse », propositions basiques |
| **Strava Athlete Intelligence** (abonnés) | résumé texte de chaque activité, tendances | [P] « paraphrase les données », « inutile » ; erreurs factuelles ; polémique sur le consentement |
| **Garmin Connect+ Active Intelligence** (6,99 $/mois) | messages quotidiens | [P] « hilarant de nullité », « reformule des constats maigres » |
| **HiiKER TrailGPT** | questions-réponses sur un sentier | [P] **trois longueurs différentes** pour le même sentier, toutes fausses |
| **Coros, Strava (MCP)** | brancher ses données sur ChatGPT ou Claude | Coros n'envoie **que des résumés**, ni trace ni flux — apprécié |
| Visorando, Wikiloc, Gaia GPS, Relive | aucune IA générative trouvée | — |

**Aucune application web statique, sans compte, avec la clé de l'utilisateur,
n'a été trouvée dans le domaine.** Le positionnement de Sentiers est rare.

**Incidents connus** (tous avec des assistants généralistes, aucun établi
contre une fonction d'application) : Lions Bay 2025 (neige ignorée), Tatras
juillet 2026 (« raccourci » par un passage d'escalade, hélicoptère), Mount
Shasta 2026 (eau et nourriture sous-estimées). Le parc de Grand Teton passe de
0 à 26 % de visiteurs qui s'informent par l'IA en un an (High Country News,
23/10/2026).

### Les quatre leçons qui comptent ici

1. **Le reproche n° 1 est la paraphrase, pas l'erreur.** Un texte qui redit
   l'écran n'apporte rien. Une fonction ne vaut que si elle dit ce que les
   chiffres seuls ne disent pas.
2. **Les chiffres inventés sont la faute la plus visible.** La règle de
   Sentiers — le code calcule, Claude écrit, chaque nombre est revérifié
   (`verdictDuTexte`) — répond exactement à TrailGPT. C'est à garder partout.
3. **Ne jamais laisser le modèle proposer un tracé, un raccourci, une
   quantité à emporter ou un conseil de conditions.** Tous les incidents
   graves viennent de là. Le modèle **choisit et explique parmi ce que le code
   a trouvé** ; il ne crée pas de chemin.
4. **Ce qui part se dit avant, et se minimise.** Coros (des résumés seulement)
   est loué ; Strava (tout, y compris le GPS) est critiqué. Sentiers montre
   déjà les faits avant l'envoi (`RedactionClaude.tsx`) : à garder.

---

## 2. Ce qui manque dans Sentiers (audit du 02/12)

L'application calcule déjà beaucoup de faits qu'aucun texte ne relie :
complétion et tronçons restants (`objectifs.tronconsRestants`), effort estimé
(`discovery.itineraryFacts`), pente maximale (`pente`), revêtement
(`revetement`), points d'eau, abris et points de vue avec leur détour
(`poiDistance`, `poisDeZone`), couchages le long du tracé
(`stages.couchagesLeLongDuTrace`), étapes (`stages.buildStages`), prochaines
sorties (`nextOuting.suggestNextOutings`).

Les manques déjà écrits, que Claude pourrait combler :

- **`docs/IA_LOCALE.md` §3**, les questions « qui n'ont aujourd'hui aucune
  réponse dans l'application » : « une boucle de trois heures pas trop raide,
  avec de l'eau », « où dormir entre le kilomètre 40 et le kilomètre 60 »,
  « qu'est-ce qui me reste à faire près de chez moi », « un sentier à l'ombre
  pour un jour de canicule ». La phrase de « Trouver une sortie »
  (`intention.ts`) n'en lit qu'une partie : rien sur l'eau, la pente, le
  couchage.
- **Nadia** (`PERSONAS.md`) : écarter d'un coup ce qui monte à plus de 8 % —
  aucun filtre de pente n'existe.
- **Bernard** : au-delà de cinq ou six objectifs, rien ne les ordonne.
- **Théo, Jeanine** : les chiffres d'une fiche parlent mal ; le vocabulaire
  (GR, GRP, PR, D+) est celui du milieu.

Et une contradiction à corriger quelle que soit la décision : **`IA_LOCALE.md`
affirme « aucun appel réseau vers un service d'IA, jamais »**, et
`ETUDE_NETATMO_10_11.md` recommande de « garder la promesse » — or #673 a livré
Claude avec la clé de chacun. Ces deux documents disent aujourd'hui le
contraire de l'application (§4bis).

---

## 3. Les pistes, rangées par valeur

### Piste A — « Trouver une sortie » en langage libre (recommandée en premier)

La question de l'utilisateur, telle qu'il la dit — « une boucle de trois
heures pas trop raide, avec de l'eau, à moins de 20 km » — est traduite par
Claude en **appels aux fonctions qui existent déjà** (filtres de
`discovery.ts`, détours de `poisDeZone`, couchages, prochaines sorties), sur
le modèle de `QuestionsClaude` et de ses outils. Le résultat est **une liste
d'itinéraires balisés réels, calculée par le code**, que Claude explique en
deux ou trois phrases vérifiées.

- **Valeur** : la plus haute — elle répond aux quatre questions de
  `IA_LOCALE.md` restées sans réponse depuis le 24/08, et évite que Jeanine
  ait à comprendre seize filtres.
- **Leçon 3 tenue** : le modèle ne crée aucun chemin, il choisit des filtres ;
  l'itinéraire vient d'OSM ou d'un PDIPR, balisé. Toute question « par où
  passer », « combien d'eau », « est-ce dangereux » reçoit un refus et le
  renvoi au balisage et aux sources officielles.
- **Ce qui part** : la question et des faits **publics** d'itinéraires
  (distance, D+, sol, nombre de points d'eau). La position ne part pas : les
  distances sont calculées sur l'appareil, seule la distance part.
- **À décider** : faut-il des filtres neufs que Claude pourrait appeler (pente
  maximale, pour Nadia ; couchage entre deux kilomètres) — ce sont des
  fonctions du code, à écrire de toute façon.

### Piste B — « Comment finir ce GR » (objectifs de Bernard)

Pour un itinéraire épinglé : les tronçons restants
(`objectifs.tronconsRestants`), leur longueur, leur accès, les couchages
proches, et une proposition d'ordre de sorties — chiffrée par le code,
racontée par Claude. Et, pour la liste d'objectifs : lequel avancer ensuite.

- **Valeur** : bonne pour Bernard, qui a le cas ; elle n'est pas une
  paraphrase (l'ordre et le regroupement n'existent nulle part à l'écran).
- **Leçon 3** : un tronçon restant est un morceau d'itinéraire balisé, pas un
  tracé inventé.

### Piste C — Améliorer ce qui existe contre la paraphrase

Le bilan et le récit (#673) sont exposés au reproche n° 1. Ce qui les rendrait
utiles : une **comparaison** (l'année précédente est déjà dans
`faitsDeSaison`), un **fait que l'écran ne montre pas** (le premier GR
dépassé, le tronçon jamais parcouru le plus proche). Et une **notation locale**
« utile / pas utile », sans serveur, pour savoir si les textes servent.

### Piste D — Textes générés en CI (présentation d'itinéraires et de zones)

Une présentation courte de chaque itinéraire mis en avant et de chaque zone,
générée une fois avec la clé du dépôt, publiée comme donnée.

- **Valeur** : moyenne, et menacée par le reproche n° 1 — une présentation de
  « 42 km, 1 800 m de D+ » redit la fiche.
- **À décider** : le statut des textes tirés de données OSM (ODbL) et PDIPR,
  leur attribution.
- **Déconseillée pour l'instant.**

### Pistes écartées

- **Tout conseil de sécurité, de météo, de difficulté ressentie, de matériel
  ou de quantité** (leçon 3, incidents de 2025-2026).
- **Une IA qui trace ou modifie un itinéraire** (AllTrails Peak) : c'est la
  forme la plus critiquée et la plus dangereuse.
- **Un relais avec la clé de Cédric** (§0).
- **Un modèle sur l'appareil** (AllTrails + Apple, WebLLM) : apprécié pour le
  hors ligne, mais `IA_LOCALE.md` §2 a mesuré 2,1 Go pour générer du texte
  dans un navigateur ; la qualité des petits modèles n'est pas mesurée. Reste
  une piste à mesurer, pas à livrer.

---

## Décision de Cédric, 04/12

Cédric veut que Claude serve **tout le monde**, et non plus seulement qui a sa
propre clé. Une clé dans l'application étant publique (§0), deux formes ont
été proposées : un relais qui garde la clé, ou le modèle de l'application
Netatmo (`Opaland/Netatmo`, `collector/claude.py`), où la clé reste un secret
GitHub et où Claude écrit **la nuit, en CI**, des textes que l'application
affiche. **Cédric a retenu le modèle Netatmo seul** : pas de serveur, la
promesse ne change pas.

- Budget : **0,50 $ par jour** pour ces textes (Cédric, 04/12).
- Ce qui s'ouvre : textes générés la nuit sur des données publiques — fiche
  d'itinéraire (piste D, relevée de « déconseillée » par cette décision, sous
  réserve de la question d'attribution), GR raconté en étapes (version
  publique de la piste B), présentation de zone. Epic #798 ; issues #794 à
  #797.
- Ce qui reste avec la clé de chacun : bilan, récit, questions (#673), et la
  piste A si elle est ouverte un jour — elle répond en direct, ce qu'aucun
  texte écrit la nuit ne peut faire.
- La piste « relais avec la clé de Cédric » reste écartée.

## 4. Ce qui est à Cédric

1. Quelles pistes ouvrir en issues : **A** est recommandée, **B** ensuite ;
   **C** est un petit chantier ; **D** est déconseillée pour l'instant.
2. Pour A : des filtres neufs (pente maximale, couchage) sont-ils voulus ?
3. Pour D, si elle revenait : le statut et l'attribution des textes générés.

La correction de `IA_LOCALE.md` et de `ETUDE_NETATMO_10_11.md`, elle, ne
demande pas de décision : ils doivent dire ce que fait l'application (#673).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0154ZRyRPiim5MLBEbLCNbw3
