# Audit design et UI/UX, et proposition de direction — 26/12/2026

Demande de Cédric : un audit design et UI/UX de l'application entière, et
une proposition de design system et de direction artistique meilleurs.

Ce document suit `docs/AUDIT_DESIGN_02_12.md` et
`docs/PROPOSITIONS_DESIGN_17_10.md` ; il ne les refait pas. Il dit ce qui a
changé depuis, et il prend parti là où les deux précédents laissaient trois
pistes ouvertes.

## 0. Deux propositions le même jour : laquelle fait foi

Pendant que ce document s'écrivait, `docs/PROPOSITION_DA_DS_26_12.md`
(« Cartouche ») a été fusionné sur `main` (#938), avec son audit
(`docs/AUDIT_DESIGN_UX_26_12.md`) et un plan en douze lots. Deux directions
artistiques dans un même dépôt, c'est une de trop.

**Recommandation : « Cartouche » fait foi.** Elle est sur `main`, elle a le
plan de migration, et les deux propositions disent la même chose sur
l'essentiel. Ce document reste pour ce qu'il a de plus : des mesures prises
dans le navigateur, là où l'autre audit dit lui-même n'en avoir lancé aucun.

| Sujet | « Cartouche » (`main`) | « Le trait » (ici) | À retenir |
|---|---|---|---|
| Couleur de l'action | l'encre, rouge rendu au GR | l'encre, rouge rendu au GR | accord |
| Icônes | SVG en `currentColor` | SVG en `currentColor` | accord — fait (#943) |
| Boutons | quatre variantes | trois variantes | Cartouche : la quatrième, « icône », existe déjà à l'écran |
| Onglets au bureau | en tête du panneau (#736) | en tête du panneau | accord |
| Tailles de texte | six paliers | cinq | Cartouche |
| Rayons | trois, plus la pilule | deux | Cartouche |
| Fond | papier `#faf7f2` gardé | blanc et pierre, après essai dehors | Cartouche ; l'essai dehors reste à faire |
| Progression | échelle graduée à 25, 50, 75 % | trait épais puis fin | **à décider** : deux dessins du même lot 6 |
| Police embarquée | non par défaut ; « licence et poids non vérifiés » | oui | **la mesure manquante est ici** : 33 260 octets, OFL 1.1 (§3) |
| Chiffre héros | kilomètres marchés (#918) | non traité | Cartouche |

Ce que les lots déjà ouverts font du plan de « Cartouche » :

- lot 2 (icônes, #734) : #943 ;
- lot 4 (boutons, #729) : #940, #945, #950 — quinze dessins de bouton peints au téléphone, dix après, et un test-budget, livré par #945, qui garde le compte ;
- lot 1 (rôles de couleur, #732) : pas commencé, il attend la décision sur la
  couleur de l'action (#733).

Le reste de ce document se lit donc comme un **relevé**, et sa proposition
comme une variante écartée, sauf sur les deux lignes marquées.

## Ce que vaut ce document

- Les mesures viennent d'une sonde menée par l'agent `ines` sur la
  démonstration (55 boucles), au téléphone (390 × 664, au doigt) et au
  bureau (1 280 × 800), en clair puis en sombre. **Un rapport d'agent est une
  donnée** : deux de ses mesures ont été rejouées à la main (la balise du
  logo en sombre, les textes en noir hors jeton) et sont marquées
  « rejoué ». Les autres sont marquées « sonde ».
- La sonde portait sur la version d'avant les correctifs du 26/12 (cadrage
  de la démonstration, légende, fiche à nom long).
- Tout ce qui touche à l'élégance ou à l'identité est **un jugement**
  (`CLAUDE.md` §2, §6sexies). La direction proposée se décide ; elle ne se
  mesure pas.
- Aucune vraie personne n'a regardé la maquette (§10).

## 1. Ce qui est mesuré

### Architecture de l'information (sonde)

| Onglet, au téléphone | Hauteur à faire défiler | Commandes | Mots |
|---|---|---|---|
| Carte | 1 345 px | 50 | 275 |
| Sorties | 2 316 px | 23 | 391 |
| Progression | 7 378 px, soit 13,5 écrans | 92 | 1 340 |
| Réglages | 2 059 px | 22 | 403 |

- Au bureau, l'onglet ne filtre rien : il fait défiler une colonne unique de
  9 783 px (165 commandes, 2 037 mots).
- La barre d'onglets du bureau fait 1 280 px de large, en bas, et commande un
  panneau de 390 px à gauche (#736, toujours ouverte).
- « Affichage » et le pied sont répétés sur chaque onglet : 503 px, soit
  37 % de l'onglet Carte.
- Le « top 5 » et les cinq premières cartes de la liste montrent les mêmes
  itinéraires dans le même ordre.

### Hiérarchie (sonde)

- Accueil au bureau : trois boutons pleins rouges, dont deux pour la même
  action.
- Fiche : six actions, dont cinq au même contour d'encre, aucune principale.
- Fiche au téléphone, feuille à moitié : 219 px visibles sur 1 425, et
  aucune des six actions en première vue.

### Système visuel peint, sur cinq écrans (sonde, sauf mention)

| Grandeur | Peint aujourd'hui | Déclaré dans `docs/DESIGN_SYSTEM.md` |
|---|---|---|
| Tailles de texte | 9 au téléphone, 10 au bureau ; 14 et 14,4 px coexistent | 13 jetons |
| Styles de bouton | 17, sur 9 hauteurs au bureau (29 à 62 px) | 4 familles |
| Rayons | 6 (2, 4, 6, 10, 14, 22 px) | 4 |
| Ombres | 4 | 3 |
| Couleurs de texte | 7, dont un noir `#000` hors jeton (rejoué : 3 commandes en clair sur l'accueil) | — |
| Contraste sous 4,5:1 | 0, en clair comme en sombre | — |

Le « 19 familles de boutons » du 02/12 était compté dans le CSS ; le 17
d'aujourd'hui est compté sur le peint. **Les deux ne se comparent pas**, mais
aucun des deux ne dit que la couche composants a été resserrée.

### Identité (rejoué)

- En thème sombre, la bande blanche de la balise du logo est peinte en
  `rgb(31, 39, 35)` sur un en-tête `rgb(30, 43, 35)` : le logo perd sa
  moitié. Corrigé le jour même (voir §4).
- Aucune police n'est chargée : le rendu dépend de `system-ui`, donc de la
  machine. Les icônes d'onglet sont des émojis, donc différentes sur chaque
  système.

## 2. Ce qui est jugé

Un inconnu voit **un outil de données posé à côté d'une carte IGN**, pas une
application de randonnée. Trois causes :

1. **Le rouge n'a pas de sens.** Il porte à la fois le GR, l'action
   principale, la sélection, l'onglet actif, un lien et le parcouru (#732,
   #735).
2. **L'état « parcouru / reste » se dessine de plusieurs façons** — une
   couleur sur la carte, une barre bicolore ailleurs, un pourcentage plus
   loin. C'est pourtant la seule chose que l'application mesure.
3. **Rien n'est hiérarchisé par la forme** : 17 boutons, des titres en
   capitales grises, des émojis.

Les cinq problèmes d'usage, par ordre de gravité (heuristiques nommées) :

| # | Constat | Heuristique |
|---|---|---|
| 1 | Progression est un rouleau de 13,5 écrans ; « Trouver une sortie » est replié à 2,7 écrans | Hick ; Nielsen 6 et 8 |
| 2 | La fiche au téléphone ne montre aucune action en première vue | Fitts ; Nielsen 8 |
| 3 | La barre d'onglets du bureau est détachée de ce qu'elle commande | proximité ; Nielsen 4 |
| 4 | Pas d'échelle d'action | Nielsen 4 |
| 5 | L'habillage répété passe avant le contenu | Nielsen 8 |

## 3. La proposition : « Le trait »

Une maquette existe (une planche et trois écrans de téléphone : accueil,
progression, fiche) ; elle est privée, sur le compte de Cédric.

**Le parti pris, en une phrase :** un seul langage dans toute
l'application — trait épais, c'est parcouru ; trait fin, c'est ce qu'il
reste. Sur la carte, dans la légende, dans chaque jauge, sur le profil.

Les épaisseurs sont celles des couches `trails-done` et `trails-base` de la
carte (4 px pleine encre, 2 px à 45 %), déjà reprises par la légende depuis
le 26/12. Qui a lu la carte sait lire le tableau de bord.

### Le système

| Rôle | Proposition | Aujourd'hui |
|---|---|---|
| Rouge `#c8102e` | le balisage GR, et rien d'autre | six sens |
| Action | un plein d'encre par écran ; contour ; texte souligné | 17 styles |
| Surfaces | blanc pour ce qu'on lit, pierre `#eef0ea` pour le fond | papier crème `#faf7f2` |
| Texte | cinq tailles (13, 15, 18, 24, 44 px), trois graisses | 9 à 10 tailles |
| Rayons | 4 px, et 16 px pour la feuille | 6 |
| Ombres | une, pour ce qui flotte sur la carte | 4 |
| Icônes | tracées en SVG, au trait d'encre | émojis |
| Police | Atkinson Hyperlegible Next, embarquée | `system-ui` |

Ces nombres sont des **seuils de présentation** (§2) : ils se tranchent au
jugement. Pistes écartées : garder 13 px pour le corps (trop petit en
marchant), une police de titre distincte (un second fichier à embarquer pour
un gain d'identité que le trait apporte déjà), un vert de « réussite » (il
ferait du parcouru une note, ce que la feuille de route interdit).

### Ce que la proposition ne touche pas

- Le balisage peint comme sur le terrain, prioritaire sur toute palette.
- Ni score ni classement.
- Aucune bibliothèque de composants.
- Le thème sombre et le mode gros texte, tenus par les mêmes rôles.

### Les deux ruptures, dites comme telles

1. **Le papier crème s'en va.** `docs/PROPOSITIONS_DESIGN_17_10.md` le range
   parmi ce qui « n'est pas négociable sans le dire » : c'est dit. Raison,
   jugée : le crème est ce qui fait ressembler l'application à un document
   plutôt qu'à un outil de terrain, et une balise se peint sur du blanc.
   À vérifier dehors, téléphone en main, avant d'y croire.
2. **Une police est embarquée**, ce que l'audit du 02/12 recommandait
   d'éviter. Elle reste servie par l'application : aucune requête ne quitte
   l'appareil, la promesse tient. Son poids, mesuré le 26/12 sur le paquet
   `@fontsource-variable/atkinson-hyperlegible-next` 6.0.0 (licence OFL 1.1) :
   **33 260 octets** pour le fichier variable latin, toutes graisses, qui
   couvre le français ; 18 372 de plus pour le latin étendu, 36 828 pour
   l'italique latin si on en veut un. Le premier seul ajoute 1,4 % aux
   2,44 Mo de `dist/assets`. Reste à mesurer son effet sur la précache du
   service worker et sur le premier affichage.

## 4. Ce qui a été corrigé le jour même

- La bande blanche du logo emploie maintenant `--blanc-balisage`, qui ne
  change pas avec le thème — c'est la règle déjà écrite pour l'encre du
  balisage, appliquée à son blanc.

## 5. L'ordre proposé

| Étape | Contenu | Coût, estimé au jugé | Ce qu'elle casse |
|---|---|---|---|
| 1 | Couche composants : trois boutons, cinq tailles, `#000` remplacé par l'encre, un gabarit d'avis | 3 à 5 jours | tests de couleur et de contraste à étendre |
| 2 | Le trait : jauges, lignes d'itinéraire et profil au même dessin que la carte ; rouge rendu au balisage | 2 à 4 jours | tests ΔE, captures |
| 3 | Icônes tracées, onglets en tête du panneau au bureau (#736), « Affichage » dans Réglages seulement | 1 à 2 jours | revient sur #576 |
| 4 | Progression : « Trouver une sortie » en tête, top 5 fondu dans la liste, liste réduite | environ une semaine | une soixantaine d'e2e |
| 5 | Blanc et pierre, police embarquée | après une sortie dehors | thème sombre à reprendre |

Les étapes 1 à 3 ne demandent aucune décision de fond : ce sont les
recommandations du 02/12, restées ouvertes. Les étapes 4 et 5 en demandent.

## Questions à choix (pour Cédric)

1. **Le rouge** (#732, #735).
   1. *(recommandé ici)* Le balisage seulement ; l'action passe à l'encre.
   2. L'action principale seulement — c'était la recommandation du 02/12, et
      celle de la sonde d'aujourd'hui.
   3. Statu quo, écrit comme un choix.
2. **Le fond.**
   1. *(recommandé)* Blanc et pierre, après un essai dehors.
   2. Garder le crème, et n'appliquer que le trait et les composants.
3. **La police.**
   1. *(recommandé)* Embarquer Atkinson Hyperlegible Next : 33 ko pour le
      seul fichier nécessaire.
   2. Rester sur `system-ui`, et retirer la pile de titres que personne ne
      peut vérifier.
4. **Par quoi commencer.**
   1. *(recommandé)* Étapes 1 à 3, dans cet ordre.
   2. Progression d'abord (étape 4), parce que c'est le plus gros défaut
      d'usage.
