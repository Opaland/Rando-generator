# Sentiers

**Mesurez votre progression sur les itinéraires de randonnée balisés français.**

Sentiers **enregistre votre sortie** — ou lit celles que vous avez déjà, en
fichiers GPX, FIT ou TCX, une par une ou en archive ZIP — puis les
compare aux tracés d'itinéraires (itinéraires internationaux, GR, GR de Pays,
PR) issus d'OpenStreetMap
et affiche votre complétion sur une carte et en statistiques : « j'ai
parcouru 34 % du GR 7, 61 % des sentiers du Pilat ».

- **Vos sorties restent chez vous** : aucune de vos sorties ne quitte votre
  appareil ; la forme d'un itinéraire que vous importez ou tracez, si — elle
  sert à chercher ses points d'intérêt et son dénivelé. Le calcul de
  complétion se fait dans le navigateur, de bout en bout. Aucun
  compte, aucun backend, aucune télémétrie. La persistance se fait en
  IndexedDB pour les sorties et les zones, en `localStorage` pour les huit
  réglages — dont l'écriture, elle, est synchrone (issue #203).
- **Ce qui sort quand même** : afficher une carte, c'est demander des images à
  quelqu'un. Overpass reçoit la zone cherchée quand le site n'en a pas
  d'extrait récent, la référence cherchée, un rayon autour d'un
  lieu (12 km, puis 25 km si rien n'y est trouvé), et la forme de
  l'itinéraire dont on ouvre la fiche (pour les points d'intérêt à
  proximité et, quand on les cherche ou qu'on emporte l'itinéraire, les
  commerces et services des villages) ; la Géoplateforme IGN les tuiles regardées, celles du corridor
  d'un itinéraire emporté, celle du départ d'un itinéraire dont on ouvre la
  fiche (pour savoir si le plan le couvre) et jusqu'à cent points de
  l'itinéraire dont on ouvre le profil ; l'API Adresse le nom de
  commune tapé ; et l'hébergeur la demande de la page. Le lien « Signaler un
  problème » d'une fiche ouvre Suricate, à qui Sentiers n'envoie rien. « À propos » le
  détaille dans l'application (issue #168).
- **La version**, affichée au bas du panneau : un clic dit en trois
  points ce qu'elle apporte. Quand une plus récente est publiée, un bandeau
  le dit, avec ses trois points, et propose de recharger ; l'application
  installée le vérifie à chaque reprise. Sur iPhone, où le navigateur ne
  propose rien, la marche à suivre pour l'installer est écrite à l'écran.
- **Claude, avec votre clé, si vous le voulez** (issue #673) : collez votre
  propre clé d'API Anthropic dans Réglages, section « Claude », et Claude écrit le bilan de votre
  saison dans « Historique », raconte une sortie depuis sa fiche, propose une
  sortie parmi les itinéraires de la zone (« une boucle de 10 km pas encore
  faite »), ou répond
  à une question sur vos sorties (« mon plus gros mois en 2026 ? »). Pour
  une question, partent la question elle-même et les seuls totaux que Claude
  demande à des fonctions calculées sur l'appareil, montrés avec la réponse. Pour
  un récit, ne partent que sa longueur, son dénivelé, son mois, les
  zones prédéfinies traversées et les itinéraires balisés publics qu'elle a
  fait avancer ; pour un bilan, que les totaux de l'année
  (sorties, kilomètres, dénivelé, mois, noms des zones prédéfinies
  traversées : départements, Parc du Pilat…), montrés
  avant l'envoi ; pour le guide de sortie, votre demande puis les itinéraires
  balisés publics qu'il cherche (nom, longueur, dénivelé, durée, forme, part
  déjà parcourue, déjà fait ou non), montrés avec la réponse ; jamais le parcours GPS d'une sortie, une position ni le nom d'un fichier. Le
  code calcule chaque nombre, Claude n'écrit que le texte, et un texte qui
  porterait un nombre absent de vos sorties n'est pas affiché. La clé reste
  en mémoire pour l'onglet, ou sur l'appareil si vous le demandez ; elle
  n'entre dans aucune sauvegarde. Pour protéger votre crédit, au plus
  10 demandes par heure et 30 par 24 heures, comptées dans votre navigateur
  (#724) : au-delà, rien ne part, et l'écran dit jusqu'à quand.
- **Données ouvertes uniquement** : itinéraires © les contributeurs
  OpenStreetMap (ODbL) via l'API Overpass ; boucles locales de la Métropole
  de Lyon © Métropole de Lyon (Licence Ouverte 2.0, jeu « Boucles communales
  de randonnée ») ; GR Nord (Nouvelle-Calédonie) © Province Nord (Licence
  Ouverte 2.0, jeu « GR Province Nord ») ; réseau balisé de l'Isère ©
  Département de l'Isère (Licence Ouverte 2.0, PDIPR) et boucles de l'Ain ©
  Département de l'Ain - 05/02/2026 (Licence Ouverte 2.0, PDIPR itinéraire) et réseau
  balisé du Rhône © Département du Rhône (Licence Ouverte 2.0, PDIPR) et
  itinéraires du Puy-de-Dôme © Département du Puy-de-Dôme, CD63-2026 - 22/06/2026
  (Licence Ouverte 1.0, PDIPR, publié par le CRAIG) et réseau balisé de la
  Haute-Savoie © Département de la Haute-Savoie - 18/03/2024 (Licence Ouverte 2.0, PDIPR
  2023) et réseau balisé de la Savoie © Département de la Savoie - 26/01/2022 (Licence
  Ouverte 1.0, PDIPR73) et réseau balisé de l'Allier © Département de
  l'Allier - 26/03/2020 (Licence Ouverte 2.0, PDIPR 2020, copie publiée par Madada) et
  réseau balisé de la Haute-Garonne © Département de la Haute-Garonne
  (Licence Ouverte 2.0, PDIPR) et réseau balisé du Gers © Département du
  Gers - 20/05/2026 (Licence Ouverte 2.0, PDIPR) et itinéraires du Loiret © Département
  du Loiret - 13/11/2024 (Licence Ouverte 2.0, PDIPR) et parcours des
  Alpes-de-Haute-Provence © Département des Alpes-de-Haute-Provence - 15/02/2021 (Licence
  Ouverte 2.0, PDIPR, sélection 2018) et sentiers inscrits du Doubs ©
  Département du Doubs - 14/06/2022 (ODbL, PDIPR) et chemins inscrits d'Eure-et-Loir ©
  Département d'Eure-et-Loir - 01/12/2026 (Licence Ouverte 2.0, PDIPR) et itinéraires
  inscrits des Hauts-de-Seine © Département des Hauts-de-Seine - 09/12/2019 (Licence
  Ouverte 1.0, PDIPR 2019) et réseau balisé du Gard © Département du Gard -
  31/12/2025 (Licence Ouverte 2.0, PDIPR : PR, GR de Pays, GR) et boucles inscrites de
  la Dordogne © Département de la Dordogne - 17/06/2022 (Licence Ouverte 2.0, PDIPR :
  boucles et liaisons) et itinéraires inscrits des Côtes-d'Armor ©
  Département des Côtes-d'Armor - 01/12/2026 (Licence Ouverte 2.0, PDIPR) et itinéraires
  inscrits du Finistère (Source : Conseil départemental du Finistère -
  02/02/2024, Licence Ouverte 2.0, PDIPR) et itinéraires inscrits de
  Loire-Atlantique © Département de Loire-Atlantique (Licence Ouverte 2.0,
  PDIPR) et boucles de randonnée de la Charente © Département de la
  Charente - 22/12/2026 (Licence Ouverte 2.0) et itinéraires de l’Hérault ©
  Département de l’Hérault (Hérault Data) - 02/12/2026 (Licence Ouverte 2.0)
  et chemins inscrits d’Indre-et-Loire © Département d’Indre-et-Loire -
  04/05/2026 (Licence Ouverte 2.0) et chemins inscrits du Maine-et-Loire ©
  Département de Maine-et-Loire - 08/06/2023 (Licence Ouverte 2.0) et
  itinéraires inscrits du Pas-de-Calais © Département du Pas-de-Calais (copie
  2021) - 18/10/2021 (Licence Ouverte 1.0) et chemins inscrits des Pyrénées-Atlantiques ©
  Département des Pyrénées-Atlantiques - 21/08/2020 (Licence Ouverte 2.0) et chemins inscrits du Loir-et-Cher © Conseil
  départemental du Loir-et-Cher - 10/02/2023 (Licence Ouverte 2.0) et circuits balisés
  de Saône-et-Loire © Département de Saône-et-Loire - 06/01/2026 (Licence Ouverte 2.0) et chemins inscrits
  de la Drôme © Département de la Drôme - 10/12/2026 (Licence Ouverte 2.0) et
  chemins inscrits du Calvados © Département du Calvados - 30/12/2026 (Licence
  Ouverte 2.0),
  dessinés en fond sans
  être comptés — le crédit de la carte nomme le Département de la zone
  chargée, et lui seul (#668) ; fond de carte Plan IGN v2 (licence
  ouverte Etalab 2.0) avec repli automatique sur les tuiles OSM.
- **Utilisable hors réseau** : service worker sans dépendance (ni Workbox ni
  greffon PWA), précache généré au build, tuiles déjà vues conservées.
- Site statique : déployable tel quel sur GitHub Pages, Netlify, etc.

> GR®, GR de Pays® et PR® sont des marques de la FFRandonnée. Cette
> application est indépendante et fondée sur les données OpenStreetMap.
> Elle n'utilise **aucune** donnée FFRandonnée ni la couche IGN « Sentiers de
> randonnée balisés ».

## Démarrage

```bash
npm ci
npm run dev        # serveur de développement Vite
```

Vérifications complètes (ce que fait la CI) :

```bash
npm run lint       # eslint strict (typed linting)
npm run listes     # deux listes qui disent la même règle, comparées
npm run textes     # le README annonce tous les filtres et boutons livrés
npm run chemins    # un commentaire qui nomme un fichier affirme qu'il existe
npm run typecheck  # tsc -b
npm run coverage   # vitest + couverture, un seuil par domaine (#495)
npm run ports      # aucun port de dépendance du magasin né mort
npm run build      # tsc -b && vite build
npm run e2e        # playwright (nécessite un Chromium, voir ci-dessous)
```

Pour Playwright : `npx playwright install chromium`, ou pointez un Chromium
existant via `PW_CHROMIUM_PATH=/chemin/vers/chrome`. La variable vaut pour
**toutes** les commandes qui lancent Chromium — `npm run e2e`,
`npm run monkey`, `npm run mesure`, `npm run reel`, `npm run chargement`,
`npm run panneau`, `npm run dense` et `npm run og-image` —, pas seulement la
première : `playwright.config.ts` la lit pour les sept premières, et
`og-image` la lit lui-même directement puisqu'il lance Chromium sans passer
par le CLI Playwright.

## Utilisation

1. **Charger une zone** : Rhône + Métropole de Lyon, Loire, PNR du Pilat, les
   trois, **n'importe quel département d'Auvergne-Rhône-Alpes**, le massif
   vosgien département par département (Meurthe-et-Moselle comprise, pour
   son plan départemental de randonnée ouvert), la **Haute-Garonne**, le
   **Gers**, le **Gard** et l’**Hérault** (en Occitanie), le **Loiret**,
   l'**Eure-et-Loir**, l’**Indre-et-Loire** et le **Loir-et-Cher** (en
   Centre-Val de Loire), les
   **Hauts-de-Seine** (en Île-de-France), les **Alpes-de-Haute-Provence** (en
   Provence-Alpes-Côte d'Azur), le **Doubs** et la **Saône-et-Loire** (en
   Bourgogne-Franche-Comté), la
   **Dordogne**, la **Charente** et les **Pyrénées-Atlantiques** (en
   Nouvelle-Aquitaine), les
   **Côtes-d'Armor** et le **Finistère** (en Bretagne), la
   **Loire-Atlantique** et le **Maine-et-Loire** (en Pays de la Loire), le
   **Pas-de-Calais** (en Hauts-de-France), le **Calvados** (en Normandie) — venus
   pour leur plan départemental de randonnée ouvert, ou pour ses circuits
   balisés en Saône-et-Loire —, la **Corse**, la
   **Guadeloupe**, la **Martinique**, la **Guyane**, **La Réunion**,
   **Mayotte**, ou la
   **Nouvelle-Calédonie**
   (GR® NC1 et itinéraires locaux depuis OSM, plus les cinq étapes du **GR
   Nord** © Province Nord ajoutées automatiquement ; sans profil
   altimétrique, le MNT de l'IGN ne la couvre pas — la fiche le dit). En
   **Isère**, le réseau balisé du Département (PDIPR) s'ajoute en fond, en
   gris : ses tronçons n'ont ni nom ni numéro, ils se voient mais ne se
   suivent pas et ne comptent pas dans le pourcentage de la zone — et ceux de
   Grenoble-Alpes Métropole manquent, l'export publié les plaçant au large
   de l'Afrique. Dans l'**Ain**, les 480 boucles que le Département publie
   comme diffusables s'y ajoutent de même : elles ont un nom, mais 81
   d'entre elles sont déjà dans OpenStreetMap, et les compter demande une
   règle de dédoublonnage qui n'est pas encore tranchée (#574). Dans le
   **Rhône**, le réseau balisé du Département (PDIPR, réseau touristique et
   réserve) s'ajoute de même, en tronçons sans nom. Dans le **Puy-de-Dôme**,
   les 442 itinéraires du Département s'y ajoutent comme les boucles de
   l'Ain, dessinés sans leur nom et hors du pourcentage de la zone (317 sont déjà couverts à
   ≥ 80 % par OpenStreetMap, mesuré le 10/11). En **Haute-Savoie**, le
   réseau balisé du Département s'ajoute de même, en tronçons dessinés sans
   le nom de leur itinéraire ; en **Savoie** aussi, en lignes sans nom, et
   dans l'**Allier**, d'après la copie de janvier 2020 publiée par Madada,
   et en **Haute-Garonne**, dans le **Gers** et dans le **Loiret**, en
   tronçons sans nom ; dans les **Alpes-de-Haute-Provence**, une sélection
   de 88 parcours du Département, sans leur nom ; dans le **Doubs**, les
   sentiers inscrits de quatre territoires et d'un réseau
   équestre, en ODbL — pas le département entier ; en **Eure-et-Loir**,
   les chemins ruraux inscrits au plan par les communes, qui peuvent porter
   des circuits mais ne sont pas un réseau balisé ; dans les
   **Hauts-de-Seine** et dans le **Gard**, en tronçons sans nom ; en
   **Dordogne**, les boucles et les liaisons que le Département inscrit au
   plan, sans leur nom ; dans les **Côtes-d'Armor**, les 572 itinéraires
   inscrits (pédestres, équestres, VTT, vélo, trail, « accessible à tous »),
   sans leur nom ; dans le **Finistère**, les itinéraires inscrits (GR, PR,
   anciennes voies ferrées, canal de Nantes à Brest), sans leur nom ; en
   **Loire-Atlantique**, les itinéraires inscrits (PR, GR de Pays et GR,
   pédestres, équestres et VTT), sans leur nom ; en **Charente**, les boucles
   que le Département publie, sans leur nom ; dans l’**Hérault**, les
   itinéraires pédestres, VTT, trail et cyclables que le Département publie,
   sans leur nom ; en **Indre-et-Loire**, les chemins inscrits au plan (pas un
   réseau balisé), et en **Maine-et-Loire**, les tronçons inscrits au plan, GR
   compris ; dans le **Pas-de-Calais**, en tronçons sans nom ; dans les
   **Pyrénées-Atlantiques** et dans le **Loir-et-Cher**, les chemins inscrits
   au plan ; en **Saône-et-Loire**, les 197 circuits « Balades vertes »,
   balisés en jaune, sans leur nom ; dans la **Drôme** et dans le
   **Calvados**, les chemins inscrits au plan (pas un réseau balisé), voies
   communales comprises. Partout
   où un tel réseau est dessiné, ce que vos sorties en ont parcouru se
   **compte à part** : une ligne « Réseau du Département » au tableau de bord
   (kilomètres parcourus, total, pourcentage), et un trait foncé sur la carte
   — même règle d'appariement que les itinéraires, une portion partagée par
   deux d'entre eux comptée une fois (#1056), hors du pourcentage de la
   zone (#909). Ou
   encore
   un numéro d'itinéraire (ex. « GR 20 »), avec quelques **grands itinéraires**
   proposés en un clic (GR 65 Saint-Jacques, GR 70 Stevenson, GR 5 Alpes…),
   cherchés sur la France entière puisqu'aucune zone ne les contient. Sont
   retenues les relations OSM `route=hiking`, `foot`, `walking` (les boucles
   locales type cartoguides sont souvent taguées `foot`) et `pilgrimage`
   (certains chemins de Saint-Jacques). OpenStreetMap range un long parcours
   en **relations de relations**, et un réseau de sentiers en tronçons sans
   nom, de poteau à poteau : l'application demande aussi ces relations mères,
   rend une étape faite de morceaux comme un seul itinéraire, et un réseau
   comme un seul objet — sans durée ni étapes, il n'a ni début ni fin (#912,
   #911). Dans la liste, les tronçons **chargés** d'un même GR sont réunis
   sous son nom, dans l'ordre de la marche, avec les kilomètres faits et ce
   qu'il en reste. Les départements sont chargés **un par
   un** : une requête couvrant toute la région dépasserait le délai d'Overpass
   et le quota de stockage du navigateur. Une zone de la liste s'ouvre
   depuis un **extrait servi par le site**, refait chaque semaine et daté à
   l'écran (#915) ; il est tiré d'OpenStreetMap, sous licence ODbL comme lui.
   Sans extrait récent, pour une recherche, ou avec « Actualiser les tracés »,
   l'application interroge Overpass. La requête Overpass peut
   prendre jusqu'à 3 min, le délai qu'on lui accorde ; le résultat est mis en cache 30 jours dans le
   navigateur (bouton « Actualiser les tracés » pour forcer). Pour les zones
   couvrant la Métropole de Lyon, les **55 boucles communales** du jeu open
   data métropolitain (réseau « Boucle », bleu-vert) s'ajoutent
   automatiquement aux itinéraires OSM — fichier embarqué avec le site
   (`public/data/`), aucun appel réseau supplémentaire. Même mécanisme pour
   la Nouvelle-Calédonie : les **cinq étapes du GR Nord** (jeu « GR Province
   Nord », data.gouv.nc) s'ajoutent au GR® NC1 déjà présent dans OSM.
2. **Enregistrer une sortie** : « Démarrer », marcher, « Terminer ». La
   sortie rejoint les autres — appariée, comptée,
   exportable. Elle se met en pause, s'abandonne sans rien laisser —
   après confirmation —, et
   **survit à un onglet tué** : rouverte, elle est retrouvée en pause, parce
   qu'entre la mort de l'onglet et le retour, personne ne sait ce qui s'est
   passé — ou rangée avec les autres si l'on en démarre une nouvelle
   aussitôt. Un signal GPS perdu un instant ne l'arrête pas : elle le dit et
   reprend le tracé à la position suivante ; seule la localisation refusée la
   met en pause. Si le stockage est plein, elle le dit pendant la marche. La
   position relevée **ne quitte jamais le navigateur**, y compris
   pendant l'enregistrement. **L'écran doit rester allumé** : sur certains
   téléphones, dont Android (mesuré sur un Pixel 7), un écran verrouillé
   suspend la localisation sans erreur ; l'écran de la sortie, « À propos »
   et `pourquoi.html` le disent. Sentiers demande au navigateur de ne pas
   l'éteindre pendant l'enregistrement, et l'écran de la sortie dit s'il l'a
   obtenu ; rien n'empêche de le verrouiller soi-même, et un iPhone d'avant
   iOS 18.4 peut l'accorder sans le tenir. La consommation de batterie n'est pas encore
   mesurée, donc pas encore annoncée : `docs/PROTOCOLE_BATTERIE.md` dit ce
   qu'il faut relever.
3. **Importer des sorties** — fichiers GPX, FIT, TCX, ou une archive ZIP qui en
   contient (multi-fichiers, drag & drop), compressés en `.gz` ou non.
   « Je viens de Strava » déplie, au même endroit, le chemin pour récupérer
   son archive. L'export de compte Garmin se dépose tel quel : les archives
   qu'il contient sont ouvertes aussi, et ses fichiers sans position (salle,
   sommeil) sont laissés de côté en une phrase. Dans un export Strava, les
   sorties reprennent le nom que vous leur aviez donné, quand son tableau
   d'activités est reconnu, et les activités d'un autre sport — vélo,
   natation, ski alpin… — ne sont pas importées : l'import dit combien, et un
   bouton les montre une à une pour reprendre celle qui était à pied.
   Un type que Sentiers ne reconnaît pas est gardé. Un fichier déposé
   hors de cet export et qui déclare un autre sport est mis de côté : c'est vous qui l'importez
   quand même ou l'écartez (#910). Les sorties sont listées
   avec nom, date, distance et D+, persistées localement ; un double import
   du même fichier est détecté et mis de côté : il vous est proposé, et
   c'est vous qui l'ajoutez ou l'écartez. Sur un lot de fichiers, l'import
   annonce celui qu'il est en train de lire. **Déplier une sortie** montre ce
   qu'elle a fait avancer : quels itinéraires balisés, et de
   combien (un simple croisement de sentier, sous 300 m, n'est pas compté).
   Chaque sortie — enregistrée ou importée — se **réexporte en GPX** à son
   tour (horodatage par point conservé quand il existe), pour la reprendre
   dans une montre ou une autre application sans jamais l'avoir laissée
   captive de Sentiers.
4. **Créer « Mes itinéraires »** : importez le GPX d'un parcours *à faire*
   (cartoguide, Visorando, tracé maison…) — il devient un itinéraire local
   avec sa propre progression, hors statistiques des réseaux OSM. Ou
   **tracez-le à la souris ou au doigt** (« Tracer sur la carte ») : chaque
   clic pose une étape accrochée au sentier le plus proche, et le tracé
   **suit les chemins affichés** entre les étapes (plus court chemin, calculé dans le
   navigateur). Au clavier aussi : « Tracer au clavier » mène à la carte, les
   flèches la déplacent, `+` et `−` zooment, et Entrée pose une étape sous le
   viseur.
5. **Voir ses sorties** : la section « Historique » totalise le nombre de
   sorties, les kilomètres et le D+, et trace un histogramme des distances
   par mois (12 derniers mois). Les mois sans sortie sont conservés à zéro —
   une interruption est une information. Les sorties sans date sont comptées
   dans les totaux et signalées comme absentes du graphique. À partir de
   trente sorties, la liste de « Mes sorties » se range par année et se **cherche** : par nom
   de fichier, par date, par la zone chargée à l'import, et par les zones
   prédéfinies où passe la sortie — « Pilat » retrouve
   `activity_18274639.gpx`. Ces contours, simplifiés à ~100 m, sont
   embarqués avec l'application : aucune position ne part pour ça.
6. **Lire sa progression** : carte colorée (gris = non parcouru, couleur du
   balisage = parcouru — une légende compacte rappelle le code couleur par
   réseau), tableau de bord (distance de toutes vos sorties
   en premier, puis % global de la zone, km faits/restants, répartition
   par réseau, top 5), liste triable/filtrable.

   **Les grands itinéraires sont repliés par défaut** — les GR et les
   itinéraires internationaux — sur la carte comme dans la liste. Un tel
   itinéraire traverse la zone de part en part : mesuré sur des fiches
   réelles, une boucle communale fait 8,6 km quand la Via Lugdunum en fait
   153, et le tracé long **barre l'écran** au lieu de l'informer. Sauf
   quand la zone n'en compte qu'un ou deux : rien n'y est désencombré, et
   le cacher la privait de son itinéraire principal — le GR NC1, seul GR de
   Nouvelle-Calédonie (#594). Une
   ligne au-dessus de la liste dit combien sont ainsi **masqués** et les
   rend d'un clic — un itinéraire absent sans que rien ne le signale serait
   un mensonge par omission. Sur une fiche, la liste des points
   d'intérêt se replie au-delà d'une douzaine, pour la même raison : sur un
   grand itinéraire, trois cents entrées enterrent l'avertissement qui les
   suit — celui qui rappelle qu'un refuge non gardé n'est ni garanti ouvert
   ni entretenu.

   **Le balisage vient de ce qui est peint sur l'arbre**, quand
   OpenStreetMap le porte : Sentiers lit le tag `osmc:symbol`, qui décrit la
   marque réelle, plutôt que de la déduire d'une ref commençant par « GR ».
   Mais **ce tag est très inégal** : mesuré le 30/08 sur 124 relations dans
   quatorze fenêtres choisies pour contraster les massifs (#290,
   `npm run mesures-osm`, mesure 10), 73 % le portent et 70 % sont lisibles
   — 18 sur 18 au Ballon d'Alsace, 0 sur 8 dans le Luberon. Un
   échantillon, pas un inventaire : la proportion ne se cite pas comme « la
   part en France ». Faute de symbole lisible, la fiche **n'affiche pas de
   ligne « Balisé »** plutôt que d'annoncer une marque approximative. Le
   tracé d'un itinéraire, sur la carte, est toujours peint à la couleur de
   son **réseau** : un seul régime de couleurs pour les tracés, puisque la
   donnée ne permet pas un rendu uniforme (#290). La balise réelle se lit, **dessinée**, dans chaque ligne de la
   liste quand on sait la dessiner, et dans la fiche avec ses mots.

   Quand un réseau est masqué, la carte le dit — « 3 GR masqués — afficher » —
   et le rend d'un toucher. La fiche d'un itinéraire dit le plus long morceau
   parcouru d'un seul tenant et le nombre de trous qui restent. Elle donne
   aussi la **largeur** du chemin au plus étroit quand OpenStreetMap la
   connaît, et le dit quand elle est inconnue (#1115).

   Le tableau de bord se lit sur une **période** : cette année, l'année
   passée ou deux dates. Il recompte alors avec les seules sorties de la
   période ; la carte et la liste, elles, montrent toujours toutes vos
   sorties (#803).

   Sélectionner un itinéraire dans la liste **zoome dessus** sur la carte.
   Un itinéraire parcouru à
   **95 % ou plus est « bouclé »** — par défaut : le seuil se règle à 90, 95
   ou 100 %. Le compte des bouclés et le palmarès ne retiennent que les
   itinéraires qui ont un nom ou un numéro (#911). Exiger 100 % punirait le randonneur pour
   des tronçons impraticables ou une géométrie OSM imparfaite ; le seuil est
   toujours annoncé, jamais présenté comme du 100 %. Les autres affichent ce
   qu'il reste avant le prochain jalon (25, 50, 75, 90, 100 %).

7. **Trouver une sortie** : une section dépliée de « Progression », juste
   au-dessus de la liste. Elle propose d'abord la prochaine sortie (point 8),
   puis filtre par
   longueur, durée, dénivelé, forme (boucle ou aller simple, déduite de la
   géométrie du tracé), **sol**, **eau sur le chemin** et proximité de votre
   position. Longueur, durée, dénivelé, forme et proximité ne s'appliquent
   pas à une donnée absente : un dénivelé inconnu n'est pas un dénivelé nul,
   et l'écarter ferait disparaître en silence la plupart des tracés OSM.

   **Deux d'entre eux méritent leur libellé exact.** Le filtre de sol dit
   « entièrement dur ou stabilisé » et non « accessible » : le second
   promettrait un jugement qu'on n'est pas en mesure de porter. Et, avec
   l'eau, il **écarte ce qu'on ignore** plutôt que de le laisser passer —
   partir en fauteuil tout-terrain sur un sentier dont personne n'a renseigné
   le sol coûte une journée, là où les autres filtres ne coûtent qu'une
   surprise. L'eau, elle, se choisit en **détour** (250 m, 500 m ou 1 km)
   et jamais en « avec / sans » : un itinéraire écarté est un itinéraire où
   l'on n'a pas trouvé d'eau dans ce rayon, pas un itinéraire sans eau — un
   point absent d'OpenStreetMap veut dire que personne ne l'a saisi.

   **Dites-le en une phrase.** « Une boucle facile de moins de 12 km, pas
   plus de 400 m de dénivelé, à 30 km de chez moi » remplit les listes
   ci-dessus. Aucun modèle, aucun téléchargement, aucun appel réseau — des
   règles de lecture, dans `src/core/intention.ts`. Et **ce qui n'a pas été
   compris est écrit à l'écran** plutôt qu'avalé : « je n'ai pas su quoi
   faire de : chèvres ».

8. **Prochaine sortie**, en tête de « Trouver une sortie » : l'application
   propose le plus long tronçon non
   parcouru d'un seul tenant, pondéré par la distance pour s'y rendre — un
   tronçon de 12 km à 200 km de chez soi n'est pas une proposition.
9. **Fiche détail** : cliquer un tracé sur la carte ouvre un panneau avec son
   **profil altimétrique** (service altimétrique IGN, Etalab 2.0 — D+/D−/
   min/max) — **survolez-le pour voir où l'on est** sur la carte, à la souris
   comme au clavier —, les **étapes** pour les itinéraires de plus de 30 km
   (découpage régulier calculé par l'application, ce ne sont pas les étapes
   d'un topo-guide), les **points d'intérêt** à proximité (via Overpass),
   **« Au village »** — à la demande, village par village, le ravitaillement,
   où dormir, où manger, la mairie et le dépannage à moins d'un kilomètre du
   tracé, avec l'horaire annoncé, le téléphone et la date du relevé, jamais
   « ouvert maintenant » ; chaque étape dit alors où elle ravitaille —, et
   **« Incliner la carte »** — une caméra inclinée sur le tracé, pas un
   relief calculé depuis un modèle numérique de terrain. L'altimétrie et les
   POI sont des bonus : indisponibles, la fiche reste utilisable.
10. **Se localiser** : le bouton « Ma position » affiche l'appareil sur la
    carte et recentre dessus au premier relevé. La position est lue par le
    navigateur et **reste dans l'onglet** — ni enregistrée, ni transmise. La
    précision annoncée est affichée, et signalée quand elle est trop mauvaise
    pour situer quelqu'un sur un sentier. Quand le signal manque, elle dit
    qu'elle cherche encore et que le point est votre dernière position connue.
11. **Régler le comptage**, dans Réglages : la précision de suivi GPS (tolérance de matching, 25–100 m)
    selon la précision de votre appareil ; tout est recalculé.
12. **Emporter ou montrer** : chaque itinéraire s'exporte en **GPX** (avec son
    attribution), et le tableau de bord enregistre un **bilan en image** —
    pourcentage global, itinéraires les plus avancés, période couverte. L'image
    est dessinée sur l'appareil et ne contient aucune coordonnée : des totaux
    et des noms d'itinéraires publics, rien d'autre.

    D'abord, une randonnée s'**emporte** : c'est le premier bouton de sa
    fiche. Il garde sur l'appareil le fond de carte, le relief, les points
    d'intérêt et les commerces des villages le long du tracé, pour le jour où il n'y aura pas de réseau.

    Une fiche permet aussi de **suivre l'itinéraire comme objectif**.
    Pour chacun, choisissez une distance à marcher, en aller-retour ou en
    traversée : Sentiers désigne la portion balisée où il vous reste le plus
    à gagner, et le pourcentage qu'elle rapportera. Il ne trace rien.
    Un objectif dit ce qu'il reste, et le donne à **emporter** : un GPX des
    portions non parcourues, un tracé par portion, à charger dans une
    montre. Elles suivent le tracé du chemin, et deux portions qui se
    touchent n'en font qu'une.

    Une fiche s'**imprime** aussi, par son bouton : sur le papier, la fiche
    seule — sans la carte, sans les panneaux, sans les commandes, et sur fond
    blanc plutôt que sur le beige de l'écran. Comme l'export GPX, l'image du
    bilan et la sauvegarde, c'est un chemin hors de l'appareil qui passe par
    vous et non par un serveur : sans compte ni serveur, il n'y a pas de
    « partager par mail ».

    Balisage effacé ou danger sur le terrain ? La fiche d'un itinéraire
    balisé **signale** le problème à **Suricate**, l'outil national français qui le
    transmet au gestionnaire : un lien ouvre leur formulaire, rien n'est
    envoyé depuis Sentiers (#800). Avec « Ma position », la fiche donne vos
    coordonnées à copier dans leur formulaire.

### Déclarer un parcours, sans enregistrement GPS

La majorité des randonneurs n'enregistrent rien. Depuis la fiche d'un
itinéraire, « Je l'ai déjà fait » le coche à la main, avec une date
approximative si on s'en souvient — « je ne sais plus quand » est une réponse
complète, pas une donnée manquante (issue #158).

**Ce qui est coché ne se confond jamais avec ce qui est mesuré.** Le grand
pourcentage reste celui des sorties mesurées ; le déclaratif s'affiche à part, en
toutes lettres. Ce n'est pas une discipline mais une propriété de structure :
le déclaratif n'entre pas dans le calcul de correspondance, donc les tronçons
restants, les suggestions de prochaine sortie et les séries continues
l'ignorent — ils n'y ont pas accès.

Sur la carte, un itinéraire coché est **discontinu** là où un itinéraire
mesuré est plein, dans la couleur de son réseau : c'est le figuré qui
distingue, pas une couleur de plus. Dans la liste, sa ligne le dit, et un GR
en tronçons annonce ses kilomètres déclarés à côté des mesurés ; ce qui lui
reste ne les compte plus (#994). Dans « Mes sorties », les déclarations ont
leur propre section, sous la liste des sorties — pas des lignes mêlées à
celles-ci. Les déclarations et les
**objectifs** partent dans la sauvegarde exportable, et une sauvegarde
antérieure se relit sans erreur. Restaurer ajoute sans remplacer, et ne reprend **jamais** les
réglages : ceux de l'appareil restent en place, et l'écran le dit (#559).

### L'attribution suit la donnée

Un itinéraire porte **sa** provenance, et non celle que son réseau laisserait
supposer. Un GeoJSON qui déclare son producteur et sa licence — un PDIPR
départemental, par exemple — les garde jusque dans le GPX exporté, comme le
font déjà les tracés OpenStreetMap et les boucles de la Métropole.

Quand un fichier importé **ne déclare rien**, l'application le dit au lieu de
deviner : son export ne portera aucune attribution, et la plupart des licences
ouvertes en exigent une. Une attribution fausse serait pire qu'absente
(issue #87).

### Un tronçon marqué fermé se voit

Quand OpenStreetMap marque un chemin fermé à pied — en travaux, interdit aux
piétons ou d'accès interdit —, la carte le **barre**, la fiche le dit en
donnant le motif, la longueur et la date, et « Prochaine sortie » comme les
objectifs préviennent sur la ligne concernée, sans changer leur classement
(#804). Le pourcentage ne bouge pas. Un tracé dessiné sur la carte et le GPX
de « ce qu'il reste » préviennent aussi quand ils y passent, sans le
contourner ; le fichier l'écrit dans sa description (#1121). Enregistré, ce
tracé continue de prévenir, sur sa fiche et dans ses GPX, d'après la zone
ouverte : une fermeture levée cesse d'être dite, et hors de sa zone la fiche
avoue ne pas savoir (#1128).

**L'absence d'avertissement ne veut pas dire que le passage est libre**, et
la fiche l'écrit : beaucoup de fermetures ne sont jamais saisies. La date est
celle de la dernière modification du chemin, ou de sa dernière vérification,
jamais celle de la fermeture. Les étiquettes lues, et celles qu'on écarte,
viennent d'une mesure : `docs/MESURE_FERMETURES_29_12.md`.

### Rendre à OpenStreetMap

Une relation trouée est signalée — nombre de morceaux, kilomètres
d'interruption — et sa fiche porte maintenant un lien **vers la relation sur
openstreetmap.org, cadré sur la plus grande interruption**. Qui connaît le
terrain peut aller le corriger là où ça manque, plutôt qu'au début d'un GR de
400 km (issue #160).

Vers la page, jamais vers l'éditeur : ouvrir iD directement mettrait quelqu'un
en position de modifier une donnée partagée avant d'avoir vu ce qu'elle
contient. Le lien n'apparaît que pour ce qui vient réellement d'OSM — ni les
boucles de la Métropole, ni les itinéraires dessinés à la main.

### Un mot à côté des chiffres

« 420 m D+ » ne dit pas « facile » à qui débute. Chaque itinéraire porte donc
une appréciation — **facile, moyen, soutenu** — posée à côté des chiffres et
non à leur place, et dérivée de la durée déjà estimée (4 km/h à plat, 300 m
de montée à l'heure).

**Ce n'est pas une cotation.** Nous n'avons ni le droit ni la donnée d'une
cotation FFRandonnée, qui tient compte de la technicité du terrain — que nous
ignorons. La fiche dit toujours sur quoi l'appréciation repose, et le dit
autrement quand le dénivelé n'est pas publié : l'estimation ne porte alors que
sur la distance, et un sentier court et raide paraîtrait facile (issue #156).

### Une étape se décide au refuge

Le découpage d'un long itinéraire cale ses coupures sur les **couchages**
connus — refuges gardés et non gardés — plutôt que sur le kilomètre. Une
étape en montagne se décide au refuge : couper tous les 22 km et faire dormir
à 4 km de l'un d'eux est joli sur le papier et inutilisable sur le terrain.

La coupure ne se déplace que de la **moitié d'une longueur d'étape** au plus.
Ce n'est pas un réglage : c'est le plus grand déplacement qui garde les
coupures dans l'ordre. Les abris météo (`shelter`) sont exclus — on n'y dort
pas, et y envoyer quelqu'un se paierait en montagne.

Quand aucun refuge n'est connu près des coupures, la fiche **le dit** au lieu
de couper au kilomètre en silence (issue #161).

### Emporter son découpage

Un long itinéraire est découpé en étapes calculées ; ce découpage s'exporte
maintenant en GPX, avec un repère à chaque coupure — « Départ », « Fin
d'étape 3 — 62,1 km », « Arrivée ». Un seul fichier, à waypoints, plutôt
qu'un par étape : une montre en avale un, le tracé reste entier, et les
coupures se lisent dessus (issue #161).

### Une grosse bibliothèque

**800 activités s'importent en 2 min 36 s** (155,8 s), mesuré le 18/10 sur
un banc synthétique d'activités de 2 h 30 à un point par seconde
(`docs/MESURE_BIBLIOTHEQUE_08_10.md`, `npm run mesure`). Le 08/10, elles
n'avaient pas fini en 25 minutes. La cause a été trouvée le 18/10 :
`windowedSpeedMps` (`core/matching.ts`) balayait sans borne quand
l'horodatage de deux activités concaténées se chevauchait (#539) ; elle est
gardée depuis par `tests/unit/matching.perf.test.ts`. De 200 à 800
activités, l'import coûte 4,5 fois plus pour quatre fois plus d'activités :
proche du linéaire, sur deux points seulement.

Ce qui reste ouvert : le banc est synthétique. Aucun export réel n'a été
mesuré, et une vraie bibliothèque pourrait présenter un horodatage non
monotone pour une autre raison (pause GPS, changement d'heure).

### Deux onglets, une seule base

IndexedDB refuse de migrer tant qu'une page reste ouverte sur la version
précédente. Sentiers ferme alors la connexion de l'ancienne page pour laisser
passer la migration ; si c'est impossible, il le dit et propose de fermer les
autres onglets — au lieu d'attendre sans fin, ce qu'il faisait avant, sans
message et sans rien conserver de ce qu'on y importait.

### Le domaine où la géométrie est juste

Les distances sont calculées par une projection équirectangulaire, qui ne
sait pas franchir le méridien 180° : mesuré, un segment de 212 m à cheval sur
cette ligne est calculé **38 280 833 m**, et le pourcentage de complétion avec
(issue #170).

Plutôt que d'afficher un chiffre faux sans le dire, Sentiers **refuse** un
tracé qui franchit ±180°, en expliquant pourquoi. La borne n'est pas « la
France » — ce serait une frontière politique posée sur un défaut
mathématique, et elle écarterait La Réunion, les Antilles ou la Guyane, où ce
calcul est parfaitement sain. Ce qui est refusé, c'est ce qu'on ne sait pas
mesurer.

Les chemins par lesquels un **fichier** fait entrer des coordonnées portent
cette garde (`core/domaine.ts`) : les lecteurs GPX, TCX et FIT et le GeoJSON
déposé dans « Mes itinéraires » appellent `verifierDomaine`, la restauration
de sauvegarde — sorties comme itinéraires persos — `traverseAntimeridien`. Le
GeoJSON et les itinéraires d'une sauvegarde l'avaient oubliée jusqu'au 20/10
(#559). **Deux chemins n'y passent pas**, et cette phrase les disait gardés
(#604) : l'**enregistrement** d'une sortie, qui ne vérifie que la validité
de chaque point (`estDansLeMonde`), et le **tracé à la main**.

Le hachage spatial du matching, lui, a été corrigé plutôt que borné : il
découpe l'espace en carrés **de degrés**, et une cellule qui fait 118 m de
large à 45° n'en fait plus que 17 à 84°. Le balayage se dérive maintenant de
la tolérance demandée, au lieu d'être figé à neuf cellules. Aux latitudes
françaises il vaut exactement ce qu'il valait — la correction ne s'y paie
rien.

### Hors connexion

L'application s'installe et se relance **sans réseau** une fois visitée
(service worker, `public/sw.js`). Fonctionnent hors connexion :

- l'application elle-même et son interface, installées après la carte et la
  première zone pour ne pas leur prendre le débit — une mise à jour qui n'arrive pas
  entière est refusée, et la version d'avant reste ; un réseau présent mais
  muet n'est attendu que quatre secondes, y compris pour le profil d'une
  randonnée emportée ;
- les **tracés des itinéraires et vos sorties** déjà chargés (IndexedDB, indépendamment du
  service worker) ;
- les **fonds de carte déjà consultés** — les autres tuiles resteront grises ;
- ce qu'on a **emporté exprès** : la fiche d'un itinéraire porte un bouton
  « Emporter cette randonnée » qui met de côté le fond de carte d'un corridor
  de 500 m autour du tracé (zooms 12 à 16) et son profil altimétrique. Le
  nombre de tuiles est annoncé avant et il est exact ; le poids annoncé à
  côté est une **estimation**, tirée du poids moyen d'une tuile mesuré par
  zoom (`docs/MESURE_TUILES.md`) et volontairement majorante. Les octets
  réellement reçus sont comptés pendant et après. Fermer la fiche arrête le
  téléchargement.

  Ce qui est emporté **n'est pas rogné** : le cache de navigation, lui, est
  borné à 600 tuiles et taillé du plus ancien, et y ranger un
  téléchargement revenait à le laisser disparaître en silence. La
  contrepartie est qu'il grossit à chaque randonnée emportée — l'écran
  « Réglages » affiche la place occupée, et vider les données du site la
  rend.

  Les **points d'intérêt** suivent, par un autre chemin : Overpass répond en
  `POST`, que le Cache API ne sait pas ranger, donc ils sont écrits dans
  IndexedDB. Hors connexion la fiche les affiche en disant de quand ils
  datent — une tuile périmée reste juste, un point d'eau peut avoir été
  supprimé ou tari. Les **commerces et services des villages** sont gardés de
  la même façon, avec leur date, par « Emporter » ou par une recherche dans
  « Au village ».

Ne fonctionnent **pas** hors connexion, et ne sont pas présentés comme tels :
charger une nouvelle zone (Overpass), et le relief ou les points d'intérêt
d'un itinéraire **qu'on n'a pas emporté** — la fiche dit alors que ces points
sont indisponibles, elle ne conclut pas qu'il n'y en a pas. Rien n'est gardé pour avoir été
regardé : un relief ou des POI périmés ne valent pas mieux qu'un message
clair. Ce qui est gardé l'a été sur demande. Un bandeau l'explique dès que la
connexion tombe.

Une PWA ouverte depuis son icône ne revisite jamais le site : rien n'y
déclenchait de vérification de mise à jour, et une correction pouvait rester
invisible des semaines (signalé en usage réel le 29/09). Un bandeau
« Nouvelle version disponible » apparaît maintenant dès qu'une version plus
récente a pris la main en arrière-plan, avec un bouton « Recharger » —
jamais automatique, puisque la même page peut porter un enregistrement en
cours. Rien n'est perdu en rechargeant quand même : une sortie non terminée
se retrouve en pause, comme après un onglet tué.

Sur téléphone, la carte occupe tout le cadre et le panneau de contrôle devient
une feuille à trois positions, qu'on fait passer de l'une à l'autre en
touchant sa poignée — on ne la fait pas glisser : repliée sur cette seule
poignée — qui
affiche le pourcentage global —, à mi-hauteur, ou presque plein écran. À la
toute première visite, le guide de premier lancement est affiché et la
feuille reste repliée sous lui ; une fois le guide fermé, elle s'ouvre à
mi-hauteur, quand il n'y a rien à voir sur la carte et tout à faire dans le
panneau. « À propos » le rouvre à tout moment. Elle reste basse au retour, quand la zone vient du cache
(`positionInitiale`, `core/maquetteOnglets.ts`). Dans une fenêtre basse, comme
celle d'un navigateur zoomé à 300 %, il n'y a pas de mi-hauteur : la feuille
s'ouvre en grand et l'en-tête défile (`positionPeinte`).

Le panneau se range en **quatre onglets** — Carte, Sorties, Progression,
Réglages. Sur téléphone, la barre reste en bas de l'écran et chaque onglet
montre ses seules sections ; sur grand écran, où le panneau a la place de
tout montrer, elle est en tête du panneau, se replie avec lui, et l'onglet
amène à sa première section, ou à « Affichage » pour Réglages. Chaque section
reste un accordéon repliable. Sur téléphone, Progression sans zone le dit, et son
bouton « Choisir une zone » mène à l'onglet Carte (#764).

Toute suppression (sortie, itinéraire perso) demande une confirmation en deux
temps — pas de boîte de dialogue native, un simple second clic sur
« Confirmer ? ».

## Architecture

```
src/
├─ core/        # PUR — zéro dépendance DOM/React, entièrement testé
│  ├─ geo.ts       # distance équirectangulaire, hachage spatial, interpolation
│  ├─ sampling.ts  # échantillonnage des ways tous les 100 m (report du reliquat)
│  ├─ matching.ts  # index spatial, complétion par itinéraire/réseau/global
│  ├─ overpass.ts  # requêtes zones/ref (hiking + foot/walking), parsing, miroirs
│  ├─ gpx.ts       # parsing GPX (trkpt et rtept, DOMParser injecté)
│  ├─ network.ts   # classement international/GR/GRP/PR depuis les tags OSM
│  ├─ elevation.ts # profil altimétrique (service IGN), D+/D-, comblement de trous
│  ├─ poi.ts       # POI le long d'un tracé (Overpass, bbox découpées)
│  ├─ boucles.ts   # boucles communales open data (Métropole de Lyon, LO 2.0)
│  ├─ grNord.ts    # GR Nord open data (Province Nord, Nouvelle-Calédonie, LO 2.0)
│  ├─ pdipr.ts     # réseau de fond PDIPR (Isère, Ain, Rhône, Puy-de-Dôme, Haute-Savoie, Savoie, Allier, Haute-Garonne, Gers, Loiret, Alpes-de-Haute-Provence, Eure-et-Loir, Hauts-de-Seine, Gard, Dordogne, Côtes-d'Armor, Finistère, Loire-Atlantique, Charente, Hérault, Indre-et-Loire, Maine-et-Loire, Pas-de-Calais, Pyrénées-Atlantiques, Loir-et-Cher, Saône-et-Loire, Drôme, Calvados en LO ; Doubs en ODbL) : montrés, et comptés à part (`reseauParcouru.ts`)
│  ├─ routing.ts   # graphe des sentiers, accroche d'un clic, Dijkstra
│  ├─ history.ts   # sorties par mois, totaux, cumuls
│  ├─ discovery.ts # durées et dénivelés publiés, forme du tracé, filtres
│  ├─ stages.ts    # découpage d'un long itinéraire en étapes régulières
│  ├─ nextOuting.ts # « prochaine sortie » : plus long tronçon restant, pondéré
│  ├─ milestones.ts # jalons 25/50/75/90/100 % et seuil « bouclé » (95 %)
│  ├─ palmares.ts   # les plus avancés et le compte des bouclés, nommés seulement
│  ├─ seulTenant.ts # plus long morceau d'un seul tenant, et les trous
│  ├─ outing.ts    # ce qu'une sortie a fait avancer, ce jour-là
│  ├─ summary.ts   # bilan partageable (totaux, itinéraires les plus avancés)
│  ├─ connectivity.ts # état de connexion : navigateur + constat du worker
│  ├─ animation.ts # interpolations d'animation (compteur qui suit la barre)
│  ├─ gpxExport.ts # écriture GPX 1.1 + attribution de licence
│  ├─ geolocation.ts # messages et seuils de la position GPS
│  └─ mapdata.ts   # GeoJSON des couches carte (base / parcouru / traces)
├─ store/       # Zustand + client du worker de matching
├─ db/          # IndexedDB (idb), versionnée, TTL 30 jours
│               # + reglages.ts : les huit réglages, en écriture synchrone
├─ workers/     # matching.worker.ts (repli synchrone si Worker indisponible)
└─ components/  # MapView (MapLibre) + map/ (style, sources, caméra),
                # ZonePicker, TrackManager, Dashboard, NextOuting, History,
                # ItineraryList, ItineraryCard, ItineraryDetail, Settings, About
tests/
├─ unit/        # Vitest — miroir de src/core + db
├─ fixtures/    # GPX synthétiques + réponse Overpass enregistrée (JSON)
└─ e2e/         # Playwright, réseau externe intégralement mocké
```

### Le matching en bref

1. Chaque way OSM est échantillonné tous les **100 m** (interpolation
   linéaire, report du reliquat entre segments — pas de dérive).
2. La trace GPX est indexée sous forme de **segments** (pas de points) dans
   des cellules de **0,0015°** (~160 m) ; chaque échantillon ne teste que les
   9 cellules voisines. Un saut de plus d'**1 km** entre deux relevés est
   traité comme une coupure, pas comme une marche.
3. Un échantillon est candidat si la trace passe à moins de la **tolérance**
   (50 m par défaut, réglable 25–100 m) — distance mesurée **au segment**,
   pour ne pas pénaliser un appareil qui n'enregistre qu'un point toutes les
   quelques minutes.
4. Un passage n'est crédité que s'il couvre **au moins 3 échantillons
   consécutifs** (~300 m) : couper un sentier perpendiculairement ne le
   parcourt pas.
5. Un passage n'est crédité que si **au moins un quart** de ses échantillons
   sont à moins de **40 % de la tolérance** : une trace qui reste à écart
   constant sans jamais serrer le sentier décrit une route parallèle, pas une
   marche dessus.
6. Distances par approximation équirectangulaire (R = 6 371 000 m),
   suffisante à ces échelles.
7. Un way partagé entre plusieurs itinéraires compte dans chacun, mais une
   seule fois dans les totaux globaux.
8. Performance mesurée : 50 000 échantillons × 100 000 points GPX en
   ~0,3 s (cible < 2 s) ; le calcul tourne dans un Web Worker.

Les règles 4 et 5 corrigent des faux positifs mesurés : une trace parallèle
à 30 m créditait auparavant **100 %** d'un sentier jamais foulé. Les
scénarios adverses sont dans `tests/unit/matchingQuality.test.ts`, avec les
valeurs d'avant en commentaire. Depuis #150, un second contrôle coupe aussi
sur la vitesse : au-delà de **28,5 km/h** lissés sur une fenêtre d'une
minute (seuil emprunté au record du monde du 800 m, pas inventé — CLAUDE.md
§2), un segment est traité comme une coupure, ce qui écarte un trajet en
voiture le long d'un sentier. Limite connue : un bruit de position de
quelques dizaines de mètres peut encore créditer un sentier à tort —
corriger ça demande de filtrer sur la précision GPS (`hdop`), pas encore
fait faute d'un corpus réel pour poser un seuil sans l'inventer.

### Décisions notables

- **Pas de turf.js** : la spec l'autorise « uniquement pour ce qu'on ne
  recode pas » ; tout le cœur géométrique étant recodé (et testé), la
  dépendance est inutile à ce stade.
- **Routage recodé plutôt qu'une brique externe** : `route_snapper` (WASM,
  Apache 2.0) impose de pré-générer un graphe binaire par zone au build, et
  `geojson-path-finder` tire turf.js — deux dépendances lourdes pour un
  Dijkstra sur un graphe qu'on a déjà en mémoire. `core/routing.ts` construit
  le graphe directement depuis les ways affichés (OSM **et** boucles open
  data) : le tracé colle donc exactement au réseau que l'utilisateur voit,
  ce qu'un service de routage tiers (API IGN Géoplateforme, graphe BD TOPO®)
  ne garantit pas. Les sommets sont quantifiés à ~1 m pour que deux ways
  partageant une jonction se raccordent malgré les arrondis d'export.
- **Pas de police distante** : l'app promet que rien ne sort du navigateur ;
  charger des webfonts contredirait cette promesse. Piles système soignées à
  la place.
- **Coloration « parcouru »** à la résolution de l'échantillonnage (100 m),
  au-dessus du tracé précis en gris : lisible et sans calcul de projection
  coûteux.
- **Extraits de zone** (`src/core/extraitDeZone.ts`,
  `scripts/extraits-de-zone.mjs`) : écrits par le flux hebdomadaire
  « Extraits de zone » sur la branche `donnees-zones`, joints au site par le
  déploiement. Sans perte : arrondir les coordonnées aurait divisé le poids
  par deux, et changé la complétion.
- **Cache Overpass** : en cas d'échec des deux miroirs, on retombe sur le
  cache même périmé, avec un message honnête.
- **« Incliner la carte »** : une inclinaison de caméra MapLibre
  (pitch/bearing) sur le tracé, pas un relief calculé depuis un modèle
  numérique de terrain — plus simple, et zéro dépendance de tuiles
  supplémentaire.

  Le bouton s'est d'abord appelé « Vue 3D », et cette section affirmait que
  l'intitulé était honnête parce qu'il disait « vue » plutôt que « relief
  3D ». La première personne à l'utiliser a lu « 3D », attendu de la 3D, et
  dit que ce n'en était pas. Le compromis ne tenait pas : c'est l'usage qui
  tranche ce qu'un mot promet, pas la note qui l'accompagne. Le vrai relief
  est instruit à part.

- **Altimétrie et POI en meilleur effort** : ces deux appels réseau (service
  IGN, Overpass) ne bloquent jamais l'affichage de la fiche détail ; en cas
  d'échec, message clair et le reste (progression, carte) reste utilisable.
- **Où dormir : quatre catégories, pas une** — le wiki OSM distingue le refuge
  gardé (`tourism=alpine_hut`, personnel et réservation), le gîte d'étape
  (`tourism=hostel`, dortoirs et chambres partagées, sur réservation), le
  couchage autonome (`wilderness_hut`,
  `shelter_type=basic_hut|lean_to|rock_shelter`, gratuit et sans gardien) et
  l'abri météo (`weather_shelter`, explicitement _pas_ prévu pour la nuit).
  Les mélanger enverrait quelqu'un dormir dans un abri de crête ; ils sont
  donc séparés, et un avertissement rappelle que la donnée OSM peut être
  périmée. Les abris sans `shelter_type` exploitable (abribus…) sont écartés
  dès la requête.

  Le gîte d'étape est arrivé le dernier, et par l'usage : le découpage en
  étapes ne connaissait que le vocabulaire de la montagne, si bien qu'un
  chemin de plaine comme celui de Saint-Jacques n'avait **aucun** couchage
  connu sur quatre cents kilomètres. Écartés faute de pouvoir les cadrer :
  `guest_house` et `chalet`, qui hébergent aussi des pèlerins mais
  noieraient tout tracé passant par un bourg. Ce partage n'est pas mesuré —
  il faudrait compter ce que chaque tag rapporte le long du GR 65.

- **POI : `nwr` et boîtes découpées** — en montagne un refuge est souvent
  cartographié comme le polygone du bâtiment : n'interroger que les nœuds les
  rendait invisibles. On interroge donc nœuds, ways et relations avec
  `out center`. Et comme une boîte englobante autour d'un GR de 750 km
  couvrirait un quart de la France, le tracé est découpé en portions d'au
  plus ~25 km, chacune avec sa propre boîte.
- Chaque erreur (Overpass down, GPX corrompu, IndexedDB bloqué, WebGL
  absent, service altimétrique indisponible) a un message en français qui
  dit quoi faire.

## Qualité

- TDD sur `src/core` (couverture imposée ≥ 90 %) ; fixtures de matching :
  trace superposée → 100 %, décalée 12 m → 100 % / 30 m → 0 % (TOL = 50,
  chemin parallèle), moitié → 50 %, way partagé compté 1× en global, plus
  une série de scénarios adverses (traversée perpendiculaire, GPS peu
  échantillonné, saut, aller-retour).
- **La porte ne touche pas au réseau** : Overpass y est une fixture
  enregistrée, et Playwright intercepte tout le trafic externe. C'est ce qui
  la rend lisible — un rouge y veut dire « le code est cassé », jamais
  « Overpass est surchargé ».
- **Hors de la porte, trois commandes interrogent les vrais serveurs**, parce
  qu'une suite entièrement sur fixtures ne dit rien de ce que rendent Overpass
  et l'IGN aujourd'hui :
  - `npm run reel` lance l'application dans un navigateur contre les vrais
    services, sans un seul mock (`tests/e2e/reel.spec.ts`) ;
  - `npm run mesures-osm` pose des questions chiffrées à Overpass, pour
    trancher une issue plutôt que pour garder un comportement
    (`tests/unit/mesuresReseau.test.ts`) ;
  - `npm run sources` passe une petite requête par source publique — les deux
    miroirs Overpass, le fond et l'altimétrie IGN, l'API Adresse, chaque PDIPR
    qui a une adresse dans `scripts/sources-pdipr.mjs` — par **le lecteur de
    l'application**, et dit laquelle a changé de forme. Le flux « Sources
    publiques », chaque lundi et à la demande, en fait une issue qui se
    referme d'elle-même au premier passage où toutes ont répondu (#669).
  - le flux « Appels Claude réels » (#719) fait, chaque lundi et à la
    demande, un appel minuscule par usage de `src/lib/claude.ts` avec les
    paramètres mêmes de l'application (`parametresClaude()`), avec la clé du
    dépôt et sur `main` seulement : si Anthropic refuse la requête, une
    issue s'ouvre, qui se referme au premier passage réussi. Il n'éprouve
    que le premier tour, avec un outil d'essai et non les outils de
    l'application, et ne remplace pas l'essai au téléphone avec la clé
    d'une personne.

  Les deux premières sont sautées par défaut et le disent dans chaque
  rapport ; quand un miroir ne rend rien, elles le sautent **en nommant
  l'hôte et la raison**. La troisième classe « ignorée », avec son motif,
  une source injoignable ou surchargée : on ne conclut pas d'une absence de
  mesure.
- **La relecture adverse par Claude, à la demande** (flux « Relecture Claude »,
  #714) : lancée à la main avec un numéro de PR, elle soumet le diff à
  Claude avec les consignes de l'agent `relecteur-adverse`. Aucun code de la
  PR ne s'exécute, la clé (`ANTHROPIC_API_KEY`, secret du dépôt) ne sert qu'à
  une étape, et le commentaire est posté par un second job sans clé, qui
  valide chaque constat (`scripts/revue/constats.ts`). Le modèle ne voit que
  le diff : ses constats sont à vérifier.
- **Les textes de la nuit** (flux « Textes de la nuit », #794) : chaque nuit,
  Claude écrit des textes sur des faits **publics** — un itinéraire balisé,
  ses étapes, une zone —, jamais sur rien d'un utilisateur, avec la clé du
  dépôt et sur `main` seulement, et plus aucun appel une fois
  **0,50 $ par jour** dépensés — le dernier appel peut dépasser de son
  propre coût (décision du 04/12). Seules les fonctions déclarées dans
  `scripts/claude-nuit/registre.ts` écrivent ; un texte n'est publié que si
  chacun de ses nombres vient des faits, et l'application ne l'affichera
  qu'après l'avoir revérifié contre les faits qu'elle calcule, pour l'objet
  affiché et avec ses sources (`texteAMontrer`). Première fonction (#796) :
  le découpage d'un GR en étapes — le GR 20 principal et trois parties du
  GR 70,
  affiché sous les étapes de sa fiche, marqué comme écrit par une IA. Deuxième
  fonction (#797) : la présentation de chaque zone qui a un extrait publié avec
  le site, affichée sous son nom tant que ses comptes n'ont pas changé. Troisième
  fonction (#795) : la présentation des GR et GR de Pays de ces mêmes extraits,
  sur leur fiche, après les deux autres dans le budget du jour. Des couchages coupés par la
  requête bloquent l'écriture ; les autres points coupés taisent seulement le
  nombre de points d'eau. Un texte refusé est mémorisé, pour ne pas être repayé chaque
  nuit. Les textes et le journal des dépenses vivent sur la branche
  `donnees-claude`, poussée par un job sans clé ; le déploiement ne joint au
  site que les textes. La clé n'entre jamais dans l'application.
- **Un plafond pour la clé du dépôt** (#724) : les flux qui la reçoivent
  (« Relecture Claude », « Appels Claude réels », « Textes de la nuit ») ne
  passent pas au-delà de 10 passages par jour (UTC), tous confondus. Un job
  sans clé les compte
  avant chaque appel (`scripts/budget/plafond-ci.mjs`) et, au-delà, refuse
  et ouvre une issue d'alerte. La limite de dépense de la console Anthropic
  reste la dernière ligne.
  Chaque passage d'« Appels Claude réels » laisse son coût dans son résumé et
  dans une issue fermée, le journal des coûts (#899).
- **Tests unitaires du store** (`tests/unit/appStore.test.ts`) : cache de zone,
  forçage, repli sur un cache périmé, séquencement de deux chargements
  concurrents, dédoublonnage à l'import, bornage de la tolérance. Une fabrique
  IndexedDB neuve par test — supprimer la base ne suffit pas, une connexion
  restée ouverte bloque la suppression indéfiniment.
- E2E : scénario nominal complet, GPX corrompu, Overpass injoignable, bascule
  de miroir, actualisation forcée (zone et ref), repli de tuiles IGN → OSM avec
  conservation des tracés, multi-import/suppression, lot de gros GPX,
  hors-ligne (service worker), filtres de découverte, étapes, bilan d'une
  sortie, relation OSM trouée signalée, franchissement de jalon, export de
  bilan en image, audit axe-core (WCAG 2 A/AA) sur la vue principale **et sur
  les panneaux dépliés**.
- Un clic sur la carte vise 2 px de canvas : les tests qui ouvrent une fiche
  **réessaient le clic avec l'assertion dans la boucle**, plutôt que de parier
  sur un seul essai (la CI masquait ces échecs derrière ses relances).
- CI GitHub Actions : `lint`, **`listes`**, **`textes`**, **`chemins`**,
  `typecheck`, tests (couverture), `ports`, `build`, `e2e`. Les trois en gras sont des
  gardes nées d'un raté daté, et chacune échoue en nommant ce qui manque :
  - `listes` — le CSS et la sonde d'écran plancherisent la même liste de
    commandes, écrite deux fois ; elles avaient le même trou ;
  - `textes` — chaque filtre du panneau a un mot qui le désigne dans ce
    README, et un filtre neuf ne peut plus passer sans que quelqu'un décide
    du sien ;
  - `chemins` — un commentaire qui nomme un fichier affirme qu'il existe.
    `tests/unit/reseauxFiltrables.test.ts` a été annoncé plusieurs jours par
    un commentaire sans avoir jamais été écrit.

  Cette ligne énumérait « lint + typecheck + tests + build + e2e » et oubliait
  déjà `listes` et `textes` : une phrase sur ce que fait l'intégration
  continue vieillit comme les autres.
- Avant release : smoke test manuel sur données réelles — voir
  [docs/RELEASE.md](./docs/RELEASE.md).
- Monkey testing : `npm run monkey` déchaîne « Bernard » (persona brouillon et
  impatient) — des séances d'actions aléatoires reproductibles par graine
  (`MONKEY_SEEDS`, `MONKEY_ACTIONS`), qui échouent à la moindre erreur
  JavaScript. Exploratoire, hors CI.

## Les documents du projet

Ils se lisent dans cet ordre — chacun répond à une question différente, et
aucun ne recopie les autres.

| Document                                             | La question à laquelle il répond                                                                                                                            |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`public/pourquoi.html`](./public/pourquoi.html)     | La version publique du brief — ce que le produit fait de différent, et ce qu'il coûte ([en ligne](https://opaland.github.io/Rando-generator/pourquoi.html)) |
| [`docs/BRIEF.md`](./docs/BRIEF.md)                   | Quel problème, pour qui, contre qui — et **ce qu'on ne fera pas**                                                                                           |
| [`docs/PRD.md`](./docs/PRD.md)                       | Dans quel ordre, et à quoi voit-on qu'un sujet est fini                                                                                                     |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)     | Quelles décisions structurent le code, et **pourquoi**                                                                                                      |
| [`docs/PERSONAS.md`](./docs/PERSONAS.md)             | 32 personnes suivies pas à pas, et l'endroit exact où elles s'arrêtent                                                                                     |
| [`docs/REVUE_STRATEGIQUE_26_12.md`](./docs/REVUE_STRATEGIQUE_26_12.md) | Faut-il un virage ? Ce que de vraies traces et quatre regards neufs ont montré, le plan de marche, et la proposition de design du même jour |
| [`docs/PRODUCT_AUDIT.md`](./docs/PRODUCT_AUDIT.md)   | Le constat critique daté du 19/08, avec l'état de chaque point                                                                                              |
| [`docs/AUDIT_MOBILE.md`](./docs/AUDIT_MOBILE.md)     | L'audit téléphone M0–M8, mesures avant/après                                                                                                                |
| [`docs/RELEASE.md`](./docs/RELEASE.md)               | Ce qu'on vérifie à la main avant de publier                                                                                                                 |
| [`docs/PROTOCOLE_TEST.md`](./docs/PROTOCOLE_TEST.md) | Comment on décide sans mesurer en douce — et pourquoi l'A/B classique est écarté                                                                            |
| [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md)   | Couleurs, espacement, boutons — et **pourquoi la duplication JS/CSS ne doit pas être « corrigée »**                                                         |
| [`AGENTS.md`](./AGENTS.md)                           | Les consignes communes à tous les assistants : une issue = une PR depuis `main`, la porte, la sécurité                                                     |
| [`CLAUDE.md`](./CLAUDE.md)                           | Les règles de travail qu'aucune machine ne vérifie — chacune vient d'un raté daté                                                                           |

## Déploiement (GitHub Pages)

Le site est en ligne sur <https://opaland.github.io/Rando-generator/>.

Le workflow [`deploy.yml`](.github/workflows/deploy.yml) construit le site et
le publie via GitHub Pages (source « GitHub Actions ») à chaque push. Le
build utilise une base relative (`base: './'`), il fonctionne donc sous ce
sous-chemin sans réglage supplémentaire.

Le déploiement se déclenche sur chaque push de `main` (ou manuellement via
« Run workflow ») et passe par l'environnement protégé `github-pages`.

## Licences

- Code : voir [LICENSE](./LICENSE).
- Itinéraires : © les contributeurs
  [OpenStreetMap](https://www.openstreetmap.org/copyright), licence
  [ODbL](https://opendatacommons.org/licenses/odbl/).
- Fond de carte : Plan IGN v2 © IGN, diffusé par la
  [Géoplateforme](https://geoservices.ign.fr/) sous licence ouverte
  Etalab 2.0.
