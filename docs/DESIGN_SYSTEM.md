# Le système visuel de Sentiers

> Écrit à l'issue #176, recompté le 27/12 (#731). Ce n'est pas une
> bibliothèque de composants, et ça ne le deviendra pas : la sobriété est ici
> un choix, pas un manque.

Tout tient dans `src/index.css` et les CSS Modules des composants. Aucune
dépendance visuelle, aucune police distante — ce qui est cohérent avec la
promesse : les requêtes de polices ne quittent pas le navigateur non plus.

**Les tableaux de jetons ci-dessous sont tenus par `npm run listes`**
(`scripts/jumelles/20-design-system.mjs`) : un jeton du thème clair absent
d'ici, ou écrit avec une autre valeur, fait échouer la commande. Le texte
autour, lui, se relit.

Le thème sombre et le mode « gros texte » redéfinissent une partie de ces
jetons ; leurs valeurs vivent dans `src/index.css` et ne sont pas recopiées.

---

## Couleurs

Nommées par **l'usage**, jamais par la teinte. `--rouge-balisage` dit ce que
la couleur signifie ; `--rouge-vif` n'aurait rien dit et aurait survécu à un
changement de palette.

### Balisage

La couleur dit **le réseau**, et rien d'autre. Depuis le 27/12 (#733), le
rouge n'est plus celui de l'action ni de la sélection.
`tests/unit/rolesDuRouge.test.ts` nomme chaque règle qui y a encore droit.

| Jeton | Valeur | Ce que c’est |
|---|---|---|
| `--rouge-balisage` | `#c8102e` | GR |
| `--rouge-balisage-lisible` | `#c8102e` | Le même, écrit en tant que texte |
| `--orange-grp` | `#b34a08` | GR de Pays, sur la carte et dans la barre |
| `--orange-grp-lisible` | `#b34a08` | Le même, écrit en tant que texte |
| `--jaune-pr` | `#d9a400` | PR |
| `--jaune-pr-lisible` | `#8a6800` | Le même, écrit en tant que texte |
| `--bleu-international` | `#1747b8` | Itinéraire international, `network=iwn` (#335) |
| `--bleu-local` | `#1d7a8c` | Boucles locales open data |
| `--prune-inconnu` | `#882a5a` | Réseau non déclaré (#284) |
| `--blanc-balisage` | `#fff` | Le blanc d’une balise peinte |
| `--encre-balisage` | `#1e2b23` | Le trait et le texte posés sur un balisage, qui ne suivent pas le thème |
| `--encre-sur-carte` | `#1e2b23` | Focus et texte sur les commandes de MapLibre, blanches dans les deux thèmes |
| `--vert-noir` | `#1e2b23` | Tracé personnel, sur la carte et sur sa balise |

**Un réseau se reconnaît à sa balise**, dessinée, avec son nom écrit à
l'encre à côté : la forme porte l'information, la teinte la confirme (#1095).
Un seul composant, `src/components/BaliseReseau.tsx` ; les dessins sont dans
`src/lib/balisesDeReseau.ts`. Une seule balise par itinéraire : quand
OpenStreetMap décrit celle du terrain, elle prend la place.

### Surfaces et texte

| Jeton | Valeur | Rôle |
|---|---|---|
| `--papier` | `#faf7f2` | Fond de page et de panneau |
| `--papier-rvb` | `250, 247, 242` | Le même, pour un fond translucide |
| `--blanc-carte` | `#fff` | Fond d’une ligne ou d’un bouton posé sur le papier |
| `--encre` | `#1e2b23` | Texte |
| `--encre-douce` | `#4a5a4e` | Texte de second niveau, 6,86:1 sur le papier (#1096) |
| `--gris-vert-clair` | `#e7e9e4` | Filets et petites surfaces |
| `--panneau-inverse` | `#1e2b23` | Panneau sombre : en-tête, bilan |
| `--encre-inverse` | `#faf7f2` | Texte sur un panneau sombre |
| `--encre-inverse-rvb` | `250, 247, 242` | Le même, translucide |
| `--texte-sur-couleur` | `#fff` | Texte du cartouche du bilan et du suivi de position |
| `--blanc-papier` | `#faf7f2` | Fond de la carte et liseré des pastilles, partagé avec le JavaScript |
| `--gris-vert` | `#5a6b5d` | Repli de la carte pour une valeur qu’elle ne connaît pas, même partage |

### Agir et choisir

Décidé le 26/12 (#733) : **à l'encre**. Un aplat d'encre porte un texte au
papier ; les deux s'inversent ensemble en thème sombre. Un lien ne se
distingue donc plus par sa teinte : il est **souligné**
(`tests/e2e/liens-soulignes.spec.ts`).

| Jeton | Valeur | Rôle |
|---|---|---|
| `--enregistrement` | `var(--rouge-balisage)` | Le témoin d’une sortie qui s’enregistre ; éclairci en sombre (#732) |
| `--action` | `var(--encre)` | Fond et bord de l’action principale |
| `--sur-action` | `var(--papier)` | Texte posé dessus |
| `--action-lisible` | `var(--encre)` | Lien, bouton-lien, coche |
| `--selection` | `var(--encre)` | Ce qui est choisi ou survolé |
| `--sur-selection` | `var(--papier)` | Texte posé dessus |
| `--selection-lisible` | `var(--encre)` | Texte de ce qui est choisi |

### États

| Jeton | Valeur | Ce que ça dit |
|---|---|---|
| `--erreur-fond` | `#fdecec` | Quelque chose a échoué |
| `--erreur-bord` | `var(--danger-texte)` | Son filet, à la brique et non au rouge du GR (#1096) |
| `--attention-fond` | `#fdf6e3` | **À vous de voir** — ni échec, ni réussite, ou une information à connaître |
| `--attention-bord` | `#7a5c00` | Son filet et son signe, à l’ambre et non au jaune du PR (#1098) |
| `--bistre` | `#a8672a` | Les courbes de niveau d’un écran vide, à 30 % ; jamais du texte |
| `--danger-fond` | `#fff5f6` | Suppression, premier temps |
| `--danger-fond-fort` | `#fbd8d8` | Suppression, confirmation |
| `--danger-texte` | `#8e0c22` | Suppression, texte et lien |
| `--bleu-position` | `#1d6fa5` | Où vous êtes |

Il n'y a **qu'un** jeton pour le registre « à vous de voir ». Deux ont
cohabité un temps — `--attention-fond` et `--alerte-fond`, deux jaunes
distants d'un chiffre hexadécimal — parce qu'ils avaient été introduits par
deux sprints différents, chacun ne voyant que sa moitié. Si vous êtes tenté
d'ajouter un troisième jaune, c'est probablement celui-ci que vous cherchez.

La distinction entre `--erreur-*` et `--attention-*` n'est pas cosmétique.
Le rouge dit « on a raté » ; un doublon supposé ou une démonstration en cours
ne sont pas des échecs, ce sont des états dans lesquels on demande à la
personne de trancher. Les peindre en rouge serait leur mentir.

### Sols

| Jeton | Valeur | Revêtement |
|---|---|---|
| `--terrain-dur` | `#59636b` | Route, chemin revêtu |
| `--terrain-stabilise` | `#a87a30` | Chemin stabilisé |
| `--terrain-naturel` | `#3f6b45` | Sentier |
| `--terrain-autre` | `#7c837c` | Non renseigné ou autre |

---

## Espacement

Sept pas (#1099). Il y en avait huit, de 2 px en 2 px jusqu'à 12, qu'on ne
distinguait pas à l'œil, et rien au-delà de 24.

| Jeton | Valeur | Avant |
|---|---|---|
| `--pas-1` | `4px` | 2 et 4 |
| `--pas-2` | `8px` | 6 et 8 |
| `--pas-3` | `12px` | 10 et 12 |
| `--pas-4` | `16px` | 16 |
| `--pas-5` | `24px` | 24 |
| `--pas-6` | `32px` | rien |
| `--pas-7` | `48px` | rien |

**Rien en dur.** Une valeur d'espacement écrite à la main est un palier de
plus, et c'est ainsi qu'on repasse de sept à seize :
`tests/unit/jetons.test.ts` la refuse.

Deux exceptions légitimes, et elles se commentent sur place :

- les **cibles tactiles** (`min-height: 44px`) — une contrainte
  d'accessibilité, pas une décision de mise en page ;
- les **gabarits** (`max-width: 420px`, points de rupture) — des seuils, pas
  des espaces.

---

## Rayons et ombres

| Jeton | Valeur | Usage |
|---|---|---|
| `--rayon-balise` | `2px` | Balises, barres, traits de légende |
| `--rayon` | `8px` | Boutons, champs, blocs, panneaux |
| `--rayon-feuille` | `16px` | La feuille du téléphone |
| `--rayon-pilule` | `999px` | Ce qui flotte sur la carte |

Les ombres se distinguent par **ce qu'elles portent** et non par leur taille.

| Jeton | Valeur | Ce qu’elle porte |
|---|---|---|
| `--ombre-flottante` | `0 2px 10px rgba(30, 43, 35, 0.22)` | Ce qui flotte au-dessus de la carte |
| `--ombre-panneau` | `0 4px 18px rgba(30, 43, 35, 0.25)` | Dialogues, carte d’accueil |
| `--ombre-feuille` | `0 -3px 16px rgba(30, 43, 35, 0.22)` | La feuille mobile — elle monte, son ombre va vers le haut |
| `--ombre-bord` | `rgba(30, 43, 35, 0.16)` | Le bord d’une zone qui défile : « ça continue » |

Le liseré de focus, lui, n'est pas une ombre : c'est un `outline`, et il a
son propre jeton.

| Jeton | Valeur | Emploi |
|---|---|---|
| `--couleur-focus` | `var(--encre)` | La couleur du liseré, à l’encre (#1096) |
| `--halo-focus` | `0 0 0 2px var(--papier)` | `box-shadow` : le papier entre la commande et le liseré |
| `--contour-focus` | `2px solid var(--couleur-focus)` | `outline` : le liseré, partout où il est resserré |
| `--anneau-selection` | `0 0 0 1px var(--selection)` | `box-shadow` : la ligne choisie dans une liste |

**Les deux ne s'échangent pas**, et ce n'est pas une question de goût. Un
jeton de forme `box-shadow` posé en `outline` rend la déclaration invalide au
moment du calcul : la propriété retombe à sa valeur initiale — `outline-style:
none` — au lieu de laisser gagner la règle générale du dessous. Le liseré
disparaît alors **complètement**, y compris celui qu'une règle antérieure
posait. Un jeton nommé « focus » a ainsi supprimé le focus de trois éléments
pendant tout un cycle. `tests/unit/jetonsDeFocus.test.ts` refuse maintenant
l'échange.

Une pilule (`border-radius: 22px` sur un bouton de 44 px) n'appartient pas à
l'échelle : c'est la moitié d'une hauteur, et la tokeniser la casserait au
premier changement de palier.

---

## Typographie

Une seule pile, aucune police distante ni embarquée (#937, #1097).

| Jeton | Valeur | Rôle |
|---|---|---|
| `--font-sans` | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` | Tout le texte, titres et chiffres compris |

L'application se lit dehors, en marchant, en plein soleil. **Un seul endroit**
décide donc de chaque taille, et rien ne descend sous 14 px, le crédit de la
carte compris (`docs/AUDIT_MOBILE.md`, constat M8). Six rangs, cinq tailles :
le troisième rang de titre a celle de la mention, en gras.

| Jeton | Valeur | Pour |
|---|---|---|
| `--texte-mention` | `0.875rem` | Précisions, étiquettes, crédit, `titre-3` ; rejoint le corps en gros texte |
| `--texte-courant` | `1rem` | Corps, listes, aides, boutons |
| `--texte-titre-2` | `1.125rem` | `titre-2` |
| `--texte-titre-1` | `1.5rem` | `titre-1`, et le pourcentage d’une fiche |
| `--texte-heros` | `3.5rem` | Le grand chiffre du bilan, plafonné à la largeur du cartouche |

### Titres

Trois rangs, et pas un de plus (#730). Chaque `h2`–`h4`, `legend` et
`summary` en nomme un ; sa feuille locale le place, elle ne le redessine pas
(`tests/unit/titres.test.ts`).

| Classe | Pour |
|---|---|
| `.titre-1` | Le nom de ce qu'on regarde : une fiche, le guide, À propos |
| `.titre-2` | Une section du panneau |
| `.titre-3` | Une rubrique dans une section, une légende de réglage |

Pas de capitales : elles prennent plus de largeur, ce qui compte en gros
texte, et un mot y perd sa silhouette.

---

## Boutons

| Classe | Pour |
|---|---|
| `.btn-primary` | L'action principale d'un panneau |
| `.btn-secondary` | Les autres |
| `.btn-sur-sombre` | Une action posée sur un panneau sombre |
| `.btn-carte` | Une commande posée sur la carte, en pilule (#729) |
| `.btn-link` | Une action dans le fil du texte ; `.btn-danger` lui donne le ton de ce qui détruit |
| `.btn-icon-close` | Fermer |

Une classe locale combinée à l'une d'elles place le bouton, elle ne le
repeint pas (`tests/unit/boutons.test.ts`). Tous les dessins que l'écran a le
droit de peindre sont énumérés dans `tests/e2e/familles-de-boutons.ts`, y
compris ceux qui restent à résorber (#729).

---

## Avis

Un filet à gauche, un signe, un premier mot en gras, puis la phrase, pour ce
que l'application a à dire hors du fil du texte (#728, #1098). Un seul
composant, `src/components/Avis.tsx`, et **un** ton :

| Ton | Signe | Ce que ça dit |
|---|---|---|
| `attention` | triangle | À savoir avant de continuer |
| `erreur` | octogone | Quelque chose a échoué, et bloque |
| `neutre` | coche, ou « i » pour une précision | C'est fait, ou c'est une précision |
| `discret` | « i » | Inhabituel sans être une panne |
| `echec` | octogone | Le discret, quand il a vraiment échoué |
| `attente` | cercle qui tourne | En cours |

Le mot en gras est obligatoire. Quand le texte vient du magasin,
`src/components/AvisDuMessage.tsx` y met le premier membre de la phrase.

## Les quatre états

Relevés écran par écran le 29/12 (#1098).

| État | Forme | Où |
|---|---|---|
| Vide | `src/components/EtatVide.tsx` : courbes de niveau, une phrase, au plus un bouton | « Progression » sans zone, « Mes sorties » sans sortie, liste dont les filtres écartent tout |
| Chargement | avis `attente` ; ce qu'on attend, depuis quand et « Annuler » quand on les sait | zone, imports, relief, points d'intérêt, carte |
| Erreur | avis `erreur` ou `echec` | zone, lieu, tracé, position, import, sauvegarde, sortie, relief, Claude, carte |
| Hors ligne | avis `attention`, une ligne ; le détail au toucher | bandeau sous l'en-tête |

Restent des phrases, exprès : ce qui n'est vide que dans une section qui a
autre chose à dire (« aucun point d'intérêt à proximité », « rien à
sauvegarder »), et l'attente écrite dans un titre ou sur le bouton même qui
l'a lancée.

---

## Accordéons

`.acc-summary` sur le `<summary>` d'un `<details>`. Le chevron est en
`::after` ; les marqueurs natifs sont retirés des deux moteurs
(`::-webkit-details-marker` **et** `::marker`).

---

## Empilement

Du plus bas au plus haut. **Un seul endroit à consulter** avant d'ajouter un
overlay — c'est ce qui traite en amont la source la plus fréquente de bugs de
superposition.

| Jeton | Valeur | Ce qui s’y pose |
|---|---|---|
| `--z-overlay-legend` | `3` | Légende de la carte |
| `--z-overlay-card` | `5` | Fiche résumé |
| `--z-overlay-detail` | `6` | Fiche détaillée |
| `--z-overlay-draw` | `7` | Tracé d’itinéraire |
| `--z-overlay-locate` | `8` | « Où suis-je » |
| `--z-overlay-guide` | `9` | Guide de premier lancement |
| `--z-credit-carte` | `10` | Crédit de la carte |
| `--z-feuille` | `11` | Feuille glissante, au téléphone |
| `--z-onglets` | `12` | Barre d’onglets |

---

## Gabarits

Des seuils et des hauteurs partagés entre plusieurs feuilles, pas des espaces.

| Jeton | Valeur | Ce que c’est |
|---|---|---|
| `--cible-mini` | `32px` | Hauteur minimale d’une commande ; 44 px au doigt (WCAG 2.5.5) |
| `--hauteur-onglets-mini` | `56px` | Barre d’onglets, sans la marge du système |
| `--hauteur-onglets` | `var(--hauteur-onglets-mini)` | Barre d’onglets |
| `--hauteur-poignee-mini` | `52px` | Feuille repliée, à taille ordinaire |
| `--hauteur-poignee` | `var(--hauteur-poignee-mini)` | Feuille repliée |
| `--hauteur-feuille-moitie` | `48vh` | Feuille à mi-hauteur |
| `--largeur-fiche` | `380px` | Fiche, au bureau |
| `--hauteur-fiche` | `calc( min(50vh, 480px) + var(--hauteur-poignee) - var(--hauteur-poignee-mini) )` | Fiche, au téléphone |
| `--haut-de-la-fiche` | `calc( var(--hauteur-fiche) + env(safe-area-inset-bottom, 0px) )` | La même, marge du système comprise |
| `--largeur-trace` | `340px` | Panneau de tracé, au bureau |
| `--hauteur-trace` | `min( 60vh, 460px, max(216px, 100vh - var(--hauteur-poignee) - var(--hauteur-onglets) - 80px) )` | Panneau de tracé, au téléphone |
| `--bas-des-commandes` | `214px` | Où finissent les commandes de la carte |
| `--bande-attribution` | `calc( 64px + var(--hauteur-onglets) + var(--hauteur-poignee) )` | Ce que le crédit réserve en bas de la carte |

---

## La duplication JS/CSS, et pourquoi il ne faut pas la « corriger »

**Lisez ceci avant de factoriser quoi que ce soit.**

Certaines couleurs existent **forcément deux fois** :

- MapLibre peint les tracés et les points : il ne lit pas les propriétés
  personnalisées CSS ;
- les balises de la barre latérale et le bouton « où suis-je » sont peints par
  le CSS : ils ne peuvent pas lire une constante JavaScript.

La duplication n'est donc pas une négligence, c'est la conséquence de deux
moteurs de rendu qui ne partagent rien. Un contributeur bien intentionné qui
supprimerait la constante JS pour « n'avoir qu'une source de vérité »
casserait la coloration de la carte.

Ce qui protège l'ensemble : **`tests/unit/couleurs.test.ts`**. Il compare
chaque constante JS à la variable CSS correspondante et échoue si les deux
divergent. Un décalage entre la couleur d'une balise et celle du tracé ne se
remarquerait qu'en les regardant côte à côte, c'est-à-dire jamais.

Si vous ajoutez une couleur partagée entre les deux mondes, ajoutez-la à ce
test dans le même commit.

Depuis le 23/08, les quatre couleurs de base — papier, encre, gris-vert,
blanc de balisage — vivent dans `src/lib/couleursPartagees.ts` et sont
gardées de la même façon. La duplication JS/CSS est inévitable ; la recopie
**à l'intérieur** du monde JS ne l'était pas, et elle avait laissé six
`#1e2b23`, trois `#faf7f2` et un `#c1272d` orphelin s'installer sans que rien
ne le signale.

---

## Le code couleur des points d'intérêt

Douze teintes posées une par une au fil des lots ne font pas un code. Mesuré
le 23/08, l'assortiment portait trois défauts qu'aucune relecture n'attrape :

- **`hut` valait exactement le rouge GR** — la pastille d'un refuge était bit
  pour bit la couleur d'un tracé ;
- **`water` valait exactement le bleu de la position** — un point d'eau et
  « où suis-je », même point de 6 px, même couleur ;
- **`ruins` et `marker` étaient à ΔE 11,7**, en dessous de ce qui se
  distingue sur une pastille. Quatre autres paires étaient sous 20.

La règle, désormais : **une famille, une teinte ; à l'intérieur d'une
famille, la clarté dit l'engagement.**

| Famille | Catégories | Teinte |
|---|---|---|
| Dormir | refuge gardé · gîte d'étape · couchage libre | violet, du foncé au clair |
| Halte | pique-nique · abri météo | vert |
| Relief | sommet · col · point de vue | terre et regard |
| Eau | point d'eau | bleu profond |
| Patrimoine | monument · vestige · croix ou borne | minéraux sourds |

L'abri météo a changé de famille : il était au milieu des couchages, il est
avec la halte. **On n'y dort pas** — la distinction que les issues #23 puis
#161 ont défendue, et qui se lit maintenant sur la carte sans ouvrir la
fiche.

`tests/unit/poiCouleurs.test.ts` tient trois règles **calculées**, pas
recopiées : contraste ≥ 3:1 contre le liseré, ΔE ≥ 20 de toute couleur de
balisage et du bleu de position, ΔE ≥ 20 entre familles et ≥ 15 à
l'intérieur d'une famille. Une teinte changée au jugement rougit si elle sort
du code.

Le seuil de ΔE 20 en CIE76 est posé au jugement, faute d'étude sur des
pastilles de six pixels : c'est deux fois le seuil usuel de « différence
nette » sur un aplat large, et exactement l'écart qui manquait à
`ruins`/`marker`. Ce qu'il faudrait pour trancher mieux : montrer la carte à
quelqu'un et lui demander de nommer deux pastilles voisines.

Et le code se lit quelque part : la fiche détail porte la pastille à côté de
chaque point. Sans elle, douze couleurs étaient peintes par MapLibre sans la
moindre légende.

---

## Ce qu'on ne fera pas

**Introduire une bibliothèque de composants.** Elle alourdirait le paquet
livré et trahirait une sobriété qui est ici un choix. Il n'y a rien à
réécrire — tout est déjà tokenisé.
