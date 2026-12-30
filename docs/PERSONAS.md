# Analyse par personas — Sentiers

Écrite le 20/08/2026, en parcourant l'application telle qu'elle est, pas telle
qu'on l'imagine. Chaque constat renvoie au code qui le produit ; ce qui n'a pas
pu être vérifié est signalé comme tel.

La méthode est celle de l'audit mobile : on suit quelqu'un de précis, on note
où il s'arrête, et on ne compte comme problème que ce qu'on peut montrer.

## Qui choisir

Trente-deux fiches, relues le 29/12 ; ce qui les arrête, revu le 30/12. Ce tableau dit quel angle chacune ouvre,
et ce qui l'arrête encore ; le détail est dans la fiche. Une issue fermée se
retire d'ici.

| Persona | L'angle qu'elle ouvre | Ce qui l'arrête encore |
|---|---|---|
| Bernard, 62 ans | l'habitué, un PC et un vieux GPS | la surcharge du réseau gris (#675) |
| Sylvie, 29 ans | débute, téléphone seul, aucune trace | — |
| Camille, 34 ans | prépare une traversée | — |
| Karim, 41 ans | importe depuis sa montre | aucun export réel mesuré |
| Marc, 55 ans | connaît le terrain mieux qu'OSM | — |
| Léa, 38 ans | publie un PDIPR | départements sans jeu (#87) |
| Anne-Marie, 58 ans | balisage du Club Vosgien | — |
| Nadia, 44 ans | fauteuil tout-terrain de sa fille | écarter « plus de 8 % » d'un coup |
| Farid | fauteuil, règle la précision | séance E3 |
| Théo, 9 ans | lit mal de près | séance (#173) |
| Jeanine, 76 ans | arthrose, jamais eu de smartphone | séance (#173) |
| Malik, 34 ans | ne sépare pas rouge et vert | — |
| Ahmed, 51 ans | tablette en paysage | — |
| Paul, 62 ans | imprime tout | — |
| Yuki, 27 ans | thème sombre | — |
| René, 71 ans | vertiges, animations | — |
| Farida, 38 ans | téléphone saturé | — |
| Gérard, 71 ans | tremblements | — |
| Björn, 45 ans | navigateur en anglais | — (périmètre assumé) |
| Zoé | Nouméa, hors du découpage français | son parcours reste à observer |
| Thierry, 49 ans | La Réunion | ce que rendent les recherches là-bas |
| Hugo, 29 ans | arrive par un lien, trente secondes | textes à relire (#914), dire ce qui rate (#1112) |
| Maëlle, 34 ans | 150 sorties Strava, à Rennes | aucune zone chez elle (#504) |
| Élodie, 46 ans | un GR par tronçons, GPS en poche | alerte en poche (#913) |
| Yann, 58 ans | un GR par tronçons, sans GPS | déclarer une portion (#1114) |
| Solène, 38 ans | dix ans d'archive | un vrai export (#910) |
| Martine, 61 ans | prépare pour un club | pas de lien vers une fiche (#1113) |
| Mireille, 67 ans | zoom à 400 %, contraste élevé | — |
| Ludovic, 36 ans | commande vocale | — |
| Aïcha, 42 ans | lecteur d'écran | une vraie personne (#528) |
| Firmin, 53 ans | réseau lent | — |
| Odile, 52 ans | demande qui s'en sert | cinq vraies personnes |

---

## Bernard, 62 ans, retraité, Saint-Chamond

*Constats du 20/08/2026, non relus depuis (issue #447).*

Marche deux fois par semaine dans le Pilat. GPS Garmin de 2016, un PC portable
à la maison, un téléphone Android qu'il utilise « pour les photos ». Veut
savoir combien de PR du massif il a déjà faits.

**Ce qui marche.** La zone « PNR du Pilat » est à un clic. Il dépose ses GPX,
le pourcentage monte, la carte se colore. C'est exactement la promesse, et
elle est tenue en trois gestes.

**Où il s'arrête.**

- **Ses données ne suivent pas d'un appareil à l'autre.** Tout vit dans
  l'IndexedDB du navigateur (`src/db/`). Bernard qui importe ses traces sur le
  PC ne verra rien sur le téléphone — et rien ne le lui dit. Il n'existe
  aucune sauvegarde exportable : on peut exporter *un* itinéraire en GPX
  (`core/gpxExport`) et le bilan en image, jamais l'ensemble de ses traces.
  C'est le prix du « rien ne quitte votre navigateur », mais le prix doit être
  annoncé, et une sauvegarde manuelle le rendrait supportable.
  *Corrigé depuis : une sauvegarde complète s'exporte et se réimporte
  (`core/backup.ts`, `Backup.tsx`).*
- **Vider le cache du navigateur efface tout.** Même remarque, même silence.

## Sylvie, 29 ans, débute la randonnée, téléphone uniquement

*Constats du 20/08/2026 — deux des trois s'étaient comblés au 31/08 sans
que cette fiche soit relue (issue #447) ; à revérifier avant de s'en servir
pour prioriser.*

A marché trois fois cette année. Ne sait pas ce qu'est un GR. Cherche
« des balades autour de Saint-Étienne ».

**Où elle s'arrête, dès la première vue.**

- **On ne peut pas chercher un lieu.** Le sélecteur propose des départements,
  trois zones et six grands itinéraires ; le champ libre attend une *ref*
  (« GR 7 »), pas un nom de commune (`ZONES` dans `core/overpass.ts`). Sylvie
  ne connaît ni sa ref ni son département de rattachement — elle connaît sa
  ville. C'est le premier écran, et il parle une langue qu'elle n'a pas.
  *Corrigé depuis : un champ cherche une commune (`core/geocode.ts`,
  `lieu-input` dans `ZonePicker.tsx`).*
- **Le vocabulaire est celui du milieu.** « GR », « GRP », « PR », « ref »,
  « tolérance de matching » : rien n'est faux, tout suppose acquis. La page
  « À propos » explique les balisages, mais après coup.
- **Sans trace GPX, l'application ne lui sert à rien.** Elle n'en a pas : ses
  sorties sont dans sa tête. Or Sentiers ne sait pas cocher un itinéraire à la
  main — il n'y a pas de « j'ai fait celui-là ».
  *Corrigé depuis : `DeclarerParcouru.tsx`, sur la fiche (#158).*

## Camille, 34 ans, prépare la Grande Traversée des Alpes

*Constats du 20/08/2026, non relus depuis (issue #447).*

Trois semaines de marche l'été prochain. Veut découper, repérer les refuges,
savoir où boire.

**Ce qui marche, et qui la distingue des concurrents.** Le découpage en
étapes calculées (`core/stages`), les cols et sommets nommés sous le profil,
le détour de chaque point d'intérêt, la potabilité annoncée quand OSM la
connaît. Sur ces quatre points, l'application dit ce qu'elle sait et ce
qu'elle ignore — c'est rare.

**Où elle s'arrête.**

- **Rien ne fonctionne hors connexion pour préparer.** Le profil altimétrique
  (service IGN) et les points d'intérêt (Overpass) ne sont pas mis en cache,
  volontairement (README) : périmés, ils vaudraient moins qu'un message clair.
  Mais Camille prépare le soir au refuge, sans réseau. Le choix est défendable,
  la conséquence est réelle.
  *Corrigé depuis, pour ce qu'on emporte : « Emporter » met de côté le fond et le
  profil, et les points d'intérêt sont gardés en IndexedDB, avec leur date.*
- **Les étapes ne se déplacent pas.** Le découpage est régulier, calculé, et
  c'est dit ; il ne tient pas compte des refuges, qui sont pourtant ce qui
  décide d'une étape en montagne.
- **Aucun export de son plan.** Elle ne peut pas emporter le découpage dans sa
  montre : seul l'itinéraire complet s'exporte en GPX, pas les étapes.
  *Corrigé depuis : les étapes s'exportent (`etapes-export`, fiche).*

## Karim, 41 ans, rentre de sortie, montre Garmin

*Constats du 20/08/2026, non relus depuis (issue #447).*

Ouvre l'application le dimanche soir avec l'export de sa montre.

**Ce qui marche.** GPX, FIT, TCX et l'archive ZIP complète de Strava ou Garmin
s'importent sans rien envoyer nulle part — c'est le point fort du produit face
aux connecteurs OAuth.
Ses fichiers s'appellent `activity_18274639.gpx`, et il tape « Pilat » :
*depuis le 30/10, la recherche de l'historique le trouve par les contours des
zones prédéfinies, même importé hors de toute zone (#296).*

**Où il s'arrête.**

- **Une archive de plusieurs centaines d'activités n'avait pas été
  mesurée.** *Corrigé depuis : 800 activités s'importent en 155,8 s le
  18/10, pour 11 % du quota de stockage (`MESURE_BIBLIOTHEQUE_08_10.md`, banc
  synthétique). Aucun export réel de Karim n'a été mesuré.*
- **Ses sorties hors zone chargée ne comptent pas.** Le pourcentage porte sur
  les itinéraires de la zone téléchargée : une sortie en Bretagne n'apparaît
  nulle part tant qu'il n'a pas chargé la Bretagne. L'historique la compte en
  kilomètres, le tableau de bord l'ignore. Rien n'explique cet écart.
  *Corrigé depuis : le tableau de bord dit combien de sorties sont hors zone
  (`horsZone`, `Dashboard.tsx`, #133).*

## Marc, 55 ans, baliseur bénévole

*Constats du 20/08/2026, non relus depuis (issue #447).*

Connaît le terrain mieux qu'OpenStreetMap. Veut voir ce qui manque.

**Ce qui marche, et personne d'autre ne le fait.** Les relations trouées sont
signalées, le nombre de morceaux et les kilomètres d'interruption sont donnés,
la date de dernière modification OSM est affichée. Sentiers dit la qualité de
sa donnée au lieu de la maquiller.

**Où il s'arrête.**

- **Le constat ne mène à aucune action.** Marc voit qu'il manque 12 km à une
  relation ; il n'a aucun lien vers l'objet OSM pour aller le corriger. Un lien
  « ouvrir dans l'éditeur OSM » transformerait un signalement en contribution.
  *Corrigé depuis : la fiche porte le lien (`core/lienOsm.ts`).*

## Léa, 38 ans, chargée de mission dans une collectivité

*Constats du 20/08/2026, non relus depuis (issue #447).*

Son département vient d'ouvrir son PDIPR. Veut voir ce que ça donne.

**Ce qui marche.** Le GeoJSON s'importe, chaque sentier devient un itinéraire.

**Où elle s'arrête.**

- **Sa couche arrive dans « Mes itinéraires ».** Elle n'est pas distinguée
  comme source institutionnelle, et ne porte pas l'attribution du producteur —
  alors que c'est une obligation de la Licence Ouverte, et que le mécanisme
  existe déjà pour les boucles de la Métropole (réseau `LOCAL`). L'écart est
  assumé mais il devra se combler (issue #87).
  *Corrigé depuis, pour l'attribution : `CustomItineraries.tsx` affiche « Source :
  … » et l'export GPX la porte (#87, #541).*

---

# Seconde passe — 20/08, après les livraisons de la soirée

Les six parcours rejoués sur l'application telle qu'elle est maintenant. Les
trois manques communs de la première passe sont traités ; ce qui suit est ce
que la seconde lecture a trouvé, et qui n'existait pas avant.

## Ce qui est levé

| Constat de la première passe | État |
|---|---|
| Bernard — rien ne se sauvegarde ni ne se transfère | **Levé** (#132) : sauvegarde exportable, restauration qui ajoute sans écraser, prix annoncé dans « À propos » |
| Sylvie — on ne peut pas chercher un lieu | **Levé** (#131) : recherche par commune, en tête du premier écran |
| Sylvie — le vocabulaire est celui du milieu | **Levé** (#145) : « ref » devient « numéro », GR/GRP/PR expliqués dans la légende et « À propos » |
| Karim — ses sorties hors zone ne comptent pas, sans explication | **Levé** (#133) : l'écart est nommé sous le pourcentage |
| Camille — préparer hors connexion | **Levé** (#153) : service worker + bouton « Emporter cette randonnée » |
| Sylvie — « j'ai fait celui-là » sans trace GPX | **Levé** (#158) : `DeclarerParcouru.tsx`, itinéraire déclaré parcouru |
| Camille — étapes calées sur les refuges, export du plan | **Levé** (#161) : `calerLesEtapesSurLesCouchages` dans `core/stages.ts` |
| Karim — grosse archive jamais mesurée | **Levé** (#159, #539) : 800 activités s'importent en 155,8 s depuis le 18/10 (`MESURE_BIBLIOTHEQUE_08_10.md`), la cause trouvée (`windowedSpeedMps`) et gardée par `matching.perf.test.ts`. Sur banc synthétique : aucun export réel mesuré |
| Marc — le constat ne mène à aucune action | **Levé** (#160) : `core/lienOsm.ts`, lien direct vers la relation OSM |
| Léa — l'export GPX ne portait pas d'attribution | **Levé**, dans #87 : `attribution: lecture.source` posé sur l'itinéraire à l'import (`src/store/trancheImport.ts`, `importCustomGpx` — commentaire qui la cite nommément), affiché sur la fiche et porté dans l'export GPX (`attributionDe`/`mentionDeSource`, `ItineraryDetail.tsx`). |

*Toutes ces dix lignes, sauf celle de Léa (#87), correspondent à des issues réellement fermées
(#131, #132, #133, #145, #153, #158, #159, #160, #161), retrouvées closes
dans le code plutôt que dans ce document — le tableau datait tous du
20-25/08 et aucune fermeture d'issue ne l'avait mis à jour. Même mécanisme
que le trou Théo/Jeanine/Zoé (§3) vu depuis l'autre bout : une issue qui se
ferme n'a aucune raison de rouvrir ce fichier.*

*La ligne de Léa est différente, et une première version de cette
correction (mergée puis revue) le disait mal : **#87 reste ouverte**
aujourd'hui — son objet réel est d'intégrer les PDIPR d'autres
départements (Loire et Ardèche sans source identifiée ; le Rhône, qui
attendait #20, est livré depuis — #664), pas seulement l'attribution. Seule la moitié « attribution »
de la plainte de Léa est vérifiée résolue ci-dessus ; l'autre moitié —
« sa couche n'est pas distinguée comme source institutionnelle » dans la
liste « Mes itinéraires » — reste ouverte : l'itinéraire importé porte
toujours `network: 'PERSO'`, le même réseau qu'un tracé dessiné à la main,
sans badge ni réseau distinct comme `LOCAL` pour les boucles de la
Métropole. Trouvé en vérifiant que la ligne précédente ne recopiait pas
seulement l'existence d'un type TypeScript sans vérifier le chemin de code
réellement emprunté par Léa (§1bis) ; un numéro d'issue existant dans le
code ne dit pas si l'issue elle-même est close.*

**Corrigé depuis** (cette seconde moitié) : #541 (17/10) affiche « Source :
{auteur} » dans « Mes itinéraires » dès qu'une attribution existe
(`CustomItineraries.tsx`, via `attributionDe`), sans introduire de réseau
distinct — `network: 'PERSO'` reste le réseau de tout import, le routage du
matching et l'export GPX s'appuyant déjà sur cette étiquette pour un sens
différent de « source institutionnelle ». Deux e2e (`tests/e2e/attribution-
import.spec.ts`) couvrent le cas positif et l'absence de mention inventée.
Reste ouvert : les PDIPR hors Isère, Ain, Rhône, Puy-de-Dôme, Haute-Savoie, Savoie, Allier, Haute-Garonne, Gers, Loiret, Alpes-de-Haute-Provence, Doubs, Eure-et-Loir, Hauts-de-Seine, Gard, Dordogne, Côtes-d'Armor, Finistère, Loire-Atlantique, Charente, Hérault, Indre-et-Loire, Maine-et-Loire, Pas-de-Calais, Pyrénées-Atlantiques, Loir-et-Cher, Saône-et-Loire, Drôme et Calvados (#87).

## Ce que la seconde passe a trouvé

### Un bouton mort, introduit le jour même

**Sylvie cherche « Saint-Étienne », charge la zone, et clique « Actualiser les
tracés ». Il ne se passe rien.**

La clé d'une zone « Autour de… » n'est pas un identifiant de `ZONES` : le
bouton appelait `loadZone` avec une clé introuvable, la fonction retournait
sans rien faire, et **aucun message ne le disait**. Le défaut est né avec la
recherche par lieu quelques heures plus tôt — la fonctionnalité marchait, son
entretien non.

Corrigé le jour même : savoir de quelle sorte de zone il s'agit appartient
désormais au magasin (`rafraichirZone`), pas au bouton. Quatre tests
unitaires et un e2e couvrent les trois sortes de zone.

*La leçon est plus large que le bug : chaque nouvelle sorte d'objet doit être
promenée dans les fonctions transverses qui existent déjà — actualiser,
supprimer, exporter, restaurer.*

### Sylvie, toujours : « j'ai fait celui-là »

Elle n'a **aucune trace GPX** — ses sorties sont dans sa tête. Elle peut
maintenant trouver les sentiers autour de chez elle, comprendre ce qu'est un
PR, et… ne rien pouvoir en faire. Le produit tout entier suppose un fichier
qu'elle n'a pas.

*Au 20/08, c'était le seul persona pour qui l'application restait
inutilisable de bout en bout — **levé depuis par #158**, voir le tableau
ci-dessus.*

### Camille, Karim, Marc : trois manques de la première passe, levés depuis

Trois constats tenus comme ouverts par cette section — les étapes non
calées sur les refuges et l'export du plan pour Camille, la grosse archive
non mesurée pour Karim, l'absence de lien vers l'éditeur OSM pour Marc —
sont **levés par #161, #159 et #160**, voir le tableau ci-dessus. Rien de
nouveau à ajouter ici : ce paragraphe reste pour montrer ce que cette
seconde passe croyait encore vrai le 20/08.

### Bernard, sur les objectifs livrés ce soir

Il épingle le GR 7, voit ses tronçons restants, clique « y aller ». Le
parcours fonctionne. Deux réserves de lecture, mineures : au-delà de cinq ou
six objectifs la section devient longue, et rien ne les ordonne autrement que
par ordre d'ajout.

---

## Ce que ces six parcours ont en commun

Trois manques reviennent chez plusieurs personas, et ce sont eux qui méritent
d'être traités avant le reste :

1. **On ne peut pas chercher un lieu.** Sylvie s'arrête là ; Bernard et Karim
   s'en sortent parce qu'ils connaissent leur département.
2. **Rien ne se sauvegarde ni ne se transfère.** Bernard et Karim perdent tout
   en changeant d'appareil ou en vidant leur cache, sans avertissement.
3. **Ce qui n'est pas dans la zone chargée n'existe pas** pour le tableau de
   bord, alors que l'historique, lui, le compte. Deux chiffres, deux
   périmètres, aucune explication.

**Au 20/08, ces trois manques communs sont traités** (#131, #132, #133).
Ce que la seconde passe laissait ouvert l'est aussi, désormais : #158
(cocher un itinéraire à la main), #159 (mesurer une grosse bibliothèque),
#160 (lien vers l'éditeur OSM), #161 (étapes calées sur les refuges, export
du plan), #153 (préparer hors connexion), #87 (attribution des couches
importées) — les dix lignes du tableau « Ce qui est levé » ci-dessus.


---

# Deux personas nés du backlog — 25/08

Les six premiers venaient de l'idée qu'on se faisait du produit. Ces deux-ci
viennent d'issues ouvertes qu'aucun des six ne savait juger : personne, dans
la liste, ne randonne hors du système fédéral français, et personne ne se
demande si le chemin est roulable.

## Anne-Marie, 58 ans, Munster (Haut-Rhin)

Marche tous les dimanches depuis trente ans, sur les sentiers du **Club
Vosgien**. Elle ne dit jamais « je fais un GR » : elle dit « je prends le
rectangle rouge jusqu'au Hohneck, puis le disque bleu ». La forme et la
couleur peintes sur l'arbre *sont* son système de navigation — pas un
supplément décoratif au nom de l'itinéraire.

Ce qu'elle attend : reconnaître sur l'écran ce qu'elle verra sur l'arbre.

Ce qui la fait fermer l'application : qu'un sentier qu'elle connaît par cœur
soit appelé « PR » et peint en jaune, alors qu'il est balisé d'un losange
rouge. Ce n'est pas une imprécision à ses yeux, c'est une **erreur de
balisage** — la chose qui, en montagne, envoie les gens ailleurs.

Ce qu'elle ne demande pas : qu'on lui traduise son balisage en GR/GRP/PR.
Elle demande qu'on ne le traduise pas.

*Relu le 29/12 : `core/balisage.ts` lit ce qui est peint sur l'arbre
(`osmc:symbol`), et depuis #1095 cette balise passe devant celle du réseau
quand OpenStreetMap la décrit.*

## Nadia, 44 ans, Villeurbanne

Sort avec sa fille de onze ans, en fauteuil tout-terrain. Elle ne cherche
pas « un parcours accessible » — l'étiquette ne veut rien dire et elle a
appris à s'en méfier. Elle cherche trois nombres : **la pente maximale, la
largeur, et ce qu'il y a sous les roues**.

Ce qu'elle attend : le revêtement et le dénivelé, qui sont dans OSM, et une
façon d'écarter d'un coup ce qui monte à plus de 8 %.

Ce qui la fait fermer l'application : un pictogramme « accessible » posé sur
un sentier qu'elle n'a pas pu faire. Une donnée absente, elle sait la lire.
Une promesse fausse lui coûte une journée et une déception à sa fille.

Ce qu'elle ne demande pas : qu'on décide à sa place. Elle demande les
chiffres, et l'aveu quand ils manquent.

*Relu le 30/12 : la pente maximale est sur la fiche, le sol sur la fiche et dans
les filtres (#179), la largeur au plus étroit sur la fiche quand OpenStreetMap la
connaît (#1115). Mais écarter d'un
coup « plus de 8 % » reste impossible : la pente vient du profil de l'IGN,
demandé fiche par fiche.*

*Dans #179, `pente.ts` et `detail.spec.ts`, « Nadia et Yann » sont un couple
avec une poussette : ni cette Nadia, ni le Yann du GR 34 plus bas.*

**Ces deux personas jugent des sprints 2 et 4.** Ils ont été écrits *avant*
l'exécution, pour ne pas être taillés sur mesure autour de ce qui aura été
livré.

---

# Deux personas que ce document avait oubliés — trouvés le 28/08

**Théo et Jeanine sont nommés partout, sauf ici.** CLAUDE.md §10 les emploie
pour définir ce qui ne peut pas être fermé sans preuve humaine, la feuille de
route les cite dans la ligne #173, quatre fichiers de tests s'y réfèrent, la
skill `audit-ui` les fait choisir la vue, et `src/core/affichage.ts` justifie
un choix de conception par Théo. Ils n'avaient pas de fiche dans le seul
document dont c'est le métier.

C'est le §3 dans sa forme la plus banale : une correction — ici, un ajout —
qui n'a jamais atteint la surface canonique. Personne ne pouvait l'attraper
dans un diff, puisqu'aucun diff ne touche ce document et les autres ensemble.

Les deux fiches ci-dessous ne contiennent **rien de neuf** : elles rassemblent
ce que le dépôt disait déjà d'eux, à ses sept endroits.

## Théo, 9 ans

Lit mal de près. Regarde ce qu'il a marché avec sa famille, sur le téléphone
d'un adulte ou sur l'ordinateur du salon.

Ce qu'il exige de l'application : **le gros texte**, aux deux largeurs
extrêmes (issue #173). `src/core/affichage.ts` s'appuie sur lui pour un choix
de conception — la comparaison entre personnes doit rester lisible, « Théo
doit pouvoir regarder ce qu'il a marché ».

Ce qui le fait décrocher : un chiffre qu'il ne peut pas lire, ou un mot de
vocabulaire de randonneur employé sans être expliqué.

**Sa tâche de validation, session E3–E4 : mener une tâche complète sans
aide.** Tant qu'elle n'a pas eu lieu, #173 reste ouverte même si le code est
fini — c'est l'exemple que le §10 de CLAUDE.md donne.

## Jeanine, 76 ans

N'a jamais eu de smartphone. Arthrose des mains : viser une petite cible lui
coûte, et un geste maintenu lui est pénible.

Ce qu'elle exige : **la première ouverture doit s'expliquer** — guide affiché,
aucun raccourci supposé connu. Et des cibles qu'on atteint sans précision :
c'est son arthrose, autant que le vocabulaire, qui motive le plancher de
`tests/e2e/tolerance.spec.ts`.

Ce qui la fait renoncer : un réglage qu'il faut deviner, ou un panneau qui se
referme parce qu'elle a tremblé.

**Sa tâche de validation, comme Théo : régler la précision sans aide**, en
session, pas dans Playwright — `tests/e2e/tolerance.spec.ts` le dit lui-même.

---

# Huit personas de la revue globale — 28/08

Écrits pour une revue globale, et non pour un sprint : le but n'était pas de
juger ce qui venait d'être livré, mais de **choisir où regarder** dans une
application que six personas connaissaient déjà bien.

Chacun est choisi pour viser un angle **mesurable** que les six précédents
n'atteignent pas. C'est la contrainte qui a rendu la passe utile : un persona
attachant mais dont on ne peut rien mesurer produit des impressions, et les
impressions ne se corrigent pas.

**Quatre ont trouvé quelque chose, quatre n'ont rien trouvé.** Les seconds
comptent autant, et sont écrits ici pour qu'on ne recommence pas la mesure
dans six mois.

## Ceux qui ont trouvé

### Malik, 34 ans, deutéranope — issue #360

Environ un homme sur douze ne sépare pas les rouges des verts. Malik lit la
carte, pas la légende : il suit un trait.

**Trouvé, chiffré :** GR (`#c8102e`) et GRP (`#b34a08`) sont à ΔE 31,3 en
vision normale et **ΔE 6,9** en vision deutéranope. Ce n'est pas « proche »,
c'est la même couleur. Et c'est la paire qui décide si l'on regarde un
sentier de grande randonnée ou un GR de Pays.

Ce qui rend le défaut instructif : le dépôt **connaissait la règle** et
l'appliquait déjà deux fois — le revêtement « autre » se distingue par les
tirets, l'itinéraire déclaré parcouru aussi. Le réseau, lui, n'avait que la
couleur.

**Corrigé depuis**, en deux temps : la carte d'abord (09/09, #530) — deux
couches tiretées (`trails-base-grp`/`trails-done-grp`) distinguent GRP sur
le tracé — puis la légende (17/10), qui gardait une pastille pleine pour
les deux réseaux malgré la carte déjà corrigée : même règle, oubliée au
troisième endroit où elle s'applique (§4ter). `NETWORK_TIRETS`
(`src/lib/networkDisplay.ts`) suit maintenant le même gabarit que
`TERRAIN_TIRETS` dans `MapLegend.tsx`.

### Ahmed, 51 ans, tablette en paysage — issue #363

Prépare ses sorties sur une tablette posée sur la table de la cuisine.

**Trouvé, le jour même où la largeur a été ajoutée à la sonde :** 1024 px est
la seule combinaison « large **et** tactile », et deux cibles y passaient sous
le plancher de WCAG 2.5.5 — le badge « PR » à 43 px de large, le badge « ? » à
34 px, pour 44 px de haut.

La cause n'était pas locale : le plancher ne posait que `min-height`. Une
règle générale découverte une fois, écrite pour un seul sélecteur, jamais
généralisée.

### Paul, 62 ans, imprime tout — issue #362

Pas de téléphone en montagne : batterie, pluie, et il n'aime pas ça. Il
prépare sur ordinateur et met la fiche dans sa poche.

**Trouvé :** aucune feuille d'impression n'existait. Ce qui sortait de
l'imprimante était l'interface — panneau, onglets, boutons de zoom — sur un
fond beige qui vide une cartouche.

Ce que Paul révèle et qu'aucun autre persona ne voyait : l'application promet
que rien ne quitte le navigateur, donc **il n'y a pas de « partager par
mail »**. Le papier est un chemin hors de l'appareil qui ne trahit pas la
promesse — comme l'export GPX, l'image du bilan et la sauvegarde, qui sortent
tous par un fichier que la personne choisit d'envoyer — et c'était le seul
qui n'avait jamais été dessiné.

*Corrigé depuis : la feuille d'impression est livrée depuis le 28/08 (#369),
annoncée par un bouton de la fiche et dans le README.*

### Yuki, 27 ans, thème sombre toute l'année — issue #361

**Trouvé :** zéro occurrence de `prefers-color-scheme` dans tout le dépôt. La
palette est un thème clair unique.

À comparer avec `prefers-reduced-motion`, respecté en deux endroits : la
préférence système est consultée pour le mouvement et ignorée pour la
lumière. Un départ se prépare à l'aube, et 400 nits de blanc dans un dortoir
réveillent tout le monde.

**Corrigé depuis** (volet 1) : `src/index.css` suit maintenant
`prefers-color-scheme: dark`, éprouvé aux quatre modes (clair/sombre ×
normal/gros texte) par `tests/unit/couleurs.test.ts` et
`tests/e2e/contraste-rendu.spec.ts`. Le second volet que l'issue laissait
ouvert — un réglage explicite dans « Affichage », en plus du suivi système —
a été tranché par Cédric le 07/10 : non, le suivi système suffit (revue
sprints 3+4).

## Ceux qui n'ont rien trouvé

Ce sont des mesures, pas des impressions : elles sont datées et
reproductibles, et elles évitent de refaire le chemin.

### René, 71 ans, troubles vestibulaires

Une animation qui glisse lui donne le vertige.

**Rien à signaler.** `prefers-reduced-motion` est respecté dans
`src/index.css` et dans `src/lib/useCountUp.ts` — les compteurs qui montent
s'arrêtent de monter pour qui l'a demandé.

### Farida, 38 ans, iPhone SE saturé, huit cents traces

**Rien à signaler.** Le quota de stockage est traité en trois endroits :
`src/store/enregistrementSlice.ts` (une écriture ratée ne bloque pas les
suivantes), `src/db/reglages.ts` (rend `false` quand le magasin refuse) et
`src/core/stockage.ts` (interroge `estimate()`).

### Gérard, 71 ans, tremblements essentiels

Vise mal, et un geste qui demande de garder le doigt appuyé en glissant lui
est impossible.

**Rien à signaler** sur le profil altimétrique, qui était le suspect : il
porte `tabIndex={0}` et `onKeyDown`, donc le survol a un équivalent clavier.
Aucune commande n'est au glisser seul.

### Björn, 45 ans, suédois, navigateur en anglais

**Rien à signaler, et c'est un choix assumé plutôt qu'un oubli.** `lang="fr"`
est juste — l'application *est* française —, et les `toLocaleDateString('fr-FR')`
répartis dans huit fichiers sont cohérents avec ce choix. Ce n'est pas un
défaut : c'est un périmètre, et il est tenu partout.

## Ce que cette passe a appris sur la méthode

**Un persona ne vaut que par l'angle mesurable qu'il ouvre.** Les quatre qui
ont trouvé visaient chacun une propriété qu'on peut interroger — une
simulation de dichromatie, une largeur de fenêtre, un `@media`, un attribut.
Les quatre qui n'ont rien trouvé visaient les mêmes sortes de propriétés, et
ont rendu un verdict tout aussi net.

Aucun des huit n'a produit une phrase du genre « l'interface pourrait être
plus claire ». C'était la contrainte de départ, et c'est ce qui distingue
cette passe d'un tour de table.

---

# Une persona que ce document avait oubliée — trouvée le 08/09

**Zoé est nommée dans trois issues, jamais ici.** #497 (« Il n'y a pas de
sentier et tant pis »), #504 (« Zoé, à Nouméa, n'y trouve rien du tout »),
#505 (« concernant le retour de Zoé sur Nouméa »). Cédric la cite nommément
comme la personne à qui montrer les pistes retenues, au même titre que Théo
et Jeanine (#504, #10 de CLAUDE.md). C'est exactement le §3 dans sa forme du
28/08 : une correction de vocabulaire ailleurs, un ajout ici oublié.

## Zoé, teste depuis un laptop, Chrome, Nouméa

N'a jamais utilisé Sentiers. Cherche une ville hors du système administratif
français (région/département) sur lequel toute la sélection de zone repose.

**Ce qui a changé le 11/09.** Le comptage que #505 laissait en suspens (miroirs
injoignables les 04 et 07/09) a été rejoué avec la vraie fonction
`buildZoneQuery` — **16 relations `route=hiking`**, dont 9 `network=nwn` (les
tronçons du GR® NC1, Prony → Dumbéa) et 4 nommées sans réseau déclaré (UTNC,
UTNC 2023, Petite boucle, Grande boucle). C'est plus qu'au dernier comptage
(15, le 07/09) : la donnée n'est pas seulement présente, elle continue d'être
tenue à jour dans OpenStreetMap. `Nouvelle-Calédonie` est désormais une entrée
de `ZONES` (groupe `nc`), au même titre que le Rhône ou un département — Zoé
peut la choisir directement dans le panneau, sans dépendre d'une recherche.

**Ce qui était vrai, et ne l'est plus (#596).** Cette fiche disait que
« Nouméa » ne se trouvait pas, l'API Adresse de la BAN ne couvrant pas la
Nouvelle-Calédonie. **C'est faux aujourd'hui**, mesuré le 22/10 par l'agent
`parcours` puis le 28/10 : la recherche rend « Nouméa — 988,
Nouvelle-Calédonie » (citycode 98818). La phrase a vieilli comme le §4bis le
décrit. Ce qui restait : « autour de Nouméa » rendait 0 itinéraire à 12 km ;
depuis #591, la recherche s'élargit à 25 km quand rien n'est trouvé, et le
dit. La zone « Nouvelle-Calédonie » de la liste reste l'autre chemin.

Et #355 tient toujours : le MNT IGN ne couvre pas la Nouvelle-Calédonie
(revérifié en direct le 11/09 : le service rend `-99999` sur des points près
de Nouméa). Ce n'était pas dit avant — la fiche restait muette. `ItineraryDetail`
affiche maintenant « Relief indisponible ici » à la place du silence : aucun
itinéraire chargé depuis cette zone n'aura de profil altimétrique, et
Sentiers le dit plutôt que de laisser deviner un chargement resté bloqué.

**Ce qui n'a pas été rejoué pas à pas** : le parcours complet de Zoé — ouvrir
l'application, faire défiler jusqu'à « Nouvelle-Calédonie », choisir un
itinéraire, lire « Relief indisponible » — reste à observer avec elle plutôt
qu'à déduire du code (§10). C'est la mesure qui manque encore, pas la donnée
ni le mécanisme.

---

## La passe du 26/12 : quatre regards sur « à quoi ça sert »

Les fiches précédentes suivent quelqu'un jusqu'à l'endroit où l'interface
l'arrête. Celles-ci posent une autre question — **est-ce que l'application
répond à ce que la personne est venue chercher ?** — et trois d'entre elles
ont été jouées par un agent sur l'application servie en local, vraies tuiles
et vraies données. La quatrième ne marche pas : elle lit le dépôt.

Le détail des constats, les mesures et ce qui n'a pas été vérifié sont dans
`docs/REVUE_STRATEGIQUE_26_12.md`. **Aucune de ces fiches ne vaut une séance
avec une vraie personne** (§10 de `CLAUDE.md`).

### Hugo, 29 ans, arrive par un lien sur son téléphone — issue #914

N'a jamais entendu parler de Sentiers. Court et marche, tout est dans Strava.
Il donne trente secondes à une page avant de la fermer.

**Ce qu'il cherche.** Savoir en une phrase ce qu'il va obtenir, puis voir ses
propres sorties.

**Où il s'arrête.** À l'accueil : 113 mots de notice, pas de promesse. Puis à
l'import : rien ne lui dit comment sortir ses traces de Strava.
*Corrigé depuis : une phrase et deux boutons à l'accueil (#990), « Je viens de
Strava » pas à pas (#977), un bouton utile à 0 % (#953). Restent les textes à
relire (#914) et un moyen de dire ce qui a raté (#1112).*

### Élodie, 46 ans, fait le GR 70 par tronçons — issues #912 et #913

Une semaine par an sur un grand itinéraire, téléphone en poche, souvent sans
réseau. Veut savoir où elle en est du GR, et emporter ce qu'il lui reste.

**Ce qui marche.** L'enregistrement, la fiche d'un tronçon avec ses étapes et
ses couchages, le rechargement hors ligne.

**Où elle s'arrête.** Le GR n'existe pas comme objet : dix morceaux nommés
« Part 1 », deux tronçons absents, aucun total. Et une erreur de position
passagère met sa sortie en pause sans le lui dire.
*Corrigé depuis : le GR tient sur une ligne, avec ce qui est fait et ce qui
reste (#969, #993), ses tronçons portent leurs villes (#1034), une erreur
passagère ne met plus en pause (#958) et l'écran reste allumé (#981). Restent
l'essai dehors et l'alerte téléphone en poche (#913).*

### Solène, 38 ans, dépose dix ans d'archive Strava — issues #910 et #911

Sur son ordinateur. Randonnée, ski de randonnée, vélo, course : tout est dans
la même archive.

**Ce qui marche.** L'archive entière est lue en moins de trois secondes.

**Où elle s'arrête.** Le vélo entre avec la marche et ne s'écarte qu'une
sortie à la fois, sur des lignes qui portent un numéro de fichier. Et son
département lui rend cinq mille itinéraires dont 97 % sans nom.
*Corrigé depuis : les autres sports sont écartés à l'import et comptés (#964),
les sorties portent leur nom Strava (#951), et le palmarès ne retient que les
itinéraires nommés (#911). Reste à confirmer sur un vrai export (#910).*

### Odile, 52 ans, responsable produit, sans affection pour le projet

Ne marche pas. Lit les cent dernières PR, les issues ouvertes et la feuille
de route, et demande : qui s'en sert ?

**Ce qu'elle trouve.** Un tiers des PR ajoute des départements, un quart
retouche des audits, presque aucune n'apporte une nouveauté visible. Une
trentaine de points attendent Cédric. Aucun utilisateur connu que lui.

**Ce qu'elle demande.** Cinq vraies personnes avant le prochain sprint.

---

# La passe du 29/12 : ceux qu'on avait oubliés, et ceux qui manquaient

Demande de Cédric (29/12) : revoir les personas et compléter la liste. Les
mesures sont faites sur `main` à 1.3.0, avec la zone de test du Pilat et des
tuiles factices : les serveurs de cartes et de données étaient injoignables.
Des parcours simulés, donc, qui ne valent pas une séance (§10).

## Trois personas nommées ailleurs, sans fiche ici

Le même oubli que Théo, Jeanine et Zoé. Rien de neuf dans ces trois fiches :
elles rassemblent ce que le dépôt disait déjà.

### Farid, mobilité réduite, en fauteuil

Nommé dans #179, dans `core/pente.ts` et dans l'expérience E3 de
`PROTOCOLE_TEST.md`. Son âge n'est écrit nulle part.

**Ce qu'il cherche.** La pente maximale et le revêtement avant de s'engager.
Les deux sont sur la fiche.

**Où il s'arrêtait.** La largeur du chemin, comme Nadia : elle est sur la fiche
quand OpenStreetMap la connaît (#1115).

**Sa tâche de validation (E3)** : régler la précision, sans aide.

### Maëlle, 34 ans, Rennes, 150 sorties dans Strava

Jouée le 26/12 (`CAP_26_12.md`). Veut comprendre, trouver des sentiers chez
elle, puis amener son historique.

**Où elle s'arrêtait.** L'exemple était illisible et le chemin Strava à trois
gestes : les deux sont repris depuis (#998, #977).

**Où elle s'arrête encore.** Aucune zone de la liste ne couvre
l'Ille-et-Vilaine : elle doit penser à chercher sa ville (#504).

### Yann, 58 ans, fait le GR 34 par tronçons, sans aucune trace GPS

Joué le 26/12 (`CAP_26_12.md`). Dix ans de marche, topo-guide en main. Sa
question : « combien du GR 34 ai-je fait ? »

**Ce qui marche depuis.** « GR34 » sans espace se trouve, le GR arrive en
tronçons, et chacun se déclare (#994).

**Où il s'arrête.** Ses étapes ne tombent pas sur les tronçons
d'OpenStreetMap, et une portion ne se déclare pas (#1114).

## Six personas neuves

### Mireille, 67 ans, basse vision, PC sous Windows — issues #1108 et #1109

Une DMLA. Elle lit avec le zoom du navigateur à 400 % et un thème de contraste
élevé. Ce n'est pas le réglage « Gros texte » : elle ne le connaît pas, et
arrive avec les siens.

**Trouvé, chiffré.** À 400 % sur un écran de 1280 × 1024, toucher un onglet
montre **11 px** de contenu : l'en-tête, la poignée et la barre prennent 171 px
sur 256. En contraste élevé, la légende perd toutes ses couleurs, l'onglet
actif ne se distingue plus, et une barre à 0 % ressemble à une barre à 100 %.
Corrigé le 29/12 (#1108, #1109).

### Ludovic, 36 ans, tétraplégique, commande vocale — issue #1110

Il dit le mot qu'il lit. Prépare les sorties des autres, et suit les siennes en
fauteuil motorisé.

**Trouvé.** Deux commandes dont le nom ne contient pas le mot affiché : la case
« GRP », nommée « GR de Pays », et la poignée de la feuille. Le reste des
commandes relevées passe, sur les quatre onglets et une fiche. Corrigé (#1110).

### Aïcha, 42 ans, aveugle, lecteur d'écran — issue #528

Marche en tandem avec une guide. Elle veut son pourcentage et la liste de ce
qu'il reste, pas la carte.

**Rien de neuf à signaler dans le code** : chaque commande relevée a un nom,
l'onglet courant est annoncé, et la liste donne les pourcentages sans la carte.
**Ce qui n'est pas établi** : ce qu'un vrai lecteur d'écran annonce, notamment
en entrant dans la liste des zones (#528). Aucune mesure d'ici ne le dira.

### Firmin, 53 ans, Lozère, connexion lente — issue #1111

Une barre de réseau au village, un forfait compté.

**Ce qui marche.** À 400 kbit/s, le guide est là en 5 s et la carte en 15 s
(`docs/MESURE_RESEAU_LENT_30_12.md`).

**Trouvé.** Un extrait de 3 Mo est abandonné au bout de 45 s alors qu'il
avançait encore ; l'application repart alors sur Overpass, bien plus lourd, et
ce qui était reçu est perdu. Corrigé (#1111). L'installation hors ligne prenait
le débit de la carte et de la zone : elle passe après.

### Martine, 61 ans, animatrice d'un club de randonnée — issue #1113

Prépare la sortie du jeudi pour douze personnes. Elle reconnaît le parcours,
puis l'envoie à son groupe.

**Ce qui marche.** L'export GPX et la feuille à imprimer.

**Trouvé.** L'adresse ne change jamais : fiche ouverte ou non, copier le lien
n'envoie que l'accueil, et recharger ferme la fiche.

**Ce qu'elle ne demande pas** : voir ce que les autres ont marché. La
comparaison entre personnes reste hors du produit (`FEUILLE_DE_ROUTE.md`).

### Thierry, 49 ans, Saint-Denis de La Réunion — issue #1116

Marche dans les cirques toutes les semaines, sur le GR R1 et le GR R2.

**Trouvé.** Une seule zone sur trente-neuf est hors de la métropole : la
Nouvelle-Calédonie, ajoutée pour Zoé. Depuis, La Réunion se choisit dans la
liste (#1116).

**Ce qui n'est pas vérifié** : ce que rendent là-bas la recherche par ville et
celle par numéro.

## Envisagées et écartées

- **Deux personnes sur le même ordinateur.** Leurs sorties se mélangent, mais
  les séparer mène à des profils : personne ne l'a demandé.
- **Un cycliste.** Le vélo est écarté à l'import d'un export Strava, et le
  produit mesure ce qu'on fait à pied.
