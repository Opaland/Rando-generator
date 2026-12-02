# Audit design et UX — 02/12/2026

Demande de Cédric (02/12) : « une refonte complète et graphique de
l'application […] un lead designer et un UX entier […] le design système,
l'accessibilité, la faisabilité, les informations au bon endroit, les pages
d'aide au bon endroit, le workflow facile — et en fonction de l'audit, les
issues pour la routine ».

Quatre regards, menés en parallèle sur `dist/` du 02/12, chacun avec ses
mesures et ses captures. Leurs rapports complets sont en annexe et font
foi ; ce document en est la synthèse et le plan.

| Regard | Agent | Rapport | Constats |
|---|---|---|---|
| Lead designer : identité, design system, hiérarchie | `ines` | `docs/audit-design-02-12/designer.md` | D0–D13 |
| Parcours de quatre personas, aide | `parcours` | `docs/audit-design-02-12/parcours.md` | U1–U14 |
| Accessibilité mesurée (WCAG) | `auditeur-ui` | `docs/audit-design-02-12/accessibilite.md` | A1–A14 |
| Architecture de l'information (lecture du code) | sous-agent généraliste | `docs/audit-design-02-12/information.md` | I1–I14 |

Cinq affirmations ont été revérifiées à la main avant d'ouvrir les issues
(§1bis). Toutes tenaient : « Où suis-je ? » qui nomme un bouton inexistant
(I8), le chevron sans texte alternatif (A14), les deux boutons natifs (D3),
le seul `accent-color` (D6) et l'absence de `locale` MapLibre (A9).

---

## Ce que l'audit dit, en cinq phrases

1. **Les jetons tiennent, la couche au-dessus non.** 419 usages de couleur
   pour 14 valeurs en dur, mais 19 familles de boutons, 26 filets d'avis
   recopiés, 12 styles de titres — et aucun test ne garde les composants
   (D0, D1). C'est là qu'est la « refonte » : en cohérence, pas en
   palette.
2. **Les trois pistes du 17/10 visent la mauvaise couche.** Elles jouent
   toutes sur les jetons. Recommandation d'Inès, **jugement** : piste 1
   étendue aux composants, puis la hiérarchie typographique et des icônes
   dessinées, sans police embarquée (Partie 3 du rapport designer).
3. **Le workflow fait faire quatre changements d'onglet** pour un premier
   usage complet (zone → réseau → traces → résultat → trouver), et deux
   commandes clés sont cachées : les GR masqués ne se rendent que depuis
   Progression (I1), « Trouver une sortie » est replié sous le pli partout
   (I5, U3).
4. **L'aide existe, mais loin du blocage.** La meilleure part est collée au
   geste (aides en ligne). Le reste est dans À propos (1 868 mots, sans
   sommaire), dans des infobulles que le doigt n'atteint pas, et dans un
   guide qui disparaît pour toujours à la première donnée (U11, I3, I10).
5. **L'accessibilité tient le gros**, avec quarante passes axe sans
   violation, un reflow à 320 px propre et le mouvement réduit respecté.
   **Elle cède au focus et aux annonces** : liseré sous 3:1 en sombre, focus
   invisible ou perdu sur `body`, résultats de filtre muets, guide pas pris
   au clavier (A1–A7).

---

## Les issues, et l'ordre de la routine

45 issues, #726 à #770. Les 12 qui portent le libellé `question` attendent
une décision : la routine ne les code pas.

### Vague 1 : la fondation et les défauts mesurés de taille S

| Issue | Sujet | Constat |
|---|---|---|
| #726 | Garde de la couche composants (P1) | D1 |
| #727 | Boutons natifs, `accent-color` (P1) | D3, D6 |
| #739 | Alerte sous l'en-tête collant | U1 |
| #740 | Suggestions de ville sous la barre d'onglets | U2 |
| #741 | Réglages au PC : en-tête et « Affichage » | U5, U6 |
| #748 | Liseré de focus en thème sombre | A1 |
| #750 | Focus invisible : canevas, poignée | A3, A4 |
| #752 | Focus perdu sur `body` | A6 |
| #754 | Case nommée « ? » | A8 |
| #755 | Placeholders en sombre | A11 |
| #757 | Chevrons lus | A14 |

### Vague 2 : la consolidation et l'UX de taille M

#728 (Avis), #729 (boutons), #730 (titres), #731 (`DESIGN_SYSTEM.md`), #737
(portée des pourcentages), #738 (▶ sans mot), #742 (trois longueurs :
**cause d'abord**, §2 si le calcul est en jeu), #743 (cadrer une trace),
#749 (MapLibre), #751 (guide au clavier), #753 (annonces), #756 (texte
agrandi), #761 (filtres perdus), #763 (infobulles), #764 (Progression
vide).

### Vague 3 : les finitions

#744, #745, #746, #766, #767, #769, #770.

### En attente de décision (`question`)

#732, #733, #734, #735, #736, #747, #758, #759, #760, #762, #765 (la phrase
« Où suis-je ? » peut se corriger sans attendre, le glossaire non), #768.

Deux constats n'ont pas d'issue : I12, déjà ouvert en #701, et I14, une
question sans défaut (question 10).

---

## Questions à choix (pour Cédric)

Chaque question renvoie au rapport qui l'instruit ; la recommandation est en
premier.

1. **Direction graphique** (#733, #734 ; designer, Partie 3).
   1. *(recommandé)* Piste 1 étendue à la couche composants, puis hiérarchie
      typographique et icônes de la piste 3, sans police embarquée.
   2. Piste 3 entière, après la consolidation.
   3. Piste 2, une seconde peau « terrain ».
2. **Où vit « où aller ensuite » ; et la barre d'onglets au bureau** (#760,
   #736).
   1. *(recommandé par le regard information : à trancher)* « Trouver une
      sortie » déplié par défaut dans Progression, uni à « Prochaine
      sortie » ; onglets en tête du panneau au bureau.
   2. Un cinquième onglet « Préparer ».
   3. Sous Carte, qui ne porte que la zone.
3. **Que veut dire le rouge ?** (#732, #735).
   1. *(recommandé)* L'action principale, sous un jeton de rôle à elle ; la
      sélection passe à l'encre ou à l'anneau.
   2. Le balisage GR seulement ; l'action passe à l'encre vert-noir.
   3. Statu quo, écrit comme un choix.
4. **Réseaux masqués sur la carte** (#759) : légende cliquable, une ligne
   « 3 GR masqués — afficher » sur la carte, ou cases sous Zone.
5. **Réglages** (#762) : *(recommandé)* deux sections, « Comptage » et
   « Claude » ; ou une section neutre ; ou ne sortir que Claude.
6. **Fiche imprimée** (#747) : *(recommandé)* sans carte, mais sans ce qui
   n'a de sens qu'à l'écran ; ou ajouter la carte ; ou la faire juger par
   une personne qui imprime.
7. **Tracé au clavier** (#758) : le rendre possible, ou dire que le tracé
   est au pointeur et renvoyer vers l'import GPX.
8. **Un mot par chose** (#765) : « sortie » partout ; ou « trace » pour le
   fichier, « sortie » pour la marche, et « Trouver un itinéraire » ; ou
   laisser.
9. **Aide** (#768) : *(recommandé)* un sommaire dans À propos et des liens
   « ? » depuis les lieux de blocage ; ou une page de mode d'emploi à part.
10. **« Affichage » au bas de chaque onglet** (I14, choix de #576) : garder ;
    ou le laisser dans Réglages seulement, avec un rappel visible quand le
    mode simple est actif.

---

## Ce que cet audit ne vaut pas

Les parcours sont simulés, et ils ne remplacent pas une séance avec une vraie
personne (§10). Les rapports nomment ce qui en demanderait une :

- les abréviations INTER, GR, GRP et PR se lisent-elles comme des mots ?
- ce que dit un lecteur d'écran au chargement d'une zone ;
- les trois longueurs de Bernard ;
- le chemin de Zoé vers la Nouvelle-Calédonie.

Plusieurs mesures n'ont pas été faites :

- les contrastes sur les vraies tuiles IGN ;
- le mode `forced-colors` ;
- le PDF rendu en image.

Les tailles (S, M, L) et l'ordre de grandeur « 1,5 à 2 semaines » de la
fondation sont des **jugements**.
