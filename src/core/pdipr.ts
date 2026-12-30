import type { Feature, FeatureCollection, LineString } from 'geojson'
import { isWgs84Coordinate } from './geo.ts'
import type { LonLat } from './types.ts'
import {
  DEPARTEMENT_AIN,
  DEPARTEMENT_ALPES_DE_HAUTE_PROVENCE,
  DEPARTEMENT_ALLIER,
  DEPARTEMENT_COTES_D_ARMOR,
  DEPARTEMENT_DORDOGNE,
  DEPARTEMENT_DOUBS,
  DEPARTEMENT_CHARENTE,
  DEPARTEMENT_HERAULT,
  DEPARTEMENT_INDRE_ET_LOIRE,
  DEPARTEMENT_MAINE_ET_LOIRE,
  DEPARTEMENT_PYRENEES_ATLANTIQUES,
  DEPARTEMENT_LOIR_ET_CHER,
  DEPARTEMENT_DROME,
  DEPARTEMENT_CALVADOS,
  DEPARTEMENT_SAONE_ET_LOIRE,
  DEPARTEMENT_FINISTERE,
  DEPARTEMENT_LOIRE_ATLANTIQUE,
  DEPARTEMENT_EURE_ET_LOIR,
  DEPARTEMENT_GARD,
  DEPARTEMENT_HAUTS_DE_SEINE,
  DEPARTEMENT_GERS,
  DEPARTEMENT_HAUTE_GARONNE,
  DEPARTEMENT_LOIRET,
  DEPARTEMENT_HAUTE_SAVOIE,
  DEPARTEMENT_ISERE,
  DEPARTEMENT_PAS_DE_CALAIS,
  DEPARTEMENT_PUY_DE_DOME,
  DEPARTEMENT_RHONE,
  DEPARTEMENT_SAVOIE,
  type Credit,
} from '../lib/attribution.ts'

/**
 * Les PDIPR ouverts des départements, comme **réseau de fond** (issue #87).
 *
 * ## Pourquoi pas des itinéraires
 *
 * Le jeu de l'Isère (Licence Ouverte 2.0, © Département de l'Isère) compte
 * 16 862 tronçons « poteau à poteau », mesuré le 18/10 sur l'export réel
 * (le fichier livré, `public/data/pdipr-isere.json`, porte 15 313 lignes,
 * mesuré le 16/12 ; l'écart n'est pas expliqué) :
 * chacun ne porte qu'une géométrie et le nom de sa collectivité
 * gestionnaire — ni nom de parcours, ni ref GR/PR, ni réseau. Les boucles de
 * la Métropole (`core/boucles.ts`) deviennent des itinéraires parce que
 * chaque objet y **est** une boucle nommée ; ici, en faire des itinéraires
 * supposerait d'inventer leurs limites et leurs noms. Cédric a tranché le
 * 18/10 : on les montre, on ne les compte pas — pas de pourcentage, pas
 * d'appariement GPS.
 *
 * Une source = une couche = son attribution : rien ici ne se mêle aux
 * données d'OpenStreetMap.
 */

/** Un rectangle en degrés WGS84. */
interface Emprise {
  readonly ouest: number
  readonly est: number
  readonly sud: number
  readonly nord: number
}

/**
 * L'emprise de l'Isère, à quelques kilomètres près.
 *
 * Elle n'est pas là pour découper au cordeau : elle écarte une géométrie
 * **reprojetée de travers**. Mesuré le 18/10 sur l'export réel : les 2 102
 * tronçons de Grenoble-Alpes Métropole — 12 % du jeu, et aucun de valide —
 * tombent tous en un amas de quelques mètres à 9,9° O, 8,3° N, au large de
 * l'Afrique de l'Ouest. Des coordonnées WGS84 parfaitement valides en
 * apparence, que `isWgs84Coordinate` laisse passer et que la carte aurait
 * peintes dans l'océan.
 *
 * Les tronçons valides s'étendent de 4,765 à 6,337° E et de 44,700 à
 * 45,878° N : la marge d'environ 5 km tout autour ne change rien à ce qui
 * est retenu aujourd'hui, et laisse passer un tronçon frontalier qu'une
 * prochaine extraction ajouterait.
 */
const EMPRISE_ISERE: Emprise = { ouest: 4.7, est: 6.4, sud: 44.65, nord: 45.93 }

/**
 * L'emprise de l'Ain, à environ 5 km près.
 *
 * Mesurée le 21/10 sur l'export réel (data.gouv.fr, jeu « PDIPR
 * itinéraire ») : les 483 boucles s'étendent de 4,729 à 6,163° E et de
 * 45,630 à 46,514° N, toutes valides — rien n'y est reprojeté de travers,
 * contrairement à l'Isère. L'emprise sert donc ici de garde, pas de filtre.
 */
const EMPRISE_AIN: Emprise = { ouest: 4.66, est: 6.23, sud: 45.58, nord: 46.56 }

/**
 * L'emprise du Rhône, Métropole de Lyon comprise, à environ 5 km près.
 *
 * Mesurée le 09/11 sur le jeu reçu du Département (shapefile Lambert-93,
 * reprojeté par `core/lambert93.ts`) : les 12 608 objets du
 * shapefile (12 623 lignes, certains en plusieurs parties) s'étendent de
 * 4,246 à 5,154° E et de 45,541 à 46,306° N, tous valides. Garde, pas filtre,
 * comme pour l'Ain.
 */
const EMPRISE_RHONE: Emprise = { ouest: 4.18, est: 5.22, sud: 45.49, nord: 46.36 }

/**
 * L'emprise du Puy-de-Dôme, à environ 5 km près.
 *
 * Mesurée le 10/11 sur l'export WFS du CRAIG (EPSG:4326, reprojeté par le
 * serveur ; recoupé à 5 mm près par `core/lambert93.ts` sur le GeoPackage
 * Lambert-93 du même jeu) : les 442 itinéraires (745 parties) s'étendent de
 * 2,414 à 3,997° E et de 45,155 à 46,237° N, tous valides. Le sud passe
 * l'emprise de la zone (45,287° N, `core/emprisesDeZone.donnees.ts`) : des
 * itinéraires du Département sortent du département. Garde, pas filtre,
 * comme pour l'Ain et le Rhône.
 */
const EMPRISE_PUY_DE_DOME: Emprise = { ouest: 2.35, est: 4.06, sud: 45.11, nord: 46.28 }

/**
 * L'emprise de la Haute-Savoie, à environ 5 km près.
 *
 * Mesurée le 23/11 sur le shapefile du Département (Lambert-93, reprojeté
 * par `core/lambert93.ts` et recoupé point pour point par le KML du même
 * jeu, écart nul au mètre) : les 14 515 tronçons (14 617 lignes)
 * s'étendent de 5,806 à 6,986° E et de 45,677 à 46,408° N, tous valides.
 * Garde, pas filtre.
 */
const EMPRISE_HAUTE_SAVOIE: Emprise = { ouest: 5.74, est: 7.05, sud: 45.63, nord: 46.46 }

/**
 * L'emprise de la Savoie, à environ 5 km près.
 *
 * Mesurée le 23/11 sur le KML du Département (WGS84, rien à reprojeter ;
 * compté une seconde fois par une lecture XML indépendante de
 * `core/kml.ts`, mêmes 4 289 lignes et 665 116 points) : les lignes
 * s'étendent de 5,622 à 7,150° E et de 45,052 à 45,939° N, toutes valides.
 * Garde, pas filtre.
 */
const EMPRISE_SAVOIE: Emprise = { ouest: 5.55, est: 7.22, sud: 45.0, nord: 45.99 }

/**
 * L'emprise de l'Allier, à environ 5 km près.
 *
 * Mesurée le 02/12 sur le shapefile 2020 (Lambert-93, reprojeté par
 * `core/lambert93.ts` et recoupé par un calcul indépendant selon l'algorithme
 * IGN ALG0004 : écart de 0,02 mm au plus sur 17 points) : les 6 280 lignes
 * s'étendent de 2,277 à 3,999° E et de 45,935 à 46,804° N, toutes valides.
 * Garde, pas filtre.
 */
const EMPRISE_ALLIER: Emprise = { ouest: 2.21, est: 4.07, sud: 45.89, nord: 46.85 }

/**
 * L'emprise de la Haute-Garonne, à environ 5 km près.
 *
 * Mesurée le 07/12 sur l'export GeoJSON du portail du Conseil départemental
 * (WGS84, rien à reprojeter) : les 2 478 lignes s'étendent de 0,490 à
 * 2,053° E et de 42,693 à 43,889° N, toutes valides — l'est dépasse de
 * quelque 330 m la limite OSM du département (2,048° E, relation 7413) :
 * des tronçons du Département sortent du département, comme dans le
 * Puy-de-Dôme. Garde, pas filtre.
 */
const EMPRISE_HAUTE_GARONNE: Emprise = { ouest: 0.43, est: 2.12, sud: 42.64, nord: 43.94 }

/**
 * L'emprise du Gers, à environ 5 km près.
 *
 * Mesurée le 08/12 sur l'export GeoJSON du portail du Département (WGS84,
 * rien à reprojeter) : les 714 lignes s'étendent de 0,246° O à 1,191° E et
 * de 43,494 à 44,078° N, toutes valides. Garde, pas filtre.
 */
const EMPRISE_GERS: Emprise = { ouest: -0.31, est: 1.26, sud: 43.44, nord: 44.13 }

/**
 * L'emprise du Loiret, à environ 5 km près.
 *
 * Mesurée le 10/12 sur le shapefile du Département (Lambert-93, reprojeté
 * par `core/lambert93.ts` et recoupé par un calcul indépendant selon
 * l'algorithme IGN ALG0004 : 0,02 mm au plus sur 18 points) : les 475
 * lignes s'étendent de 1,688 à 3,112° E et de 47,491 à 48,264° N, toutes
 * valides. Garde, pas filtre.
 */
const EMPRISE_LOIRET: Emprise = { ouest: 1.62, est: 3.18, sud: 47.44, nord: 48.31 }

/**
 * L'emprise des Alpes-de-Haute-Provence, à environ 5 km près.
 *
 * Mesurée le 10/12 sur l'export WFS de datasud (EPSG:4326, reprojeté par le
 * serveur depuis le Lambert-93 du jeu) : les 88 parcours s'étendent de 5,581
 * à 6,934° E et de 43,693 à 44,594° N, tous valides. Garde, pas filtre.
 */
const EMPRISE_ALPES_DE_HAUTE_PROVENCE: Emprise = { ouest: 5.52, est: 7.0, sud: 43.64, nord: 44.64 }

/**
 * L'emprise du Doubs, à environ 5 km près.
 *
 * Mesurée le 11/12 sur l'export GeoJSON du portail du Département (WGS84) :
 * les 1 721 lignes s'étendent de 5,714 à 6,914° E et de 46,710 à 47,409° N,
 * toutes valides. Garde, pas filtre.
 */
const EMPRISE_DOUBS: Emprise = { ouest: 5.65, est: 6.98, sud: 46.66, nord: 47.46 }

/**
 * L'emprise de l'Eure-et-Loir, à environ 5 km près.
 *
 * Mesurée le 14/12 sur l'export GeoJSON du portail du Département (WGS84) :
 * les 2 301 lignes s'étendent de 0,790 à 1,839° E et de 47,958 à 48,927° N,
 * toutes valides. Garde, pas filtre.
 */
const EMPRISE_EURE_ET_LOIR: Emprise = { ouest: 0.72, est: 1.91, sud: 47.91, nord: 48.97 }

/**
 * L'emprise des Hauts-de-Seine, à environ 5 km près.
 *
 * Mesurée le 15/12 sur l'export GeoJSON du portail du Département (WGS84) :
 * les 1 549 lignes s'étendent de 2,137 à 2,336° E et de 48,740 à 48,949° N,
 * toutes valides. Garde, pas filtre.
 */
const EMPRISE_HAUTS_DE_SEINE: Emprise = { ouest: 2.07, est: 2.41, sud: 48.69, nord: 49.0 }

/**
 * L'emprise du Gard, à environ 5 km près.
 *
 * Mesurée le 16/12 sur les trois GeoJSON du Département, publiés en
 * Lambert-93 et reprojetés par `core/lambert93.ts` : les 953 lignes
 * s'étendent de 3,324 à 4,807° E et de 43,537 à 44,438° N, toutes valides.
 * Garde, pas filtre.
 */
const EMPRISE_GARD: Emprise = { ouest: 3.26, est: 4.87, sud: 43.49, nord: 44.48 }

/**
 * L'emprise de la Dordogne, à environ 5 km près.
 *
 * Mesurée le 21/12 sur les deux GeoJSON du Département (WGS84) : les 2 959
 * lignes des boucles et des liaisons s'étendent de −0,0004 à 1,446° E et de
 * 44,590 à 45,696° N, toutes valides. Garde, pas filtre.
 */
const EMPRISE_DORDOGNE: Emprise = { ouest: -0.07, est: 1.52, sud: 44.53, nord: 45.76 }

/**
 * L'emprise des Côtes-d'Armor, à environ 5 km près.
 *
 * Mesurée le 22/12 sur l'export GeoJSON du portail du Département (WGS84,
 * reprojeté par le portail depuis le Lambert-93 du fichier déposé) : les
 * 1 127 lignes s'étendent de −3,665 à −1,926° E et de 48,084 à 48,868° N,
 * toutes valides. Garde, pas filtre.
 */
const EMPRISE_COTES_D_ARMOR: Emprise = { ouest: -3.74, est: -1.85, sud: 48.03, nord: 48.92 }

/**
 * L'emprise du Finistère, à environ 5 km près.
 *
 * Mesurée le 25/12 sur la couche `cd29:pdipr_29` demandée en Lambert-93 puis
 * reprojetée : les 553 lignes s'étendent de −4,966 à −3,398° E et de 47,763 à
 * 48,750° N, toutes valides. Garde, pas filtre.
 */
const EMPRISE_FINISTERE: Emprise = { ouest: -5.04, est: -3.33, sud: 47.72, nord: 48.8 }

/**
 * Ce que le Département dit d'un tronçon qui n'est plus, ou pas encore, un
 * chemin à suivre : ancien tracé, délibération défavorable, à créer, passage
 * refusé ou annulé, supprimé (#960, décision de Cédric le 28/12). « Anvien »
 * est une faute du fichier.
 */
const SIGNALE_PAS_DE_CALAIS = /an[cv]ien (trac|tron)|défavorable|à créer|refus|annulé|supprimé/i

/**
 * L'emprise du Pas-de-Calais, à environ 5 km près.
 *
 * Mesurée le 26/12 par un calcul IGN ALG0004 sur le shapefile Lambert-93 :
 * les 7 144 lignes s'étendent de 1,563 à 3,141° E et de 50,044 à 50,954° N.
 * Garde, pas filtre.
 */
const EMPRISE_PAS_DE_CALAIS: Emprise = { ouest: 1.49, est: 3.21, sud: 50.0, nord: 51.0 }

/**
 * L'emprise de la Loire-Atlantique, à environ 5 km près.
 *
 * Mesurée le 27/12 sur l'export GeoJSON : les 256 764 points s'étendent de
 * −2,559 à −0,930° E et de 46,922 à 47,804° N. Garde, pas filtre.
 */
const EMPRISE_LOIRE_ATLANTIQUE: Emprise = { ouest: -2.63, est: -0.86, sud: 46.87, nord: 47.85 }

/**
 * L'emprise de la zone Charente, à environ 5 km près, mesurée le 28/12 sur le jeu
 * lui-même. Garde, pas filtre.
 */
const EMPRISE_CHARENTE: Emprise = { ouest: -0.49, est: 0.96, sud: 45.17, nord: 46.12 }

/**
 * L'emprise de la zone Hérault, à environ 5 km près, mesurée le 28/12 sur le jeu
 * lui-même. Garde, pas filtre.
 */
const EMPRISE_HERAULT: Emprise = { ouest: 2.45, est: 4.26, sud: 43.17, nord: 43.98 }

/**
 * L'emprise de la zone Indre-et-Loire, à environ 5 km près, mesurée le 28/12 sur le jeu
 * lui-même. Garde, pas filtre.
 */
const EMPRISE_INDRE_ET_LOIRE: Emprise = { ouest: -0.01, est: 1.43, sud: 46.7, nord: 47.74 }

/**
 * L'emprise de la zone Maine-et-Loire, à environ 5 km près, mesurée le 28/12 sur le jeu
 * lui-même. Garde, pas filtre.
 */
const EMPRISE_MAINE_ET_LOIRE: Emprise = { ouest: -1.41, est: 0.29, sud: 46.95, nord: 47.84 }

/**
 * L'emprise de la zone Pyrénées-Atlantiques, à environ 5 km près, mesurée le 29/12 sur le jeu
 * lui-même. Garde, pas filtre.
 */
const EMPRISE_PYRENEES_ATLANTIQUES: Emprise = { ouest: -1.82, est: 0.05, sud: 42.89, nord: 43.62 }

/**
 * L'emprise de la zone Loir-et-Cher, à environ 5 km près, mesurée le 29/12 sur le jeu
 * lui-même. Garde, pas filtre.
 */
const EMPRISE_LOIR_ET_CHER: Emprise = { ouest: 0.51, est: 2.31, sud: 47.14, nord: 48.18 }

/**
 * L'emprise de la zone Saône-et-Loire, à environ 5 km près, mesurée le 30/12 sur le jeu
 * lui-même. Garde, pas filtre.
 */
const EMPRISE_SAONE_ET_LOIRE: Emprise = { ouest: 3.62, est: 5.1, sud: 46.16, nord: 46.99 }

/**
 * L'emprise de la zone Drôme, à environ 5 km près, mesurée le 30/12 sur le jeu
 * lui-même. Garde, pas filtre.
 */
const EMPRISE_DROME: Emprise = { ouest: 4.63, est: 5.75, sud: 44.11, nord: 45.36 }

/**
 * L'emprise de la zone Calvados, à environ 5 km près, mesurée le 30/12 sur le jeu
 * lui-même. Garde, pas filtre.
 */
const EMPRISE_CALVADOS: Emprise = { ouest: -1.21, est: 0.52, sud: 48.71, nord: 49.47 }

/**
 * Ce que le producteur dit d'un objet, quand il le dit : les propriétés
 * brutes de l'export, que seul le script de préparation voit.
 */
type Proprietes = Readonly<Record<string, unknown>> | null | undefined

/** Un jeu PDIPR embarqué : son fichier, relatif à la base du site, son emprise, son crédit. */
interface JeuPdipr {
  readonly fichier: string
  readonly emprise: Emprise
  /**
   * Ce que la carte doit au Département quand ce jeu est peint, et alors
   * seulement (#668). Porté par le jeu plutôt que par une seconde liste
   * indexée par zone : deux listes des mêmes zones finissent par diverger
   * (CLAUDE.md §4ter).
   */
  readonly credit: Credit
  /**
   * Ce que le producteur demande d'écarter, lu sur les propriétés de
   * l'export. Appliqué **à la préparation seulement** : le fichier embarqué
   * ne porte plus que la géométrie (`scripts/preparer-pdipr.mjs`), il n'y a
   * plus rien à relire dans le navigateur.
   */
  readonly retenir?: (proprietes: Proprietes) => boolean
}

/**
 * Ce que le Loir-et-Cher écrit en texte libre (`observatio`) d'un tronçon qui
 * n'est plus marchable ou pas encore inscrit : la règle que Cédric a choisie
 * pour le Pas-de-Calais (#960), avec les mots de ce jeu-ci.
 */
const SIGNALE_LOIR_ET_CHER =
  /priv|disparu|int[ée]rrompu|supprimer|non inscrit|inexistant|clôtur|grillage|impossible|appartient désormais|à faire adopter|échangeur/i

/**
 * Ce que le Calvados écrit dans le nom d'un chemin (`pdipr_tex`) qui n'est
 * plus marchable ou doit quitter le plan : la règle de #960. « désincrire »
 * est la graphie du jeu. « a revoir » et « n'existe pas au cadastre » parlent
 * du statut foncier, pas du chemin : ils restent.
 */
const SIGNALE_CALVADOS = /supprimer|d[ée]sins?crire|impraticable/i

/**
 * L'Isère depuis le 18/10 ; l'Ain depuis le 21/10, quand data.gouv.fr a de
 * nouveau répondu (il coupait les connexions le 18 — on n'embarque pas un
 * jeu qu'on n'a pas lu) ; le Rhône depuis le 09/11 ; le Puy-de-Dôme depuis le
 * 10/11 ; la Haute-Savoie et la Savoie depuis le 23/11 ; l'Allier depuis le
 * 02/12 ; la Haute-Garonne depuis le 07/12 ; le Gers
 * depuis le 08/12 ; le Loiret depuis le 10/12 ; les
 * Alpes-de-Haute-Provence depuis le 11/12 ; le Doubs depuis le 13/12 ;
 * l'Eure-et-Loir depuis le 14/12 ; les Hauts-de-Seine depuis le 15/12 ; le
 * Gard depuis le 16/12 ; la Dordogne depuis le 21/12 ; les Côtes-d'Armor
 * depuis le 22/12 ; le Finistère depuis le 25/12 ; la Loire-Atlantique depuis
 * le 27/12 ; la Charente, l'Hérault, l'Indre-et-Loire et le Maine-et-Loire
 * depuis le 28/12 ; les Pyrénées-Atlantiques et le Loir-et-Cher depuis le
 * 29/12 ; la Saône-et-Loire, la Drôme et le Calvados depuis le 30/12.
 *
 * L'Ain publie des **boucles nommées**, pas des tronçons, et elles
 * pourraient devenir des itinéraires comme celles de la Métropole. Elles
 * restent pourtant en fond : 81 des 483 sont déjà dans OpenStreetMap
 * (couvertes à ≥ 80 % par des chemins PR, mesuré le 21/10, #574), et les
 * compter supposerait une règle de dédoublonnage dont le seuil change les
 * pourcentages — il est à Cédric (§2).
 *
 * Seules les boucles que le Département marque `g_diffusion = OUI` sont
 * reprises : 480 sur 483, les trois autres n'en disent rien.
 */
const JEUX_PAR_ZONE: Readonly<Record<string, JeuPdipr>> = {
  isere: { fichier: 'data/pdipr-isere.json', emprise: EMPRISE_ISERE, credit: DEPARTEMENT_ISERE },
  ain: {
    fichier: 'data/pdipr-ain.json',
    emprise: EMPRISE_AIN,
    credit: DEPARTEMENT_AIN,
    retenir: (proprietes) => proprietes?.['g_diffusion'] === 'OUI',
  },
  /*
    Le Rhône depuis le 09/11, reçu par courriel (`scripts/sources-pdipr.mjs`).
    Des tronçons, comme l'Isère, classés « Réseau touristique » ou
    « Réserve » : les deux sont montrés (décision de Cédric du 09/11), sans
    règle `retenir`.
  */
  rhone: { fichier: 'data/pdipr-rhone.json', emprise: EMPRISE_RHONE, credit: DEPARTEMENT_RHONE },
  /*
    Le Puy-de-Dôme depuis le 10/11, par le WFS du CRAIG
    (`scripts/sources-pdipr.mjs`). Des itinéraires entiers et nommés, comme
    l'Ain (le nom ne survit pas à la préparation), tous `INSCRIT_PD = Oui` : aucun champ de diffusion, donc pas de
    règle `retenir`. Les sept boucles VTT et la boucle équestre
    (`TYPE_ITI`) sont montrées avec le reste : c'est le PDIPR tel que le
    Département le publie, et Cédric a confirmé le 18/11 qu'on les garde.
  */
  'puy-de-dome': {
    fichier: 'data/pdipr-puy-de-dome.json',
    emprise: EMPRISE_PUY_DE_DOME,
    credit: DEPARTEMENT_PUY_DE_DOME,
  },
  /*
    La Haute-Savoie depuis le 23/11 : un shapefile de data.gouv.fr
    (`scripts/sources-pdipr.mjs`). Des tronçons, comme le Rhône, mais
    chacun nommé par les itinéraires qu'il porte (`itineraire`, séparés par
    « | », 1 793 valeurs : « GR96 », « GRP TPMB »…) — les noms ne survivent
    pas à la préparation. Aucun champ de diffusion : `label` dit le balisage
    (GR, GRP, « Sans label »…). Tout est montré, sans règle `retenir`, y
    compris 79 tronçons dont **tous** les itinéraires se disent « Projet … »
    (74) ou « … Hors PDIPR » (5) ; 66 autres en portent un aussi, à côté d'un
    itinéraire inscrit. Mesuré le 23/11 ; Cédric les garde (02/12, réponse
    à la question posée dans #699, consignée sur #87).
  */
  'haute-savoie': {
    fichier: 'data/pdipr-haute-savoie.json',
    emprise: EMPRISE_HAUTE_SAVOIE,
    credit: DEPARTEMENT_HAUTE_SAVOIE,
  },
  /*
    La Savoie depuis le 23/11 : le KML « PDIPR73 » de data.gouv.fr
    (`scripts/sources-pdipr.mjs`). 1 196 objets, tous `Type = PDIPR`, dont
    65 sans géométrie ; aucun champ de diffusion. `Entretenu` vaut « non »
    sur 15 d'entre eux : ils sont montrés avec le reste, sans règle
    `retenir` — c'est le fichier que le Département diffuse (« diffpub ») ;
    Cédric les garde (02/12, #702).
  */
  savoie: {
    fichier: 'data/pdipr-savoie.json',
    emprise: EMPRISE_SAVOIE,
    credit: DEPARTEMENT_SAVOIE,
  },
  /*
    L'Allier depuis le 02/12 : la copie 2020 du shapefile du Département,
    obtenue par une demande CADA et publiée par Madada sur data.gouv.fr en
    Licence Ouverte 2.0 — le jeu 2024 du CRAIG interdit l'usage commercial.
    Choix de Cédric le 02/12 (#683). Des tronçons nommés par commune
    (`NOM`, `COMMUNE`), noms perdus à la préparation. `INSCRIPTIO` classe
    les 6 149 objets : 6 072 « Inscrit », 76 « A déclasser », 1 « A
    inscrire ». Tout est montré, sans règle `retenir` : Cédric les garde
    (08/12, #772).
  */
  allier: {
    fichier: 'data/pdipr-allier.json',
    emprise: EMPRISE_ALLIER,
    credit: DEPARTEMENT_ALLIER,
  },
  /*
    La Haute-Garonne depuis le 07/12, par l'export GeoJSON du portail du
    Conseil départemental (`scripts/sources-pdipr.mjs`). 2 425 tronçons
    rattachés à 138 itinéraires nommés (`nom_itineraire`, perdu à la
    préparation), sur 175 communes. Aucun champ de diffusion :
    `type_itineraire` dit le balisage (1 766 PR, 528 GR, et 131 autres —
    « AUTRE », « RPV », « 3RNM », « RPE », « CR », ou vide). Tout est montré,
    sans règle `retenir`, comme Cédric l'a fait pour les boucles VTT et
    équestres du Puy-de-Dôme.
  */
  'haute-garonne': {
    fichier: 'data/pdipr-haute-garonne.json',
    emprise: EMPRISE_HAUTE_GARONNE,
    credit: DEPARTEMENT_HAUTE_GARONNE,
  },
  /*
    Le Gers depuis le 08/12, par l'export GeoJSON du portail du Département
    (`scripts/sources-pdipr.mjs`). 706 tronçons, dont 4 sans géométrie,
    numérotés par sentier et par commune (`sentier`, `nom_comm`, perdus à la
    préparation). Aucun champ de diffusion. Un champ `autre` vaut « OK »
    (521), « RI » (94), « RD » (88) ou rien (3), et la fiche n'en donne pas
    le sens :
    tout est montré, sans règle `retenir`, comme Cédric l'a décidé chaque
    fois qu'un jeu portait un classement (Savoie, Haute-Savoie, Allier).
  */
  gers: {
    fichier: 'data/pdipr-gers.json',
    emprise: EMPRISE_GERS,
    credit: DEPARTEMENT_GERS,
  },
  /*
    Le Loiret depuis le 10/12 : le shapefile des itinéraires de petite
    randonnée du PDIPR, publié par le Département (data.gouv.fr,
    `scripts/sources-pdipr.mjs`). 405 tracés pour 397 itinéraires codés (`ITINERAIRE` :
    « D20 », « L12 variante »…), perdus à la préparation ; aucun champ de
    diffusion. Les métadonnées du fichier (2016) avertissent : « qualité très
    moyenne, à utiliser avec précaution » — le réseau n'est qu'un fond,
    montré, hors du pourcentage de la zone (#909 le compte à part) ; l'avertissement est dit à Cédric.
  */
  loiret: {
    fichier: 'data/pdipr-loiret.json',
    emprise: EMPRISE_LOIRET,
    credit: DEPARTEMENT_LOIRET,
  },
  /*
    Les Alpes-de-Haute-Provence depuis le 11/12 (mesurées le 10/12) : non pas le réseau entier,
    mais une **sélection** de 88 parcours du PDIPR (2018), nommés et décrits
    (durée, difficulté…), servie en WFS par datasud
    (`scripts/sources-pdipr.mjs`). Comme les itinéraires du Puy-de-Dôme, le
    nom ne survit pas à la préparation. `pratique` : 68 pédestres, 11 VTT,
    4 vélo, 3 équestres, 2 trail — tous montrés, comme Cédric a gardé les
    boucles VTT et équestres du Puy-de-Dôme (18/11) ; le vélo et le trail lui
    sont signalés.
  */
  'alpes-de-haute-provence': {
    fichier: 'data/pdipr-alpes-de-haute-provence.json',
    emprise: EMPRISE_ALPES_DE_HAUTE_PROVENCE,
    credit: DEPARTEMENT_ALPES_DE_HAUTE_PROVENCE,
  },
  /*
    Le Doubs depuis le 13/12 (mesuré le 11/12) : le seul jeu de la file en
    **ODbL**, et une couverture **partielle** — cinq objets, les sentiers de
    quatre territoires (`sentier` : CCPHD, CCVM, CCDB, CCM2L — des
    communautés de communes, d'après leurs codes ; la source ne le dit pas) et
    un réseau équestre, 1 721 lignes en tout. Tous montrés, comme les boucles
    équestres du Puy-de-Dôme (Cédric, 18/11).
  */
  doubs: {
    fichier: 'data/pdipr-doubs.json',
    emprise: EMPRISE_DOUBS,
    credit: DEPARTEMENT_DOUBS,
  },
  /*
    L'Eure-et-Loir depuis le 14/12 : le PDIPR lui-même, c'est-à-dire les
    chemins ruraux, sentes et parcelles que les communes y ont inscrits
    (`statut` : 2 123 chemins ruraux, 88 parcelles communales, 62 sentes,
    15 sentiers, 13 parcelles intercommunales) — des **supports** de
    circuits, pas un réseau balisé, et le crédit le dit (« Chemins
    inscrits »). 2 301 tronçons. Le champ `propageacc` (1 sur 2 101, 0 sur 73,
    vide sur 127) n'a pas de sens donné par le producteur : tout est montré,
    et la question est posée à Cédric, comme `autre` dans le Gers.
  */
  'eure-et-loir': {
    fichier: 'data/pdipr-eure-et-loir.json',
    emprise: EMPRISE_EURE_ET_LOIR,
    credit: DEPARTEMENT_EURE_ET_LOIR,
  },
  /*
    Les Hauts-de-Seine depuis le 15/12 : le PDIPR mis à jour en 2019, 1 549
    tronçons de PR et de GR (« 480 kilomètres de randonnées pédestres,
    équestres ou cyclistes », dit la fiche). Trois champs disent la pratique
    (`pdipr_pieton` : 1 266 oui, `pdipr_cavalier` : 319, `pdipr_cyclable` :
    230) ; tous montrés, comme les boucles VTT et équestres du Puy-de-Dôme
    (Cédric, 18/11). Un seul tronçon les a tous à « Non » : montré aussi, et
    signalé à Cédric.
  */
  'hauts-de-seine': {
    fichier: 'data/pdipr-hauts-de-seine.json',
    emprise: EMPRISE_HAUTS_DE_SEINE,
    credit: DEPARTEMENT_HAUTS_DE_SEINE,
  },
  /*
    Le Gard depuis le 16/12 : trois jeux du Département réunis — 59 PR,
    6 GR de Pays, 26 GR —, 91 itinéraires nommés en 953 lignes. Comme ceux du
    Puy-de-Dôme, leur nom ne survit pas à la préparation : ils sont dessinés
    en fond, hors du pourcentage de la zone. Les GR y figurent aussi, alors qu'OpenStreetMap en
    a sans doute une bonne part : le doublon visuel est celui de l'Isère et
    de la Haute-Savoie, hors du pourcentage de la zone. Deux itinéraires du
    jeu qui partagent un chemin ne le font compter qu'une fois
    (`reseauParcouru.ts`).
  */
  gard: {
    fichier: 'data/pdipr-gard.json',
    emprise: EMPRISE_GARD,
    credit: DEPARTEMENT_GARD,
  },
  /*
    La Dordogne depuis le 21/12 : les deux jeux que la même fiche du
    Conseil départemental publie (data.gouv.fr, 2022) — 848 objets dans le
    jeu des boucles, dont 844 « Boucle PDIPR » et 4 tracés sans type, tous
    nommés « SityTrail - … » (montrés comme le reste, question à Cédric :
    #881), et 844 liaisons entre boucles (« Liaison PDIPR ») —, 2 959
    lignes. Aucun champ de diffusion ni de classement. Presque toutes
    nommées à la source (3 boucles et 13 liaisons sans nom), dessinées sans
    leur nom, hors du pourcentage de la zone.
  */
  dordogne: {
    fichier: 'data/pdipr-dordogne.json',
    emprise: EMPRISE_DORDOGNE,
    credit: DEPARTEMENT_DORDOGNE,
  },
  /*
    Les Côtes-d'Armor depuis le 22/12 : les 572 itinéraires inscrits au
    PDIPR (schéma national de la randonnée), 1 127 lignes. Pédestres
    surtout (436), et équestres (61), VTT (48), vélo (12, le schéma vélo),
    trail (9), « accessible à tous » (6) : tous montrés, comme les boucles
    VTT et équestres du Puy-de-Dôme (Cédric, 18/11) ; vélo et trail
    signalés à Cédric. Décrits par 16 producteurs (comité de randonnée,
    communes, intercommunalités…, seuls ou à plusieurs ; 7 sans producteur),
    publiés ensemble par le Département. Ces comptes sont des itinéraires,
    pas des lignes.
    `id_osm` est vide partout. Nommés à la source, dessinés sans leur nom.
  */
  'cotes-d-armor': {
    fichier: 'data/pdipr-cotes-d-armor.json',
    emprise: EMPRISE_COTES_D_ARMOR,
    credit: DEPARTEMENT_COTES_D_ARMOR,
  },
  /*
    Le Finistère depuis le 25/12 : 430 tronçons en 553 lignes — GR, PR,
    anciennes voies ferrées et canal de Nantes à Brest, dit la fiche, sans
    attribut pour les distinguer (un identifiant et une longueur). Aucun champ
    de diffusion : tout est montré.
  */
  finistere: {
    fichier: 'data/pdipr-finistere.json',
    emprise: EMPRISE_FINISTERE,
    credit: DEPARTEMENT_FINISTERE,
  },
  /*
    La Loire-Atlantique depuis le 27/12 : 394 fiches d'itinéraires entiers et nommés
    (383 PR, 5 GR, 5 GR de Pays, 1 non classé), dont 8 « chemins de
    préservation » et 8 accessibles PMR. Aucun champ de diffusion
    (`pdipr_inscription` est vide partout) : tout est montré.
  */
  'loire-atlantique': {
    fichier: 'data/pdipr-loire-atlantique.json',
    emprise: EMPRISE_LOIRE_ATLANTIQUE,
    credit: DEPARTEMENT_LOIRE_ATLANTIQUE,
  },
  /*
    La Charente depuis le 28/12 : 227 circuits validés par le Département (476 lignes : boucles locales, variantes, sentiers de découverte), dont un sentier « temporaire » montré avec le reste. Aucun champ de diffusion : tout est montré.
  */
  charente: {
    fichier: 'data/pdipr-charente.json',
    emprise: EMPRISE_CHARENTE,
    credit: DEPARTEMENT_CHARENTE,
  },
  /*
    L'Hérault depuis le 28/12 : les itinéraires pédestres, VTT, trail et cyclables. L'escalade et la via ferrata du même jeu ne sont pas des chemins de randonnée : écartées.
  */
  herault: {
    fichier: 'data/pdipr-herault.json',
    emprise: EMPRISE_HERAULT,
    credit: DEPARTEMENT_HERAULT,
    retenir: (proprietes) =>
      proprietes?.['categorie'] === 'Itinéraire' &&
      !['Escalade', 'Via-Ferrata'].includes(String(proprietes['discipline'])),
  },
  /*
    L'Indre-et-Loire depuis le 28/12 : les chemins inscrits, tronçon par tronçon — pas un réseau balisé. Écartés : les 2 désinscrits (`declass`) et les 3 dont le commentaire annonce une aliénation.
  */
  'indre-et-loire': {
    fichier: 'data/pdipr-indre-et-loire.json',
    emprise: EMPRISE_INDRE_ET_LOIRE,
    credit: DEPARTEMENT_INDRE_ET_LOIRE,
    retenir: (proprietes) =>
      proprietes?.['declass'] !== 'Oui' &&
      !(typeof proprietes?.['commentair'] === 'string' && proprietes['commentair'].startsWith('Suite courrier')),
  },
  /*
    Le Maine-et-Loire depuis le 28/12 : les tronçons `tpdipr_pdipr` = Oui (14 « Non » écartés). Freigné, passée en Loire-Atlantique, y figure encore.
  */
  'maine-et-loire': {
    fichier: 'data/pdipr-maine-et-loire.json',
    emprise: EMPRISE_MAINE_ET_LOIRE,
    credit: DEPARTEMENT_MAINE_ET_LOIRE,
    retenir: (proprietes) => proprietes?.['tpdipr_pdipr'] === 'Oui',
  },
  /*
    Le Pas-de-Calais depuis le 28/12, en tronçons. Les codes `AVANCEMENT` n'ont
    pas de légende et « Hors itinéraire » est montré ; les tronçons que
    `OBSERVATIO` signale ne sont pas embarqués (#960).
  */
  'pas-de-calais': {
    fichier: 'data/pdipr-pas-de-calais.json',
    emprise: EMPRISE_PAS_DE_CALAIS,
    credit: DEPARTEMENT_PAS_DE_CALAIS,
    retenir: (proprietes) => {
      const observation = proprietes?.['OBSERVATIO']
      return typeof observation !== 'string' || !SIGNALE_PAS_DE_CALAIS.test(observation)
    },
  },
  /*
    Les Pyrénées-Atlantiques depuis le 29/12 : chemins inscrits, tronçon par tronçon. Écartés les 28 que le Département dit fermés, en projet ou à ouvrir (`id_etat`) ; 815 n’ont pas d’état ; 10 « en réserve » sont
    montrés, comme la réserve du Rhône.
  */
  'pyrenees-atlantiques': {
    fichier: 'data/pdipr-pyrenees-atlantiques.json',
    emprise: EMPRISE_PYRENEES_ATLANTIQUES,
    credit: DEPARTEMENT_PYRENEES_ATLANTIQUES,
    retenir: (proprietes) =>
      !(
        typeof proprietes?.['id_etat'] === 'string' &&
        ['fermé', 'projet', 'à ouvrir'].includes(proprietes['id_etat'])
      ),
  },
  /*
    Le Loir-et-Cher depuis le 29/12, en tronçons. Écartés, comme au Pas-de-Calais (#960) : ce que `observatio` dit devenu privé, disparu, interrompu, à supprimer ou à faire adopter, et `inscrit` = N.
  */
  'loir-et-cher': {
    fichier: 'data/pdipr-loir-et-cher.json',
    emprise: EMPRISE_LOIR_ET_CHER,
    credit: DEPARTEMENT_LOIR_ET_CHER,
    retenir: (proprietes) => {
      const observation = proprietes?.['observatio']
      return (
        proprietes?.['inscrit'] !== 'N' &&
        (typeof observation !== 'string' || !SIGNALE_LOIR_ET_CHER.test(observation))
      )
    },
  },
  /*
    La Saône-et-Loire depuis le 30/12 : les 197 circuits « Balades vertes »,
    tous balisés en jaune (`COULEUR`). Aucun champ de diffusion, donc pas de
    règle `retenir` ; les deux circuits VTT sont montrés avec le reste, comme
    ceux du Puy-de-Dôme (Cédric, 18/11).
  */
  'saone-et-loire': {
    fichier: 'data/pdipr-saone-et-loire.json',
    emprise: EMPRISE_SAONE_ET_LOIRE,
    credit: DEPARTEMENT_SAONE_ET_LOIRE,
  },
  /*
    La Drôme depuis le 30/12 : les 3 252 objets inscrits au plan, tous à l'état
    « Actif ». Des chemins ruraux surtout, et depuis 2019 des voies publiques et
    des parcelles privées inscrites à la demande des communes, dit la fiche ;
    28 sont des accès à une via ferrata ou à un site de spéléologie. Aucun champ
    de diffusion, donc pas de règle `retenir`. Pas un réseau balisé.
  */
  drome: { fichier: 'data/pdipr-drome.json', emprise: EMPRISE_DROME, credit: DEPARTEMENT_DROME },
  /*
    Le Calvados depuis le 30/12 : 11 388 chemins inscrits, dont 1 566 km de
    voies communales (`pdipr_class` en VC) que le Département inscrit avec le
    reste. Écartés, les quatre que leur nom dit à supprimer, à désinscrire ou
    impraticables. Pas un réseau balisé.
  */
  calvados: {
    fichier: 'data/pdipr-calvados.json',
    emprise: EMPRISE_CALVADOS,
    credit: DEPARTEMENT_CALVADOS,
    retenir: (proprietes) => {
      const texte = proprietes?.['pdipr_tex']
      return typeof texte !== 'string' || !SIGNALE_CALVADOS.test(texte)
    },
  },
}

/**
 * La dernière page d'un jeu paginé revient-elle pleine ? Si oui, le service
 * tient probablement d'autres objets que personne n'a demandés : il faut une
 * page de plus. Sans `resultRecordCount`, l'adresse n'est pas paginée.
 */
export function pageTronquee(adresse: string, nombre: number): boolean {
  const demande = new URL(adresse).searchParams.get('resultRecordCount')
  return demande !== null && nombre >= Number(demande)
}

export function jeuPdiprPour(zoneKey: string | null): JeuPdipr | null {
  if (zoneKey === null || !Object.hasOwn(JEUX_PAR_ZONE, zoneKey)) return null
  return JEUX_PAR_ZONE[zoneKey] ?? null
}

export function reseauVide(): FeatureCollection<LineString> {
  return { type: 'FeatureCollection', features: [] }
}

function dansEmprise([lon, lat]: LonLat, emprise: Emprise): boolean {
  return (
    lon >= emprise.ouest &&
    lon <= emprise.est &&
    lat >= emprise.sud &&
    lat <= emprise.nord
  )
}

function enLigne(coords: unknown, emprise: Emprise): Feature<LineString> | null {
  if (!Array.isArray(coords) || coords.length < 2) return null
  if (!coords.every(isWgs84Coordinate)) return null
  const points = coords.map((p): LonLat => [p[0], p[1]])
  if (!points.every((p) => dansEmprise(p, emprise))) return null
  return {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: points },
  }
}

/**
 * Lit un FeatureCollection de tronçons (LineString ou MultiLineString,
 * WGS84). Défensif de bout en bout, comme `parseBouclesGeoJSON` : un
 * tronçon malformé ou hors de son département est écarté, une donnée
 * illisible rend un réseau vide, rien ne lève.
 *
 * Appelée deux fois sur le même jeu : par `scripts/preparer-pdipr.mjs`, qui
 * n'embarque donc pas les octets d'un tronçon que la carte écarterait, et à
 * la lecture dans le navigateur. La règle est une seule fonction (§4).
 */
export function parseReseauPdipr(
  data: unknown,
  emprise: Emprise,
  retenir?: (proprietes: Proprietes) => boolean,
): FeatureCollection<LineString> {
  const reseau = reseauVide()
  const features = (data as { features?: unknown } | null)?.features
  if (!Array.isArray(features)) return reseau

  for (const brute of features as unknown[]) {
    if (retenir && !retenir((brute as { properties?: Proprietes } | null)?.properties)) {
      continue
    }
    const geometry = (brute as { geometry?: unknown } | null)?.geometry as
      | { type?: unknown; coordinates?: unknown }
      | null
      | undefined
    if (!geometry) continue
    const lignes =
      geometry.type === 'LineString'
        ? [geometry.coordinates]
        : geometry.type === 'MultiLineString' &&
            Array.isArray(geometry.coordinates)
          ? (geometry.coordinates as unknown[])
          : []
    for (const coords of lignes) {
      const ligne = enLigne(coords, emprise)
      if (ligne) reseau.features.push(ligne)
    }
  }
  return reseau
}
