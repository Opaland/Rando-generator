# Audit design et UI/UX — 26/12/2026

Regard : direction artistique et UX. Matière : les captures du jour (téléphone
390 × 844, ordinateur 1440 × 900), `src/index.css`, et les rapports du 02/12,
que cet audit ne refait pas. Les captures citées entre parenthèses n'ont pas été versées au dépôt : elles
portent de vraies sorties. Aucun navigateur lancé : **toute cote ci-dessous
est relevée à l'œil sur une capture, à ± 10 px**, et rien n'a été mesuré dans
le DOM. Les dix constats des parcours de personas du jour sont repris tels
quels (marqués *P*).

## 1. Vu sur pièce ou mesuré

| # | Écran | Ce qui est vu (capture) | Norme | Gravité | Persona |
|---|---|---|---|---|---|
| V1 | Accueil | *P* Notice de 113 mots, trois étapes, aucune phrase de promesse ; un seul bouton, « Voir un exemple » (`v1/tel-1-accueil.png`) | Nielsen 8 (sobriété), 10 (aide) | haute | Sylvie, Jeanine |
| V2 | Démonstration | *P* 55 boucles dans 138 × 209 px ; bandeau de démonstration + légende + crédit ne laissent que la moitié haute (`v1/tel-2-demo.png`) | Nielsen 1 (visibilité) | haute | Sylvie |
| V3 | Tableau de bord | *P* « 1,5 % de la zone » en chiffre héros, « 64,2 km parcourus » en dessous, en petit ; seul bouton : « Enregistrer mon bilan en image » (`lot/pc-tableau.png`) | Nielsen 2 (langage de la personne), 8 | haute | Bernard, Karim |
| V4 | Tableau de bord | *P* Palmarès : cinq « Itinéraire » suivis d’un numéro de relation à huit chiffres (`reel/4-progression.png`) | Nielsen 2, 6 (reconnaître) | haute | toutes |
| V5 | Sorties | *P* Sorties titrées par leur nom de fichier (« 2026-…-2036….gpx »), tronquées ; un bouton « Exporter en GPX » plus lourd que le nom sur chaque ligne ; champ et liste déroulante au style natif (`reel/1-apres-import.png`) | Nielsen 2, 4 (cohérence) | haute | Karim, Farida |
| V6 | Carte, téléphone | Légende de sept entrées ≈ 139 px, crédit déplié ≈ 123 px : ≈ 262 px sur ≈ 380 px de carte visible, soit plus des deux tiers en hauteur (`lot/tel-carte.png`) | Nielsen 8 | haute | Sylvie, Camille |
| V7 | Hors ligne | *P* Bandeau de sept lignes, ≈ 163 px sur 844 (`agent-itinerante/50-hors-ligne-recharge.png`) | Nielsen 8 | moyenne | Camille |
| V8 | Onglets | *P* Quatre émojis système ; l'onglet actif ne se distingue que par un filet rouge fin et une nuance de gris (toutes les captures) | Nielsen 4 ; WCAG 1.4.1 (pas la seule couleur) | moyenne | Malik, Théo |
| V9 | Bureau | *P* Barre d'onglets en bas, panneau en haut à gauche ; le panneau est une seule colonne dont on voit des boutons coupés par l'en-tête (`reel/4-progression.png`, haut du panneau) | Loi de Fitts ; Nielsen 4 | moyenne | Bernard, Léa |
| V10 | Carte | Un ▶ blanc sur aplat rouge, sans mot, est l'élément le plus saillant de l'écran (`lot/tel-carte.png`) | Nielsen 6 ; WCAG 2.5.3 | moyenne | Jeanine |
| V11 | Erreur réseau | « Réessayez dans 958 minutes » — seize heures dites en minutes ; l'avis touche le champ sans marge ; le guide couvre toujours la carte (`agent-inconnu/04-attente-030s.png`) | Nielsen 9 (aider à se rétablir), 2 | moyenne | Sylvie |
| V12 | Tableau de bord, bureau | « Itinéraires internationaux » déborde de sa colonne et touche « 0,2 % · 2,6 km » ; la première barre (GR) est collée sous le cartouche sombre (`lot/pc-tableau.png`) | WCAG 1.4.12 (espacement), Nielsen 8 | basse | Théo |
| V13 | Légende | Deux entrées pour le même mot : « ce que vous en avez parcouru » (trait noir) et « parcouru » (trait rouge) ; casse inégale (« GR de Pays » / « réseau balisé du Département ») (`lot/tel-carte.png`) | Nielsen 4 | basse | Anne-Marie |
| V14 | Fiche | Première commande : « Incliner la carte », avant le pourcentage (`agent-itinerante/11-fiche.png`) — confirme D10 du 02/12 | Loi de Hick | moyenne | Camille |
| V15 | Progression vide | « La zone choisie n'a aucun itinéraire à mesurer : l'onglet Carte dit pourquoi » — l'explication est ailleurs (`agent-inconnu/04-resultat-progression.png`) | Nielsen 9 | basse | Sylvie |

Mesuré dans le code, non sur capture :

- **Le rouge porte cinq rôles, pas quatre.** Outre l'action, le GR, la
  sélection et le focus (D5, #732), `--erreur-bord` vaut littéralement
  `#c8102e` (`src/index.css` l. 161). Et le jaune en porte deux :
  `--attention-bord` vaut `#d9a400`, la valeur exacte de `--jaune-pr` (l. 182).
  Un filet d'avis « à vous de voir » est donc peint en PR.
- **Le texte second est juste au-dessus du seuil.** `--encre-douce` `#5a6b5d`
  sur `--papier` `#faf7f2` : 5,32:1 (formule WCAG). Conforme à 1.4.3 (4,5), en
  dessous de 7 (1.4.6, AAA). Or c'est la couleur des aides, des mentions et
  des onglets inactifs.
- **Les titres n'ont pas la même police d'un appareil à l'autre.**
  `--font-display` : « Avenir Next », « Futura », « Trebuchet MS », « Segoe
  UI », `system-ui` — quatre dessins possibles selon la machine.
- **Dix paliers de texte** entre 11 et 21,6 px (`--texte-micro` à
  `--texte-vedette`), dont six entre 11,5 et 15 px : la hiérarchie se joue à
  un demi-pixel.

## 2. Jugé

Ce qui suit est une opinion de designer, pas un résultat.

- **L'identité existe, mais elle est dans l'en-tête et nulle part ailleurs.**
  La balise blanc-sur-rouge et le bandeau vert-noir sont justes et propres à
  la marche ; le reste de l'interface pourrait être celle de n'importe quel
  formulaire. Le papier crème ne se lit pas comme du papier : rien n'y évoque
  une carte (ni filet, ni cartouche, ni échelle).
- **Le rouge, à force de tout dire, ne dit plus « GR ».** Sur
  `lot/tel-carte.png`, la zone choisie, le ▶ et le filet d'onglet sont du même
  rouge que le tracé qu'on est venu regarder.
- **Le chiffre héros répond à la question de l'application, pas à celle de la
  personne.** « Quelle part de la zone ? » est la mesure ; « qu'ai-je fait ? »
  est ce qu'on vient chercher. À 1,5 %, la barre presque vide redit l'échec
  trois fois (chiffre, barre, « 4 166 km restants »).
- **L'interface parle beaucoup.** Chaque panneau porte un paragraphe de
  réassurance (vie privée, écran allumé, formats). C'est honnête, et c'est ce
  qui repousse les commandes sous le pli. La réassurance mérite une ligne et
  un lien, pas un paragraphe à chaque fois.
- **Au soleil**, ce qui se perd d'abord est le gris-vert sur crème et les
  barres de 8 px sans contour. Non vérifié sur un vrai écran dehors.

## 3. Les dix chantiers, classés impact / effort

Tailles au jugé (S ≈ un jour, M ≈ deux à trois, L ≈ une semaine).

| Rang | Chantier | Impact | Effort | Issue |
|---|---|---|---|---|
| 1 | Premier contact : une promesse, deux boutons, démonstration cadrée sur une boucle lisible (V1, V2) | haut | S–M | **neuf** (#738 n'en couvre que le ▶) |
| 2 | Un rôle par couleur : le rouge au GR, le jaune au PR, l'action à l'encre, l'erreur en brique | haut | S | #732 (en attente) — **élargi** à l'erreur et à l'attention |
| 3 | Chiffre héros en kilomètres marchés ; action principale utile à 0 % (V3) | haut | M | **neuf** (voisin de #737) |
| 4 | Noms lisibles : itinéraires sans nom, sorties nommées, tri par sport (V4, V5) | haut | M | **neuf** |
| 5 | Carte au téléphone : légende d'une ligne, crédit replié (V6, V13) | haut | S–M | **neuf** |
| 6 | Composant Avis, bandeau hors ligne d'une ligne, erreurs qui donnent une heure (V7, V11) | moyen | M | #728 — bandeau et heure **neufs** |
| 7 | Icônes d'onglet dessinées, onglet actif dit trois fois (V8) | moyen | S | #734 (en attente) |
| 8 | Onglets en tête du panneau au bureau (V9) | moyen | M | #736 (en attente) |
| 9 | Quatre boutons, une action en tête de la fiche, ▶ nommé (V10, V14) | moyen | M | #729, #735, #738 |
| 10 | Trois rangs de titre, échelle de texte resserrée, `DESIGN_SYSTEM.md` recompté (V12) | moyen | M | #730, #731 |

Les rangs 1, 3, 4 et 5 n'ont aucune issue ouverte : ce sont eux que les
parcours du jour ont fait remonter, et aucun ne dépend de la décision de
direction graphique (#733). Ils peuvent partir avant elle.

## 4. Ce que cet audit ne vaut pas

Aucune mesure dans le DOM, aucun rendu au soleil, aucun thème sombre regardé,
aucune séance avec une vraie personne (§10 de `CLAUDE.md`). Les cotes en
pixels sont des lectures de capture. Les gravités sont des jugements.
