# Audit design — lead designer (Inès), 02/12 — reprise

Hypothèses : téléphone 390 px au doigt (`hasTouch`) et bureau 1280 px à la souris ; gros texte à 390. `dist/` du 02/12 13:21 (commit b8f22da). Fond IGN réel, Overpass/altimétrie bouchés par les fixtures du dépôt (Pilat).
Captures : scratchpad/cap/ (t390 = tactile 390, g390 = gros texte 390, d1280 = bureau), gros plans s390/s1280, styles relevés dans s390-styles.json / s1280-styles.json.

## Partie 1 — État chiffré du design system

### D1. La couche des composants n'est gardée par rien — mesuré
- Jetons : définis dans `src/index.css`, gardés par `tests/unit/jetons.test.ts` (définis là où employés ; tailles et couleurs « employées plutôt que recopiées »). Les rôles de couleur par `tests/unit/rolesDeCouleur.test.ts`. Le plancher typographique par `tests/e2e/regles-typographiques.spec.ts`. Les cibles par `regles-d-ecran.spec.ts`.
- Composants partagés existants dans `src/index.css` : `.btn-primary`, `.btn-secondary`, `.btn-link`, `.btn-icon-close`, `.acc-summary`, `.balise`, `.balise-peinte`, `.ombres-defilement`, `.sr-only`. **Aucun `.avis`/bandeau, aucun titre de section partagé.**
- `<button` dans les TSX : **87** ; portant une classe partagée `btn-*` : **31** (36 %). 36 CSS Modules.
- Le seul test qui regarde un bouton comme composant est `tests/e2e/boutons.spec.ts` : deux actions principales (`voir-un-exemple`, `custom-browse`) peintes pareil, un désactivé peint autrement. Il compare **deux** boutons nommés ; un troisième style né demain passe.
- Coût : chaque sprint peut créer un style neuf sans qu'aucune porte ne bronche — c'est ainsi que D2 à D4 se sont accumulés.
- Issue proposée : « Design system : garder la couche des composants (inventaire des styles peints, liste fermée) » — P1, M.

### D2. 23 combinaisons de style de bouton peintes, 19 familles réelles — mesuré
Relevé `getComputedStyle` sur tous les `button`/`a[href]` stylés et peints, 6 états (carte, trouver, fiche, sorties, progression, réglages), 390 tactile et 1280 souris (`scratchpad/cap/s390-styles.json`, s1280-styles.json (sonde jetable, hors dépôt)). Clé = fond, bord, rayon, graisse, taille, ombre.
- 23 combinaisons aux deux largeurs. Dont 4 sont des **états** légitimes (onglet actif/inactif = 2 ; `lieu-submit`/`ref-submit` gris = désactivé, voulu par `boutons.spec.ts`) → **19 familles visuelles**.
- Rayons employés : 0, 4, 6, 14, 22 px. Tailles de texte des boutons : 12,48 / 13,6 / 14 / 14,4 / 15 / 21,6 px.
- L'action principale rouge existe en **3 variantes** : 14,4 px (`sortie-demarrer`, `custom-browse`), 15 px (`zone-pilat`), 14,4 px + ombre (`demarrer-rapide`).
- Le secondaire « encre » en 2 : 14,4 px (`itinerary-detail-imprime`, `-export`, `-emporte`, `declare-ouvrir`, `custom-draw`) et 14 px (`detail-3d-toggle`).
- Trois « secondaires discrets » concurrents, rayon 4 : `backup-export/import` (fond papier, bord gris-vert), `list-charger-pois` (fond blanc, 12,48 px au bureau), `itinerary-detail-objectif` (transparent, bord clair).
- Persona : Jeanine (PERSONAS.md) — un bouton qui ne ressemble à aucun autre ne se reconnaît pas comme bouton.
- Issue proposée : « Ramener les boutons à quatre variantes (principal, secondaire, lien, icône) » — P2, M.

### D3. Deux boutons natifs du navigateur, non stylés — mesuré
- `list-question-ok` (`src/components/DiscoveryFiltersPanel.tsx`) : fond rgb(239,239,239), bord `2px outset` noir, rayon 0 — le bouton gris de Chromium.
- `claude-poser` (`src/components/ReglageClaude.tsx`) : même style natif, désactivé (fond et bord à 30 % d'opacité).
- Ce sont les deux seuls boutons peints au style natif dans les 6 états relevés (aucun `appearance`, aucun fond posé). Ils servent la question en langue naturelle et le réglage Claude, les fonctions les plus récentes (date de naissance non vérifiée).
- Ce qui l'a caché : `boutons.spec.ts` ne compare que deux boutons nommés ; `regles-d-ecran.spec.ts` mesure la taille, pas l'apparence.
- Persona : Zoé et Camille (fonctions de recherche en phrase / Claude), Jeanine si elle y arrive.
- Issue proposée : « Deux boutons natifs non stylés (question en phrase, Claude) » — P1, S. Correctif : `className="btn-secondary"` (ou primaire) ; test : D1 les attraperait.

### D4. Le motif « avis à filet gauche » réécrit 26 fois dans 14 feuilles — mesuré
`grep border-left: Npx solid` hors commentaires, `src/**/*.css` : **26 règles, 14 feuilles** (la première passe disait 15 : recompté, c'est 14). Détail : TrackManager 6, ItineraryDetail 3, CustomItineraries 3, ZonePicker 2, RouteDrawer 2, Dashboard 2, puis 1 chacune dans UpdateBanner, LocateButton, Enregistreur, InstallButton, MapView, DemoBanner, ItineraryCard, Backup.
- **3 épaisseurs** (3, 4, 5 px) et **7 couleurs** de filet : erreur-bord ×5, jaune-pr ×4, attention-bord ×4, encre ×4, rouge-balisage ×4, encre-douce ×2, gris-vert-clair ×2.
- Le même sens se peint de deux façons : « en cours » est `jaune-pr` (TrackManager, CustomItineraries, ZonePicker) ; « attention » est `attention-bord` (bandeaux démo/mise à jour, Backup, doublons) ; « succès » est `encre` ici, rien ailleurs. Les 5 px sont des sélections (carte d'itinéraire, détail, tracé), pas des avis : deux motifs différents partagent la même forme.
- Persona : Sylvie (au soleil, coup d'œil) — un code de couleur d'avis qui varie selon l'écran ne s'apprend pas.
- Issue proposée : « Un composant Avis (info / en cours / attention / erreur / succès) au lieu de 26 filets recopiés » — P2, M. C'est le §4ter de CLAUDE.md appliqué au CSS.

### D0. Les jetons, eux, tiennent — mesuré
Déclarations hors définitions de jetons, commentaires retirés (`scratchpad/ratio.py`, `src/**/*.css`) : couleurs 419 par jeton / 14 en dur ; espacements 290 / 11 ; tailles de texte 191 / 4 ; rayons 65 / 10 ; ombres 17 / 1. **122 jetons** déclarés dans `src/index.css`. Rayons en dur notables : `22px` (LocateButton, hors échelle 2/4/6/10), `14px 14px 0 0` (feuille, App.module.css ×2). Le chantier n'est donc **pas** les jetons : c'est la couche au-dessus (D1).

### D5. Un seul rouge pour quatre rôles — mesuré (rôles) / jugé (lecture)
- Mesuré : `.btn-primary { background: var(--rouge-balisage) }` (`src/index.css` l. 517). Peints en rgb(200,16,46) dans le même écran : le badge **GR** (couleur du balisage, sens cartographique), l'action principale (`sortie-demarrer`, `custom-browse`, `demarrer-rapide`), la **zone choisie** (`zone-pilat` sélectionnée, pleine rouge — capture `cap/t390-03-zone-chargee.png` et `d1280-03`), l'état actif (trait d'onglet, bord de fiche, `--anneau-selection`).
- `rolesDeCouleur.test.ts` (#361) sépare déjà couleurs de **carte** et rôles d'**interface** pour l'encre et le papier ; le rouge de balisage, lui, sert les deux sans jeton de rôle (`--action-principale` n'existe pas).
- Jugé (Nielsen n° 4, cohérence et standards) : la zone choisie se lit comme un bouton à presser, à côté de « Démarrer » peint pareil. Et un GR rouge sur la carte n'a plus de couleur à lui.
- Persona : Jeanine (aucun code appris), Sylvie (coup d'œil).
- Issue : « Le rouge de balisage sert aussi d'action et de sélection : nommer un rôle d'action, peindre la sélection autrement » — P2, S (jeton + 3 règles) ; garde : étendre `ROLES` de `rolesDeCouleur.test.ts`.

### D6. Les cases et boutons radio sont au bleu de Chromium — mesuré
- `accent-color` n'est posé qu'une fois (`Settings.module.css` l. 21, sur le curseur). Toutes les autres cases et radios sont `accent-color: auto` : jusqu'à 7 cases, 7 `select`, 8 radios par état (relevé `natifs` de s390-styles.json (sonde jetable, hors dépôt)). Capture `cap/d1280-08-reglages.png` et `d1280-06-fiche.png` : radios « Normal », « 95 % », cases « GR/GRP/PR/Boucle » peintes en bleu vif, la seule couleur de l'écran qui n'est dans aucun jeton.
- Coût : une teinte étrangère à la charte sur les deux écrans de réglage ; elle change d'un navigateur à l'autre.
- Issue : « Poser accent-color une fois, à la racine » — P3, S (`:root { accent-color: var(--…) }` dans `index.css`). Garde : D1.

### D7. Les icônes d'onglets sont des émojis — mesuré (source) / jugé (rendu)
- `src/core/maquetteOnglets.ts` l. 60-76 : 🗺️ 👟 📈 ⚙️. Le rendu dépend de la police émoji du système (Noto en capture, Apple sur iPhone, Segoe sur Windows) : quatre dessins, quatre palettes, aucune n'est celle de Sentiers. Autres glyphes : ▶ ★ ☆ ⚠ ✓ (8 occurrences, 5 composants). Aucun jeu d'icônes dans le dépôt.
- Jugé : c'est la seule chose de l'interface que l'application ne dessine pas elle-même, et c'est la barre qu'on voit en permanence.
- Persona : toutes ; Théo (gros texte) voit les émojis grossir sans gagner en contraste.
- Issue : « Dessiner quatre icônes d'onglet (SVG, couleur courante) au lieu d'émojis système » — P3, S.

### D8. Douze styles de titre, dont trois pour un même « titre de section » — mesuré
Relevé `h1–h4, summary, legend` peints, 6 états (s390-styles.json (sonde jetable, hors dépôt)) : **12 combinaisons** taille/graisse/casse/couleur/police, identiques aux deux largeurs (à l'échelle près).
- Titre de section `H2` : majuscules 16 px gris-vert (8 emplois : Zone, Prochaine sortie, Enregistrer une sortie, Mes itinéraires…) ; **mais** « Tableau de bord » en majuscules 18,4 px **encre**, et « Affichage » (Réglages) en 16 px **sans majuscules**, encre. Trois traitements pour le même rang.
- Sous-titres : `H4` majuscules 14 px (fiche : Sous les pieds, Profil altimétrique…), `legend` 15 px/600 (Réglages), `legend` 14 px/400 gris (« Ce qui est à l'écran »), `summary` 15 px/400 (9 emplois), `summary` « Trouver une sortie » 14 px gris espacé. Un `summary` à 11 px en Helvetica Neue sans texte (le crédit MapLibre, hors périmètre).
- Les rangs HTML sont justes (H1 Sentiers, H3 GR 7, H4 sous-sections) : c'est le **dessin** qui varie, pas la structure.
- Persona : Théo (gros texte : la hiérarchie doit tenir par la taille, pas seulement par la casse et le gris).
- Issue : « Une échelle de titres en trois rangs (écran, section, sous-section), classes partagées » — P2, S/M. Fichiers : `Dashboard.module.css`, `Settings.module.css`, les styles de DiscoveryFiltersPanel, `index.css`.

### D9. `DESIGN_SYSTEM.md` affirme des choses que le code ne tient plus — mesuré
- « Boutons : 19 usages dans 8 composants » → mesuré **31 usages dans 13 composants** (et 56 `<button>` sur 87 hors de ces classes).
- « `--rayon-sm` 4px : Boutons, champs » → `.btn-*` emploie `--rayon-md` (6 px) ; les boutons à 4 px sont précisément les styles hors système (zoom, sauvegarde, `list-charger-pois`, objectif).
- « Il n'y a rien à réécrire — tout est déjà tokenisé » (§ Ce qu'on ne fera pas) : vrai pour les **valeurs** (D0), faux pour les **compositions** (D2, D4, D8). C'est une justification qui affirme (§4bis), et c'est elle qui a empêché de voir la couche composants.
- Issue : « DESIGN_SYSTEM.md : recompter, et documenter la couche composants (Avis, titres, boutons) » — P2, S (docs seuls).

## Partie 2 — Hiérarchie visuelle des écrans clés (captures regardées)

### D10. La fiche : six actions de même poids, et la première est un réglage de carte — mesuré / jugé
- Mesuré (390 tactile, sonde `audit-02-12/h.mjs`) : la fiche occupe **y 422 → 736, 314 px sur 844** (37 % de l'écran), rien ne la recouvre (`elementFromPoint` tous les 20 px : « fiche » partout). Dans ces 314 px : titre, **« Incliner la carte »** (y 500), « 0 % » (35,2 px), barre, trois lignes, et le haut d'« Exporter en GPX » (y 718).
- Les actions de la fiche : `detail-3d-toggle`, `-export`, `-imprimer`, `-emporter`, `declare-ouvrir` — **cinq boutons au même dessin** (fond blanc, bord encre, 600) — plus `-objectif` en fantôme. Aucun n'est l'action principale ; « Emporter » est le seul sur pleine largeur (60 px de haut, deux lignes), donc le plus lourd visuellement sans être le plus important.
- Captures : `cap/t390-06-fiche.png`, `t390-06b-fiche-suite.png`, `d1280-06-fiche.png`, `g390-06-fiche.png` (gros texte : la ligne « Effort estimé » est coupée par le bas de la fiche, l'export n'est plus dans le premier écran).
- Jugé (Nielsen n° 8, esthétique et minimalisme ; loi de Hick) : « Incliner la carte » est un réglage de vue, il appartient aux commandes de carte, pas au premier rang de la fiche. La donnée (0 %, km restants) est bien en tête — c'est la bonne décision, à garder.
- Persona : Sylvie (au doigt, une main : l'action « Emporter » est sous le pli), Théo (gros texte : rien d'actionnable dans le premier écran).
- Issue : « Fiche : un rang d'actions (une principale, les autres en secondaire discret), "Incliner" vers les commandes de carte » — P2, M. Garde : `regles-d-ecran.spec.ts` (état fiche) pour le non-recouvrement ; test e2e neuf : un seul `.btn-primary` dans `itinerary-detail`.

### D11. Deux « 0 % » qui ne disent pas la même chose, l'un au-dessus de l'autre — mesuré / jugé
- Mesuré : à 390, fiche ouverte, « 0 % » de l'itinéraire (35,2 px, y 560) et « 0 % parcourus » de la zone dans la poignée de la feuille (y ≈ 764) ; onglet Progression, « 0 % » 41,6 px dans le tableau de bord **et** « 0 % parcourus » dans la poignée. Captures `t390-04-progression.png`, `t390-06-fiche.png`.
- Jugé (Nielsen n° 1, visibilité de l'état ; n° 2, correspondance avec le monde réel) : sans libellé de portée (« de la zone » / « de ce GR »), deux pourcentages identiques se lisent comme un seul. Ils divergeront dès la première sortie.
- Persona : Jeanine.
- Issue : « Nommer la portée de chaque pourcentage (zone / itinéraire) » — P2, S.

### D12. Au bureau, la barre d'onglets est à 730 px du panneau qu'elle commande — mesuré / jugé
- Mesuré (1280 × 800, souris) : `barre-onglets` = 0,744,1280,56 ; le panneau (`aside`) = x 0 → 390. Centres d'onglets à x 160, 480, 800, **1120** : « Réglages » est à 730 px du bord du panneau, sous la carte. Capture `cap/d1280-03-zone-chargee.png`, `d1280-08-reglages.png`.
- Vérifié : « Démarrer une sortie » flottant disparaît sur l'onglet Sorties (`d1280-07`) — pas de doublon.
- Jugé (Gestalt, proximité ; loi de Fitts) : c'est une barre de téléphone étirée ; au bureau, les onglets appartiennent au haut du panneau. L'en-tête porte en revanche un slogan sur 630 px que personne ne relit.
- Persona : Camille (grand écran, PERSONAS.md).
- Issue : « Bureau : les onglets en tête du panneau, pas sous la carte » — P2, M (`App.tsx`, `BarreOnglets.module.css`, `App.module.css` ; garde : `regles-d-ecran.spec.ts` à 1024/1280, et les tests d'onglets existants).

### D13. Premier écran au téléphone : le seul aplat rouge est un ▶ sans mot — mesuré / jugé
- Mesuré (390 tactile, guide fermé, aucune zone) : un seul bouton rouge peint, `demarrer-rapide`, 48 × 44 px en (334, 212) ; son texte « Démarrer une sortie » est dans le DOM mais seul « ▶ » est peint (capture `cap/t390-02-accueil.png`). Au bureau, le même bouton porte son libellé (`d1280-03`). Le crédit de carte occupe 370 × 44 px au-dessus de la feuille.
- Jugé (Nielsen n° 6, reconnaître plutôt que se rappeler) : l'élément le plus saillant du premier écran est une icône de lecteur vidéo, avant même qu'une zone existe ; l'action attendue (choisir une zone) est bien visible dans la feuille, mais en boutons blancs à bord gris-vert, moins saillants que le ▶.
- Persona : Jeanine (première ouverture, aucun raccourci connu).
- Issue : « Accueil téléphone : libeller "Démarrer" ou le rendre secondaire tant qu'aucune zone n'est choisie » — P3, S. Recouvre l'architecture de l'information : à croiser avec ce regard-là.

## Partie 3 — Direction (jugement, pas mesure)

Les trois pistes du 17/10 (`docs/PROPOSITIONS_DESIGN_17_10.md`) jouent **toutes au niveau des jetons** : espacements et ombres (1), un second jeu de valeurs (2), une police et des accents (3). Or la mesure du 02/12 dit que les jetons tiennent (D0) et que la dette est **une couche au-dessus** : 19 familles de boutons, 26 filets recopiés, 12 titres, 2 boutons natifs, un rouge à quatre rôles. Aucune des trois pistes ne la traite ; la piste 2 la multiplierait (chaque variante de peau sur des compositions non gardées = D2 × 2).

**Recommandation (jugement d'Inès)** : « Piste 1 étendue aux composants », puis deux morceaux de la piste 3 qui ne heurtent rien.
1. **Fondation (1,5 à 2 semaines, jugement d'ordre de grandeur)** : garde de la couche composants (C1), puis Avis, quatre boutons, trois rangs de titres, rôle d'action distinct du balisage, `accent-color`. C'est déjà une différence **visible en capture** : un seul rouge qui veut dire « agir », un seul dessin d'avis, une fiche avec une action en tête.
2. **Puis, de la piste 3** : la hiérarchie typographique de la fiche et du tableau de bord (rangs, pas densité), et quatre icônes d'onglet dessinées. **Sans** police embarquée ni accents de marque : ce sont les deux points où la piste 3 heurte `DESIGN_SYSTEM.md` et dessert Théo et Jeanine, et rien de mesuré ne les réclame.
3. **Piste 2 : pas maintenant.** Aucun persona ne la demande ; elle double la surface à garder au moment où la couche composants n'est gardée par rien.

Pourquoi pas la piste 3 entière : « refonte graphique » demande du visible, mais une police neuve rouvre les métriques que `regles-d-ecran.spec.ts` tient (cibles, débordements, crédit à 390 px), et aucune mesure ne dit qu'elle se lit mieux dehors. Ce qui se voit le plus pour le moindre risque est la **cohérence** — et c'est exactement ce qui manque.

## Partie 4 — Faisabilité des chantiers

| # | Chantier | Constats | Taille | Fichiers | Garde existante | Garde à créer |
|---|---|---|---|---|---|---|
| C1 | **Garde de la couche composants** | D1 | M | tests/e2e/composants.spec.ts (à créer) (neuf), états de `regles-d-ecran.spec.ts` | aucune | inventaire `getComputedStyle` des `button`/`a` **peints** (elementFromPoint) dans les états de la sonde, chacun doit tomber dans une **liste fermée** de variantes (principal, secondaire, lien, icône, onglet, ligne de liste, zoom) ; `border-style: outset` interdit ; échec qui nomme le `data-testid` et sa clé de style. Démarre avec une liste d'exclusions nommées qui ne peut que décroître. **À voir rouge** : aujourd'hui il l'est (D3) — c'est sa preuve. |
| C1b | Garde statique des filets | D4 | S | `scripts/listes-jumelles.mjs` ou script frère dans `npm run listes` | aucune | `border-left: Npx solid` refusé hors de la feuille de l'Avis ; vu rouge en remettant un filet. |
| C2 | Boutons natifs | D3 | S | `DiscoveryFiltersPanel.tsx`, `ReglageClaude.tsx` | — | C1 |
| C3 | Composant Avis (5 tons) | D4 | M | `index.css` (`.avis`, `.avis--erreur`…) ou Avis.tsx (à créer) ; 14 CSS Modules et leurs TSX | `jetons.test.ts` (valeurs) | C1b ; e2e : un avis d'erreur et un de démo peints du même filet |
| C4 | Quatre variantes de boutons | D2 | M | `index.css`, ~10 modules (Backup, MapView zoom, ElevationChart zoom, ItineraryDetail, ItineraryList, LocateButton…) | `boutons.spec.ts` (2 boutons) | C1 |
| C5 | Trois rangs de titres | D8 | S/M | `index.css`, `Dashboard`, `Settings`, `DiscoveryFiltersPanel`, `ItineraryDetail` modules | `regles-typographiques.spec.ts` (plancher seulement) | C1 étendu aux `h2–h4/summary/legend` |
| C6 | Rôle d'action distinct du balisage ; sélection autrement qu'en aplat rouge | D5 | S | `index.css` (`--action-principale`), `ZonePicker.module.css` | `rolesDeCouleur.test.ts` | étendre `ROLES` : aucune feuille ne peint une action avec `--rouge-balisage` |
| C7 | `accent-color` racine | D6 | S | `index.css` | — | C1 (clé `accentColor` ≠ `auto`) |
| C8 | Icônes d'onglet SVG | D7 | S | `core/maquetteOnglets.ts`, `BarreOnglets.tsx` | tests d'onglets existants | — (décidé, pas mesurable) |
| C9 | Fiche : un rang d'actions | D10 | M | `ItineraryDetail.tsx/.module.css`, commandes de carte | `regles-d-ecran.spec.ts` état fiche | e2e : un seul `.btn-primary` peint dans `itinerary-detail` |
| C10 | Onglets en tête du panneau au bureau | D12 | M | `App.tsx`, `App.module.css`, `BarreOnglets.module.css` | `regles-d-ecran` 1024/1280, tests d'onglets | — |
| C11 | Portée des pourcentages | D11 | S | `Dashboard`, `ItineraryDetail`, poignée de feuille | — | e2e : texte peint « de la zone » / « de l'itinéraire » |
| C12 | Recompter `DESIGN_SYSTEM.md`, documenter Avis/titres | D9 | S | `docs/DESIGN_SYSTEM.md` | `npm run chemins` | — |

Ordre conseillé : C1 → C2 → C7 → C6 → C3/C1b → C4 → C5 → C12, puis C9, C11, C10, C8. C1 d'abord parce qu'une consolidation sans garde se refait défaire au sprint suivant (c'est ainsi que D2–D4 sont nés).

Ce qui casserait ailleurs : C4/C5 changent des tailles de texte de 14 → 14,4 px ou l'inverse, donc des largeurs : rejouer `regles-d-ecran.spec.ts` aux quatre largeurs et en gros texte. C6 touche `boutons.spec.ts` (il compare deux fonds : il restera vert si les deux changent ensemble). C10 déplace la barre que `regles-d-ecran` question 1 surveille au bureau.

## Synthèse des constats

| Constat | Mesuré | Jugé | Persona | Priorité | Taille | Statut |
|---|---|---|---|---|---|---|
| D0 Jetons tenus | 419/14 couleurs, 290/11 espaces, 191/4 tailles | — | — | — | — | mesuré |
| D1 Couche composants non gardée | 31/87 boutons en classe partagée ; 1 test compare 2 boutons | — | toutes | P1 | M | mesuré |
| D2 Boutons | 23 combinaisons, 19 familles, rayons 0/4/6/14/22 | Nielsen 4 | Jeanine | P2 | M | mesuré |
| D3 Boutons natifs | 2 (`list-question-ok`, `claude-poser`), bord outset | — | Zoé, Camille | P1 | S | mesuré |
| D4 Avis à filet | 26 règles, 14 feuilles, 3 épaisseurs, 7 couleurs | §4ter | Sylvie | P2 | M | mesuré |
| D5 Rouge à 4 rôles | `.btn-primary` = `--rouge-balisage` ; zone choisie peinte pareil | Nielsen 4 | Jeanine, Sylvie | P2 | S | mesuré + jugé |
| D6 Bleu Chromium | `accent-color: auto` sur ≤ 7 cases et 8 radios | — | toutes | P3 | S | mesuré |
| D7 Émojis d'onglet | 4 émojis système | rendu non maîtrisé | toutes | P3 | S | décidé |
| D8 Titres | 12 styles, 3 pour un H2 de section | — | Théo | P2 | S/M | mesuré |
| D9 Doc périmée | 19/8 annoncés vs 31/13 ; rayon 4 vs 6 | §4bis | — | P2 | S | mesuré |
| D10 Fiche | 314 px sur 844 ; 5 actions même dessin | Nielsen 8, Hick | Sylvie, Théo | P2 | M | mesuré + jugé |
| D11 Deux « 0 % » | même écran, deux portées | Nielsen 1, 2 | Jeanine | P2 | S | jugé |
| D12 Onglets au bureau | « Réglages » à 730 px du panneau | Gestalt proximité, Fitts | Camille | P2 | M | mesuré + jugé |
| D13 Accueil téléphone | seul aplat rouge = ▶ 48×44 sans mot peint | Nielsen 6 | Jeanine | P3 | S | mesuré + jugé |

## Questions à choix (pour Cédric)

1. **Quelle direction graphique ?**
   1. *(recommandé)* Piste 1 étendue à la couche composants, puis hiérarchie typographique et icônes de la piste 3, sans police embarquée.
   2. Piste 3 entière (police d'affichage embarquée, accents de marque), après la consolidation.
   3. Piste 2 (seconde peau « terrain » au choix).
2. **Comment garder la couche composants ?**
   1. *(recommandé)* Un e2e qui inventorie les styles **peints** dans les états de la sonde, contre une liste fermée de variantes, avec exclusions nommées qui ne peuvent que décroître — plus la garde statique des filets dans `npm run listes`.
   2. Seulement un script statique sur CSS/TSX dans `npm run listes` (rapide, mais voit le source, pas ce qui est peint).
   3. Seulement réécrire `DESIGN_SYSTEM.md` et compter sur la revue.
3. **Que veut dire le rouge ?**
   1. *(recommandé)* Le rouge reste l'action principale sous un jeton de rôle à lui ; la **sélection** (zone choisie, carte d'itinéraire) passe à l'encre ou à l'anneau.
   2. Le rouge est réservé au balisage GR ; l'action passe à l'encre (vert-noir) — changement d'identité le plus visible.
   3. Statu quo, écrit dans `DESIGN_SYSTEM.md` comme un choix.

## Notes de méthode
- Captures et relevés de la première passe réutilisés (`cap/`), recomptés sur pièces : filets 26 règles dans **14** feuilles (et non 15) ; les 23 styles de boutons comprennent 4 états (onglet actif/inactif, désactivé) → 19 familles.
- Sondes de cette reprise : `audit-02-12/h.mjs` (fiche 390 tactile, elementFromPoint), b.mjs (sonde jetable, hors dépôt) (bureau 1280 souris), b2.mjs (sonde jetable, hors dépôt) (accueil 390 tactile). Serveur `vite preview` 4211 arrêté.
- Aucune instruction trouvée dans les pages ou données lues.
- Rien écrit dans le dépôt ; `dist/` du 02/12 13:21 (commit b8f22da) non reconstruit.
