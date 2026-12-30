/**
 * Les crédits que Sentiers doit à ses sources, nommés une fois.
 *
 * ## Pourquoi ce fichier existe
 *
 * La même phrase était écrite à quatre endroits — `map/style.ts` deux fois
 * (en HTML, pour MapLibre), `summaryCard.ts` sur la carte de partage,
 * `App.tsx` au pied du panneau — et les quatre **ne disaient pas la même
 * chose** : « Fond © IGN (Plan IGN, licence ouverte Etalab) » d'un côté,
 * « Fond de carte © IGN (Etalab 2.0) » de l'autre ; la Métropole citée par
 * la carte et absente de l'image de partage.
 *
 * C'est la forme exacte du §4ter : deux listes qui disent la même règle ont
 * le même trou. Ici le trou s'est ouvert à l'impression — `@media print`
 * masque la carte et le pied du panneau, donc les deux seuls porteurs, et la
 * feuille partait sans aucun crédit (issue #386). Aucun diff ne pouvait le
 * montrer : les fichiers ne changent jamais ensemble.
 *
 * ## Ce que ce fichier ne fait pas
 *
 * Il ne fusionne pas les quatre phrases en une. Chaque surface a ses raisons
 * — l'image de partage n'affiche aucun fond de carte, le pied du panneau
 * porte en plus les marques de la FFRandonnée — et décider d'une formule
 * unique est une décision de rédaction, pas une mesure (§2).
 *
 * Ce qu'il retire, c'est la **recopie** : les morceaux sont ici, chaque
 * surface compose ceux qu'elle emploie, et aucune ne réécrit un nom de
 * licence à la main.
 */

import { attributionDe, type GpxAttribution } from '../core/gpxExport.ts'
import { sourcesDe } from '../core/attributionDuTrace.ts'
import type { Itinerary } from '../core/types.ts'

/** Un crédit : à qui, pour quoi, sous quelle licence, et où lire celle-ci. */
export interface Credit {
  /** Ce qu'on doit à cette source, tel qu'il apparaît dans la phrase. */
  readonly quoi: string
  /**
   * Ce qui précède le nom **hors du lien**, séparateur compris.
   *
   * OpenStreetMap se crédite « les contributeurs OpenStreetMap », et seul le
   * dernier mot est cliquable : le lien mène à la page de droits, pas aux
   * contributeurs. Le champ existe pour que la forme HTML reste celle que la
   * carte affiche déjà, au caractère près.
   */
  readonly devant?: string
  /** Le nom du producteur, seul mot que le lien habille. */
  readonly qui: string
  /**
   * La licence, entre parenthèses — absente quand on ne la connaît pas.
   *
   * Une source déclarée par un fichier importé porte une **adresse** de
   * licence, pas son nom court : le PDIPR de Léa dit
   * `etalab.gouv.fr/licence-ouverte-open-licence` et non « Licence Ouverte »
   * (issue #87). Écrire l'adresse entre parenthèses serait illisible, et
   * inventer le nom court serait inventer un fait — le §2 interdit les deux.
   * On crédite alors sans nommer la licence.
   */
  readonly licence?: string
  /** Où la licence se lit — l'ODbL l'exige, les autres s'en accommodent. */
  readonly lien: string
}

/**
 * Les itinéraires, et le fond quand il vient d'OSM.
 *
 * `lien` pointe la page de droits d'auteur d'OpenStreetMap et non l'ODbL
 * elle-même : c'est ce que la fondation demande, et c'est cette page qui
 * explique ce que la licence implique pour une production dérivée.
 */
export const OSM: Credit = {
  quoi: 'Itinéraires',
  devant: 'les contributeurs ',
  qui: 'OpenStreetMap',
  licence: 'ODbL',
  lien: 'https://www.openstreetmap.org/copyright',
}

/**
 * Le fond de carte par défaut.
 *
 * **« 2.0 » n'est pas décoratif.** La Licence Ouverte a deux versions, et la
 * seconde n'a pas les mêmes clauses que la première : nommer la licence sans
 * sa version, c'est nommer deux licences à la fois.
 *
 * Retrouvé à la revue du 29/08, et c'était mon erreur : avant elle, la
 * version était écrite quatre fois — `About.tsx`, trois passages du README —
 * et omise une seule, dans la chaîne de la carte. En composant les crédits
 * (#386) j'ai unifié sur **l'omission**, et je l'ai propagée au pied du
 * panneau et à `pourquoi.html`. La divergence a donc grandi pendant que je
 * croyais la supprimer.
 */
export const IGN: Credit = {
  quoi: 'Fond',
  qui: 'IGN',
  licence: 'Plan IGN, licence ouverte Etalab 2.0',
  lien: 'https://www.ign.fr/',
}

/**
 * Le relief, quand c'est lui qu'on montre et non le fond de carte.
 *
 * Sur la feuille imprimée, la carte est masquée : il n'y a pas de fond, mais
 * il y a le profil altimétrique, et il vient du service de l'IGN. Écrire
 * « Fond © IGN » sur une feuille sans carte serait une attribution fausse —
 * or c'est précisément ce que le §4bis reproche à un commentaire qui
 * justifie sans être vrai.
 */
export const IGN_RELIEF: Credit = {
  ...IGN,
  quoi: 'Relief',
}

/** Les boucles communales, versées par la Métropole de Lyon. */
export const METROPOLE: Credit = {
  quoi: 'Boucles locales',
  qui: 'Métropole de Lyon',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data.grandlyon.com/',
}

/** Le GR Nord (Nouvelle-Calédonie), versé par la Province Nord. */
export const PROVINCE_NORD: Credit = {
  quoi: 'GR Nord',
  qui: 'Province Nord',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data.gouv.nc/explore/dataset/gr-province-nord/',
}

/*
  La date dans le `qui` des Départements (#1057) : la Licence Ouverte demande
  celle « de dernière mise à jour » de l'information réutilisée. C'est la date
  de la donnée publiée par le producteur, relevée le 29/12, jamais postérieure
  à notre extraction. Les Départements sans date, et pourquoi :
  `tests/unit/datesDesCredits.test.ts`.
*/

/**
 * Le réseau balisé de l'Isère (PDIPR, #87), versé par le Département.
 *
 * « Réseau balisé » et non « Itinéraires » : ce jeu n'en fournit aucun — il
 * est peint en fond, sans nom ni ref (`core/pdipr.ts`). Le créditer comme
 * des itinéraires dirait qu'on lui doit ce qu'on ne lui a pas pris.
 *
 * Absent de la feuille imprimée, pour la raison qui fait écrire
 * `IGN_RELIEF` : la carte n'y est pas, le réseau de fond non plus.
 */
export const DEPARTEMENT_ISERE: Credit = {
  quoi: 'Réseau balisé',
  qui: "Département de l’Isère",
  licence: 'Licence Ouverte 2.0',
  lien: 'https://opendata.isere.fr/explore/dataset/plan-departemental-des-itineraires-de-promenades-et-de-randonnees-departement-de/',
}

/**
 * Les boucles du PDIPR de l'Ain (#574, 21/10), versées par le Département.
 *
 * « Réseau balisé » comme l'Isère, bien que le jeu publie des boucles
 * nommées : elles sont peintes en fond, hors du pourcentage de la zone (`core/pdipr.ts`),
 * et c'est ce qu'on lui prend qui se crédite. Absent de la feuille imprimée
 * pour la même raison que l'Isère.
 */
export const DEPARTEMENT_AIN: Credit = {
  quoi: 'Réseau balisé',
  qui: "Département de l’Ain - 05/02/2026",
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/pdipr-itineraire',
}

/**
 * Le PDIPR du Rhône (#87, 09/11), envoyé par le Département par courriel :
 * des tronçons, comme l'Isère, peints en fond, hors du pourcentage de la zone. Le lien mène à
 * la fiche du jeu sur datARA, le catalogue régional où le Département l'a
 * déclaré — c'est l'export de cette fiche qui rendait 403 le 22/10 (#20).
 * Licence Ouverte 2.0 confirmée par Cédric le 09/11.
 */
export const DEPARTEMENT_RHONE: Credit = {
  quoi: 'Réseau balisé',
  qui: 'Département du Rhône',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://catalogue.open-datara.fr/geonetwork/srv/api/records/e18f588f-1eca-4131-86ea-92985b2d8475',
}

/**
 * Le PDIPR du Puy-de-Dôme (#87, 10/11), publié par le CRAIG pour le
 * Département : des itinéraires nommés, peints en fond, hors du pourcentage de la zone, comme
 * l'Ain. La fiche de métadonnées impose la mention « CD63-2026 » : elle est
 * dans le nom, pour paraître partout où le crédit paraît. « Licence Ouverte »
 * sans numéro sur la fiche, qui renvoie au texte Etalab de 2011 : la 1.0.
 * La date est celle de la dernière révision, sur la fiche du CRAIG (#1057).
 */
export const DEPARTEMENT_PUY_DE_DOME: Credit = {
  quoi: 'Réseau balisé',
  qui: 'Département du Puy-de-Dôme (CD63-2026) - 22/06/2026',
  licence: 'Licence Ouverte 1.0',
  lien: 'https://www.data.gouv.fr/datasets/plan-departemental-des-itineraires-de-promenades-et-de-randonnees-pdipr-departement-du-puy-de-dome-2026',
}

/**
 * Le PDIPR de la Haute-Savoie (#87, 23/11), publié par le Conseil
 * départemental lui-même sur data.gouv.fr en Licence Ouverte 2.0 : des
 * tronçons, comme l'Isère et le Rhône, peints en fond, hors du pourcentage de la zone. La
 * « condition non nommée » du 18/10 venait de sa fiche datARA ; remise dans
 * la file par Cédric le 23/11.
 */
export const DEPARTEMENT_HAUTE_SAVOIE: Credit = {
  quoi: 'Réseau balisé',
  qui: 'Département de la Haute-Savoie - 18/03/2024',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/itineraires-pdipr-sentiers-de-randonnee-de-la-haute-savoie-2023-2',
}

/**
 * Le PDIPR de la Savoie (#87, 23/11), « PDIPR73 », publié par le
 * Département lui-même sur data.gouv.fr sous la Licence Ouverte (`fr-lo`,
 * la version 1.0 d'Etalab) : des lignes sans nom, peintes en fond sans
 * compter. Comme pour la Haute-Savoie, la « condition non nommée » du 18/10
 * venait de la fiche datARA ; remise dans la file par Cédric le 23/11.
 */
export const DEPARTEMENT_SAVOIE: Credit = {
  quoi: 'Réseau balisé',
  qui: 'Département de la Savoie - 26/01/2022',
  licence: 'Licence Ouverte 1.0',
  lien: 'https://www.data.gouv.fr/datasets/pdipr73-plan-departemental-des-itineraires-de-promenade-et-de-randonnee',
}

/**
 * Le PDIPR de l'Allier (#87, #683, 02/12) : la copie 2020 du jeu du
 * Département, obtenue par une demande CADA et publiée par Madada sur
 * data.gouv.fr en Licence Ouverte 2.0 — la licence est posée par Madada, pas
 * par le Département ; Cédric l'a retenue le 02/12. L'année dans le `qui`
 * est celle de la copie (« pdipr202001.zip », janvier 2020) ; son contenu
 * date de 2019 (`PDIPR_CD03_2019`, dernière délibération le 05/11/2019).
 */
export const DEPARTEMENT_ALLIER: Credit = {
  quoi: 'Réseau balisé',
  qui: 'Département de l’Allier (2020) - 26/03/2020',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/plan-departemental-des-itineraires-de-promenades-et-de-randonnees-du-departement-de-lallier',
}

/**
 * Le PDIPR de la Haute-Garonne (#87, 07/12), publié par le Conseil
 * départemental sur son portail en Licence Ouverte 2.0 (fiche moissonnée par
 * data.gouv.fr) : des tronçons, peints en fond, hors du pourcentage de la zone. Le premier
 * département hors d'Auvergne-Rhône-Alpes et du Grand Est.
 */
export const DEPARTEMENT_HAUTE_GARONNE: Credit = {
  quoi: 'Réseau balisé',
  qui: 'Département de la Haute-Garonne',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data.haute-garonne.fr/explore/dataset/itineraires-promenades-randonnees-haute-garonne/',
}

/**
 * Le PDIPR du Gers (#87, 08/12), publié par le Département sur son portail
 * en Licence Ouverte 2.0 : des tronçons, peints en fond, hors du pourcentage de la zone.
 */
export const DEPARTEMENT_GERS: Credit = {
  quoi: 'Réseau balisé',
  qui: 'Département du Gers - 20/05/2026',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data.gers.fr/explore/dataset/itineraires-de-randonnee-inscrits-au-plan-departemental-des-itineraires-de-prome/',
}

/**
 * Le PDIPR du Loiret (#87, 10/12) : les itinéraires de petite randonnée,
 * publiés par le Département sur data.gouv.fr en Licence Ouverte 2.0.
 */
export const DEPARTEMENT_LOIRET: Credit = {
  quoi: 'Réseau balisé',
  qui: 'Département du Loiret - 13/11/2024',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/itineraires-de-petites-randonnees-du-pdipr-departement-du-loiret-1',
}

/**
 * Les parcours du PDIPR des Alpes-de-Haute-Provence (#87, 10/12), publiés par
 * le Département sur data.gouv.fr en Licence Ouverte 2.0 et servis par
 * datasud.
 */
export const DEPARTEMENT_ALPES_DE_HAUTE_PROVENCE: Credit = {
  quoi: 'Parcours balisés',
  qui: 'Département des Alpes-de-Haute-Provence - 15/02/2021',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/selection-parcours-randonnee-plan-departemental-des-itineraires-promenade-et-randonnee',
}

/**
 * Les sentiers inscrits au PDIPR du Doubs (#87, 11/12), publiés par le
 * Département sur son portail en **ODbL** — une couche à part, avec sa
 * propre attribution, jamais mêlée à un jeu en Licence Ouverte
 * (`docs/routine-pdipr/ROUTINE.md` §1.2).
 */
export const DEPARTEMENT_DOUBS: Credit = {
  quoi: 'Sentiers inscrits',
  qui: 'Département du Doubs - 14/06/2022',
  licence: 'ODbL',
  lien: 'https://opendata.doubs.fr/explore/dataset/sentiers-pdipr/',
}

/**
 * Le PDIPR d'Eure-et-Loir (#87, 14/12) : les chemins ruraux que les communes
 * y ont inscrits, publiés par le Département (« CD28 ») sur son portail en
 * Licence Ouverte 2.0.
 */
export const DEPARTEMENT_EURE_ET_LOIR: Credit = {
  quoi: 'Chemins inscrits',
  qui: 'Département d’Eure-et-Loir - 01/12/2026',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data.eurelien.fr/explore/dataset/pdipr/',
}

/**
 * Le PDIPR des Hauts-de-Seine (#87, 15/12) : les tronçons de PR et de GR,
 * publiés par le Département sur son portail en Licence Ouverte — la 1.0,
 * d'après l'adresse de licence de la fiche (`Licence_Ouverte.pdf` de 2014).
 */
export const DEPARTEMENT_HAUTS_DE_SEINE: Credit = {
  // Pas « Réseau balisé » : la fiche ne parle jamais de balisage.
  quoi: 'Itinéraires inscrits',
  qui: 'Département des Hauts-de-Seine - 09/12/2019',
  licence: 'Licence Ouverte 1.0',
  lien: 'https://opendata.hauts-de-seine.fr/explore/dataset/plan-departemental-des-itineraires-de-promenade-et-de-randonnee-pdipr/',
}

/**
 * Le PDIPR du Gard (#87, 16/12) : ses PR, GR de Pays et GR, publiés par le
 * Département sur data.gouv.fr en Licence Ouverte 2.0. La fiche les dit
 * balisés (« balisés en jaune », « en jaune et rouge », « en blanc et rouge »).
 */
export const DEPARTEMENT_GARD: Credit = {
  quoi: 'Réseau balisé',
  qui: 'Département du Gard - 31/12/2025',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/pdipr-chemin-de-petite-randonnee-pr',
}

/**
 * Le PDIPR de la Dordogne (#87, 21/12) : les boucles et les liaisons
 * inscrites par le Conseil départemental, publiées sur data.gouv.fr en
 * Licence Ouverte 2.0. La fiche ne dit pas qu'elles sont balisées.
 */
export const DEPARTEMENT_DORDOGNE: Credit = {
  // Boucles et liaisons : les deux jeux de la fiche sont dessinés (#883).
  quoi: 'Boucles et liaisons inscrites',
  qui: 'Département de la Dordogne - 17/06/2022',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/boucles-de-randonnee-inscrites-au-plan-departemental-des-itineraires-de-petite-randonnee-du-departement-de-la-dordogne',
}

/**
 * Le PDIPR des Côtes-d'Armor (#87, 22/12) : les itinéraires inscrits,
 * publiés par le Département sur son portail. Le portail dit « Licence
 * Ouverte » sans version ; la fiche que le Département publie sur
 * data.gouv.fr (lue le 21/12) dit la 2.0 (`lov2`).
 */
export const DEPARTEMENT_COTES_D_ARMOR: Credit = {
  // Le titre du jeu dit « inscrits », sa description ne parle pas de balisage.
  quoi: 'Itinéraires inscrits',
  qui: "Département des Côtes-d’Armor - 01/12/2026",
  licence: 'Licence Ouverte 2.0',
  lien: 'https://datarmor.cotesdarmor.fr/datasets/itineraires-de-randonnee-inscrits-au-pdipr-du-departement-des-cotes-darmor',
}

/**
 * Le PDIPR du Finistère (#87, 25/12), publié par le Conseil départemental sur
 * GeoBretagne en Licence Ouverte 2.0. La fiche impose la mention « Source :
 * Conseil départemental du Finistère - date » : « Source : » précède le nom,
 * et la date est celle de la dernière révision (02/02/2024).
 */
export const DEPARTEMENT_FINISTERE: Credit = {
  quoi: 'Itinéraires inscrits',
  devant: 'Source : ',
  qui: 'Conseil départemental du Finistère - 02/02/2024',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/671fac0d3cfffcc9eb48a7f7',
}

/**
 * Le PDIPR de Loire-Atlantique (#87, 27/12), publié par le Département sur
 * son portail en Licence Ouverte 2.0 (`license_url` de la fiche).
 */
export const DEPARTEMENT_LOIRE_ATLANTIQUE: Credit = {
  quoi: 'Itinéraires inscrits',
  qui: 'Département de Loire-Atlantique',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data.loire-atlantique.fr/explore/dataset/224400028_itineraires-de-promenade-et-de-randonnee-en-loire-atlantique-pdipr/',
}

/** Le PDIPR de la zone Charente (#87, 28/12) : les boucles publiées par le Département sur data16.lacharente.fr, Licence Ouverte 2.0 ; la date de mise à jour est celle que la licence demande. */
export const DEPARTEMENT_CHARENTE: Credit = {
  quoi: 'Boucles de randonnée',
  qui: 'Département de la Charente - 22/12/2026',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data16.lacharente.fr/datasets/6973ffa240bb4b1ab6b86a7112820694_0',
}

/** Le PDIPR de la zone Hérault (#87, 28/12) : les circuits que le Département publie sur herault-data.fr, Licence Ouverte 2.0 ; la date de mise à jour est celle que la licence demande. */
export const DEPARTEMENT_HERAULT: Credit = {
  quoi: 'Itinéraires de randonnée',
  qui: "Département de l’Hérault (Hérault Data) - 02/12/2026",
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.herault-data.fr/explore/dataset/pdipr_circuits/',
}

/** Le PDIPR de la zone Indre-et-Loire (#87, 28/12) : les chemins ruraux inscrits au plan, publiés par le Conseil départemental, Licence Ouverte 2.0 ; des chemins, pas des circuits balisés. */
export const DEPARTEMENT_INDRE_ET_LOIRE: Credit = {
  quoi: 'Chemins inscrits',
  qui: 'Département d’Indre-et-Loire - 04/05/2026',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.arcgis.com/home/item.html?id=08331f2e02a04e2389353928e34f0ac5',
}

/** Le PDIPR de la zone Maine-et-Loire (#87, 28/12) : les tronçons d'itinérance inscrits au plan, publiés par le Département, Licence Ouverte 2.0. */
export const DEPARTEMENT_MAINE_ET_LOIRE: Credit = {
  quoi: 'Chemins inscrits',
  qui: 'Département de Maine-et-Loire - 08/06/2023',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data.maine-et-loire.fr/explore/dataset/224900019_troncons-ditinerance-touristique-en-maine-et-loire/',
}

/** Le PDIPR de la zone Pyrénées-Atlantiques (#87, 29/12) : les chemins inscrits au plan, publiés par le Département sur data64, Licence Ouverte 2.0. */
export const DEPARTEMENT_PYRENEES_ATLANTIQUES: Credit = {
  quoi: 'Chemins inscrits',
  qui: 'Département des Pyrénées-Atlantiques - 21/08/2020',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data64.opendatasoft.com/explore/dataset/sentiers-inscrits-au-plan-departemental-des-itineraires-de-promenade-et-de-rando/',
}

/** Le PDIPR de la zone Loir-et-Cher (#87, 29/12) : les chemins du plan, publiés par l'Observatoire de l'économie et des territoires pour le Conseil départemental, Licence Ouverte 2.0. */
export const DEPARTEMENT_LOIR_ET_CHER: Credit = {
  quoi: 'Chemins inscrits',
  qui: 'Conseil départemental du Loir-et-Cher - 10/02/2023',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://data.opendatasoft.com/explore/dataset/pdipr@departement41-centrevaldeloire/',
}

/** Les circuits « Balades vertes » de Saône-et-Loire (#87, 30/12), balisés en jaune, publiés par le Département sur IDéO BFC, Licence Ouverte 2.0. */
export const DEPARTEMENT_SAONE_ET_LOIRE: Credit = {
  quoi: 'Circuits balisés',
  qui: 'Département de Saône-et-Loire - 06/01/2026',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://ideo.data.arnia-bfc.fr/databfc/dataset/reseau-departemental-de-randonnees-de-saone-et-loire-balades-vertes/informations',
}

/** Le PDIPR de la Drôme (#87, 30/12) : les chemins inscrits au plan, publiés par le Département, Licence Ouverte 2.0 ; la date est celle de la fiche. */
export const DEPARTEMENT_DROME: Credit = {
  quoi: 'Chemins inscrits',
  qui: 'Département de la Drôme - 10/12/2026',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/plan-departemental-des-itineraires-de-promenade-et-de-randonnee-de-la-drome',
}

/** Le PDIPR du Calvados (#87, 30/12) : les chemins inscrits au plan, publiés par le Département, Licence Ouverte 2.0 ; la date est celle du fichier servi. */
export const DEPARTEMENT_CALVADOS: Credit = {
  quoi: 'Chemins inscrits',
  qui: 'Département du Calvados - 30/12/2026',
  licence: 'Licence Ouverte 2.0',
  lien: 'https://www.data.gouv.fr/datasets/plan-departemental-des-itineraires-de-promenade-et-de-randonnee-pdipr-departement-du-calvados',
}

/** Le fond **et** les itinéraires, quand le miroir OSM remplace l'IGN. */
export const OSM_FOND_ET_TRACES: Credit = {
  ...OSM,
  quoi: 'Fond et itinéraires',
}

/**
 * Les marques déposées de la FFRandonnée.
 *
 * Ce n'en est pas un crédit de licence — rien n'est dérivé de la
 * fédération — mais une mention de marque, et elle n'a donc ni licence ni
 * lien. Elle se compose à part.
 */
export const MARQUES_FFRANDONNEE =
  'GR®, GR de Pays® et PR® sont des marques de la FFRandonnée.'

/** ` (ODbL)`, ou rien du tout quand la licence n'a pas de nom court. */
function entreParentheses(credit: Credit): string {
  return credit.licence === undefined ? '' : ` (${credit.licence})`
}

/**
 * Un crédit en HTML, le nom du producteur cliquable.
 *
 * Dans un nouvel onglet (#864) : le crédit est posé sur la carte, un doigt qui
 * vise un sentier y tombe, et quitter la page arrête la sortie en cours.
 */
function enHtml(credit: Credit): string {
  const devant = credit.devant ?? ''
  return `${credit.quoi} © ${devant}<a href="${credit.lien}" target="_blank" rel="noreferrer">${credit.qui}</a>${entreParentheses(credit)}`
}

/** Le même crédit en texte nu — pour un canevas, ou pour du papier. */
function enTexte(credit: Credit): string {
  return `${credit.quoi} © ${credit.devant ?? ''}${credit.qui}${entreParentheses(credit)}`
}

/** Le séparateur entre deux crédits, partout le même. */
const ENTRE_DEUX = ' · '

/** La ligne d'attribution en HTML, pour le contrôle de MapLibre. */
export function attributionHtml(...credits: Credit[]): string {
  return credits.map(enHtml).join(ENTRE_DEUX)
}

/** La ligne d'attribution en texte nu, pour tout le reste. */
export function attributionTexte(...credits: Credit[]): string {
  return credits.map(enTexte).join(ENTRE_DEUX)
}

/** Le nom complet du producteur, tel qu'une attribution le nomme. */
function nomComplet(credit: Credit): string {
  return `${credit.devant ?? ''}${credit.qui}`
}

/**
 * Les producteurs dont Sentiers embarque les tracés avec le site, hors
 * OpenStreetMap. Une seule liste pour `creditsDesSources` (la fiche, le GPX,
 * la feuille) et `creditDesTracesPeints` (la carte) : écrite deux fois, une
 * troisième source ajoutée à l'une aurait manqué à l'autre (§4ter, relecture
 * adverse du 12/11).
 */
const EMBARQUES: readonly Credit[] = [METROPOLE, PROVINCE_NORD]

/**
 * Les crédits dus par un ensemble de provenances (issue #388).
 *
 * ## Pourquoi des provenances et non des réseaux
 *
 * Ma première version prenait des `Network` et les traduisait par une table
 * — `GR` → OpenStreetMap, `LOCAL` → Métropole, `PERSO` → rien. Elle était
 * fausse pour le cas même qui a fait écrire `attributionDe` : **le PDIPR de
 * Léa** arrive en `PERSO` et déclare « Département de l'Ain » sous Licence
 * Ouverte (issue #87). Cette table l'aurait crédité à OpenStreetMap — une
 * attribution *fausse*, c'est-à-dire le défaut de #388 aggravé plutôt que
 * corrigé.
 *
 * Et c'était une table de plus disant la même règle que le `switch` de
 * `gpxAttributionFor`, avec le trou en propre que le §4ter promet à toute
 * paire de listes. La règle est déjà nommée : `attributionDe`. On part donc
 * de sa réponse.
 *
 * ## Ce que fait celle-ci
 *
 * Elle ne décide de rien — elle **habille**. Une provenance connue reçoit sa
 * formule soignée (« Itinéraires © les contributeurs OpenStreetMap
 * (ODbL) ») ; une provenance déclarée par un fichier importé est créditée
 * sous le nom qu'elle donne, sans nom de licence puisqu'on n'en a que
 * l'adresse.
 */
export function creditsDesSources(
  sources: readonly GpxAttribution[],
): Credit[] {
  const connus = new Map<string, Credit>(
    [OSM, ...EMBARQUES].map((credit) => [nomComplet(credit), credit]),
  )
  const credits: Credit[] = []
  for (const source of sources) {
    const credit = connus.get(source.author) ?? {
      quoi: 'Itinéraires',
      qui: source.author,
      lien: source.license,
    }
    if (!credits.some((deja) => nomComplet(deja) === nomComplet(credit))) {
      credits.push(credit)
    }
  }
  return credits
}

/**
 * Le crédit de la feuille imprimée (#557, point 3) : les sources de la
 * fiche ouverte — ou, sans fiche, de ce qui est chargé —, et le relief de
 * l'IGN, dont vient le profil.
 *
 * Il était écrit en dur dans `App.tsx` : `OSM, IGN_RELIEF, METROPOLE,
 * PROVINCE_NORD`. Une fiche de GR créditait la Métropole et la Province
 * Nord, et un PDIPR importé n'avait pas son producteur sur le papier —
 * exactement ce que `creditsDesSources` existe pour éviter.
 */
export function creditsImprimes(
  fiche: Itinerary | null,
  charges: readonly Itinerary[],
): Credit[] {
  const sources = (fiche ? [fiche] : charges).flatMap((itineraire) => {
    const attribution = attributionDe(itineraire)
    return attribution ? sourcesDe(attribution) : []
  })
  return [...creditsDesSources(sources), IGN_RELIEF]
}

/**
 * Le crédit que la source `trails` de la carte doit porter (#676) : celui
 * des producteurs dont un tracé est peint, hors OpenStreetMap — déjà dans
 * le crédit du fond (`ATTRIBUTION`), le redire doublerait la ligne.
 *
 * Ils étaient écrits en dur dans ce crédit fixe, donc nommés au Puy-de-Dôme
 * et dès l'accueil, sans rien de peint : la règle de #668 pour les PDIPR,
 * appliquée aux deux sources embarquées.
 *
 * **Seules les provenances connues** passent. Le contrôle de MapLibre pose
 * ce texte en `innerHTML`, et `enHtml` n'échappe rien : l'auteur déclaré par
 * un fichier importé y deviendrait du HTML actif. Son crédit reste là où il
 * est du texte — la fiche, le GPX, la feuille imprimée.
 */
export function creditDesTracesPeints(peints: readonly Itinerary[]): string | null {
  const embarques = new Set(EMBARQUES.map(nomComplet))
  const sources = peints.flatMap((itineraire) => {
    const attribution = attributionDe(itineraire)
    return attribution ? sourcesDe(attribution) : []
  })
  const credits = creditsDesSources(sources.filter((source) => embarques.has(source.author)))
  return credits.length === 0 ? null : attributionHtml(...credits)
}

/**
 * Le PDIPR du Pas-de-Calais (#87, 26/12) : la couche du SIG du Département,
 * publiée par Madada sur data.gouv.fr en 2021, Licence Ouverte 1.0 (`fr-lo`)
 * — la licence est posée par Madada, pas par le Département ; Cédric l'a
 * acceptée le 08/12, comme pour l'Allier.
 */
export const DEPARTEMENT_PAS_DE_CALAIS: Credit = {
  quoi: 'Itinéraires inscrits',
  qui: 'Département du Pas-de-Calais (copie 2021) - 18/10/2021',
  licence: 'Licence Ouverte 1.0',
  lien: 'https://www.data.gouv.fr/datasets/616d8beeb2c0d299aa11e606',
}
