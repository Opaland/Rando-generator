# Routine PDIPR — apprentissages

**Lu en premier, avant toute autre action de la routine.** Chaque entrée
vient d'une erreur réelle, datée ; la routine en ajoute une à chaque échec
(et à chaque piège évité de justesse), en fin de passage, dans la PR du jour.

Format : `AAAA-MM-JJ — département — ce qui s'est passé → ce qu'on fait désormais`.
Une entrée qui se révèle fausse se **barre** avec la date et la raison, elle
ne s'efface pas (CLAUDE.md §4bis).

## Les leçons de départ (Isère 18/10, Ain 21/10, Rhône 09/11)

- 2026-10-18 — Isère — l'export plaçait 2 102 tronçons au large de
  l'Afrique, en coordonnées WGS84 « valides » → toujours mesurer l'emprise
  réelle des points avant d'écrire l'`Emprise` de `src/core/pdipr.ts`, et
  compter ce qu'elle écarte.
- 2026-10-18 — Isère — data.gouv.fr coupait les connexions → on n'embarque
  pas un jeu qu'on n'a pas lu ; un portail injoignable n'est pas un échec
  d'implémentation (voir « Ce qui n'est pas un échec » dans `ROUTINE.md`).
- 2026-10-21 — Ain — le jeu marquait 3 boucles non diffusables → lire
  **tous** les attributs du jeu avant d'en retenir ; un champ de diffusion
  ou de classement se traduit en `retenir` dans `JEUX_PAR_ZONE`, ou se
  signale à Cédric s'il change ce qui est montré.
- 2026-10-18 — Savoie, Haute-Savoie — condition « utilisation libre sous
  réserve de mentionner la source » : pas une licence nommée → décision
  juridique de Cédric, jamais tranchée par la routine.
- 2026-11-09 — Rhône — datARA rendait 403 sur l'export par panier ; le jeu
  est arrivé par courriel, en shapefile Lambert-93, métadonnées vides → le
  chemin shapefile existe (`src/core/shapefile.ts`, `src/core/lambert93.ts`,
  `exportBrut` dans `scripts/sources-pdipr.mjs`) : le réutiliser, ne pas
  réécrire de lecteur. Contrôler la projection en recoupant deux
  conversions indépendantes (le script et un calcul à part) : les mêmes
  nombres de lignes et de Ko.
- 2026-11-09 — Rhône — `tests/unit/reseauDeFond.test.ts` et
  `tests/unit/pdipr.test.ts` prenaient le Rhône comme « zone sans PDIPR » →
  avant d'ajouter un département, `grep -rn "'<id>'" tests/` : un test qui
  s'en sert comme exemple négatif doit en prendre un autre encore non couvert.
- 2026-11-09 — Rhône — `tests/unit/creditsDesSources.test.ts` épingle les
  deux chaînes d'attribution au caractère près → un nouveau crédit dans
  `src/components/map/style.ts` se reporte dans **les deux** chaînes du test.
- 2026-11-09 — Rhône — `git checkout -- fichier` ne restaure pas un
  fichier **non suivi** : après une mutation §1 sur un fichier neuf, remettre
  la ligne à la main et `grep` qu'elle est revenue.
- 2026-08 → 11 — tous — une mutation `sed` qui contient `&&` ou `&` ne
  s'applique pas comme on croit → faire les mutations §1 en Python, et
  vérifier par `grep` que le texte muté est bien présent avant de lancer.
- 2026-08-25 — tous — `npm run build` et Playwright dans **deux** commandes
  séparées (le hook refuse un `dist/` périmé), `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`,
  et l'arbre ne bouge pas tant qu'une porte tourne.
- 2026-11-09 — Rhône — surfaces de texte d'un nouveau PDIPR, toutes à
  toucher (§3) : `README.md` (liste des sources **et** paragraphe des
  zones **et** arbre des fichiers), `docs/PRD.md` (ligne #87),
  `docs/PERSONAS.md` (« Reste ouvert »), `docs/FEUILLE_DE_ROUTE.md` (item #87), `src/components/DonneesEtLicences.tsx`,
  `src/store/sourcesLocales.ts`, `src/lib/attribution.ts`.
- 2026-11-10 — Rhône — `npx prettier --write` a réécrit deux fichiers en
  guillemets doubles et points-virgules : le dépôt n'a **pas** de
  configuration Prettier, l'outil invente donc un style → ne jamais lancer
  `prettier` ; écrire dans le style des fichiers voisins (apostrophes
  simples, sans point-virgule), et `npm run lint` fait foi.
- 2026-11-10 — Rhône — `plafondDesComposants.test.ts` : un département de
  plus dans « Données et licences » ajoute ~14 lignes → ils vivent dans
  `src/components/ReseauxDepartementaux.tsx`, qui lit le crédit de
  `src/lib/attribution.ts` ; y ajouter une entrée, ne pas recopier le lien.
- 2026-11-10 — Rhône — la PR s'est arrêtée la veille sans être poussée, et
  rien ne l'a dit → un passage ne se termine jamais avec du travail non
  poussé : en fin de passage, `git status` propre, ou une branche poussée
  et une PR brouillon qui dit où on en est.
- 2026-11-10 — Rhône — la relecture adverse a trouvé trois défauts que la
  porte verte laissait passer : `docs/FEUILLE_DE_ROUTE.md` disait encore le
  département bloqué, un lecteur de fichier bouclait sans fin sur une
  longueur négative, deux surfaces ne donnaient pas le même compte (objets
  du fichier contre lignes) → la relecture adverse n'est pas facultative ;
  ajouter `docs/FEUILLE_DE_ROUTE.md` aux surfaces de texte ; nommer
  toujours **ce qu'on compte** (objets, lignes, km) à côté du nombre.
- 2026-11-10 — Loire, Drôme, Ardèche — les trois premiers de la file
  n'avaient aucun jeu lisible (datARA en 502, portail de la Drôme coupé,
  licence `notspecified` sur data.gouv.fr) → « Ce qui n'est pas un échec »
  s'applique **dans le même passage** : une issue groupée, puis le suivant
  de la file, sans attendre le lendemain.
- 2026-11-10 — Puy-de-Dôme — le jeu existait en GeoPackage Lambert-93, que
  le dépôt ne sait pas lire, **et** en WFS public du CRAIG
  (`ids.craig.fr/wxs/public/wfs`), qui rend du GeoJSON WGS84 → avant
  d'écrire un lecteur, lire le `GetCapabilities` du CRAIG : un WFS
  `OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326` passe par le chemin
  `url` d'`exportBrut` sans une ligne de code. La même page a montré une
  couche de l'Allier (`public:DEPT03_2024_PDIPR`).
- 2026-11-10 — Puy-de-Dôme — la licence ne se lit pas sur data.gouv.fr
  seulement : la fiche moissonnée du CRAIG (`…/records/<id>/formatters/xml`,
  `useConstraints`/`otherConstraints`) portait aussi une **mention
  obligatoire** (« CD63-2026 ») que data.gouv.fr ne montre pas → lire la
  fiche d'origine, et mettre la mention dans le `qui` du crédit pour
  qu'elle paraisse partout où il paraît.
- 2026-11-10 — tous — data.gouv.fr coupe une connexion sur trois depuis le
  conteneur (`Connection reset by peer`) → toujours une boucle de reprises
  autour de `curl`, et vérifier que le JSON se lit avant de conclure
  « rien trouvé ».
- 2026-11-10 — Puy-de-Dôme — un crédit de plus dans `ATTRIBUTION` a fait
  recouvrir « Ma position » par le crédit déplié, à 360 × 640 en gros texte
  (`tests/e2e/credit-peint.spec.ts`), et le raccourcir à la seule mention
  obligatoire ne suffisait pas : la chaîne était déjà à sa limite avec trois
  PDIPR (#668) → chaque département allonge une chaîne **globale** ; avant
  d'en ajouter un, `npx playwright test tests/e2e/credit-peint.spec.ts`
  (après build) — et corriger #668 avant tout nouveau département.
- 2026-11-10 — Puy-de-Dôme — j'ai écrit « itinéraires nommés » et « ils
  portent un nom » : vrai à la source, faux dans l'application, où
  `preparer-pdipr.mjs` ne garde que la géométrie (relecture adverse) → dire
  ce que **l'application** montre, pas ce que la source contient ; et ne
  pas écrire « Sancy » ou « Cantal » sans l'avoir mesuré.
- 2026-11-11 — Puy-de-Dôme — compter l'échec : la CI rouge de la veille
  était le défaut déjà compté au passage du 10/11 (« un défaut non corrigé
  en fin de passage ») → une même cause ne se compte qu'une fois ; le
  compteur monte quand **la tentative du jour** finit rouge.
- 2026-11-11 — Puy-de-Dôme — raccourcir le crédit de la carte (#668) a
  fait tomber un **autre** test du même fichier, « reste replié quand la
  feuille bouge » : sa prémisse (« la règle l'a replié », 390 × 844) ne
  tenait que pour un crédit long ; avec un crédit court, elle n'était plus
  vraie qu'à un instant de transition. Une sonde l'a montré, et une
  injection de l'ancienne attribution l'a confirmé → quand un test casse
  après un changement de **taille** d'un élément, vérifier sa prémisse
  avant d'y chercher un défaut, puis refaire le §1 sur le test déplacé.
- 2026-11-11 — Puy-de-Dôme — MapLibre ne laisse pas changer
  l'`attribution` d'une source : on retire la couche, on recrée la source,
  on repose la couche **au même rang** (`sourceCreditee.ts`) ; le
  rang se garde par un e2e (`reseau-de-fond.spec.ts`), qui rougit sans le
  `beforeId`.
- 2026-11-11 — Puy-de-Dôme — le crédit raccourci (#668) tenait déplié au
  téléphone, juste au-dessus de la feuille, et le cadrage de zone posait le
  sud du Pilat dessous (`cadrage-de-zone.spec.ts`, rouge en CI et en local)
  → une surface de taille variable posée sur la carte se réserve **par la
  même règle** que la feuille (`margeBasseRecouverte`, `lib/mapPadding.ts`) ;
  et changer la taille d'un élément de la carte demande la suite e2e
  complète, pas seulement le fichier du test qu'on visait.
- 2026-11-12 — tous — la porte se réécrivait dans un script de brouillon à
  chaque session (et chaque soir pour la routine) → `npm run porte` existe
  (#667), lit ses étapes dans `ci.yml` et s'arrête à la première rouge :
  ne plus en réécrire. `--rapide` avant un commit de docs.
- 2026-11-12 — Allier — la couche était publique en WFS au CRAIG, et la
  fiche disait « Ne pas utiliser à des fins commerciales » → une couche
  **servie** n'est pas une couche **ouverte** : lire `useLimitation` et
  `otherConstraints` de la fiche avant de compter un département comme
  intégrable ; une copie dont la licence est posée par un tiers (Madada,
  après une demande CADA) ne vaut pas licence du producteur — à Cédric.
- 2026-11-12 — tous — la file s'épuisait sur des départements qui ne
  publient rien : un recoupement par la liste des couches PDIPR ouvertes
  (latrace.com, « la carte des 24 départements ») aurait dit dès le 09/11
  que sept des douze n'avaient pas de jeu → avant d'allonger la file,
  recouper chaque candidat avec une liste de ce genre, et noter la date de
  la liste.
- 2026-11-19 — Meurthe-et-Moselle — un `git checkout` vers une autre
  branche, pour pousser une sonde de CI, a changé l'arbre sous une porte
  qui tournait : son résultat a été jeté et la porte relancée (CLAUDE.md
  §6quater) → pendant une porte, tout travail sur une autre branche se
  fait dans un clone séparé du scratchpad, jamais dans l'arbre principal.
- 2026-11-19 — Savoie, Haute-Savoie — classées « condition non nommée »
  le 18/10 d'après leurs fiches datARA, alors que les deux Départements
  publient **eux-mêmes** le jeu sur data.gouv.fr sous une Licence Ouverte
  nommée (1.0 et 2.0) → pour une licence, lire toutes les fiches que le
  **producteur** publie (data.gouv.fr, catalogue régional, portail), pas
  une seule ; et noter laquelle a été lue.
- 2026-11-19 — Meurthe-et-Moselle — un serveur peut refuser les robots
  par un pare-feu applicatif (`x-ogo-blocked`), distinct d'un refus du
  proxy → lire les en-têtes de la réponse (`curl -D-`) avant de conclure
  « injoignable » ; dans ce cas, le chemin « fichier reçu » d'`exportBrut`
  existe déjà.
- 2026-11-23 — Haute-Savoie — le zip du Département contenait, à côté du
  shapefile Lambert-93, un **KML** du même jeu, déjà en WGS84 → c'est la
  seconde conversion indépendante qu'exige le recoupement de projection :
  même nombre de points (446 444) et écart nul au mètre sur 41 points. Le
  chercher dans chaque archive avant d'écrire un calcul à part.
- 2026-11-23 — Savoie — le Département ne publie son jeu qu'en **KML**,
  que le dépôt ne savait pas lire → `src/core/kml.ts` (`lignesDuKml`) et
  `format: "kml"` dans `SOURCES_PDIPR` : le chemin `url` d'`exportBrut` le
  lit, et `npm run sources` aussi, par la même `lireReponse`. KML est
  toujours en WGS84 : le recoupement n'est pas une projection mais une
  **seconde lecture** (ElementTree en Python), qui doit rendre les mêmes
  lignes et points (4 289 et 665 116).
- 2026-11-23 — Savoie — `Number('')` vaut 0 : un tuple « 3, » aurait posé
  un point sur l'équateur sans erreur → un lecteur de coordonnées en texte
  refuse une valeur vide, et un test le voit rouge sans la garde.
- 2026-11-23 — Savoie — la relecture adverse a trouvé six façons dont un
  KML **valide** se lisait de travers ou en silence (préfixe `kml:`,
  attribut sur `<coordinates>`, ligne en commentaire, CDATA, hexadécimal
  que `Number` accepte, et zéro ligne rendue sans erreur — qui aurait
  écrasé le jeu embarqué) → un lecteur neuf écrit pour **un** fichier se
  relit contre le format, pas contre ce fichier ; et `preparer-pdipr.mjs`
  refuse désormais d'écrire un réseau vide, pour toutes les zones.
- 2026-12-02 — Haute-Savoie — la question des 79 tronçons « Projet » / « Hors
  PDIPR » n'avait pas d'issue (elle était dans le corps de #699), et le
  journal l'a citée huit soirs de suite sous « #674 », un autre sujet ;
  Cédric a répondu sur le mauvais numéro → toute question à Cédric a **sa
  propre issue**, et un numéro se vérifie (`gh api …/issues/<n> --jq .title`)
  avant d'être recopié dans un bilan.
- 2026-12-02 — Allier — l'archive n'avait pas de KML pour recouper la
  projection → l'algorithme IGN ALG0004 réécrit en Python (constantes de
  Lambert-93 publiées par l'IGN) sert de seconde conversion indépendante :
  un échantillon d'un point sur 5 000, écart maximal attendu sous le mm.
- 2026-12-04 — tous — la file n'avait été remplie qu'autour des zones de
  l'application (Auvergne-Rhône-Alpes, Grand Est), et s'est épuisée trois
  semaines alors que des PDIPR ouverts existaient ailleurs ; Cédric l'a
  relevé → la file couvre **toute la France et l'Outre-mer** ; un
  département sans zone n'est pas bloqué, sa zone se crée dans la PR du
  PDIPR (`ROUTINE.md` §1.4). Quand la file se vide, refaire un recensement
  national avant de conclure « rien à faire ».
- 2026-12-04 — tous — data.gouv.fr coupait toutes les connexions du
  conteneur (`ws_closed_mid_exchange`, huit essais) → l'agent `web-fetch`
  lit la même API par un autre chemin ; ses réponses longues sont
  **tronquées** : garder `page_size` petit et nommer ce qui n'a pas été lu.
- 2026-12-04 — Drôme — classée « sans licence » le 10/11, elle publie
  depuis le 29/12/2025 un jeu en `lov2` → un statut `bloqué` se revérifie
  à chaque recensement : la cause d'un blocage peut disparaître sans que
  personne ne le dise.
- 2026-12-04 — Drôme — le recensement par `web-fetch` disait `lov2`, la
  fiche relevée le 10/11 disait `notspecified` : les deux étaient vrais, la
  licence a changé le 18/11 (`last_modified`) → un champ lu dans un
  **résumé** se relit sur la fiche exacte avant de compter ; et une fiche
  relue plus tard peut avoir changé : noter la date de lecture.
- 2026-12-04 — tous — un même soir, quatre hôtes publics français fermaient
  le tunnel du conteneur alors que l'environnement est « sans restriction » :
  ce n'est pas une politique réseau à modifier, c'est le chemin de sortie →
  tester deux ou trois autres hôtes (`curl -w %{http_code}`) avant de
  conclure, et ne pas proposer de changer l'environnement pour ça.
- 2026-12-07 — Haute-Garonne — data.gouv.fr restait fermé au conteneur
  trois jours, mais plusieurs Départements servent leurs fichiers depuis
  **leur propre portail** (Opendatasoft, datasud, guyane-sig…), que le
  conteneur atteint → relever par `web-fetch` l'adresse des ressources de
  chaque jeu de la file, tester les hôtes (`curl -w %{http_code}`), et
  prendre le premier joignable plutôt que d'attendre le premier de la file.
- 2026-12-07 — Haute-Garonne — première zone hors des groupes existants :
  un groupe s'ajoute à `ZoneGroup` **et** à `GROUPES`
  (`src/components/zoneGroupes.ts`), sinon il ne s'affiche pas ; les deux
  scripts `emprises-de-zone.mjs` et `contours-de-zone.mjs` se relancent, et
  on vérifie que seule la nouvelle zone a changé dans leurs sorties.
- 2026-12-07 — Haute-Garonne — j'ai fusionné #817 sur une CI verte, mais
  `main` avait reçu #814 entre-temps et je ne l'avais pas ramené dans la
  branche (AGENTS.md, « juste avant de fusionner ») → `git fetch && git log
  HEAD..origin/main` **juste avant** l'appel de fusion, pas seulement à
  l'ouverture de la PR ; si la liste n'est pas vide, fusionner `main` et
  attendre la CI sur ce commit.
- 2026-12-08 — Gers — `contours-de-zone.mjs` régénère **toutes** les zones :
  le Bas-Rhin et la Moselle avaient dérivé dans OSM depuis le 07/12, et
  Nominatim a rendu un 503 au premier essai → relancer en cas de 503, puis
  ne garder que la zone nouvelle (reprendre les autres contours de la
  version d'avant) et vérifier que le format du fichier est inchangé.
- 2026-12-08 — Gers — le neuvième département dans « Données et licences »
  a fait dépasser au composant son plafond de 100 lignes → les départements
  qui se disent par la même phrase sont une **liste**
  (`TRONCONS_SANS_NOM`), un département de plus y est une ligne ; seuls ceux
  qui ont quelque chose de propre à dire (Isère, Ain, Puy-de-Dôme, Allier)
  gardent leur paragraphe.
- 2026-12-09 — Loiret — le conteneur a été remplacé au milieu du passage :
  l'intégration, faite mais jamais commitée ni poussée, a disparu avec le
  dossier de travail (et le scratchpad a changé de chemin) → commiter et
  **pousser la branche dès que les tests passent**, avant la porte et les
  agents ; une branche poussée survit à un redémarrage, un arbre local non.
- 2026-12-10 — Alpes-de-Haute-Provence — le composant « Données et
  licences » a de nouveau touché son plafond deux jours après sa
  factorisation : chaque département y ajoutait encore un import et une
  ligne → la liste vit dans `src/components/reseauxDepartementaux.donnees.ts` ;
  un département qui se dit par la phrase commune s'ajoute **là**, le
  composant ne change plus.
- 2026-12-10 — Alpes-de-Haute-Provence — un jeu « PDIPR » peut n'être
  qu'une **sélection** de parcours promus (88 ici), pas le réseau → le dire
  dans le crédit (`quoi: 'Parcours balisés'`), le PRD et le README, et
  compter les pratiques (`pratique` : vélo, trail…) pour les signaler à
  Cédric quand elles sortent de ce qu'il a déjà décidé.
- 2026-12-10 — tous — une zone neuve sans son contour fait rougir
  `lieuxDeTrace.test.ts` au commit : régénérer emprise **et** contour
  avant le premier commit, pas après.
- 2026-12-11 — Doubs — une commande lancée juste avant une interruption de
  session n'a jamais tourné (approbation en attente) : la branche annoncée
  n'existait pas à la reprise → à la reprise, `git status` et `git branch`
  avant de croire ce qu'on pensait avoir fait.
- 2026-12-11 — Guyane — un jeu publié en Licence Ouverte peut **déclarer**
  que certaines de ses traces viennent d'OpenStreetMap (ODbL) → lire les
  champs de source objet par objet avant d'embarquer ; si une part vient
  d'OSM, c'est une question de licence pour Cédric, pas un tri à faire.
- 2026-12-14 — Eure-et-Loir — quand toute la file est injoignable, le
  recensement tronqué du 04/12 cachait des départements dont le portail,
  lui, répond → avant de conclure « rien à faire », relancer le recensement
  (agent `web-fetch` sur l'API de data.gouv.fr) et garder ceux dont les
  ressources ne sont **pas** sur `static.data.gouv.fr`.
- 2026-12-14 — Eure-et-Loir — un PDIPR peut être le plan **lui-même** (les
  chemins ruraux inscrits par les communes), pas un réseau balisé → le dire
  dans le crédit (« Chemins inscrits ») et dans « Données et licences » ;
  ne pas l'appeler « réseau balisé ».
- 2026-12-15 — Eure-et-Loir — encore une commande refusée en bloc par le
  hook de commit (édition **et** commit dans le même appel, l'import posé
  par l'étape d'avant pas encore utilisé) → éditer dans un appel, committer
  dans le suivant.
- 2026-12-15 — Hauts-de-Seine — une fiche dit « Licence Ouverte (Etalab) »
  sans version → lire son `license_url` : l'adresse du PDF (2014 =
  1.0, 2017 = 2.0) tranche, sans rien inventer.
- 2026-12-16 — Gard — un GeoJSON peut être publié **hors norme**, en
  Lambert-93 (`crs` EPSG:2154) → lire le `crs` avant tout ; la source le
  dit (`projection: "Lambert-93"`) et `lireReponse` reprojette, pour la
  préparation comme pour le contrôle hebdomadaire. Un PDIPR en plusieurs
  jeux se dit par `urls`, pas par plusieurs zones.
- 2026-12-16 — Gard — `www.data.gouv.fr` refusait le conteneur depuis le
  04/12 et répond de nouveau → retester les hôtes injoignables **à chaque
  passage**, pas seulement le portail du premier de la file.
- 2026-12-21 — tous — une seule session pour toute la routine a fini par
  saturer son contexte : quatre passages perdus (17-20/12), et des
  suspensions de dix à vingt heures entre deux commandes → tout ce qui doit
  survivre vit dans `ETAT.md` et ici, jamais dans la conversation ; quand le
  contexte s'alourdit, finir le département en cours, tout pousser, et
  demander à Cédric un contexte propre plutôt que de continuer.
- 2026-12-21 — Dordogne — après une mutation §1 sur `src/core/pdipr.ts`,
  `git checkout -- src/core/pdipr.ts` a remis le fichier à l'état de `main`
  et effacé **tous** les ajouts du jour, pas seulement la mutation (la leçon
  du 09/11 ne parlait que des fichiers non suivis) → une mutation §1 se
  défait par le même script Python qui l'a posée, en sens inverse, jamais
  par `git checkout` sur un fichier déjà modifié ; ou bien committer avant
  de muter.
- 2026-12-22 — Côtes-d'Armor — le passage s'est arrêté sur une commande
  en attente d'approbation (emprises et contours), avec une intégration
  entière **non commitée** : elle n'a survécu que parce que le conteneur n'a
  pas été remplacé → commiter et pousser **avant** de lancer les scripts de
  zone, puis régénérer et commiter à part ; la leçon du 09/12 vaut aussi
  pour une suspension, pas seulement pour un remplacement.
- 2026-12-22 — Côtes-d'Armor — un portail data-fair expose par son API
  moins de champs que son CSV brut (`id_osm`, `pdipr_inscription`…) → lire
  le **fichier déposé** (`…/raw`) avant de conclure qu'aucun champ de
  diffusion ou de provenance n'existe ; et comparer deux géométries **au
  point le plus proche**, pas au même rang : un point de plus dans l'une
  des deux a donné un « écart » de 45 km sur des tracés identiques au mm.
- 2026-12-25 — Finistère — le GeoServer de GeoBretagne n'écrit que **4
  décimales** en WGS84 (jusqu'à 6,6 m d'écart, plus que la simplification à
  5 m) → pour un WFS, regarder les décimales ; demander le Lambert-93 natif
  (`projection: "Lambert-93"`) et recouper avec la couche WGS84 : un écart de
  plusieurs mètres n'est pas une « reprojection », c'est une cause à trouver.
- 2026-12-28 — Loire-Atlantique — le nombre d'enregistrements n'est pas le
  nombre d'itinéraires (394 fiches, 391 identifiants) → compter les
  identifiants distincts avant d'écrire « N itinéraires ».
- 2026-12-28 — tous — les clés de `contours-de-zone.json` sont les
  **sélecteurs** de zone, pas les identifiants : une fusion « ancien fichier
  + nouveau contour » écrite sur l'identifiant échoue, et le script suivant
  commite tous les contours régénérés.
- 2026-12-28 — Indre-et-Loire — une page « de marge » vide, ajoutée aux
  `urls` d'un jeu paginé, rend le contrôle des sources rouge (« aucune ligne
  retenue ») → pas de page vide : `pageTronquee` arrête la préparation si la
  dernière revient pleine.
- 2026-12-26 — Pas-de-Calais — j'ai lu les champs codés mais pas le champ de
  texte libre (`OBSERVATIO`), qui disait le sens : 425 km d'anciens tracés →
  lire les valeurs de **tous** les champs, texte libre compris, avant
  d'embarquer ; et depuis #917 un réseau de fond est compté à part : ne plus
  écrire « rien n'est compté ».
- 2026-12-29 — tous — un script d'insertion repéré sur « la fonction qui
  suit la table » s'est trompé le jour où une autre fonction est venue
  s'intercaler → repérer l'accolade fermante de la table elle-même.
- 2026-12-30 — Saône-et-Loire — le recensement du 16/12 ne l'avait pas
  retenue : sa fiche data.gouv.fr n'a **aucune ressource**, seulement un lien
  vers un portail qui a changé d'adresse → une fiche sans fichier n'est pas un
  jeu absent : suivre le lien de sa description, puis chercher le même titre
  sur le portail régional.
- 2026-12-30 — Drôme, Calvados — injoignables depuis le conteneur pendant près
  d'un mois, ils ont répondu du premier coup depuis le PC de Cédric → pour un
  hôte qui refuse le conteneur, demander un passage depuis un poste ordinaire
  plutôt que de retester chaque soir ; et tester l'adresse du **fichier**, pas
  la racine du site, qui peut rendre 403 à côté d'un fichier public.
