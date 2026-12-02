# Audit UX 02/12 — regard « parcours »

Reprise d'une passe coupée. Les captures de la première passe sont dans
`scratchpad/shots/` ; celles de cette reprise dans `scratchpad/p2/`
(préfixe = script). Serveur : `vite preview` sur `dist/` (build 13:21, commit
b8f22da), port 4212. Overpass, BAN et altimétrie bouchés par les fixtures de
`tests/fixtures/overpass/` (pilat.json, poi.json) ; fond IGN réel.
Conséquence : toute zone chargée montre le jeu Pilat (3 itinéraires), quelle
que soit la ville. Aucune tâche n'a dépendu du réseau réel sauf la recherche
« Nouméa » de la première passe (BAN réelle).

## Tâche 1 — Jeanine, première ouverture

**Qui.** Jeanine, 76 ans, n'a jamais eu de smartphone, arthrose des mains.
**Écran (hypothèses, la fiche ne dit pas l'appareil).** Téléphone prêté,
390×844, `hasTouch`, `isMobile`, thème clair ; gros texte **non** activé au
départ (elle ne sait pas qu'il existe), puis activé à l'étape 6.
**Tâche.** Comprendre ce que fait l'application et voir sa zone (Saint-Étienne).

Étapes (7 gestes, 1 hésitation, 1 impasse, 1 recours à l'aide) :

1. **Ouverture** (`shots/01-jeanine-ouverture.png`). Le guide « Bienvenue sur
   Sentiers » est peint (390×784, `elementFromPoint` = guide) : trois étapes
   numérotées, un seul bouton rouge « Voir un exemple ». La feuille est
   repliée (« Zones, traces et réglages »). Le crédit de carte est **déplié
   d'office** sur trois lignes (64 px, classe `maplibregl-compact-show`).
   Réussite : elle sait en dix secondes ce que fait l'appli. Friction : le
   guide parle de « ref comme GR 20 », « fichiers GPX », « Mes itinéraires » —
   trois mots qu'elle ne connaît pas.
2. **« Voir un exemple »** (44 px de haut, peint). Le guide disparaît, la carte
   de Lyon se colore, « 11,9 % parcourus », bandeau jaune « Démonstration »
   (`shots/01-jeanine-exemple.png`). Compréhensible.
3. **Elle tape sa ville** dans « Des sentiers autour d'une ville » :
   « Saint-Étienne », touche « Chercher » (99×44, peint). **Hésitation** : rien
   ne change à l'écran (`p2/01-jeanine-suggestions-sous-le-pli.png`). Les
   suggestions existent, mais la première est à y=788 dans une fenêtre de
   844 : son centre est peint par **l'onglet « Progression »** de la barre du
   bas (`elementFromPoint` = `onglet-progression`). Il faut faire défiler la
   feuille pour la voir.
4. **Elle touche « Saint-Étienne — 42, Loire »** (358×58 une fois défilée). La
   zone se charge ; **la démonstration se termine**. Un bandeau jaune apparaît
   avec un seul bouton « Compris » et **aucun texte visible**
   (`p2/02-jeanine-zone-chargee.png`). Mesure : le paragraphe « Démonstration
   terminée : les sorties fictives sont retirées. » existe (330×41, 14 px,
   couleur d'encre), mais `elementFromPoint` en son centre rend
   **`sheet-handle`** : l'alerte a été défilée sous l'en-tête collant de la
   feuille (« 0 % parcourus »). Impasse : « Compris » quoi ?
5. **Elle veut voir la carte** : poignée (390×52, peinte). La feuille passe
   moitié → pleine → repliée : il faut **deux** touchers pour revenir à la
   carte depuis la moitié (positions mesurées : `moitie` 439 → `pleine` 84 →
   `repliee` 736). Sa zone apparaît : traits fins rouges/jaunes sur le fond
   IGN, légende « GR · GR de Pays · PR » (avec le jeu de test, 3 itinéraires).
6. **Gros texte.** Elle ne le cherche pas (la fiche dit qu'elle renonce devant
   « un réglage qu'il faut deviner »). Si on le lui montre : onglet
   « Réglages », en tête, case 24×24 dans une carte cliquable entière
   (`p2/04-jeanine-reglages.png`) — trouvable. Activé : l'onglet
   « Progression » devient « Progrès » (`p2/05-jeanine-gros-texte-carte.png`) :
   le libellé change sous ses yeux.
7. **Aide.** Une fois le guide fermé par la croix, il reste un bouton « Guide
   de démarrage » posé sur la carte (162×44, peint quand la feuille est
   repliée ou à moitié, sous la feuille quand elle est pleine) et « À propos »
   dans l'en-tête (86×44). « Pourquoi Sentiers ? » est **au pied** de la
   feuille (y=1701 dans une fenêtre de 844 : il faut tout faire défiler) ; le
   lien d'en-tête `pourquoi-link` est rendu 0×0 au téléphone. **À propos**
   (`p2/06-jeanine-apropos.png`) : 1 868 mots, 9 780 px de haut pour 717 px
   visibles (13,6 écrans), aucun sommaire ni ancre ; la première section
   parle d'« IndexedDB », « stockage local », « calcul de complétion » ; la
   section qui répond à « que fait l'appli ? » (« Comment est calculée la
   progression ? ») est la **dernière** des neuf.

**Bilan.** Réussite partielle : elle comprend (le guide fait son travail) et
voit sa zone, mais au prix d'une hésitation (suggestions sous le pli) et d'un
bandeau muet. L'aide « À propos » n'est pas celle d'une débutante.

## Tâche 2 — Bernard, importer ses traces et voir ce qu'il a fait du GR 7

**Qui.** Bernard, 62 ans, Saint-Chamond, Garmin de 2016, PC portable ; veut
savoir ce qu'il a fait du massif.
**Écran (hypothèse : la fiche dit « PC portable » sans taille).** 1366×768,
souris, pas de toucher, thème clair, pas de gros texte.
**Tâche.** Importer deux GPX (fabriqués sur la géométrie de
`tests/fixtures/overpass/pilat.json`, `scratchpad/gpx/`) et lire ce qu'il a
parcouru du GR 7.

Étapes (6 gestes, 1 hésitation, 0 impasse, 0 recours à l'aide) :

1. **Ouverture** (`p2/b1-01-ouverture.png`). Guide au centre de la carte,
   panneau latéral à gauche avec « Zone », barre d'onglets en bas sur toute
   la largeur (4 × 342 px). **Hésitation** : rien à l'écran ne dit
   « importer » ; « Mes traces » et « Choisissez vos fichiers » sont sous le
   pli (y=845 et 905 pour 768 de haut). Le guide dit « ajoutez vos fichiers
   GPX » sans dire où.
2. **« PNR du Pilat »** (165×40, peint) : zone chargée en un clic.
3. **Onglet « Sorties »** : à ce format les onglets font défiler une colonne
   unique ; « Choisissez vos fichiers » arrive à y=340, peint. C'est l'onglet
   qu'il essaie en premier ou en second : « Sorties » = ses sorties.
4. **Sélecteur de fichiers**, deux GPX → « 2 traces importées. », deux
   cartes de trace avec date, longueur, « Exporter en GPX », « Supprimer »
   (`p2/b1-04-apres-import.png`). **La carte ne bouge pas** : centre et zoom
   identiques avant/après l'import (4,602 / 45,405 / z 9,6) ; ses 2,4 km sont
   un trait rouge de quelques pixels au milieu de la région.
5. **Onglet « Progression »** (`p2/b1-05-progression.png`) : « 54,5 % »,
   « 2,4 km parcourus · 2 km restants », barres par réseau (GR 100 % ·
   2,4 km / 2,4 km ; GR de Pays 0 % · 0 km / 0,8 km ; PR 40 % · 0,8 km / 2 km),
   « Vos 5 itinéraires les plus avancés ». Un avis « GR 7 passe 100 % » est en
   tête. Réussite : la réponse est là.
6. **Clic sur « GR 7 » dans le tableau de bord** (bouton) : la carte zoome
   sur le GR 7 (z 14,3) et une carte d'itinéraire s'ouvre : « 100 % · 2,3 km
   parcourus · 0 km restants » (`p2/b2-01-clic-gr7-tableau.png`). « Voir le
   détail » ouvre la fiche (`p2/b3-01-fiche-gr7.png`).

**Frictions mesurées.**
- **Deux longueurs pour le même GR 7 à l'écran** : 2,4 km / 2,4 km dans la
  barre « GR » du tableau de bord, 2,3 km dans la carte, la liste et la fiche.
  Même écart pour le PR : 2 km au tableau de bord, 1,9 km dans la liste. Et
  les réseaux additionnés (2,4 + 0,8 + 2 = 5,2 km) ne font pas le total
  global (2,4 parcourus + 2 restants = 4,4 km). Cause non cherchée (tronçons
  partagés comptés une fois dans le global ? autre chemin de calcul — la
  famille du §4ter/#303). Bernard, qui veut « combien », voit trois nombres.
- « Itinéraire bouclé (au moins 95 % parcourus) » : « bouclé » dit aussi
  « boucle » (la forme, filtre de « Trouver une sortie »). Impression, à
  mesurer en séance.
- La réponse à sa vraie question (« combien de PR du massif ») est en km et
  en %, pas en nombre d'itinéraires faits ; seul « 1 itinéraire bouclé » s'en
  approche.
- En-tête de la colonne : le bouton « Replier le panneau » (44×44 à 329,72)
  chevauche le titre « Tableau de bord » (16,56, 357×32) et son triangle de
  repli ; la croix « Masquer cette annonce » fait 24×20 (souris : sous
  `pointer: fine`, pas de plancher — mesure à reprendre au doigt).

**Bilan.** Réussite en 6 gestes, sans aide. Le coût : trouver l'import
(sous le pli, onglet à deviner) et des chiffres qui ne se recoupent pas.

## Tâche 3 — Zoé, trouver une sortie, l'imprimer et l'exporter

**Qui.** Zoé, Nouméa, n'a jamais utilisé Sentiers.
**Écran (fiche : « laptop, Chrome »).** 1280×800, souris, thème clair, pas de
gros texte.
**Tâche.** Avec « Trouver une sortie », choisir un itinéraire, l'imprimer et
en emporter le GPX. Sur le Pilat (fixture), faute de données réelles à
Nouméa ; la branche Nouméa est jouée à part avec une réponse Overpass vide
retardée.

Étapes (9 gestes, 2 hésitations, 1 impasse, 0 recours à l'aide) :

1. **Zone.** « PNR du Pilat », un clic. (Branche Nouméa,
   `p2/z3-01-laptop-noumea-vide.png`, `p2/z3-02-tel-noumea-vide.png` : la
   recherche rend « Nouméa — 988 », la carte **reste sur Lyon pendant
   l'attente** (centre 4,5 / 45,5 mesuré 2 s après le choix), puis saute à
   Nouméa ; « Aucun itinéraire balisé trouvé… Réessayez avec « Actualiser les
   tracés », ou choisissez une autre zone. » est peint (357×100) — mais ne
   nomme pas la zone « Nouvelle-Calédonie » qui existe dans la même liste,
   quelques centaines de pixels plus bas.)
2. **Où est « Trouver une sortie » ?** **Hésitation** : le titre n'est peint
   dans **aucun** onglet à l'arrivée. Mesures du `<summary>` : onglet Carte
   y=2427, Sorties y=1778, Progression y=1002, pour une fenêtre de 800 px. Il
   est replié par défaut et vit **sous** la liste « Itinéraires (3) » et ses
   cases INTER/GR/GRP/PR/Boucle/?, qu'il double en partie
   (`p2/z1-02-trouver-ouvert.png`).
3. **Ouvert** : une phrase libre (« Ou dites-le en une phrase ») et six
   listes déroulantes natives (Longueur, Durée, Dénivelé, Forme, Sol,
   Proximité), plus « Chercher l'eau sur cette zone (une requête) ».
4. **Elle tape « une boucle de moins de 10 km », « Appliquer »** : « Compris :
   moins de 10 km, boucle. » — bonne réponse. **Impasse** : la liste devient
   vide (`p2/z1-04-etat-vide.png`) : « Aucun itinéraire ne correspond.
   Élargissez les critères — ou chargez une zone voisine. » Le message ne dit
   pas **quel** critère vide la liste (ici « Forme : boucles », la fixture n'a
   pas de boucle) ; la liste « Longueur » affiche « d'après votre phrase : m… »,
   tronqué à 200 px.
5. **« Réinitialiser les filtres »**, puis Longueur « moins de 5 km » : trois
   itinéraires.
6. **Clic sur le premier** : carte d'itinéraire peinte (320×319) avec « Voir
   le détail (altimétrie, points d'intérêt) → » (280×44).
7. **Fiche** (`p2/z2-01-fiche.png`, `shots/02-zoe-fiche.png`) : « Exporter en
   GPX » (149×44) et « Imprimer cette fiche » (174×44) peints sans défiler.
8. **« Imprimer cette fiche »** appelle `window.print()` (1 appel mesuré).
   PDF A4 : **2 pages** (`p2/z2-fiche.pdf`, rendu écran
   `p2/z2-print-a4.png`, `shots/zoe-print-a4.png`). Sur le papier : **pas de
   carte** (choix écrit au README : « la fiche seule — sans la carte »), le
   pourcentage « 0 % · 0 km parcourus · Encore 0,6 km pour atteindre 25 % »,
   l'invitation « Ouvrir cette relation dans OpenStreetMap — vous connaissez
   peut-être ce terrain… » (un lien, sur du papier), et « Effort estimé :
   facile (35 min, sur la distance seule — dénivelé non publié) » **sur la même
   feuille** que « 365 m D+ » du profil. (Les chiffres de dénivelé et de pente
   viennent du bouchon altimétrique `800 + i × 3` : seul leur voisinage est à
   retenir, pas leur valeur.)
9. **« Exporter en GPX »** : téléchargement `sentiers-gr-7.gpx`, avec nom et
   licence ODbL dans les métadonnées. Réussite.

**Bilan.** Réussite en 9 gestes, mais la porte d'entrée « Trouver une
sortie » est sous le pli partout, et l'état vide ne dit pas quoi relâcher.
Le papier n'a pas de carte : pour quelqu'un qui part marcher, c'est la
question à trancher (voir Questions).

## Tâche 4 — Camille, à l'ordinateur : retrouver une sortie passée, la sauvegarde, « ce qui sort »

**Qui.** Camille, 34 ans, prépare la GTA ; revient un autre jour.
**Écran (hypothèse : la fiche ne dit pas l'appareil ; la mission dit
« ordinateur »).** 1440×900, souris, thème clair, pas de gros texte. État :
zone Pilat + 2 traces importées, puis rechargement de la page.
**Tâche.** Retrouver sa sortie du 15 juin ; trouver la sauvegarde ; savoir ce
qui sort de son appareil.

Étapes (8 gestes, 2 hésitations, 1 impasse partielle, 1 recours à l'aide) :

1. **Retour** : la zone et les traces sont là (`shots/01-camille-retour.png`).
2. **Onglet « Sorties »** : titres peints « Enregistrer une sortie », « Mes
   traces », « Mes itinéraires ». Les traces sont nommées par **nom de
   fichier**, tronqué : « Activity_2024-09-02.… » ; la date est sur la ligne
   suivante (`p2/c2-01-clic-trace.png`).
3. **Clic sur « Activity_2024-06-15.gpx »** (bouton `track-toggle`, sans
   `aria-expanded` ni `aria-pressed`) : un encart « Le 15 juin 2024 · ★★☆ ·
   GR 7 : 1,3 km » se déplie **sous** la liste, au ras de la barre d'onglets
   (`p2/c5-01-detail-sortie.png`). **La carte ne bouge pas** (centre et zoom
   identiques avant/après : 4,602 / 45,405 / z 9,9). Impasse partielle : elle
   retrouve la sortie dans une liste, pas sur la carte.
4. **Hésitation : « Mes sorties »** existe aussi, dans l'onglet
   **Progression** (y=796) : « 2 sorties · 3,5 km », un histogramme par mois,
   **aucune commande** à l'intérieur (0 bouton/lien mesuré) — on ne peut pas y
   ouvrir une sortie. Deux noms proches (« Sorties » l'onglet, « Mes sorties »
   la section d'un autre onglet) pour deux choses différentes.
5. **Onglet « Réglages »** : la colonne saute à « Précision de suivi GPS ».
   **« Affichage » (gros texte) est au-dessus du point d'arrivée** : après le
   saut, `gros-texte` est à y=−251, hors champ. Ordre mesuré de la colonne
   unique à ce format : Zone 140 · Enregistrer 290 · Mes traces 513 · Mes
   itinéraires 1057 · Tableau de bord 1343 · Prochaine sortie 1859 · Mes
   sorties 2083 · Itinéraires 2426 · Trouver une sortie 2660 · **Affichage
   3019** · **Précision 3376** (arrivée de « Réglages ») · Sauvegarde 4473 ·
   fin 4562.
6. **Sauvegarde** : 1 100 px sous l'arrivée de l'onglet, dernière section de
   la colonne ; texte clair (« Un fichier de sauvegarde est la seule copie
   qui vous appartienne », « 7,3 Mo occupés… le navigateur ne s'est pas
   engagé à les conserver »), deux boutons.
7. **Défaut mesuré en passant** : après le clic sur une trace (étape 3) puis
   sur « Réglages », **toute la page défile de 56 px** : l'en-tête
   « Sentiers / Pourquoi Sentiers / À propos » sort de l'écran
   (`header.top = −56`, `html.scrollTop = 56`), une bande vide apparaît
   au-dessus des onglets (`p2/c2-02-reglages.png`). Reproduit (`p2/c4.mjs`) ;
   non reproduit sans le clic sur la trace.
8. **« Ce qui sort »** : **recours à l'aide** obligatoire, la réponse n'existe
   que dans « À propos » (3 titres, tous `dans-apropos=true`) : « Ce qui est
   sorti d'ici depuis l'ouverture » à 615 px et « Ce qui sort de votre
   appareil, et pour qui » à 947 px dans une boîte de 765 px visibles sur
   4 119. Aucun lien depuis « Sauvegarde » ni depuis « Claude (facultatif) »,
   qui pourtant parle de ce qui part.

**Bilan.** Réussite avec effort : la sortie se retrouve par nom de fichier et
sans la carte ; la sauvegarde est au fond ; « ce qui sort » demande de savoir
qu'« À propos » est le bon endroit.

## Tâche 5 — Où est l'aide, et est-elle là où l'on bloque ?

| Aide | Où | Quand on la voit | Là où l'on bloque ? |
|---|---|---|---|
| Guide de démarrage | Carte, à l'ouverture ; puis bouton « Guide de démarrage » sur la carte (162×44) | Première ouverture ; ensuite si la feuille n'est pas pleine (sous la feuille quand elle l'est) | Oui pour Jeanine (étape 1). Ne dit pas **où** importer (Bernard, étape 1). |
| « Pourquoi Sentiers » (`pourquoi.html`, 1 899 mots) | En-tête au PC ; **pied** de la feuille au téléphone (y=1701, l'en-tête le rend 0×0) | Au PC tout de suite ; au téléphone après tout le défilement | Plaidoyer, pas mode d'emploi : six `h2` (« Le problème », « Face à quoi »…). Personne ne bloque là. |
| À propos | En-tête, partout | Tout de suite | 1 868 mots, 9 780 px au téléphone (13,6 écrans), aucun sommaire. Porte les seules réponses à « ce qui sort » (Camille) et à « GR, GR de Pays, PR : qu'est-ce que c'est ? » (à 2 945 px au PC) — sans lien depuis les endroits où ces questions se posent. |
| États vides | Liste filtrée vide ; zone sans itinéraire | Au blocage | Présents et peints, mais génériques : ne nomment ni le critère qui vide la liste (Zoé, étape 4), ni la zone « Nouvelle-Calédonie » de la même liste (Zoé, étape 1). |
| Infobulles | 14 `title` dans la page | Au survol seulement (jamais au doigt) | Les cases « INTER », « GR », « GRP », « PR », « Boucle », **« ? »** n'ont ni `title` ni `aria-label` : « INTER » et « ? » ne sont expliqués nulle part près d'elles. |
| Avis d'état (fin de démonstration) | Feuille | Au changement d'état | **Muet** au téléphone : son texte est peint sous l'en-tête collant (Jeanine, étape 4). |

## Constats

Chaque constat est mesuré (chiffre, élément peint) sauf mention
« impression, à mesurer ».

**U1 — L'avis de fin de démonstration est muet au téléphone.** Jeanine,
390×844 au doigt. Le paragraphe existe (330×41, 14 px, couleur d'encre) mais
`elementFromPoint` en son centre rend `sheet-handle` : `useDefilerVersAlerte`
fait `scrollIntoView({ block: 'nearest' })`, qui aligne l'avis sur le haut du
défileur, **sous** l'en-tête collant de la feuille. On voit « Compris » dans
un cadre jaune vide (`p2/02-jeanine-zone-chargee.png`, `shots/01-jeanine-zone-chargee.png`).
Reproduit deux fois (ville, puis « PNR du Pilat »). Les quatre autres alertes
du même crochet (`zone-error`, `gpx-errors`/import, `sorties-inconnues`,
`fuite-trace`) ont le même mécanisme dès qu'elles sont **au-dessus** du champ ;
`zone-error` (en dessous) était peinte — les autres non vérifiées.
Coût : une décision à l'aveugle (« Compris » quoi ?).
*Issue proposée :* « Au téléphone, une alerte ramenée par useDefilerVersAlerte
peut se loger sous l'en-tête collant de la feuille ». **P2, S.**

**U2 — Les suggestions de ville s'ouvrent sous la barre d'onglets.** Jeanine,
390×844. Après « Chercher », la 1re suggestion est à y=788 (58 px de haut)
dans 844 ; son centre est peint par `onglet-progression`
(`p2/01-jeanine-suggestions-sous-le-pli.png`). Rien ne bouge à l'écran : elle
croit que la recherche n'a rien donné. Coût : une hésitation, un abandon
possible. *Issue :* « Au téléphone, les suggestions de « Des sentiers autour
d'une ville » apparaissent sous la barre d'onglets ». **P2, S.**

**U3 — « Trouver une sortie » est sous le pli dans tous les onglets.** Zoé,
1280×800. `<summary>` à y=2427 (Carte), 1778 (Sorties), 1002 (Progression),
replié, sous la liste et les cases qu'il double en partie. Coût : la commande
qui répond à « je cherche une sortie » ne se voit qu'en sachant qu'elle
existe. *Issue :* « « Trouver une sortie » n'est visible dans aucun onglet à
l'arrivée ». **P2, M.**

**U4 — Trois nombres pour la même longueur.** Bernard, 1366×768. GR 7 : 2,4 km
(barre « GR » du tableau de bord) contre 2,3 km (carte, liste, fiche) ; PR :
2 km contre 1,9 km ; réseaux additionnés 5,2 km contre 4,4 km au global
(`p2/b1-05-progression.png`, `p2/b2-01-clic-gr7-tableau.png`). Cause non
cherchée ; même famille que #303 (§4ter). Le calcul est en jeu : décider
quelle valeur a raison relève du §2. *Issue :* « Le tableau de bord et la
fiche n'annoncent pas la même longueur pour un itinéraire ». **P2, M.**

**U5 — Après un clic sur une trace, l'onglet « Réglages » fait défiler toute
la page.** Camille, 1440×900. `html.scrollTop = 56`, `header.top = −56` : en-tête
hors écran, bande vide au-dessus des onglets (`p2/c2-02-reglages.png`, script
`p2/c4.mjs`). Non reproduit sans le clic sur la trace. *Issue :* « Au PC,
l'onglet Réglages fait sortir l'en-tête de l'écran après l'ouverture d'une
trace ». **P2, S.**

**U6 — Au PC, l'onglet « Réglages » saute par-dessus « Affichage ».** Camille,
1440×900. Après le saut, `gros-texte` est à y=−251 et `mode-affichage` à
y=−310 : le gros texte, « en tête de Réglages » au téléphone (#576), est
au-dessus du point d'arrivée au PC (Affichage 3019, arrivée 3376). Coût : le
réglage qu'il faut déjà deviner (Jeanine, Théo) devient introuvable au PC.
*Issue :* « Au PC, l'onglet Réglages n'arrive pas sur « Affichage » ». **P2, S.**

**U7 — La carte ne suit ni l'import, ni le clic sur une trace.** Bernard et
Camille. Centre/zoom identiques avant/après l'import (4,602 / 45,405 / z 9,6)
et avant/après le clic sur une trace (z 9,9) : la trace est un trait de
quelques pixels. À l'inverse, le clic sur un itinéraire zoome (z 14,3).
*Issue :* « Importer ou ouvrir une trace ne la montre pas sur la carte ».
**P2, M.**

**U8 — L'import n'est annoncé nulle part à l'ouverture au PC.** Bernard,
1366×768. « Mes traces » à y=845 et « Choisissez vos fichiers » à y=905 pour
768 ; le guide dit « ajoutez vos fichiers GPX » sans dire où. *Issue :* « Le
guide de démarrage ne dit pas où importer ses traces ». **P3, S.**

**U9 — L'état vide de « Trouver une sortie » ne dit pas quoi relâcher.** Zoé.
« Aucun itinéraire ne correspond. Élargissez les critères — ou chargez une
zone voisine. » quand un seul critère (Forme : boucles) vide la liste ; la
liste « Longueur » montre « d'après votre phrase : m… », tronquée
(`p2/z1-04-etat-vide.png`). *Issue :* « L'état vide de « Trouver une sortie »
devrait nommer le critère qui vide la liste ». **P3, M.**

**U10 — La fiche imprimée est une fiche d'écran sur papier.** Zoé (et Paul,
#362). PDF A4 de 2 pages (`p2/z2-fiche.pdf`, `p2/z2-print-a4.png`) : pas de
carte (choix du README), mais « 0 % · Encore 0,6 km pour atteindre 25 % »,
une invitation à « Ouvrir cette relation dans OpenStreetMap », et « Effort
estimé… dénivelé non publié » sur la même page que le D+ du profil.
Demande une décision (Questions). *Issue :* « Décider ce que porte la fiche
imprimée (carte, progression, liens) ». **P3, M.**

**U11 — L'aide existe, mais loin du blocage.** Toutes. À propos : 1 868 mots,
13,6 écrans au téléphone, sans sommaire ; les cases « INTER » et « ? » sans
`title` ni `aria-label`, expliquées seulement à 2 945 px dans À propos ; « ce
qui sort » sans lien depuis Sauvegarde ni Claude ; « Pourquoi Sentiers » au
pied de la feuille au téléphone (y=1701). *Issue :* « Relier l'aide d'À
propos aux endroits où les questions se posent (sommaire + liens) ». **P2, M.**

**U12 — « Sorties » (onglet) et « Mes sorties » (section de Progression).**
Camille. La section « Mes sorties » ne contient aucune commande (0 mesurée) :
on ne peut pas y ouvrir une sortie ; les traces de l'onglet « Sorties » sont
nommées par nom de fichier tronqué. Impression sur la confusion des noms, à
mesurer en séance. *Issue :* « Clarifier « Sorties » / « Mes sorties » /
« Mes traces » ». **P3, M.**

**U13 — Zone vide à Nouméa : le message ne propose pas la zone
« Nouvelle-Calédonie ».** Zoé. Message peint (357×100), mais il conseille
« Actualiser les tracés » — qui rendra la même réponse — et pas l'entrée
« Nouvelle-Calédonie » de la même liste. La carte reste sur Lyon pendant
l'attente. *Issue :* « Quand une ville hors métropole ne rend rien, proposer
la zone de son territoire ». **P3, S.**

**U14 — Le libellé d'onglet change avec le gros texte.** Jeanine. « Progression »
devient « Progrès » une fois le gros texte activé
(`p2/05-jeanine-gros-texte-carte.png`). Impression : un mot qui change sous
les yeux de quelqu'un qui apprend les mots ; à mesurer en séance. **P3, S.**

## Questions à choix

1. **Par quoi commencer ?**
   - (recommandé) Corriger d'abord U1, U2, U5 et U6 : quatre défauts mesurés,
     taille S, chacun avec un test rouge-puis-vert possible (`elementFromPoint`).
   - Ouvrir une issue par constat (U1–U14) et laisser le tri au prochain
     sprint.
   - Approfondir avec `ines` l'architecture de la colonne au PC (U3, U6, U8 :
     même cause — une colonne de 4 562 px où les onglets ne sont que des sauts).
2. **La fiche imprimée (U10).**
   - (recommandé) Ouvrir une issue de décision : garder « sans la carte »
     mais retirer du papier ce qui n'a de sens qu'à l'écran (progression,
     liens, invitation OSM), et nommer la contradiction effort / D+.
   - Ajouter une carte du tracé au papier (change le README et la promesse
     « la fiche seule »).
   - Laisser tel quel et le faire juger par une vraie personne qui imprime
     (persona Paul).
3. **L'aide (U11).**
   - (recommandé) Un sommaire dans À propos et des liens « ? » depuis les
     lieux de blocage (cases de réseau, Sauvegarde, Claude) vers la bonne
     section.
   - Une page d'aide distincte, mode d'emploi, à côté de `pourquoi.html`.
   - Approfondir avec `ines` avant de trancher.

## Ce que ce parcours ne vaut pas

Parcours simulé : ne vaut pas une séance avec une vraie personne (CLAUDE.md
§10). Demanderaient une séance : Jeanine (comprend-elle « ref », « GPX », un
bandeau vide ? règle-t-elle la précision sans aide — sa tâche de validation
n'est pas jouée ici) ; Bernard (que fait-il des trois nombres de U4 ?) ; Zoé
(le chemin Nouméa → « Nouvelle-Calédonie », que la fiche PERSONAS dit encore
non observé) ; Camille (cherche-t-elle « Mes sorties » ou « Mes traces » ?).
Limites de la sonde : fixtures Overpass (3 itinéraires Pilat quelle que soit
la ville), altimétrie bouchée (dénivelés et pentes non significatifs), PDF
lu par `pdftotext` et capture `emulateMedia('print')` — **pas** rendu en
image par pdf.js (l'installation de paquets est interdite à ce sous-agent).
