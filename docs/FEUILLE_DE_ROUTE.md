# Feuille de route — Sentiers

Écrite le 22/08/2026, sur `main` à `32643ad`, déployé et vert.

Elle dit **dans quel ordre** avancer et **pourquoi cet ordre**. Ce qui est
déjà décidé est dans `BRIEF.md` et `PRD.md` ; ce qui est mesuré est dans les
trois audits. Ici, seulement les prochains pas.

---

## Où en est le produit

**La boucle est complète.** Depuis la nuit du 22 au 23/08, Sentiers
enregistre une sortie : on appuie sur « Démarrer », on marche, le tracé se
dessine, on termine, et la sortie devient une trace comme une autre —
appariée, comptée, exportable. Elle survit à un onglet tué, et se retrouve
en pause au rechargement.

Le trou qui rendait la proposition de valeur dépendante d'un concurrent est
donc refermé. Ce qui reste de #152 est la **mesure de batterie**, qui ne se
fait pas dans un test : `docs/PROTOCOLE_BATTERIE.md` dit exactement quoi
relever, et aucun chiffre d'autonomie n'est affiché nulle part tant que la
séance n'a pas eu lieu.

Trois audits ont été menés : `AUDIT_MOBILE.md` (mise en page téléphone, neuf
constats, tous traités), `PRODUCT_AUDIT.md` (audit externe du 20/08),
`AUDIT_UX.md` (22/08, treize constats — les trois P0 sont corrigés, les dix
autres attendent).

---

## Ce qui attend une décision ou une donnée de Cédric

Ces cinq points ne sont pas des tâches en retard : ils sont **bloqués sur
quelque chose que le code ne peut pas produire**. Les débloquer coûte peu et
libère beaucoup.

| | Ce qu'il faut | Ce que ça débloque |
|---|---|---|
| **#150** | Un corpus GPS annoté avec la précision (`hdop`) de chaque point réel | Le second test `LIMITE` de #150 (filtrer le bruit de position ±60 m). Le seuil de vitesse, lui, est réglé sans corpus, emprunté au record du monde du 800 m plutôt qu'inventé (CLAUDE.md §2) |
| **#171 / E2** | Cinq personnes, au printemps (`docs/PROTOCOLE_TEST.md`) | La navigation par onglets est en service par défaut depuis le 22/08 **sans** que la séance ait eu lieu. Le pari n'est pas encore validé |
| **#173 / E3–E4** | Théo (9 ans) et Jeanine (76 ans) menant chacun une tâche sans aide | L'issue reste ouverte tant que la preuve humaine manque — le code, lui, est fini |
| **#203** | Un arbitrage : doubler les réglages dans `localStorage` (synchrone) ou accepter la fenêtre | Un réglage changé puis rechargé dans la seconde est perdu. La fenêtre est étroite ; doubler crée deux sources de vérité |
| **#2** | Un avis juridique sur la balise blanc/rouge | L'identité visuelle repose dessus |
| **#152, pierre 4** | Deux téléphones, deux heures chacun — `docs/PROTOCOLE_BATTERIE.md` dit quoi relever | Le chiffre d'autonomie affiché à côté de « Démarrer ». Sans lui, on ne promet rien ; et si la consommation est mauvaise, ce sont ces mesures qui fixeront les seuils de filtrage des positions |

---

## Jalon 1 — Fermer la boucle : Sentiers enregistre une sortie (#152)

**Fait, sauf la mesure de batterie.** Quatre pierres étaient prévues ; les
trois premières sont livrées et déployées.

| pierre | état |
|---|---|
| 1. `core/recorder.ts`, la machine à états | livrée (#220) |
| 2. la persistance du tampon et la reprise après un onglet tué | livrée (#233) |
| 3. l'écran de marche, la géolocalisation, le tracé en direct | livrées (#234, #237) |
| 4. **la mesure de batterie** | **protocole écrit, séance à faire** |

Ce qui a été tranché en chemin, et qui ne se redécide pas sans raison :

- **une sortie reprise est en pause, jamais en marche.** Un onglet tué à
  10 h et rouvert à 13 h ne veut pas dire qu'on a marché trois heures ;
- **le segment qui enjambe une pause n'est pas compté.** On ne compte que
  ce qu'on a vu ;
- **un seul `watchPosition`** pour la carte et l'enregistrement ;
- **aucun filtre de bruit sur les positions retenues.** Distance minimale,
  intervalle minimal, seuil de précision : ces trois seuils changent ce qui
  est compté comme parcouru, et se mesurent sur des sorties réelles.

Ce qui suit décrit l'état d'avant, gardé parce que le pourquoi n'a pas
changé.

---

### Pourquoi c'était le seul P0

**Le constat que l'audit externe qualifie d'existentiel.**

> « Le produit a un seul problème existentiel : il ne sait pas encore
> accompagner une randonnée. Tout le reste est du raffinement. »

Aujourd'hui, pour voir sa progression, il faut enregistrer sa sortie dans
Strava ou Garmin, l'exporter, l'importer ici. **La proposition de valeur
dépend d'un concurrent.**

Ce que ça demande — `src/core/recorder.ts`, machine à états
`idle → recording → paused → done`, tampon de points horodatés persisté dans
IndexedDB à intervalle court (survivre à un écran verrouillé, un onglet tué,
une batterie vide), produisant un `Track` standard. Tout l'aval existe déjà.

Ce que ça ne doit pas devenir — **pas de la navigation.** Ni guidage, ni
instructions vocales, ni recalcul d'itinéraire. Enregistrer n'est pas
guider : c'est se souvenir.

Deux points non négociables :

- **la batterie se mesure avant qu'on promette quoi que ce soit.** Une
  position haute précision en continu vide un téléphone. Le chiffre
  s'annonce, comme le reste ;
- **la position ne quitte jamais l'appareil**, y compris en enregistrement.

Une exception à « rien ne sort », nommée ici parce qu'elle est voulue :
**Claude** (#673, #794). À la demande et avec la clé de chacun, partent une
question, des totaux et des noms publics — jamais une trace ni une
position ; la nuit, avec la clé du dépôt, seulement des faits publics.

Reste de ce jalon, et rien d'autre :

- **la séance de mesure de batterie** (`docs/PROTOCOLE_BATTERIE.md`). Deux
  appareils, deux heures chacun, une feuille de relevé. C'est un item
  bloqué sur Cédric, comme les cinq du tableau plus haut ;
- **« ce qu'il reste »** n'est pas affiché : cela suppose de savoir quel
  itinéraire on suit, ce que rien ne dit aujourd'hui, et le déduire de la
  position demande un appariement en direct dont le seuil change ce qui est
  compté (#150, #151).

---

## Jalon 2 — Les dix constats restants de l'audit UX

**Douze des treize sont traités** (nuit du 22 au 23/08). Ce qui suit décrit
l'état de l'audit au moment où il a été écrit ; seul **U11** reste ouvert,
et c'est un choix de design, pas un défaut mesuré :

> U11 — des émojis en couleur dans une palette qui n'en a pas. La barre
> d'onglets porte 🗺 👟 📈 ⚙ en couleurs natives, contre une palette tenue
> à quatre teintes sur papier crème. Trancher demande de décider ce qu'on
> veut à la place, et cela ne se décide pas seul de nuit.

Ils étaient petits, mesurés, et chacun a tenu dans une PR. Deux méritaient
de passer devant les autres.

**U4 — l'attribution OpenStreetMap est masquée sur 32 % de sa largeur**, sur
son début, par la légende de carte. À 810 px le recouvrement est total.
L'ODbL et la Licence Ouverte demandent une attribution visible : **c'est un
sujet de licence, pas d'esthétique.** À traiter en premier.

**U5 — « 0 % parcourus » s'affiche avant qu'il y ait quoi que ce soit à
parcourir.** Ce n'est pas décourageant, c'est faux : il n'y a pas 0 % de
parcouru, il n'y a rien à parcourir. Le libellé « Zones, traces et
réglages » existe pour ce cas et cède dès que le calcul rend `0` au lieu de
`null`.

Puis, par ordre de gêne : U6 (la légende mange 28 % de la carte visible sur
téléphone), U8 (la colonne trop étroite entre 800 et 1100 px), U7 (« Les
trois » ne dit pas de quoi il s'agit), U10 (le titre de la fiche cassé en
trois lignes), U9 (trois traitements pour l'action principale), U12
(« Glissez vos fichiers » sur un téléphone), U13 (le bouton qui rend le
panneau replié), U11 (les émojis en couleur).

---

## Jalon 3 — Tenir sur le terrain

Dans cet ordre, parce que chacun suppose le précédent :

- **#153 — télécharger une sortie pour le hors-ligne**. Les quatre pierres
  sont posées : le corridor de tuiles (`src/core/corridor.ts`), le cache
  volontaire du service worker, le bouton « Emporter cette randonnée » de la
  fiche détail, et les points d'intérêt — qu'Overpass sert en `POST`, que le
  Cache API ne sait pas ranger, et qui passent donc par IndexedDB
  (`src/core/poisEmportes.ts`). Hors connexion, la fiche les montre en
  disant de quand ils datent.

  Deux réglages y sont posés **au jugement, faute de mesure**, et il faut le
  savoir avant de s'y fier : les zooms 12 à 16, et le corridor de 500 m
  (`ZOOMS_TERRAIN`, `RAYON_CORRIDOR_METRES`). Ce qui manque pour les
  trancher : **le poids réel d'une tuile de la Géoplateforme sur un secteur
  de montagne.** Personne ne l'a relevé, c'est pourquoi le bouton annonce un
  nombre de tuiles et non des mégaoctets. La mesure faite, on pourra
  afficher un budget avant de lancer, et prévenir avant les gros
  téléchargements — un GR de 200 km demande des milliers de tuiles, et pour
  l'instant le seul garde-fou est qu'on peut arrêter ;
- **#154 — prévenir quand on quitte le parcours suivi**. Attention : c'est la
  frontière de « pas de navigation ». Prévenir qu'on s'écarte n'est pas
  guider ; le vérifier auprès d'une personne avant de le construire.

---

## Jalon 4 — Élargir la donnée

Revérifié le 18/10 contre GitHub : **#160 est close** (#259, le lien
« ouvrir dans OpenStreetMap »). Restent ouverts :

- **#87 — les PDIPR ouverts des départements.** **Isère livrée le 18/10**
  (`ed3c871`), en **réseau de fond** et non en itinéraires : ses 16 862
  tronçons (dans l'export ; 15 313 lignes dans le fichier livré, mesuré le
  16/12 — l'écart n'est pas expliqué) n'ont ni nom ni ref, Cédric a tranché qu'on les montre sans les
  compter. Les 2 102 de Grenoble-Alpes Métropole sont écartés, l'export
  les plaçant au large de l'Afrique. Restent :
  - **Ain** — **livré le 21/10** (`538e412`, #574), en réseau de fond lui
    aussi : 480 boucles nommées et diffusables, montrées sans être
    comptées. Les compter attend une règle de dédoublonnage avec OSM,
    81 boucles y étant déjà (mesure sur #574) — à trancher par Cédric ;
  - **Savoie** (PDIPR73) et **Haute-Savoie** (PDIPR 2023), trouvés sur
    datARA le 18/10 — d'abord **bloqués sur une décision juridique de
    Cédric**, levée le 23/11 (voir plus bas) :
    leur condition n'est pas une licence nommée (« utilisation libre sous
    réserve de mentionner la source et la date de sa dernière mise à
    jour »), et la republication dans Sentiers est à lui de juger, comme
    pour #88. Téléchargement par « panier » Prodige ; WFS pour la Savoie.
    **Revu le 19/11** : les deux Départements publient eux-mêmes leur jeu
    sur data.gouv.fr sous Licence Ouverte nommée (1.0 pour la Savoie, 2.0
    pour la Haute-Savoie) ; remis dans la file par Cédric le 23/11 —
    **Haute-Savoie livrée le 23/11**, **Savoie le 23/11 aussi** (KML
    du Département, lu par `core/kml.ts`) ;
  - **Rhône** — **livré le 10/11** (#664), en réseau de fond : l'API de
    datARA répondait `403 Accès interdit` (#20), le Département a envoyé
    le jeu par courriel (shapefile Lambert-93, Licence Ouverte 2.0) ;
  - **Puy-de-Dôme** — **livré le 10/11** par la routine quotidienne
    (`docs/routine-pdipr/`), en réseau de fond : 442 itinéraires (nommés à
    la source, dessinés sans leur nom ; 317 déjà dans OSM à ≥ 80 %), WFS public du CRAIG, Licence Ouverte 1.0, mention « CD63-2026 » ;
  - **Allier** — **livré le 02/12** (#683), en réseau de fond : le jeu
    2024 du CRAIG interdit l'usage commercial ; Cédric a retenu la copie
    2020 publiée par Madada sur data.gouv.fr en Licence Ouverte 2.0 ;
  - **Haute-Garonne** — **livrée le 07/12**, en réseau de fond, avec sa
    zone (groupe « Occitanie ») : le premier département hors
    d'Auvergne-Rhône-Alpes et du Grand Est, depuis que la file couvre toute la France (04/12) ;
  - **Gers** — **livré le 08/12**, en réseau de fond, avec sa zone
    (groupe « Occitanie ») ;
  - **Loiret** — **livré le 10/12**, en réseau de fond, avec sa zone
    (groupe « Centre-Val de Loire ») ;
  - **Alpes-de-Haute-Provence** — **livrées le 11/12**, en réseau de fond
    (88 parcours sélectionnés), avec leur zone (groupe « Provence-Alpes-Côte
    d'Azur ») ;
  - **Doubs** — **livré le 13/12**, en réseau de fond (sentiers inscrits de
    quatre territoires et d'un réseau équestre, en ODbL), avec sa
    zone (groupe « Bourgogne-Franche-Comté ») ;
  - **Eure-et-Loir** — **livré le 15/12**, en réseau de fond (les chemins
    inscrits au PDIPR par les communes, pas un réseau balisé), avec sa zone
    (groupe « Centre-Val de Loire ») ;
  - **Hauts-de-Seine** — **livrés le 16/12**, en réseau de fond, avec leur
    zone (groupe « Île-de-France ») ;
  - **Gard** — **livré le 17/12**, en réseau de fond (PR, GR de Pays et
    GR du Département), avec sa zone (groupe « Occitanie ») ;
  - **Dordogne** — **livrée le 21/12**, en réseau de fond (boucles et
    liaisons inscrites par le Département), avec sa zone (groupe
    « Nouvelle-Aquitaine ») ;
  - **Côtes-d'Armor** — **livrées le 24/12**, en réseau de fond (les
    itinéraires inscrits par le Département), avec leur zone (groupe
    « Bretagne ») ;
  - **Finistère** — **livré le 26/12**, en réseau de fond (les itinéraires
    inscrits par le Département), avec sa zone (groupe « Bretagne ») ;
  - **Loire-Atlantique** — **livrée le 28/12**, en réseau de fond (les
    itinéraires inscrits par le Département), avec sa zone (groupe « Pays de
    la Loire ») ;
  - **Charente** — **livrée le 28/12**, en réseau de fond (les boucles publiées
    par le Département), avec sa zone (groupe « Nouvelle-Aquitaine ») ;
  - **Hérault** — **livré le 28/12**, en réseau de fond (les itinéraires publiés
    par le Département), avec sa zone (groupe « Occitanie ») ;
  - **Indre-et-Loire** — **livrée le 28/12**, en réseau de fond (les chemins
    inscrits au plan), avec sa zone (groupe « Centre-Val de Loire ») ;
  - **Maine-et-Loire** — **livré le 28/12**, en réseau de fond (les tronçons
    inscrits au plan), avec sa zone (groupe « Pays de la Loire ») ;
  - **Pas-de-Calais** — **livré le 28/12**, en réseau de fond (copie 2021 du
    jeu du Département publiée par Madada, sans les tronçons qu'il signale),
    avec sa zone (groupe « Hauts-de-France ») ;
  - **Pyrénées-Atlantiques** — **livrées le 29/12**, en réseau de fond (les
    chemins inscrits au plan), avec leur zone (groupe « Nouvelle-Aquitaine ») ;
  - **Loir-et-Cher** — **livré le 29/12**, en réseau de fond (sans les tronçons
    signalés privés ou disparus), avec sa zone (groupe « Centre-Val de Loire ») ;
  - **Saône-et-Loire** — **livrée le 30/12**, en réseau de fond (les 197
    circuits « Balades vertes », balisés), avec sa zone (groupe
    « Bourgogne-Franche-Comté ») ;
  - **Drôme** et **Calvados** — **livrés le 30/12**, en réseau de fond (les
    chemins inscrits au plan) ; le Calvados arrive avec sa zone (groupe
    « Normandie ») ;
  - les autres départements de la file avancent un par jour : leur état
    est dans `docs/routine-pdipr/ETAT.md`, pas ici ;
- **#88 — l'API Geotrek du Parc du Pilat**, ~200 circuits balisés.
  **Bloquée, pas juste en attente** : l'issue interdit d'intégrer quoi que
  ce soit avant d'avoir écrit au Parc pour la licence et vérifié les
  en-têtes CORS — aucun des deux n'est fait. Ne pas commencer le code.

Un mot de prudence appris à #179 : **tout ajout à la requête Overpass se
mesure avant d'être livré**, et le cache de zone porte désormais une version
(`SCHEMA_ZONE`) — l'incrémenter quand la requête rapporte quelque chose de
nouveau, faute de quoi les copies plus anciennes prétendent répondre à une
question qu'on ne leur a pas posée.

---

## Jalon 5 — La dette, quand elle gêne et pas avant

Revérifié le 18/10 contre GitHub : **#155, #159 et #170 sont closes**
(découpage d'`appStore.ts` par tranches nommées, mesure de bibliothèque
#256, antiméridien borné #251). Restent ouverts :

- **#539 — import d'une grosse bibliothèque, suite de #159** : mesuré
  quadratique à tort (artefact de la fixture de banc), puis le vrai bug
  trouvé et corrigé le 18/10 — `windowedSpeedMps` (`core/matching.ts`)
  balayait sans borne quand l'horodatage de deux activités concaténées se
  chevauchait (un écart négatif ne dépassait jamais une fenêtre positive).
  Ce qui reste ouvert dans l'issue elle-même : une vraie bibliothèque
  peut-elle présenter un horodatage non monotone pour une autre raison
  (pause GPS, changement d'heure) ? Non mesuré sur un export réel ;
- **#93 — tuiles vectorielles**. Le banc de mesure zone dense/clairsemée
  existe ; **la décision d'y passer reste un choix d'architecture** (« aucun
  serveur » remis en cause), pas un correctif — à soumettre à Cédric, pas à
  trancher seul (§2). Aucune urgence déclarée.

---

## Issues livrées qui restent à clore

Revérifié le 18/10, contre le code et contre GitHub, pas contre ce
document : **#149, #175, #178, #179 sont closes depuis le 25/08** — la
mise à jour en indiquait trois (#160, #155, #170, #93 aussi réglés ou
mesurés depuis), le présent paragraphe lui-même a dormi sept semaines sans
qu'on le relise (CLAUDE.md §4bis : une affirmation non revérifiée vieillit
sans que personne s'en aperçoive). Seul #171 reste ouvert à bon droit :

| Issue | Ce qui est livré | Réserve |
|---|---|---|
| #171 | Onglets en disposition par défaut | **La séance E2 n'a pas eu lieu.** Ne pas fermer sur le seul code |

`#162` (renommer le dépôt) et `#15` (nom définitif) sont liés et attendent
une décision, pas du code.

**Ce document entier date du 22/08** et n'a pas suivi les sprints 1 à 9
(enregistrement #152, matching v3 #150, GR Nord #537, variantes #333,
découpage d'`appStore.ts` #155, mesures #93/#539 — voir
`docs/PLAN_AGENTIQUE_16_10.md` et `docs/AUDIT_APPLICATIF_17_10.md` pour
l'état réel au 17/10). Les jalons 1 à 3 ci-dessus sont obsolètes ; seuls
les jalons 4 et 5 ci-dessous restent à jour de ce qui est encore ouvert.

---

## Ce qu'on ne fera pas

Écrit ici pour ne pas y revenir à chaque sprint :

- **pas de navigation** — ni guidage, ni voix, ni recalcul ;
- **pas de compte, pas de serveur, pas de télémétrie** ;
- **pas de bibliothèque de composants** (`DESIGN_SYSTEM.md` dit pourquoi) ;
- **pas de score, pas de classement, pas de comparaison entre personnes.**
  Les étoiles disent « ça a compté », pas « tu es meilleur que ».

---

## Comment on avance, rappel court

Le protocole complet est dans `CLAUDE.md` — des règles numérotées, chacune née d'un raté
daté. Les trois qui coûtent le plus cher quand on les oublie :

1. **Un test qui ne peut pas échouer ne prouve rien.** Retirer le correctif,
   voir rouge. Cinq tests creux ont été trouvés dans la seule session du
   22/08, dont trois écrits dans l'heure.
2. **`npx tsc -b --noEmit`**, jamais `npx tsc --noEmit` — le projet utilise
   les références de projet, et la seconde commande ne vérifie rien.
3. **Rebuild avant les e2e**, et vérifier que le build a réussi. Playwright
   sert `dist/` : un build échoué en silence laisse tester une version
   périmée. Le piège s'est déclenché six fois en une session.

Un item par PR. TDD sur `src/core`. Commits en français. `/porte` avant de
committer, `/revue-sprint` après chaque sprint, `/revue-globale` après le
cycle.
