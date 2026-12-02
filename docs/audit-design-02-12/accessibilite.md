# Audit accessibilité mesurée — 02/12 (reprise)
Sonde : scratchpad ax1.mjs (sonde jetable, hors dépôt) (axe-core déjà dans node_modules, injecté par `page.evaluate`, sans bypassCSP), t1.mjs (sonde jetable, hors dépôt)/tab.mjs (sonde jetable, hors dépôt) (marche au clavier, diff de captures avec/sans focus). dist/ non reconstruit ; serveur `vite preview` :4213.
Méthode : un contexte neuf par état (le dépôt garde la zone en IndexedDB) ; 390 tactile / 1280 souris ; thèmes clair et sombre ; tuiles de carte remplacées par un beige neutre (les tuiles factices du dépôt rendent un fond saumon sur lequel le liseré rouge de focus paraît invisible : mesure faussée, écartée).

Réserve : `dist/` est plus vieux que deux fichiers (`src/store/reseauDeFond.ts`, `src/store/trancheZone.ts`, hors interface) ; je n'ai pas relancé la suite Playwright (le hook refuse) ni reconstruit. Les mesures portent sur le `dist/` servi.

## CONSTATS

A1 — Liseré de focus rouge à 2,94:1 en thème sombre (seuil 3:1) — P2, S
- Mesure : #c8102e sur #161c18 = 2,94:1 ; sur l'en-tête vert sombre (« À propos ») le diff de captures donne 2,5:1 ; « Appliquer », « Chercher l'eau… », « Enregistrer mon bilan » 2,5–2,6:1. En clair : 4,5 à 13,8:1.
- WCAG 1.4.11 (contraste non textuel, état de focus). Où : 390 tactile, sombre, tous les contrôles à liseré rouge (zones, onglets, champs, cases : 40+ arrêts sur « accueil »).
- Coût : en thème sombre, la personne qui tabule voit un trait rouge à peine plus marqué que le fond.
- Caché : `regles-de-clavier` demande que « quelque chose change », pas de combien ; `contraste-rendu` ne lit que du texte. `src/index.css` (bloc sombre) écrit lui-même « 2,94:1 en balisage sur ce fond » et crée `--rouge-balisage-lisible` (#ff8087, 7,16:1) pour le texte — le liseré ne l'utilise pas. Le halo `--papier` devient sombre, il ne compense plus.
- Issue : « Focus clavier : liseré à 2,94:1 en thème sombre, sous le seuil 3:1 (WCAG 1.4.11) »
- Règle d'écran : dans `regles-de-clavier`, ajouter « le liseré tient 3:1 contre ce qu'il touche » (max de contraste des pixels changés ≥ 3), thèmes clair ET sombre.

A2 — Commandes MapLibre : focus à 2,34–2,94:1 — P3, S
- Mesure (diff de captures, tuile beige neutre) : Zoom in 2,34:1, Zoom out 2,88:1, boussole 2,94:1, bascule d'attribution 2,70:1 (2,41:1 fiche ouverte). MapLibre pose `outline:none; box-shadow:0 0 2px 2px #0096ff` (calculé), qui écrase le liseré de l'application ; #0096ff sur blanc = 3,09:1 au mieux, flouté.
- WCAG 1.4.11. Où : 390 et 1280, clair, tous états. Coût : les quatre seules commandes à liseré bleu, plus faible que partout ailleurs.
- Caché : `a11y-etats` exclut `.maplibregl-map` ; la sonde de focus demande « change-t-il quelque chose ».
- Issue : « Les commandes MapLibre n'héritent pas du liseré de focus de l'application (2,34 à 2,94:1) »
- Règle : même règle que A1, portée sur les commandes de carte.
- Piège de mesure : les tuiles factices du dépôt (`mockTilesOk`) donnent un fond saumon sur lequel le liseré rouge de l'application lui-même paraît invisible (≈2,9:1) ; j'ai remplacé par une tuile beige. Le vrai contraste sur tuiles IGN ne se mesure pas hors ligne.

A3 — Le canevas de carte est un arrêt de tabulation sans focus visible — P2, S
- Mesure : pixels changés au focus = 0 (390, canevas 390×784) et 10 sur 890×788 (1280). Le liseré (outline à 2 px d'écart, ombre à 8 px) sort du conteneur écrêté. Au téléphone, le centre du canevas est peint par la poignée de la feuille (peint 6/25 points) et, guide ouvert, 0/25.
- WCAG 2.4.7 ; 2.4.11 (guide ouvert : entièrement masqué). Où : tous états, les deux largeurs.
- Coût : au clavier, un arrêt de plus où les flèches panoramiquent la carte, sans rien montrer.
- Caché : non établi — je n'ai pas pu relancer `regles-de-clavier` (dist périmé) pour voir pourquoi il passe.
- Issue : « Le canevas de carte prend le focus sans aucun signe visible (0 px changé) »
- Règle : dans l'audit de focus, ne pas exempter le canevas ; l'arrêt compte comme les autres.

A4 — Poignée de la feuille : focus invisible quand la feuille est repliée — P2, S
- Mesure : 0 pixel changé (poignée 390×52, `data-position=repliee`) ; 2 340 px changés en position « moitié ». Cause mesurée : `aside#sidebar` est en `overflow:hidden` et z-index 11 ; la poignée est collée à son bord haut, le liseré (3 px à 2 px d'écart + ombre 8 px) tombe hors de la boîte, le bas est sous la barre d'onglets (56 px). `elementFromPoint(195, 733)` rend la fiche, pas la poignée.
- WCAG 2.4.7. Où : 390 tactile, fiche ouverte, tracé ouvert, guide ouvert.
- Coût : c'est le seul moyen de rouvrir le panneau au clavier quand une fiche est ouverte ; on appuie sur Entrée sans voir où l'on est.
- Caché : l'état « fiche ouverte » est dans `regles-de-clavier` et devrait la voir ; non établi pourquoi (suite non relançable).
- Issue : « Poignée de feuille repliée : liseré de focus écrêté par le panneau (0 px visible) »
- Règle : l'audit de focus doit passer sur l'état « feuille repliée + fiche ouverte » et sur « tracé ouvert » au téléphone, en exigeant n > 0 sur la poignée.

A5 — Guide de démarrage : ni dialogue, ni focus, ni sortie au clavier — P2, M
- Mesure (390) : `div` sans rôle ni nom ; focus à l'ouverture = `body` ; 10 arrêts de tabulation précèdent la première commande du guide (« × » en 11e) ; 5 d'entre eux sont peints sous la carte du guide (canevas 0/25 points, Zoom out 5/25, boussole 5/25, « Démarrer une sortie » 5/25, « Ma position » 3/25) ; Échap ne le ferme pas ; fermé par « × », focus sur `body`.
- WCAG 2.4.3, 2.4.11 (canevas masqué en entier), 4.1.2. Coût : un lecteur d'écran n'entend pas qu'un panneau vient de s'ouvrir ; au clavier on traverse la carte cachée avant de pouvoir le fermer.
- Caché : états « guide » absents des règles de clavier ; `fermerLeGuide` clique, ne tabule pas.
- Issue : « Le guide de démarrage n'est annoncé ni pris au clavier (focus sur body, 5 arrêts masqués avant lui) »
- Règle : ajouter l'état « guide ouvert » aux règles de clavier : le focus est dans le guide, aucun arrêt peint à moins de 50 % avant sa sortie.

A6 — Le focus tombe sur <body> quand le bouton activé disparaît — P2, S (par site)
- Mesure : `document.activeElement === body` après : Entrée sur « PNR du Pilat » (390 et 1280), « Quitter le mode tracé » (390 et 1280), fermeture du guide par « × » (390 et 1280), réouverture du guide (390 et 1280). OK : « À propos » (Échap et « × » rendent le focus à son bouton), fiche (test existant).
- WCAG 2.4.3 (ordre du focus), 3.2.2 en esprit. Coût : après avoir chargé une zone au clavier, on repart du haut de la page — plusieurs dizaines d'arrêts avant de retrouver la liste (53 sur « accueil » 390).
- Caché : les tests de focus (`clavier-et-fiche`) ne couvrent que la fiche.
- Issue : « Après chargement de zone, sortie du tracé et fermeture du guide, le focus retombe sur body »
- Règle : « après toute activation au clavier qui retire le bouton activé, `activeElement` n'est pas `body` ».

A7 — Aucune annonce quand les filtres changent ou qu'une zone finit de charger — P2, M
- Mesure (MutationObserver sur [role=status|alert|log], [aria-live]) : filtre texte « zzzz » → titre « Itinéraires (0) » et message « Aucun itinéraire ne correspond… » (`role` nul) : 0 mutation annoncée ; décocher « GR » : 0 ; liste « Trouver une sortie » : 0. Chargement de zone : `zone-loading` est INSÉRÉ déjà rempli (« Interrogation d'OpenStreetMap… »), mis à jour 2 fois, puis retiré ; le résultat « 3 itinéraires · tracés du 02/12/2026 » n'a aucun ancêtre live. Les erreurs sont bien en `role=alert` (Overpass en panne : `zone-error` inséré à 1 691 ms).
- WCAG 4.1.3. Coût : une personne qui filtre au lecteur d'écran n'apprend pas que la liste est vide.
- Caché : les tests vérifient la présence de `role=status`, pas qu'un changement de résultat soit annoncé.
- Issue : « Les résultats de filtre et la fin de chargement de zone ne sont pas annoncés (4.1.3) »
- Règle : sonde « live » : après chaque filtre, au moins une mutation dans une région live. Ce qu'une personne entend vraiment (NVDA/VoiceOver, élément inséré déjà plein) ne se mesure pas ici : voir questions.

A8 — La case du filtre « réseau inconnu » s'appelle « ? » — P2, S
- Mesure : nom accessible = 1 caractère (« ? ») ; les autres : « INTER », « GR », « GRP », « PR », « Boucle ». Source : `ItineraryList.tsx` L385-395, le nom est le texte du badge.
- WCAG 2.4.6, 1.3.1, 4.1.2. Où : panneau « Itinéraires », 390 et 1280.
- Coût : « case à cocher, point d'interrogation, cochée » — on ne sait pas ce qu'on filtre.
- Caché : axe vérifie qu'un nom existe, pas qu'il dise quelque chose.
- Issue : « Case du filtre réseau nommée « ? » : lui donner un nom qui dise « sans réseau identifié » »
- Règle : dans la sonde de noms, signaler tout nom de commande de moins de 2 caractères.

A9 — Cinq noms accessibles en anglais sur une page `lang="fr"` — P3, S
- Mesure (ariaSnapshot) : région « Map », « Zoom in », « Zoom out », « Drag to rotate map, click to reset north », « Toggle attribution ». Aucun `locale` dans `MapView.tsx` ni `map/`.
- WCAG 3.1.2 (langue d'un passage). Coût : la voix française épelle de l'anglais ; une personne non anglophone ne sait pas ce que fait « Drag to rotate map ».
- Caché : ariaSnapshot jamais relu pour la langue ; axe ne compare pas les langues.
- Issue : « Les commandes et la région de carte MapLibre sont annoncées en anglais (option locale) »
- Règle : balayer les noms accessibles de l'état « zone chargée » contre une liste de mots anglais connus (Zoom, Map, Toggle, Drag).

A10 — « Tracer un itinéraire » n'est pas faisable au clavier — P2, L
- Mesure : mode tracé ouvert, focus sur le canevas, touches Entrée, Espace, ↓/→, `+`, Tab, Entrée : compteur « 0 étape » avant et après. Seul geste : clic sur la carte (`RouteDrawer.tsx` : « Posez des étapes sur la carte »).
- WCAG 2.1.1 (clavier). Coût : une fonction entière est inaccessible sans pointeur (l'import GPX donne un résultat comparable mais pas la même fonction).
- Caché : tests de tracé au clic ou au doigt.
- Issue : « Le tracé d'itinéraire ne peut pas être commencé au clavier (aucun moyen de poser une étape) »
- Règle : dans « tracé ouvert », un test « au moins une étape posable sans pointeur ». C'est aussi une décision de périmètre (questions).

A11 — Placeholders sous 4,5:1 en thème sombre — P2, S
- Mesure (390, sombre) : « ex. Saint-Étienne », « ex. GR 20 », « Filtrer par nom ou ref… », nom de tracé : 3,32:1 ; « une boucle facile de moins de 10 km… » : **2,43:1** (#757575 sur #3b3b3b, fond UA de champ, hors palette). Clair : 4,61:1. Aucune règle `::placeholder` dans `src/`.
- WCAG 1.4.3. Coût : l'exemple de saisie, seul indice d'usage de ces champs, est quasi illisible en sombre.
- Caché : `contraste-rendu` parcourt des nœuds texte ; un placeholder n'en est pas (0 occurrence de « placeholder » dans les deux specs). axe non plus ne les mesure pas.
- Issue : « Placeholders à 2,43–3,32:1 en thème sombre (sous 4,5:1) »
- Règle : ajouter les placeholders à `contraste-rendu` ; question « le fond de champ vient-il d'un jeton ? » (champs `list-question`, `claude-cle` : fond UA #3b3b3b).

A12 — Libellés de la barre d'onglets coupés dès 115 % de taille de texte — P2, M
- Mesure (390×844, taille racine seule, via CSSOM) : texte « Progression » de 778 à 852 px sur un écran de 844 (+8 px) à 115 % ; 766→862 à 150 % (+18 px, mots coupés « Progres/sion », « Réglage/s ») ; 750→877 à 200 % (+33 px). 1280×800 à 200 % : 727→812 sur 800. Hauteur de l'onglet fixe (56 px, `--hauteur-onglets`). À 320 px de large, déjà à 100 % : « Progressi/on » sur 2 lignes (onglet de 80 px ; à 360 : 90 px, une ligne).
- WCAG 1.4.4 (200 %), 1.4.10 (320 px). Coût : réglage « grande police » d'Android : le bas des libellés sort de l'écran. Le mode « gros texte » de l'application (125 %) tient à 390 et 360 (texte 787→842 / 844) mais pas à 320 (« Réglages » 570→651 sur 640).
- Caché : les règles d'écran passent le gros texte par l'attribut de l'appli (ses propres jetons, 125 %), jamais par la taille de police du navigateur, et mesurent des boîtes, pas le rectangle du texte.
- Issue : « Barre d'onglets : libellés rognés par le bas d'écran dès 115 % de texte et coupés en 2 à 320 px »
- Règle : état « police racine 150 % » à 390 et 320 : rectangle du texte de chaque onglet inclus dans le viewport.

A13 — À 1280 px, texte à 200 % : défilement horizontal de 55 px, boutons de carte coupés — P2, S
- Mesure : `scrollWidth` 1335 pour `clientWidth` 1280 dans 7 états sur 9 ; « Démarrer une sortie » (988→1335) et « Ma position » (1106→1335) sortent à droite, libellé lu « Démarrer une sor… ». À 390 : 0 px. Dans le panneau de zone : « Métropol|e de Lyon » coupé au milieu du mot.
- WCAG 1.4.4. Coût : les deux actions principales de la carte sont à moitié hors écran pour qui agrandit le texte.
- Caché : les règles d'écran ne font pas de texte à 200 % sur grand écran.
- Issue : « Texte à 200 % sur grand écran : boutons de carte débordant de 55 px et mots coupés »
- Règle : même état que A12 à 1280, plus « scrollWidth ≤ clientWidth ».

A14 — Chevron « ▾ » sans texte alternatif sur les en-têtes d'accordéon — P3, S
- Mesure : `src/index.css:753` `.acc-summary::after { content: "▾" }` ; l'accessibilité expose « text: ▾ » (2 à 4 occurrences par état dans les 10 snapshots 390). `ZonePicker.module.css:85` porte la forme correcte `content:'▾' / ''`.
- WCAG 1.1.1 (décoratif). Coût : le lecteur annonce un glyphe à chaque titre de section. Deux listes, même règle, un trou (§4ter).
- Caché : jamais d'ariaSnapshot comparé.
- Issue : « Les chevrons d'accordéon sont lus (content sans texte alternatif) »
- Règle : balayer les snapshots : aucun `text:` d'un seul glyphe.

## Mesuré SANS défaut
- axe-core (wcag2a, wcag2aa, 21a, 21aa, 22aa, best-practice), 10 états × 390/1280 × clair/sombre = 40 passes : 0 violation de contraste, de nom de bouton/champ, de repère. Restes : `target-size` ×6 sur les cases réseau (390, filtres) NON reproduit — défilées au centre, 36/36 points peints, case 24×24 dans un libellé de 44 px (axe les croyait masquées par la barre d'onglets) ; `heading-order` ×1 (fiche, tracé), non reproduit à la main (h1, h2, h3, h4 se suivent), signalé par prudence.
- Bords des champs (text/search/select) : tous ≥ 3:1 en clair et sombre sur 7 états. Cases et boutons radio : 24×24, natifs.
- Focus en clair : toutes les commandes de l'application ≥ 4,5:1 (hors MapLibre).
- `prefers-reduced-motion` : la carte ne s'anime plus (`fitBounds` : 38 → 38 ms au lieu de 530 ms et 509 ms), `getAnimations()` vide.
- Reflow 320×568 : 0 px de défilement horizontal, 0 élément peint hors cadre sur 10 états. Texte à 200 % à 390 : 0 px, aucun texte en px fixe (0 sur 70 à 325 textes par état).
- Espacement du texte (1.4.12 : 1,5 / 0,12 em / 0,16 em / 2 em), 7 états × 2 largeurs : 0 nouveau texte rogné. Appliqué vérifié (interlettrage 2,592 px).
- Dialogue « À propos » : focus dans « Fermer », Échap et « × » le rendent à « À propos ». Erreurs : `role=alert` bien inséré.
- Noms (20 snapshots) : aucun bouton/lien/image/champ sans nom ; barres de progression et groupes nommés.
- Carte sans elle : la liste d'itinéraires, la fiche, les exports et l'import GPX sont atteignables sans le canevas (hors A10).

## Non mesuré / limites
- 320×256 (hauteur de référence 1.4.10) : seuls « guide », « accueil », « À propos » mesurés (0 px de débordement) ; « zone » à « tracé » non joués (le clic de zone échoue : hors cadre). Feuille pleine à 320×256 : 75 px de contenu (125→200). 640×400 non joué.
- Forced-colors / `prefers-contrast` : une seule règle `forced-colors` dans `src/` (ZonePicker) ; non rendu.
- Tuiles réelles IGN : contrastes des commandes sur la carte non mesurables hors ligne.

## QUESTIONS (ne se tranchent pas par un chiffre)
Q1. « Tracer un itinéraire » doit-il exister sans pointeur ? Trancher : décision de périmètre ; sinon dire dans l'application que le tracé est tactile/souris et pointer l'import GPX.
Q2. Les abréviations des cases de filtre (INTER, GR, GRP, PR) se lisent-elles comme des mots pour la cible ? Il faut faire lire le panneau à quelqu'un qui ne connaît pas le balisage.
Q3. Ce que dit un lecteur d'écran quand `zone-loading` est inséré déjà rempli puis retiré : NVDA/VoiceOver, un humain avec le lecteur.
Q4. La barre de progression en sombre : remplissage 1,94:1 contre la piste, 1,21–1,43:1 contre le fond (0 % = piste seule à 1,59:1). Le pourcentage est aussi écrit : le critère 1.4.11 est-il invoqué, ou est-ce un choix graphique ? À décider, puis montrer l'écran en plein soleil.
Q5. Faut-il un ordre DOM « contenu avant barre d'onglets » ? Aujourd'hui, de l'onglet « Sorties » au contenu : 5 Tab en avant (en passant par l'en-tête), 11 Shift+Tab en arrière. Pas un défaut mesurable : une question d'usage au clavier.
