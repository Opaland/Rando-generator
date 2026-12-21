# Routine PDIPR — état

**Source unique** de l'avancement de la routine (`ROUTINE.md`). Mise à jour
dans la PR de chaque passage ; quand une PR de la routine est ouverte, c'est
l'`ETAT.md` de **sa branche** qui fait foi.

Statuts : `livré` · `en cours` · `à faire` · `bloqué (issue)` ·
`attend Cédric (issue)` — ce dernier n'est **jamais** repris par la routine
tant que Cédric n'a pas répondu sur l'issue.

| Ordre | Zone (`id`) | Statut | Échecs /10 | PR | Issues | Note |
|---|---|---|---|---|---|---|
| — | `isere` | livré | — | — | #87 | 18/10, tronçons, LO 2.0 |
| — | `ain` | livré | — | #574 | #87 | 21/10, boucles diffusables, LO 2.0 |
| — | `rhone` | livré | — | #664 | #20, #87 | courriel du Département, shapefile L93, LO 2.0 |
| 1 | `loire` | bloqué | 0 | | #666 | 10/11 : rien sur data.gouv.fr ni au wiki OSM ; datARA injoignable (502) |
| 2 | `drome` | à faire | 0 | | #666 | 10/11 : jeu sur data.gouv.fr sans licence, portail `infogeo.ladrome.fr` injoignable. **04/12** : data.gouv.fr montre « PDIPR de la Drôme », publié par La Drôme en `lov2` (mis à jour le 29/12/2025, shapefile) — licence à relire sur la fiche au passage. **04/12** : `lov2` confirmé (fiche modifiée le 18/11, après le relevé du 10/11) ; ressource : WFS `geoflux.ladrome.fr`, couche `departement_26:v_pdipr` ; serveur injoignable depuis le conteneur ce soir |
| 3 | `ardeche` | bloqué | 0 | | #666 | 10/11 : rien sur data.gouv.fr ; datARA injoignable (502) |
| — | `puy-de-dome` | livré | 1 | #672 | #87, #668, #674, #675, #676 | 11/11, WFS du CRAIG, 442 itinéraires, LO 1.0, mention « CD63-2026 » ; VTT et équestre gardés (Cédric, 18/11) |
| 5 | `haute-loire` | bloqué | 0 | | #682 | 12/11 : rien d'ouvert ; portail Geotrek du Département sans licence |
| 6 | `cantal` | bloqué | 0 | | #682 | 12/11 : rien au CRAIG ni sur data.gouv.fr |
| — | `allier` | livré | 0 | #773 | #683, #772, #774 | 02/12 : copie 2020 (Madada, data.gouv.fr, LO 2.0) retenue par Cédric ; shapefile L93, 6 280 lignes |
| 8 | `vosges` | bloqué | 0 | | #682 | 12/11 : aucun PDIPR départemental ouvert (data.gouv.fr, DataGrandEst) |
| 9 | `haut-rhin` | bloqué | 0 | | #682 | 12/11 : aucun PDIPR départemental ouvert (data.gouv.fr, DataGrandEst) |
| 10 | `bas-rhin` | bloqué | 0 | | #682 | 12/11 : aucun PDIPR départemental ouvert (data.gouv.fr, DataGrandEst) |
| 11 | `moselle` | bloqué | 0 | | #682 | 12/11 : aucun PDIPR départemental ouvert (data.gouv.fr, DataGrandEst) |
| 12 | `haute-saone` | bloqué | 0 | | #682 | 12/11 : aucun PDIPR départemental ouvert (data.gouv.fr, DataGrandEst) |
| 13 | `meurthe-et-moselle` | bloqué | 0 | | #682, #694 | 19/11 : zone ajoutée (#693) ; LO 1.0 nommée par le producteur ; serveur `webcarto.infogeo54.fr` refuse les robots (403 « ogo ») : attend le shapefile téléchargé à la main |
| — | `savoie` | livré | 0 | #703 | #87, #702, #704 (corrigée, #706) | 23/11 : remise dans la file par Cédric ; « PDIPR73 » publié par le Département sur data.gouv.fr en LO 1.0 (`fr-lo`), en KML seulement : lecteur `core/kml.ts` ; 4 289 lignes |
| — | `haute-savoie` | livré | 0 | #699 | #87, #700, #701 | 23/11, shapefile 2023 du Département (data.gouv.fr), LO 2.0, 14 617 lignes ; 7 897 déjà dans OSM à ≥ 80 % |
| — | `gard` | livré | 0 | #870 | #87, #872 | 16/12 : data.gouv.fr enfin joignable depuis le conteneur ; trois jeux du Département (PR, GR de Pays, GR), `lov2`, GeoJSON publiés en **Lambert-93** (reprojetés à la lecture) ; 91 itinéraires, 953 lignes ; zone ajoutée au groupe Occitanie (relation 7461) |
| — | `haute-garonne` | livré | 0 | #812 | #87, #815, #816 | 07/12 : export GeoJSON du portail du Département (LO 2.0), 2 478 lignes ; zone créée (groupe « Occitanie », relation OSM 7413) |
| 17 | `calvados` | à faire | 0 | | #87 | 04/12 : « PDIPR – Département du Calvados », `lov2` (GeoJSON, GeoPackage) — **zone à créer** |
| — | `gers` | livré | 0 | | #87 | 08/12 : export GeoJSON du portail du Département (LO 2.0), 714 lignes ; zone créée (Occitanie, relation OSM 7422) ; champ `autre` (OK, RI, RD, ou vide sur 3) sans sens donné : tout montré |
| 19 | `dordogne` | en cours | 0 | | #87, #881 | 04/12 : boucles inscrites au PDIPR, Conseil départemental, `lov2` (KML, GeoPackage). **21/12** : fiche data.gouv.fr du Département (non moissonnée) relue, `lov2` ; deux GeoJSON WGS84 (848 boucles, 844 liaisons), 2 959 lignes, recoupées par le KML ; zone créée (Nouvelle-Aquitaine, relation 7375) |
| — | `loiret` | livré | 0 | | #87 | 10/12 : shapefile L93 des PR du PDIPR (data.gouv.fr, servi par le DCAT du Département, LO 2.0), 475 lignes ; zone créée (Centre-Val de Loire, relation 7440) ; métadonnées « qualité très moyenne » ; les chemins ruraux inscrits (second jeu) non pris |
| — | `alpes-de-haute-provence` | livré | 0 | | #87 | 10/12 : WFS datasud (EPSG:4326), sélection 2018 de 88 parcours, LO 2.0 (fiche data.gouv.fr du Département ; datasud demande une connexion) ; zone créée (PACA, relation 7380) ; vélo et trail signalés à Cédric |
| 22 | `guyane` | attend Cédric (#833) | 0 | | #87, #833 | 04/12 : PDIPR de la Collectivité territoriale de Guyane, `lov2` (shapefile, WFS) — Outre-mer, **zone à créer**. **11/12** : 7 des 15 traces disent venir d'OpenStreetMap — les embarquer sous la LO de la Collectivité poserait une question de licence que la routine ne tranche pas |
| — | `doubs` | livré | 0 | #844 | #87, #845, #847, #848, #849 | 13/12 : export GeoJSON du portail du Département (« CD25 »), **ODbL** — couche à part, sa propre attribution ; 1 721 lignes en cinq objets : quatre territoires (codes CCPHD, CCVM, CCDB, CCM2L — des communautés de communes d'après leurs codes, la source ne le dit pas) et un réseau équestre, pas le département entier ; zone créée (Bourgogne-Franche-Comté, relation 7462) |
| 24 | `pas-de-calais` | à faire | 0 | | #87 | 04/12 : seule une copie publiée par Madada (`fr-lo`, 2021), comme l'Allier. **08/12** : acceptée par Cédric — **zone à créer** |
| 26 | `cotes-d-armor` | à faire | 0 | | #87 | 16/12 : deux jeux du Département sur data.gouv.fr — « Itinéraires de randonnée inscrits au PDIPR » (`lov2`, servi par `datarmor.cotesdarmor.fr`, data-fair) et « Chemins ruraux inscrits » (`fr-lo`) ; formats et licence à relire au passage — **zone à créer** |
| 27 | `finistere` | à faire | 0 | | #87 | 16/12 : PDIPR du Conseil départemental sur data.gouv.fr, `lov2` (mis à jour le 28/03/2025) ; ressources à relire au passage — **zone à créer** |
| 28 | `loire-atlantique` | à faire | 0 | | #87 | 16/12 : PDIPR du Département sur data.gouv.fr, `lov2` (2021) ; ressources à relire au passage — **zone à créer** |
| — | `eure-et-loir` | livré | 0 | #855 | #87, #854, #857, #858 | 14/12 : trouvé en complétant le recensement du 04/12 ; PDIPR du Département (« CD28 »), portail `data.eurelien.fr` (joignable), LO 2.0 ; 2 301 tronçons — les chemins inscrits par les communes, pas un réseau balisé ; `propageacc` (1, 0 ou vide) sans sens donné : tout montré, question à Cédric ; zone ajoutée au groupe Centre-Val de Loire (relation 7374) |
| — | `hauts-de-seine` | livré | 0 | #862 | #87, #861, #864, #865 | 15/12 : PDIPR du Département (2019), portail `opendata.hauts-de-seine.fr`, « Licence Ouverte (Etalab) » dont l'adresse est la 1.0 (`Licence_Ouverte.pdf` de 2014) ; 1 549 tronçons de PR et de GR, pédestre, équestre et cyclable, un seul sans aucune pratique : tout montré, signalé à Cédric ; zone créée (Île-de-France, relation 7449) |

## Journal

Une ligne par passage : `AAAA-MM-JJ — zone — tentative n — résultat — PR/issues`.

- 2026-11-10 — rhone — faite à la main (#664), modèle des passages suivants.
- 2026-11-10 — loire, drome, ardeche — pas de jeu embarquable, pas un échec — bloqués, #666.
- 2026-11-10 — puy-de-dome — tentative 1 — échec : e2e `credit-peint` rouge, le crédit déplié recouvre « Ma position » (#668) ; PR brouillon, `parcours` reporté au passage suivant — #87, #668.
- 2026-11-11 — puy-de-dome — tentative 2 — verte : #668 corrigé (le crédit d'un PDIPR suit la zone peinte, le cadrage réserve le crédit déplié) ; porte complète, relecture adverse, `parcours` (Jeanine, Bernard) ; trois issues pour Cédric (#674, #675, #676) — #672 fusionnée.
- 2026-11-12 — haute-loire, cantal, vosges, haut-rhin, bas-rhin, moselle, haute-saone — pas de jeu ouvert, pas un échec — bloqués, #682.
- 2026-11-12 — allier — licence non nommée (« pas d'usage commercial ») — attend Cédric, #683.
- 2026-11-12 — **file épuisée** : plus aucune zone `à faire` ni `en cours`. La routine s'arrête là jusqu'à une décision de Cédric (#666, #682, #683, Savoie et Haute-Savoie) ou une zone ajoutée à la file.
- 2026-11-13 — file vide — aucune réponse sur #682, #683 ; catalogue régional revérifié : aucune fiche PDIPR pour la Loire, l'Ardèche, la Drôme (#666, commenté) — rien à faire, arrêt.
- 2026-11-16 — file vide — passages du 14 et du 15/11 non traités le soir même, rattrapés ensemble ; aucun changement sur `main` ni réponse sur #666, #682, #683 — rien à faire, arrêt.
- 2026-11-18 — puy-de-dome — Cédric garde les 7 boucles VTT et la boucle équestre (question ouverte depuis #672) ; passage du 17/11 rattrapé : file vide, rien d'autre.
- 2026-11-19 — Cédric valide les propositions des 12-18/11 : le lien data.gouv.fr suffit pour la date de mise à jour de la LO 1.0 (Puy-de-Dôme) ; la Meurthe-et-Moselle devient une zone et entre dans la file ; la routine continue.
- 2026-11-19 — meurthe-et-moselle — zone ajoutée (#693), licence nommée, téléchargement refusé aux robots — pas un échec — bloqué, #694. Savoie et Haute-Savoie : licence nommée par le producteur trouvée sur data.gouv.fr, question posée à Cédric.
- 2026-11-20 — file sans zone à faire — attend Cédric : Savoie et Haute-Savoie (licence nommée trouvée le 19/11), fichier de la Meurthe-et-Moselle (#694) ; rien sur Drive ni sur les issues — arrêt.
- 2026-11-21 — file sans zone à faire — toujours en attente de Cédric (Savoie, Haute-Savoie ; fichier de la Meurthe-et-Moselle, #694) — arrêt.
- 2026-11-22 — file sans zone à faire — toujours en attente de Cédric (Savoie, Haute-Savoie ; fichier de la Meurthe-et-Moselle, #694) — arrêt.
- 2026-11-23 — haute-savoie — tentative 1 — verte : shapefile 2023 intégré, projection recoupée par le KML du Département ; porte, relecture adverse, `parcours` (Jeanine, Bernard) ; issues #700 (réseau de fond suspendu à Overpass), #701 (légende) et complément de #674 — #699 fusionnée. Cédric remet la Savoie et la Haute-Savoie dans la file (« reprends les routines »).
- 2026-11-23 — savoie — tentative 1 — verte : KML du Département, lu par un nouveau lecteur (`core/kml.ts`) ; porte, relecture adverse (lecteur durci : préfixes, attributs, commentaires, CDATA, hexadécimal, zéro ligne refusé), `parcours` (Jeanine, Bernard) ; question #702 (15 objets « Entretenu = non ») ; `parcours` trouve #704 (feuille pleine : la zone choisie n'est pas cadrée, toutes zones) et complète #675 ; recouvrement OSM non mesuré (Overpass en 503) — #703.
- 2026-11-24 — file sans zone à faire — Savoie livrée la veille (#703) ; attend Cédric : #702 (Savoie, 15 objets « Entretenu = non »), #674 (Haute-Savoie, 79 tronçons « Projet » / « Hors PDIPR »), fichier de la Meurthe-et-Moselle (#694), Allier (#683) ; rien sur Drive ni sur les issues — arrêt.
- 2026-11-25 — file sans zone à faire — #704 corrigée par #706 (le cadrage de zone tient la feuille pleine) ; attend toujours Cédric : #702, #674, #694, #683 ; rien sur Drive ni sur les issues — arrêt.
- 2026-11-26 — file sans zone à faire — attend toujours Cédric : #702, #674, #694, #683 ; rien sur Drive ni sur les issues — arrêt.
- 2026-11-27 — file sans zone à faire — #709 corrige le commentaire de la légende (#701 reste ouverte, libellé à trancher) ; attend toujours Cédric : #702, #674, #694, #683 ; rien sur Drive ni sur les issues — arrêt.
- 2026-11-28 — file sans zone à faire — attend toujours Cédric : #702, #674, #694, #683 ; rien sur Drive ni sur les issues — arrêt.
- 2026-11-29 — file sans zone à faire — passage traité le 30/11 avec le suivant ; attend toujours Cédric : #702, #674, #694, #683 — arrêt.
- 2026-11-30 — file sans zone à faire — `main` vert ; attend toujours Cédric : #702, #674, #694, #683 ; rien sur Drive ni sur les issues — arrêt.
- 2026-12-01 — file sans zone à faire — `main` vert ; attend toujours Cédric : #702, #674, #694, #683 ; rien sur Drive ni sur les issues — arrêt.
- 2026-12-02 — Cédric tranche : Savoie (#702) et Haute-Savoie (question de #699) gardées telles quelles ; Allier (#683) par la copie 2020 de Madada en LO 2.0. **Correction** : du 24/11 au 01/12, ce journal citait « #674 » pour la question de la Haute-Savoie ; c'était #699 (#674 parle du crédit déplié).
- 2026-12-02 — allier — tentative 1 — shapefile 2020 intégré, projection recoupée par un calcul IGN ALG0004 indépendant (0,02 mm) ; question #772 (`INSCRIPTIO` : 76 « A déclasser », 1 « A inscrire ») ; relecture adverse (Madada nommé, « copie de janvier 2020 ») ; `parcours` (Jeanine, Bernard) : tout ce qui est propre à l'Allier est peint, et #774 (la carte ne se cadre qu'à la réponse d'Overpass, toutes zones) — #773.
- 2026-12-03 — file sans zone à faire — `main` vert ; attend Cédric : #772 (Allier, « A déclasser »), fichier de la Meurthe-et-Moselle (#694) ; rien sur Drive ni sur les issues — arrêt.
- 2026-12-04 — **file étendue à toute la France et à l'Outre-mer** (demande de Cédric) : recensement des PDIPR sur data.gouv.fr — partiel, les réponses de l'API étaient tronquées, et data.gouv.fr coupait le conteneur (lu par l'agent `web-fetch`). Dix départements ajoutés (15 à 24), la Drôme débloquée (jeu en `lov2` depuis le 29/12/2025). À compléter : Réunion, Martinique, Guadeloupe, Mayotte, et les départements que les recherches tronquées n'ont pas montrés.
- 2026-12-04 — drome, puis gard — rien de téléchargé : `www.data.gouv.fr`, `static.data.gouv.fr`, `geoflux.ladrome.fr` et `sig.gard.fr` ferment le tunnel du conteneur (`ws_closed_mid_exchange`) alors que d'autres sites répondent ; réseau de l'environnement sans restriction. Licences relues par l'agent `web-fetch` (Drôme et Gard en `lov2`) — portail injoignable, pas un échec ; la Drôme reste première au prochain passage.
- 2026-12-05, 2026-12-06 — passages non traités le soir même (session indisponible), rattrapés le 07/12.
- 2026-12-07 — drome, gard — toujours injoignables depuis le conteneur (data.gouv.fr, `geoflux.ladrome.fr`, `sig.gard.fr`) — pas un échec, ils gardent leur rang.
- 2026-12-07 — haute-garonne — tentative 1 — export GeoJSON du portail du Département (joignable, lui), LO 2.0 lue sur sa fiche ; zone créée dans la même PR (groupe « Occitanie ») ; porte verte, relecture adverse (« premier département », pas « première zone »), `parcours` (Jeanine, Bernard) : #815 (le « + » sort de la zone au téléphone), #816 (« Autour de <ville> » sans réseau de fond) ; CI `sources` rouge à cause d'une page d'erreur d'Overpass (#813, corrigé par #817) — #812.
- 2026-12-08 — Cédric tranche : Allier (#772) gardé tel quel ; Pas-de-Calais accepté par la copie Madada, passe `à faire`.
- 2026-12-08 — drome, gard, calvados — injoignables depuis le conteneur (data.gouv.fr, `geoflux.ladrome.fr`, `sig.gard.fr`, `data.calvados.fr`) — pas un échec.
- 2026-12-08 — gers — tentative 1 — export GeoJSON du portail du Département (LO 2.0) ; zone créée (Occitanie) ; « Données et licences » factorisé (cinq départements dits par la même phrase) pour tenir sous son plafond.
- 2026-12-09 — drome, gard, calvados — toujours injoignables depuis le conteneur — pas un échec.
- 2026-12-09/10 — loiret — tentative 1 — shapefile intégré le 09/12 au soir, perdu avant d'être poussé (conteneur remplacé), refait le 10/12 ; zone créée (Centre-Val de Loire).
- 2026-12-10 — loiret — #827 fusionnée ; `parcours` : #828 (le (i) recouvre la fin du lien du crédit au téléphone, toutes zones).
- 2026-12-10 — drome, gard, calvados — toujours injoignables depuis le conteneur — pas un échec.
- 2026-12-10/11 — alpes-de-haute-provence — tentative 1 — WFS de datasud ; zone créée (PACA) ; la liste `TRONCONS_SANS_NOM` sort du composant (`reseauxDepartementaux.donnees.ts`) pour qu'il cesse de grossir. Session suspendue près de vingt heures entre le premier commit refusé (contour manquant) et sa reprise.
- 2026-12-11 — guyane — 7 des 15 traces du jeu disent venir d'OpenStreetMap : licence à trancher par Cédric — attend Cédric, #833.
- 2026-12-11/13 — doubs — tentative 1 — export GeoJSON du portail du Département (ODbL) ; zone créée (Bourgogne-Franche-Comté). Passage interrompu deux fois (arrêts du conteneur de plusieurs heures) ; branche recréée le 12/12, poussée dès les tests verts.
- 2026-12-13 — doubs — porte verte ; relecture adverse (dates alignées, « territoires » plutôt que « communautés de communes », que la source ne dit pas) ; question #845 (dire que le jeu ODbL embarqué est simplifié ?) ; `parcours` (Jeanine, Bernard ; Overpass injoignable, état chargé vu sur une fixture) : #847 (réseau de fond non peint après rechargement, petits jeux, et le témoin e2e ne le voit pas), #848 (indicateur de chargement masqué au téléphone), #849 (territoires du Doubs non nommés ; îlot sud sous le guide) ; compléments sur #774 et #701 — #844.
- 2026-12-13 — passage non traité le soir même, rattrapé avec celui du 14/12.
- 2026-12-14 — drome, gard, calvados, dordogne, pas-de-calais — toujours injoignables depuis le conteneur (data.gouv.fr et portails) — pas un échec. Aucune réponse sur #833, #845, #694, #816.
- 2026-12-14 — recensement du 04/12 complété par l'agent `web-fetch` (data.gouv.fr, réponses toujours tronquées) : Eure-et-Loir (LO 2.0, portail du Département joignable) et Hauts-de-Seine (`fr-lo`, 2019) ajoutés ; un troisième jeu (« Ressourcerie datalocale », licence non spécifiée, département non dit) écarté.
- 2026-12-14/15 — eure-et-loir — tentative 1 — export GeoJSON du portail du Département ; zone ajoutée au groupe Centre-Val de Loire. Session suspendue dix heures entre la préparation et le premier commit.
- 2026-12-15 — eure-et-loir — porte verte ; relecture adverse (le test compte les 2 301 tronçons) ; question #854 (`propageacc`) ; `parcours` (Jeanine sur tablette, Bernard au PC ; Overpass injoignable, état chargé vu sur une fixture) : #857 (la légende dit « réseau balisé » sur des chemins inscrits), #858 (le message d'erreur décale la liste des zones), complément de #848 (bandeau caché au PC aussi) ; #847 ne se reproduit pas ici — #855.
- 2026-12-15/16 — hauts-de-seine — tentative 1 — export GeoJSON du portail du Département ; zone créée (Île-de-France) ; dit par la phrase commune (`TRONCONS_SANS_NOM`), le composant ne grossit pas. Session suspendue vingt heures entre la préparation et le premier commit.
- 2026-12-16 — hauts-de-seine — porte verte ; relecture adverse (la fiche ne dit pas « balisé » : crédit « Itinéraires inscrits », et la phrase commune accepte un libellé propre) ; question #861 (cyclable, équestre, tronçon sans pratique) ; `parcours` (Zoé, Bernard au PC et au téléphone ; Overpass injoignable, fixture) : #864 (les liens du crédit quittent l'application), #865 (liste des zones à 280 px en gros texte, licence à 5-10 écrans) ; compléments sur #857 et #828 — #862.
- 2026-12-16 — drome — `www.data.gouv.fr` et `static.data.gouv.fr` répondent pour la première fois depuis le 04/12, mais la Drôme ne publie son PDIPR qu'en WFS sur `geoflux.ladrome.fr`, toujours injoignable — pas un échec, elle garde son rang.
- 2026-12-16 — recensement relu sur l'API de data.gouv.fr, cette fois sans troncature (29 jeux « pdipr ») : candidats nouveaux pour la file — Côtes-d'Armor (deux jeux, `lov2` et `fr-lo`), Finistère (`lov2`), Loire-Atlantique (`lov2`, 2021). À ajouter à la file au prochain passage.
- 2026-12-16/17 — gard — tentative 1 — trois GeoJSON en Lambert-93 : la lecture des sources apprend les adresses multiples (`urls`) et la reprojection (`projection`), le contrôle hebdomadaire des sources lit chaque adresse ; zone ajoutée au groupe Occitanie. Session suspendue dix heures entre la préparation et le premier commit.
- 2026-12-17 — gard — porte verte ; relecture adverse (la lecture refuse désormais un fichier qui ne déclare pas le Lambert-93) ; `parcours` (Théo au téléphone et au PC, Jeanine sur tablette ; Overpass injoignable, fixture) : le réseau tombe au bon endroit (Nîmes, Alès, Le Vigan, Uzès ; rien à Montpellier, Orange, Millau), rien de neuf propre au Gard ; #872 (replier la feuille ne recadre pas, toutes zones) — #870.
- 2026-12-17 → 2026-12-20 — passages non traités : la session de la routine avait saturé son contexte (Cédric, 21/12 : repartir d'un contexte propre). Rien n'était resté ouvert ni non poussé ; `main` vert.
- 2026-12-21 — file complétée par le recensement du 16/12 (Côtes-d'Armor, Finistère, Loire-Atlantique, rangs 26 à 28). Au prochain passage : retester d'abord **tous** les hôtes de la file (data.gouv.fr est de nouveau intermittent le 21/12), puis la Drôme, le Calvados, la Dordogne, le Pas-de-Calais, et seulement ensuite les rangs 26 à 28.
- 2026-12-21 — hôtes retestés : `datarmor.cotesdarmor.fr`, `data.loire-atlantique.fr`, `www.dordogne.fr` répondent ; `geoflux.ladrome.fr` (Drôme) et `data.calvados.fr` (Calvados) toujours injoignables — pas un échec, ils gardent leur rang ; data.gouv.fr intermittent (un essai sur deux). Candidat nouveau vu dans le recensement : Loir-et-Cher (« chemins de randonnée pédestre inscrits au PDIPR », `fr-lo`, 2021, shapefile sur `sig.pilote41.fr`, qui rend 403) — à ajouter à la file au prochain recensement.
- 2026-12-21 — dordogne — tentative 1 — boucles et liaisons du Conseil départemental (data.gouv.fr, `lov2`), GeoJSON WGS84, recoupées par le KML ; zone créée (groupe Nouvelle-Aquitaine) ; porte verte (592 e2e) ; relecture adverse : 4 tracés « SityTrail » sans type dans le jeu des boucles, montrés, question à Cédric (#881) ; « nommées à la source » nuancé.
