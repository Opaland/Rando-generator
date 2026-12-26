# Proposition de direction artistique et de design system — 26/12/2026

Planche : `docs/design-26-12/maquette.html`. Constats :
`docs/AUDIT_DESIGN_UX_26_12.md`. Tout ce qui touche au goût est un
**jugement** ; les contrastes sont **calculés** (luminance relative WCAG 2.x).
La planche a été rendue en image et regardée le 26/12, à 1920 px de large ;
rien n'a été essayé dans l'application.

## a. Le parti pris : « Cartouche »

**L'interface est la marge d'une carte : de l'encre sur du papier, des filets,
des chiffres. La seule couleur vive est celle qu'on a peinte sur les arbres.**

Le cartouche est le bloc qui borde une carte topographique : titre, légende,
échelle. C'est exactement ce que Sentiers ajoute à un fond IGN. Quatre gestes
en découlent :

1. **Une couleur, un rôle.** Le rouge redevient le GR, le jaune le PR.
   L'action principale passe à l'encre.
2. **Un réseau se reconnaît à sa balise**, dessinée comme sur le terrain (blanc
   sur rouge, jaune sur rouge, jaune), avec son nom écrit à l'encre à côté.
   La forme porte l'information, la teinte la confirme.
3. **La barre de progression est une échelle graphique** : liseré d'encre,
   graduations à 25, 50 et 75 %.
4. **Les chiffres parlent d'abord en kilomètres marchés**, en chiffres
   tabulaires ; le pourcentage vient en second.

**Ce qu'on garde.** Le papier `#faf7f2` et l'encre `#1e2b23`, la balise du
logo, le bandeau sombre, le cartouche sombre du tableau de bord, toutes les
couleurs de réseau et leurs tests, les polices du système, l'absence de
bibliothèque, le thème sombre (mêmes rôles, valeurs existantes).

**Ce qu'on abandonne.** Le rouge comme couleur d'action, de sélection, de
focus et d'erreur ; le jaune PR comme filet d'avis ; les émojis ; les badges
de réseau en texte blanc sur aplat ; les paragraphes de réassurance répétés.

**Où je m'écarte du 02/12.** Inès recommandait de garder le rouge pour
l'action sous un jeton de rôle : je recommande l'encre, parce que 13,79:1
tient mieux au soleil que 5,88:1 et que le GR retrouve sa couleur. Je la suis
sur le reste : pas de police embarquée, consolidation des composants d'abord.

**Le risque.** Une interface à l'encre peut paraître austère, et l'action
perd la saillance du rouge. Elle la regagne par la forme (seul aplat plein de
l'écran, une seule fois par écran). À vérifier avec une vraie personne.

**L'alternative prudente : « Papier consolidé ».** La piste 1 étendue du
02/12 : mêmes composants, mêmes icônes, mais le rouge reste la couleur
d'action sous un jeton `--action-principale`, les badges restent des aplats,
la barre reste telle quelle. Moitié moins de risque sur les tests, et une
application « la même, en ordre » plutôt qu'une identité.

## b. Le design system

### Palette

| Nom | Hex | Rôle unique | Contrastes |
|---|---|---|---|
| Papier | `#faf7f2` | fond de l'interface | — |
| Surface | `#ffffff` | ce qui est posé dessus | — |
| Creux | `#ebe7dd` | fond des puces et des groupes | — |
| Encre | `#1e2b23` | texte, action, sélection | 13,79 sur papier · 14,74 sur surface · 11,93 sur creux |
| Encre douce | `#4a5a4e` (était `#5a6b5d`, 5,32) | texte second | 6,86 · 7,33 · 5,94 |
| Sourdine | `#c9d1c6` | texte second sur l'encre | 9,42 sur encre |
| Filet fort | `#7d8a7f` | contour des champs (WCAG 1.4.11) | 3,38 sur papier · 3,61 sur surface |
| Rouge GR | `#c8102e` | balisage GR seul | blanc dessus 5,88 |
| Jaune PR | `#d9a400` | balisage PR seul, jamais du texte | 2,12 sur papier → liseré d'encre obligatoire |
| Orange GRP | `#b34a08` | trait GRP sur la carte | 5,04 sur papier |
| Brique | `#8e0c22` | erreur, suppression | 8,26 sur `#fdecec` · 8,83 sur papier |
| Ambre | `#7a5c00` | « à vous de voir » | 5,80 sur `#fdf6e3` · 5,85 sur papier |
| Bleu position | `#1d6fa5` | où vous êtes | blanc dessus 5,43 |
| Bistre | `#a8672a` | décor (courbes de niveau), ≤ 30 % d'opacité | aucun texte |

International `#1747b8`, boucle locale `#1d7a8c`, non déclaré `#882a5a` et
les quatre terrains ne changent pas.

### Typographie

Polices du système, une seule pile pour titres et texte
(`system-ui, -apple-system, "Segoe UI", Roboto, …`) : la pile d'affichage
actuelle donne quatre dessins selon la machine.

| Rang | Taille / interligne | Graisse |
|---|---|---|
| Chiffre héros | 56 / 56 px (3,5 rem) | 800, tabulaire |
| Titre 1, écran | 24 / 30 px (1,5 rem) | 700 |
| Titre 2, section | 18 / 24 px (1,125 rem) | 700 |
| Titre 3, rubrique | 14 / 20 px (0,875 rem) | 700, capitales espacées |
| Courant | 16 / 24 px (1 rem) | 400 |
| Mention | 14 / 20 px (0,875 rem) | 400 |

Six paliers au lieu de dix. Plancher de 14 px au toucher, crédit compris.
Tout en `rem` : le gros texte du système est suivi.

**Police embarquée : non, par défaut.** Si Cédric en veut une, une seule
famille sous licence libre SIL OFL, en WOFF2 sous-ensemble latin, précachée
par le service worker — Atkinson Hyperlegible Next est le candidat cohérent
avec le plein soleil. Licence et poids réel **non vérifiés ici**.

### Espacements, rayons, cibles

- Sept pas : 4 · 8 · 12 · 16 · 24 · 32 · 48 px (treize aujourd'hui).
- Trois rayons : 2 (balises, barres) · 8 (boutons, champs, blocs) · 16
  (feuille), plus la pilule.
- 44 px au doigt pour toute commande (WCAG 2.5.5) ; 24 px plancher à la
  souris (WCAG 2.5.8). Le 32 px du curseur reste le seul seuil au jugé.

### Composants

- **Boutons, quatre variantes** : principal (aplat d'encre, un par écran),
  secondaire (surface, liseré d'encre), lien (souligné), icône (44 × 44,
  toujours nommée). « Danger » est un ton du secondaire.
- **Focus** : double anneau papier + encre, visible sur les deux fonds, sans
  couleur à lui. **Désactivé** : tireté, pas le seul gris.
- **Avis, cinq tons, une forme** : filet gauche de 4 px, icône, mot en gras.
  Information, attention (triangle), erreur (octogone), succès (coche),
  démonstration (contour tireté).
- **États** : *vide* — courbes de niveau, une phrase, un bouton ;
  *chargement* — ce qu'on attend, depuis quand, « Annuler » ; *erreur* — ce
  qui s'est passé, pourquoi, une heure plutôt qu'un compte de minutes ;
  *hors ligne* — une ligne de 44 px, détail au toucher.
- **Icônes** : seize SVG, grille de 24, trait de 2 px, `currentColor`. Onglet
  actif dit trois fois : barre, graisse, fond.

## c. Migration, un lot = une PR

Tailles au jugé.

| Lot | Contenu | Coût | Ce qu'il risque de casser |
|---|---|---|---|
| 1 | Jetons de rôle (`--action`, `--selection`, `--erreur`, `--attention`) dissociés du balisage (#732) | S | `rolesDeCouleur.test.ts`, `couleurs.test.ts`, `boutons.spec.ts`, thème sombre |
| 2 | Icônes SVG, onglet actif (#734) | S | largeur des onglets à 320 px, gros texte |
| 3 | Avis + bandeau hors ligne (#728) | M | 14 feuilles ; nouvelle famille de `npm run listes` |
| 4 | Quatre boutons, ▶ nommé (#729, #738) | M | règles d'écran aux quatre largeurs, liste jumelle des cibles |
| 5 | Titres et six paliers de texte (#730) | M | `regles-typographiques.spec.ts`, débordements en gros texte |
| 6 | Balises et barre « échelle » | M | `couleursDeReseau.test.ts`, capture du bilan en image |
| 7 | Accueil : promesse, deux boutons | S–M | e2e du guide, `npm run textes` (README, `pourquoi.html`) |
| 8 | Carte : légende d'une ligne, crédit replié | S–M | jumelle `09-credits`, obligations ODbL et Etalab à relire |
| 9 | Chiffre héros en km, noms d'itinéraires | M | TDD `src/core` (somme nouvelle), mutation |
| 10 | Sorties nommées, tri par sport | M | TDD `src/core`, e2e de la liste |
| 11 | Onglets en tête au bureau (#736) | M | règles d'écran question 1 à 1024 et 1280 |
| 12 | Pas et rayons resserrés, `DESIGN_SYSTEM.md` (#731) | M | `jetons.test.ts`, tous les états des règles d'écran |

Les lots 7 à 10 ne dépendent pas du parti pris : ils peuvent partir d'abord.

## d. Ce qui se décide

**1. De quelle couleur est l'action ?**
1. *(recommandé)* L'encre. Le rouge est rendu au GR.
2. Le rouge, sous un jeton de rôle à lui (« Papier consolidé »).
3. Statu quo, écrit comme un choix.

**2. Quel est le chiffre héros du tableau de bord ?**
1. *(recommandé)* Les kilomètres marchés, toutes sorties ; le pourcentage en
   second.
2. Les kilomètres comptés sur les itinéraires balisés de la zone.
3. Le pourcentage, comme aujourd'hui.

**3. Une police embarquée ?**
1. *(recommandé)* Non : polices du système, une seule pile.
2. Oui, une famille libre pour les titres et les chiffres, en dernier lot.
3. Oui, pour tout le texte — le plus cher, toutes les largeurs changent.

## Ce que la maquette montre et qui n'existe pas

La feuille d'accueil et « Choisir ma zone », la légende repliable, le total
« 340 km en 40 sorties » (chiffre repris d'un parcours de persona, somme à
écrire), les sorties nommées par date, le tri par sport et ses compteurs
(figurés), le menu d'actions d'une sortie, les onglets en tête au bureau.
