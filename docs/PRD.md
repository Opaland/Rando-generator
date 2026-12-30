# PRD — Sentiers

*Deuxième des trois documents demandés par l'issue #94. Écrit le 20/08/2026.*

Ce document **hiérarchise** ; il ne recopie pas les issues. Une issue dit
comment faire une chose ; ce PRD dit pourquoi elle passe avant une autre, et
ce qu'il faut voir pour la déclarer faite.

Les épopées sont ordonnées par ce qu'elles protègent : d'abord le chiffre,
ensuite ce qu'on en fait, ensuite la matière première, ensuite le confort.

---

## E1 — Le chiffre est juste

**Pourquoi en premier.** Un pourcentage faux rend tout le reste inutile, y
compris le soin apporté à l'afficher.

| Récit | État | Critère d'acceptation |
|---|---|---|
| Marcher sur une route parallèle ne crédite pas le sentier | ✅ #52 | Un cas mesuré dans `matchingQuality.test.ts` passe de 100 % à 0 % |
| Traverser un sentier perpendiculairement ne crédite rien | ✅ #52 | Idem, avec le chiffre avant/après |
| Un GPS qui n'enregistre qu'un point tous les 500 m est crédité | ✅ #52 | Distance au **segment**, pas au point |
| Le seuil de « bouclé » se règle (90/95/100 %) | ✅ #116 | Le choix survit au rechargement |
| Exploiter le `hdop` des GPX | ⏸️ #95 | **Bloqué** : demande des traces réelles avec `hdop` renseigné pour établir un facteur. Ne rien inventer. |

**Non-but** : deviner le sens de parcours. Un aller-retour et un aller simple
donnent le même chiffre, et c'est acceptable.

---

## E2 — Le chiffre s'explique

**Pourquoi.** Un chiffre juste mais inexpliqué se lit comme un bug. C'est la
famille de défauts la plus fréquente trouvée par les personas.

| Récit | État | Critère d'acceptation |
|---|---|---|
| Une relation OSM trouée est signalée, pas silencieusement comptée | ✅ | Avertissement dans la liste et la fiche |
| L'âge de la donnée OSM est affiché, pas seulement celui du cache | ✅ #115 | Date de dernière modification de la relation |
| Les sorties hors zone chargée sont nommées | ✅ #133 | « 1 de vos 2 sorties est hors de la zone chargée » |
| Les kilomètres d'un seul tenant sont distingués du cumul | ✅ #118 | Plus longue série continue affichée |
| Un point d'intérêt annonce son détour | ✅ #122 | Distance au tracé sur chaque POI |
| Une source n'est pas déclarée potable | ✅ #123 | « potabilité non renseignée » quand OSM se tait |
| La coloration « parcouru » épouse les lacets | ✅ #142 | Portion découpée sur la géométrie réelle du chemin, pas sur les échantillons |

**Non-but** : masquer les défauts de donnée pour faire joli. Un trou dans
OpenStreetMap se dit.

---

## E3 — Le chiffre désigne la suite

**Pourquoi.** « 43 % » est un constat ; « voici les 8 km qui manquent, à 12 km
de chez vous » est une sortie de dimanche. C'est le différenciateur produit.

| Récit | État | Critère d'acceptation |
|---|---|---|
| « Prochaine sortie » : le plus long tronçon restant, pondéré par l'approche | ✅ | Trois propositions, cliquables, en tête de « Trouver une sortie » (#760) |
| Épingler un itinéraire comme objectif | ✅ #13 | Persistant, avec ses tronçons restants cliquables |
| Emporter ce qu'il reste d'un objectif | ✅ #801 | Un GPX des portions non parcourues, une trace par portion |
| Franchir un jalon est annoncé | ✅ #117 | L'annonce tient tant qu'elle est vraie |
| Confort du tracé : aller-retour, boucle, D+ prévisionnel | ✅ #137 | Trois boutons ; le D+ se demande, une seule requête. Poignées de déplacement non faites |

---

## E4 — La matière première est complète

**Pourquoi ici et pas plus haut.** Un réseau incomplet fait voir un trou qui
n'existe pas sur le terrain — grave, mais moins que le calcul lui-même, et
largement hors de notre contrôle.

| Récit | État | Critère d'acceptation |
|---|---|---|
| Boucles communales de la Métropole de Lyon | ✅ | Fusionnées, licence citée |
| Lire un GeoJSON de sentiers quelconque | ✅ #128 | Import générique, projection refusée si non WGS84 |
| PDIPR départementaux (Ain, Isère, …) | 🟡 #87 | **Depuis le 26/12 (#909), ce que les traces parcourent de ces réseaux est compté à part, en kilomètres : « pas comptés », dans ce qui suit, veut dire « hors du pourcentage de la zone ».** **Isère livrée le 18/10, en réseau de fond** : 16 862 tronçons dans l'export, 15 313 lignes dans le fichier livré (mesuré le 16/12 ; l'écart n'est pas expliqué), sans nom ni ref, montrés mais jamais comptés (décision de Cédric — en faire des itinéraires supposerait d'inventer leurs limites). Les 2 102 tronçons de Grenoble-Alpes Métropole sont écartés : l'export les place au large de l'Afrique. **Ain livré le 21/10, en réseau de fond** (#574) : 480 boucles nommées et diffusables, montrées, pas comptées — 81 sont déjà dans OSM (≥ 80 % couvertes, mesuré) ; les compter attend une règle de dédoublonnage à trancher. **Rhône livré le 09/11, en réseau de fond** : 12 623 tronçons (réseau touristique et réserve), reçus du Département par courriel en Lambert-93 — datARA ne livrait rien —, Licence Ouverte 2.0 confirmée par Cédric ; montrés, pas comptés. **Puy-de-Dôme livré le 10/11, en réseau de fond** : 442 itinéraires (745 lignes ; nommés à la source, dessinés sans leur nom ; 317 déjà couverts à ≥ 80 % par OSM), WFS du CRAIG, Licence Ouverte 1.0, mention « CD63-2026 » ; montrés, pas comptés. **Haute-Savoie livrée le 23/11, en réseau de fond** : 14 617 lignes de tronçons, shapefile 2023 du Département sur data.gouv.fr, Licence Ouverte 2.0 ; montrés, pas comptés. **Savoie livrée le 23/11, en réseau de fond** : 4 289 lignes, KML « PDIPR73 » du Département sur data.gouv.fr, Licence Ouverte 1.0 ; montrées, pas comptées. **Allier livré le 02/12, en réseau de fond** : 6 280 lignes, copie 2020 du shapefile du Département publiée par Madada sur data.gouv.fr (demande CADA), Licence Ouverte 2.0, retenue par Cédric (#683) ; montrées, pas comptées. **Haute-Garonne livrée le 07/12, en réseau de fond** : 2 478 lignes, export GeoJSON du portail du Conseil départemental, Licence Ouverte 2.0 ; première zone d'Occitanie, créée pour l'occasion ; montrées, pas comptées. **Gers livré le 08/12, en réseau de fond** : 714 lignes, export GeoJSON du portail du Département, Licence Ouverte 2.0, zone créée dans le groupe Occitanie ; montrées, pas comptées. **Loiret livré le 10/12, en réseau de fond** : 475 lignes (405 tracés, 397 itinéraires de petite randonnée codés), shapefile du Département sur data.gouv.fr, Licence Ouverte 2.0, zone créée dans un groupe Centre-Val de Loire ; montrées, pas comptées. **Alpes-de-Haute-Provence livrées le 11/12, en réseau de fond** : 88 parcours (sélection 2018 du PDIPR ; pédestre, VTT, vélo, équestre, trail), WFS de datasud, Licence Ouverte 2.0, zone créée dans un groupe Provence-Alpes-Côte d'Azur ; montrés, pas comptés. **Doubs livré le 13/12, en réseau de fond** : 1 721 lignes, sentiers inscrits au PDIPR de quatre territoires (codes CCPHD, CCVM, CCDB, CCM2L) et d'un réseau équestre (couverture partielle), export du portail du Département, **ODbL** (couche à part, sa propre attribution), zone créée dans un groupe Bourgogne-Franche-Comté ; montrés, pas comptés. **Eure-et-Loir livré le 15/12, en réseau de fond** : 2 301 tronçons, le PDIPR lui-même (chemins ruraux, sentes et parcelles inscrits par les communes : supports de circuits, pas un réseau balisé), export du portail du Département, Licence Ouverte 2.0, zone ajoutée au groupe Centre-Val de Loire ; montrés, pas comptés. **Hauts-de-Seine livrés le 16/12, en réseau de fond** : 1 549 tronçons de PR et de GR (PDIPR mis à jour en 2019 ; pédestre, équestre, cyclable ; la fiche ne dit pas « balisé » : crédit « Itinéraires inscrits »), export du portail du Département, Licence Ouverte 1.0, zone créée dans un groupe Île-de-France ; montrés, pas comptés. **Gard livré le 17/12, en réseau de fond** : 91 itinéraires du Département (59 PR, 6 GR de Pays, 26 GR), 953 lignes, trois GeoJSON de data.gouv.fr publiés en Lambert-93 et reprojetés à la lecture (`collectionLambert93VersWgs84`), Licence Ouverte 2.0, zone ajoutée au groupe Occitanie ; montrés, pas comptés. **Dordogne livrée le 21/12, en réseau de fond** : 844 boucles et 844 liaisons inscrites au PDIPR, plus 4 tracés sans type nommés « SityTrail » montrés en attendant Cédric (#881) (2 959 lignes ; presque toutes nommées à la source, dessinées sans leur nom ; la fiche ne dit pas « balisé » : crédit « Boucles et liaisons inscrites »), deux GeoJSON WGS84 du Conseil départemental sur data.gouv.fr (2022), Licence Ouverte 2.0, zone créée dans un groupe Nouvelle-Aquitaine ; montrées, pas comptées. **Côtes-d'Armor livrées le 24/12, en réseau de fond** : 572 itinéraires inscrits au PDIPR en 1 127 lignes (itinéraires : 436 pédestres, 61 équestres, 48 VTT, 12 vélo, 9 trail, 6 « accessible à tous » ; nommés à la source, dessinés sans leur nom ; crédit « Itinéraires inscrits »), export du portail du Département (reprojeté par le portail depuis le Lambert-93, recoupé à moins d'1 mm), Licence Ouverte 2.0, zone créée dans un groupe Bretagne ; montrés, pas comptés. **Finistère livré le 26/12, en réseau de fond** : 430 tronçons en 553 lignes (GR, PR, anciennes voies ferrées, canal de Nantes à Brest, sans attribut pour les distinguer ; crédit « Itinéraires inscrits »), WFS de GeoBretagne lu en Lambert-93, Licence Ouverte 2.0, mention « Source : Conseil départemental du Finistère - 02/02/2024 », zone dans le groupe Bretagne ; montrés, pas comptés. **Loire-Atlantique livrée le 28/12, en réseau de fond** : 394 fiches (391 itinéraires distincts, trois en ont deux) en 447 lignes (383 PR, 5 GR, 5 GR de Pays, 1 non classé, sans leur nom ; crédit « Itinéraires inscrits »), export du portail du Département (fiche datée du 04/01/2021), Licence Ouverte 2.0, zone créée dans un groupe Pays de la Loire ; montrés, pas comptés. **Charente livrée le 28/12, en réseau de fond** : 227 circuits validés par le Département (209 boucles locales, 16 variantes, 2 sentiers de découverte ; 476 lignes, sans leur nom), Licence Ouverte 2.0, crédit daté du 22/12/2026, zone créée en Nouvelle-Aquitaine ; montrés, pas comptés. **Hérault livré le 28/12, en réseau de fond** : 314 fiches sur 358, 218 itinéraires, 669 lignes (pédestre, VTT, trail, cyclable ; escalade et via ferrata écartées), Licence Ouverte 2.0, crédit daté du 02/12/2026 ; montrés, pas comptés. **Indre-et-Loire livrée le 28/12, en réseau de fond** : 20 978 tronçons de chemins inscrits (5 écartés : désinscrits ou aliénation annoncée), pas un réseau balisé, Licence Ouverte 2.0, crédit daté du 04/05/2026 ; montrés, pas comptés. **Pas-de-Calais livré le 28/12, en réseau de fond** : copie 2021 du jeu du Département publiée par Madada, sans les tronçons qu'il signale (#960), Licence Ouverte 1.0 ; montrés, pas comptés. **Maine-et-Loire livré le 28/12, en réseau de fond** : 9 311 tronçons inscrits (14 non inscrits écartés), Licence Ouverte 2.0, crédit daté du 08/06/2023 ; montrés, pas comptés. **Pyrénées-Atlantiques livrées le 29/12, en réseau de fond** : 1 518 tronçons de chemins inscrits (28 écartés : fermés, en projet ou à ouvrir), Licence Ouverte 2.0, crédit daté du 21/08/2020 ; montrés, pas comptés. **Loir-et-Cher livré le 29/12, en réseau de fond** : 11 031 tronçons (175 écartés, signalés privés, disparus, interrompus ou pas encore inscrits, comme au Pas-de-Calais), Licence Ouverte 2.0, crédit daté du 10/02/2023 ; montrés, pas comptés dans la zone. **Saône-et-Loire livrée le 30/12, en réseau de fond** : les 197 circuits « Balades vertes » du Département (247 lignes, 2 127 km cumulés, balisés en jaune ; 2 sont réservés au VTT), Licence Ouverte 2.0, crédit daté du 06/01/2026, zone créée en Bourgogne-Franche-Comté ; montrés, pas comptés dans la zone. Les 22 115 tronçons inscrits au PDIPR, second jeu du Département, ne sont pas pris : on y trouve des routes départementales et des chemins privés, et rien n'y dit le balisage. **Drôme et Calvados livrés le 30/12, en réseau de fond** : les chemins inscrits au plan, pas un réseau balisé, Licence Ouverte 2.0. Drôme : 3 252 objets (3 734 lignes, 2 750 km cumulés), crédit daté du 10/12/2026. Calvados : 11 384 chemins sur 11 388 (40 381 lignes ; quatre écartés, que leur nom dit à supprimer, à désinscrire ou impraticables), dont 1 566 km de voies communales, crédit daté du 30/12/2026, zone créée en Normandie ; montrés, pas comptés dans la zone |
| API Geotrek du Parc du Pilat (~200 circuits) | ⏸️ #88 | **Bloqué** : même raison |
| Cartoguides du Rhône manquants dans OSM | ⏸️ #20 | **Bloqué** : demande d'interroger Overpass en vrai |

**Décision** : tant que ces sources restent injoignables, l'effort va à
l'import générique (fait) plutôt qu'à des intégrations devinées. Un lecteur
GeoJSON qui marche vaut mieux qu'un connecteur écrit contre un schéma
supposé.

---

## E5 — Les données appartiennent à l'utilisateur

| Récit | État | Critère d'acceptation |
|---|---|---|
| **Enregistrer une sortie** | ✅ | Démarrer / pause / terminer / abandonner ; survit à un onglet tué, reprise en pause ; la position ne quitte pas l'appareil. Batterie non mesurée (`docs/PROTOCOLE_BATTERIE.md`) |
| Import GPX, FIT, TCX, archives ZIP Strava/Garmin | ✅ | Détection à la signature, pas à l'extension |
| Export d'un itinéraire en GPX avec attribution ODbL | ✅ | |
| Sauvegarde complète exportable et réimportable | ✅ #132 | Aller-retour vérifié sur base effacée ; restaurer ajoute sans écraser, et ne reprend jamais les réglages (#559) |
| Le prix du « tout local » est annoncé | ✅ #132 | Dit dans « À propos » et dans la section Sauvegarde |

**Non-but, définitif** : un compte et une synchronisation serveur.

**Une exception voulue à « rien ne sort »** : Claude (#673, #794). À la demande et avec la clé de chacun, partent une question ou une demande de sortie, des totaux (part parcourue et itinéraires déjà faits compris) et des noms publics — jamais une trace ni une position ; la nuit, avec la clé du dépôt, seulement des faits publics.

---

## E6 — Utilisable dehors, sur un téléphone

| Récit | État | Critère d'acceptation |
|---|---|---|
| Position GPS, jamais transmise | ✅ #51 | Précision annoncée, mauvaise précision signalée |
| Hors-ligne (service worker, cache de tuiles borné) | ✅ #53 | Le bandeau dit ce qui marche **et** ce qui ne marche pas |
| Mise en page téléphone (feuille à trois positions, cibles ≥ 24 px) | ✅ #14 partiel | `docs/AUDIT_MOBILE.md`, M0–M8 mesurés |
| Validation sur appareils réels | ❌ #14 | **Ne peut pas être fait ici** : un Chromium sans tête n'est pas un doigt, et n'est pas Safari iOS |

---

## E7 — Trouver par où commencer

| Récit | État | Critère d'acceptation |
|---|---|---|
| Zones prédéfinies et grands itinéraires en un clic | ✅ | |
| Recherche par nom de ville (BAN) | ✅ #131 | « Introuvable » et « en panne » sont deux messages distincts |
| Filtres de découverte (distance, D+, durée, boucle, proximité) | ✅ | |
| Vocabulaire du premier écran (« ref », « GRP », « tolérance ») | ✅ | `tests/e2e/scenario.spec.ts`, « le premier écran explique son vocabulaire au lieu de le supposer acquis » — vérifié vert le 17/10, marqué 🔜 depuis le 20/08 sans que personne ne remarque que c'était fait (§4bis) |

---

## Ce qui n'entrera pas dans ce PRD

Repris du brief, listé ici pour qu'aucune épopée ne s'y glisse par la bande :
navigation vocale, fil social, photos, notation d'itinéraires, météo,
hôtels et campings commerciaux (gîtes d'étape et refuges gardés, eux, sont
signalés — #608), compte utilisateur, mesure d'audience.

## Comment un récit devient « fait »

La méthode existe déjà et fonctionne ; elle n'est pas à réinventer :

1. test unitaire d'abord sur `src/core`, avec le chiffre avant/après quand il
   s'agit du calcul ;
2. test e2e Playwright sur le comportement visible ;
3. `lint`, `typecheck`, `coverage` (90 % sur `src/core`, un cliquet mesuré
   sur `src/store` et `src/lib`), `build`, e2e,
   monkey — **tous verts avant** le commit ;
4. une PR par sujet, rien de mergé sans CI verte, déploiement vérifié.
