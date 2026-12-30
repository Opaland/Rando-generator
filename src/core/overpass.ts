import { fermetureDuChemin } from './fermeture.ts'
import { classifyNetwork } from './network.ts'
import { polylineLengthMeters } from './sampling.ts'
import type { Itinerary, LonLat, PartieDe, TrailWay } from './types.ts'

/** Erreur Overpass, message affichable tel quel à l'utilisateur. */
export class OverpassError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'OverpassError'
  }
}

export const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
] as const

export const OVERPASS_TIMEOUT_MS = 180_000
/**
 * Le pire chargement d'une zone : le délai épuisé sur chacun des miroirs,
 * essayés l'un après l'autre. Nommé pour que l'attente du focus
 * (`src/lib/focusSuivant.ts`) en dérive au lieu de le recopier (#841).
 */
export const PIRE_ATTENTE_OVERPASS_MS =
  OVERPASS_TIMEOUT_MS * OVERPASS_MIRRORS.length
/** Le délai demandé au serveur dans la requête : celui qu'on lui accorde. */
const DELAI_SERVEUR_S = OVERPASS_TIMEOUT_MS / 1000

/** Regroupement des zones dans l'UI. */
export type ZoneGroup = 'proche' | 'aura' | 'vosges' | 'occitanie' | 'centre-val-de-loire' | 'paca' | 'bourgogne-franche-comte' | 'ile-de-france' | 'nouvelle-aquitaine' | 'bretagne' | 'pays-de-la-loire' | 'normandie' | 'hauts-de-france' | 'corse' | 'outre-mer'

interface OverpassZone {
  id: string
  label: string
  areaSelectors: string[]
  group: ZoneGroup
}

/** Sélecteur de département (ou collectivité à statut particulier) par nom OSM. */
function departementSelector(name: string): string {
  return `area["boundary"="administrative"]["admin_level"="6"]["name"="${name}"]`
}

const RHONE_SELECTORS = [
  departementSelector('Rhône'),
  departementSelector('Métropole de Lyon'),
]
const LOIRE_SELECTORS = [departementSelector('Loire')]
const PILAT_SELECTORS = [
  'area["boundary"="protected_area"]["name"="Parc naturel régional du Pilat"]',
]

/**
 * Départements d'Auvergne-Rhône-Alpes, hors Rhône et Loire déjà proposés
 * ci-dessus. Chargés un par un : une requête couvrant toute la région
 * dépasserait le délai d'Overpass et le quota de stockage du navigateur.
 */
const AURA_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'ain', label: 'Ain', name: 'Ain' },
  { id: 'allier', label: 'Allier', name: 'Allier' },
  { id: 'ardeche', label: 'Ardèche', name: 'Ardèche' },
  { id: 'cantal', label: 'Cantal', name: 'Cantal' },
  { id: 'drome', label: 'Drôme', name: 'Drôme' },
  { id: 'isere', label: 'Isère', name: 'Isère' },
  { id: 'haute-loire', label: 'Haute-Loire', name: 'Haute-Loire' },
  { id: 'puy-de-dome', label: 'Puy-de-Dôme', name: 'Puy-de-Dôme' },
  { id: 'savoie', label: 'Savoie', name: 'Savoie' },
  { id: 'haute-savoie', label: 'Haute-Savoie', name: 'Haute-Savoie' },
]

/**
 * Le massif vosgien (#286), demandé par Cédric le 24/08.
 *
 * Il déborde cinq départements sur trois régions — la sixième zone du
 * groupe, la Meurthe-et-Moselle, n'en porte que le sud-est et vient pour
 * son PDIPR (19/11, ci-dessous). Le découper autrement
 * qu'administrativement supposerait une limite de massif qu'OSM ne porte pas
 * sous une forme stable. On charge donc département par département, comme
 * pour Auvergne-Rhône-Alpes, et pour la même raison : une requête couvrant
 * tout le massif dépasserait le délai d'Overpass.
 *
 * Ce n'est **pas** « le Club Vosgien » : c'est la géographie où il balise.
 * Le balisage lui-même se lit sur chaque itinéraire, par `osmc:symbol`, et
 * ne dépend d'aucune zone.
 */
const VOSGES_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'vosges', label: 'Vosges', name: 'Vosges' },
  { id: 'haut-rhin', label: 'Haut-Rhin', name: 'Haut-Rhin' },
  { id: 'bas-rhin', label: 'Bas-Rhin', name: 'Bas-Rhin' },
  { id: 'moselle', label: 'Moselle', name: 'Moselle' },
  { id: 'haute-saone', label: 'Haute-Saône', name: 'Haute-Saône' },
  /*
    Ajoutée le 19/11 pour son PDIPR, que le Département publie en Licence
    Ouverte (#682) — seul des départements voisins du massif à le faire —,
    sur décision de Cédric. Le massif n'en couvre que le sud-est (Donon,
    Badonviller) : la zone est le département entier, comme les autres.
  */
  { id: 'meurthe-et-moselle', label: 'Meurthe-et-Moselle', name: 'Meurthe-et-Moselle' },
]

/**
 * Nouvelle-Calédonie (#505), demandée par Cédric pour Zoé (#504).
 *
 * Collectivité sui generis d'outre-mer, sans découpage départemental :
 * `departementSelector` ne convient pas, il fixe `admin_level=6`. La limite
 * administrative réelle est la relation OSM 3407643, à `admin_level=3` — pas
 * 4, mesuré le 07/09 avant de conclure quoi que ce soit sur un résultat vide
 * (CLAUDE.md §1bis : une réponse vide au mauvais niveau se lit à tort comme
 * « rien n'est mappé ici »).
 *
 * Mesuré le 07/09 par Overpass (`maps.mail.ru`, les deux miroirs de
 * l'application étant alors injoignables) : 15 relations `route=hiking`,
 * dont 9 `network=nwn` — les tronçons du GR® NC1 (Prony → Dumbéa, 107 km,
 * `osmc:symbol` blanc/rouge, une des trois figures dessinées par
 * `BalisePeinte`) — et 3 nommées sans réseau déclaré (UTNC, Petite boucle,
 * Grande boucle). Rien de spécifique à la France ne bloquait : `network=nwn`
 * est dans la palette (#485), la relation du GR NC1 est ordonnée
 * (`linear: sorted` chez Waymarked Trails), la donnée est réelle.
 *
 * Ce qui ne suit pas : le modèle de terrain de l'IGN ne couvre pas la
 * zone (mesuré à nouveau le 11/09, `ign_rge_alti_wld` rend `-99999` sur deux
 * points près de Nouméa) — aucun itinéraire chargé ici n'aura de profil
 * altimétrique. `ItineraryDetail` le dit désormais au lieu de rester muet
 * (voir le message « Relief indisponible »).
 */
const NOUVELLE_CALEDONIE_SELECTORS = [
  'area["boundary"="administrative"]["admin_level"="3"]["name"="Nouvelle-Calédonie"]',
]

/**
 * L'Occitanie, département par département — la Haute-Garonne (07/12), le
 * Gers (08/12) et le Gard (16/12), chacun ajouté pour son PDIPR en Licence Ouverte 2.0,
 * depuis que Cédric a étendu la routine PDIPR à toute la France (04/12) ; l'Hérault
 * (28/12) de même. Les
 * autres départements de la région arrivent avec le leur, un par un : une
 * zone sans réseau de fond n'apporterait rien que la recherche par lieu ne
 * donne déjà (#504).
 */
const OCCITANIE_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'haute-garonne', label: 'Haute-Garonne', name: 'Haute-Garonne' },
  { id: 'gers', label: 'Gers', name: 'Gers' },
  { id: 'gard', label: 'Gard', name: 'Gard' },
  { id: 'herault', label: 'Hérault', name: 'Hérault' },
]

/**
 * Le Centre-Val de Loire, département par département — le Loiret (10/12),
 * venu pour son PDIPR en Licence Ouverte 2.0, comme ceux de l'Occitanie ;
 * l'Eure-et-Loir (14/12) et l'Indre-et-Loire (28/12), pour le leur, sous la même
 * licence.
 */
const CENTRE_VAL_DE_LOIRE_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'loiret', label: 'Loiret', name: 'Loiret' },
  { id: 'eure-et-loir', label: 'Eure-et-Loir', name: 'Eure-et-Loir' },
  { id: 'indre-et-loire', label: 'Indre-et-Loire', name: 'Indre-et-Loire' },
  { id: 'loir-et-cher', label: 'Loir-et-Cher', name: 'Loir-et-Cher' },
]

/**
 * Provence-Alpes-Côte d'Azur, département par département — les
 * Alpes-de-Haute-Provence (10/12), venues pour les parcours de leur PDIPR en
 * Licence Ouverte 2.0.
 */
const PACA_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  {
    id: 'alpes-de-haute-provence',
    label: 'Alpes-de-Haute-Provence',
    name: 'Alpes-de-Haute-Provence',
  },
]

/**
 * Bourgogne-Franche-Comté, département par département — le Doubs (12/12),
 * venu pour les sentiers inscrits à son PDIPR, publiés en ODbL, et la
 * Saône-et-Loire (30/12), pour ses circuits « Balades vertes ».
 */
const BOURGOGNE_FRANCHE_COMTE_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'doubs', label: 'Doubs', name: 'Doubs' },
  { id: 'saone-et-loire', label: 'Saône-et-Loire', name: 'Saône-et-Loire' },
]

/**
 * L'Île-de-France, département par département — les Hauts-de-Seine (15/12),
 * venus pour leur PDIPR en Licence Ouverte 1.0.
 */
const ILE_DE_FRANCE_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'hauts-de-seine', label: 'Hauts-de-Seine', name: 'Hauts-de-Seine' },
]

/**
 * La Nouvelle-Aquitaine, département par département — la Dordogne (21/12), la
 * Charente (28/12) et les Pyrénées-Atlantiques (29/12), venues pour leur PDIPR
 * en Licence Ouverte 2.0.
 */
const NOUVELLE_AQUITAINE_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'dordogne', label: 'Dordogne', name: 'Dordogne' },
  { id: 'charente', label: 'Charente', name: 'Charente' },
  { id: 'pyrenees-atlantiques', label: 'Pyrénées-Atlantiques', name: 'Pyrénées-Atlantiques' },
]

/**
 * La Bretagne, département par département — les Côtes-d'Armor (22/12) et le
 * Finistère (26/12), venus pour leur PDIPR en Licence Ouverte 2.0.
 */
const BRETAGNE_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'cotes-d-armor', label: 'Côtes-d’Armor', name: "Côtes-d'Armor" },
  { id: 'finistere', label: 'Finistère', name: 'Finistère' },
]

/**
 * Les Hauts-de-France, département par département — le Pas-de-Calais
 * (26/12), venu pour son PDIPR en Licence Ouverte 1.0.
 */
const HAUTS_DE_FRANCE_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'pas-de-calais', label: 'Pas-de-Calais', name: 'Pas-de-Calais' },
]

/**
 * Les Pays de la Loire, département par département — la Loire-Atlantique
 * (27/12) et le Maine-et-Loire (28/12), venus pour leur PDIPR en Licence
 * Ouverte 2.0.
 */
const PAYS_DE_LA_LOIRE_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'loire-atlantique', label: 'Loire-Atlantique', name: 'Loire-Atlantique' },
  { id: 'maine-et-loire', label: 'Maine-et-Loire', name: 'Maine-et-Loire' },
]

/**
 * La Normandie, département par département — le Calvados (30/12), venu pour
 * son PDIPR en Licence Ouverte 2.0.
 */
const NORMANDIE_DEPARTEMENTS: { id: string; label: string; name: string }[] = [
  { id: 'calvados', label: 'Calvados', name: 'Calvados' },
]

/** Sélecteur d'une région, ou d'un département d'outre-mer, par nom OSM. */
function regionSelector(name: string): string {
  return `area["boundary"="administrative"]["admin_level"="4"]["name"="${name}"]`
}

/**
 * Les cinq départements d'outre-mer (#1116, 29/12) : la revue des personas a
 * montré qu'une personne de La Réunion n'y trouvait pas son île.
 *
 * Par la limite de niveau 4 : les cinq en ont une, quand la Martinique et la
 * Guyane, collectivités uniques, n'ont pas de niveau 6. Le niveau 3 porte le
 * même nom mais prend toute la mer territoriale.
 *
 * Mesuré par Overpass le 29/12, à pied (`hiking`, `foot`, `walking`) :
 * La Réunion 44 relations dont les GR R1, R2 et R3 ; Guadeloupe 45, dont le
 * GR G1 ; Guyane 17 ; Martinique 8.
 */
const OUTRE_MER: { id: string; label: string; name: string }[] = [
  { id: 'guadeloupe', label: 'Guadeloupe', name: 'Guadeloupe' },
  { id: 'martinique', label: 'Martinique', name: 'Martinique' },
  { id: 'guyane', label: 'Guyane', name: 'Guyane' },
  { id: 'la-reunion', label: 'La Réunion', name: 'La Réunion' },
  { id: 'mayotte', label: 'Mayotte', name: 'Mayotte' },
]

/** Zones prédéfinies proposées dans l'UI. */
export const ZONES: OverpassZone[] = [
  {
    id: 'rhone',
    label: 'Rhône + Métropole de Lyon',
    areaSelectors: RHONE_SELECTORS,
    group: 'proche',
  },
  { id: 'loire', label: 'Loire', areaSelectors: LOIRE_SELECTORS, group: 'proche' },
  {
    id: 'pilat',
    label: 'PNR du Pilat',
    areaSelectors: PILAT_SELECTORS,
    group: 'proche',
  },
  {
    // L'identifiant ne bouge pas : il est écrit en base comme `lastZoneKey`
    // et sert de clé au cache de zone. Le renommer perdrait silencieusement
    // la zone restaurée au démarrage de qui l'avait choisie.
    id: 'trois',
    // « Les trois » laissait deviner de quoi il s'agit (AUDIT_UX.md, constat
    // U7). Ce n'était pas une troncature : il y avait la place de l'écrire en
    // entier à toutes les largeurs.
    label: 'Rhône, Loire et Pilat',
    areaSelectors: [...RHONE_SELECTORS, ...LOIRE_SELECTORS, ...PILAT_SELECTORS],
    group: 'proche',
  },
  ...AURA_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'aura' as const,
  })),
  ...VOSGES_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'vosges' as const,
  })),
  ...OCCITANIE_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'occitanie' as const,
  })),
  ...CENTRE_VAL_DE_LOIRE_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'centre-val-de-loire' as const,
  })),
  ...PACA_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'paca' as const,
  })),
  ...BOURGOGNE_FRANCHE_COMTE_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'bourgogne-franche-comte' as const,
  })),
  ...ILE_DE_FRANCE_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'ile-de-france' as const,
  })),
  ...NOUVELLE_AQUITAINE_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'nouvelle-aquitaine' as const,
  })),
  ...BRETAGNE_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'bretagne' as const,
  })),
  ...NORMANDIE_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'normandie' as const,
  })),
  ...HAUTS_DE_FRANCE_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'hauts-de-france' as const,
  })),
  ...PAYS_DE_LA_LOIRE_DEPARTEMENTS.map((dept) => ({
    id: dept.id,
    label: dept.label,
    areaSelectors: [departementSelector(dept.name)],
    group: 'pays-de-la-loire' as const,
  })),
  // La Corse entière, et non ses deux départements : le GR 20 les traverse.
  { id: 'corse', label: 'Corse', areaSelectors: [regionSelector('Corse')], group: 'corse' },
  ...OUTRE_MER.map((territoire) => ({
    id: territoire.id,
    label: territoire.label,
    areaSelectors: [regionSelector(territoire.name)],
    group: 'outre-mer' as const,
  })),
  {
    id: 'nouvelle-caledonie',
    label: 'Nouvelle-Calédonie',
    areaSelectors: NOUVELLE_CALEDONIE_SELECTORS,
    group: 'outre-mer',
  },
]

/** Grand itinéraire mis en avant, chargé par sa ref (recherche France entière). */
interface FeaturedRoute {
  ref: string
  label: string
  hint: string
}

/**
 * Quelques grands itinéraires proposés en un clic : ils traversent plusieurs
 * départements, donc aucune zone ne les contient entièrement — ils passent
 * par la recherche par ref, qui interroge toute la France.
 */
export const FEATURED_ROUTES: FeaturedRoute[] = [
  { ref: 'GR 65', label: 'GR 65', hint: 'Chemin de Saint-Jacques (voie du Puy)' },
  { ref: 'GR 70', label: 'GR 70', hint: 'Chemin de Stevenson' },
  { ref: 'GR 5', label: 'GR 5', hint: 'Grande Traversée des Alpes' },
  { ref: 'GR 7', label: 'GR 7', hint: 'Vosges → Pyrénées, par le Pilat' },
  { ref: 'GR 4', label: 'GR 4', hint: 'Méditerranée → Océan, par l’Auvergne' },
  { ref: 'GR 3', label: 'GR 3', hint: 'Le sentier de la Loire' },
]

/**
 * Types de relations retenus : hiking (GR, GRP, la plupart des PR), mais aussi
 * foot/walking — en France beaucoup de boucles locales balisées (cartoguides
 * départementaux, sentiers métropolitains) sont taguées route=foot — et
 * pilgrimage, sous lequel sont parfois cartographiés les chemins de
 * Saint-Jacques et autres itinéraires de pèlerinage.
 */
const ROUTES_A_PIED = ['hiking', 'foot', 'walking', 'pilgrimage']
const ROUTE_FILTER = `["route"~"^(${ROUTES_A_PIED.join('|')})$"]`

/**
 * La fin commune aux trois requêtes : les relations avec leur géométrie,
 * puis les tags de leurs chemins membres (issue #179).
 *
 * Écrite une fois et partagée, plutôt que recopiée trois fois — une garde
 * transverse se nomme, elle ne se recopie pas (CLAUDE.md §4). Les trois
 * requêtes avaient déjà divergé sur d'autres points par le passé.
 *
 * `out tags` et non `out meta geom` pour les chemins : leur géométrie est
 * déjà rendue par la relation, la redemander doublerait la réponse. Mesuré
 * sur la donnée réelle : les tags seuls coûtent +24 %, soit 129 octets par
 * chemin, là où la géométrie pèse l'essentiel.
 *
 * Puis `out meta` pour les seuls chemins qui portent une étiquette de
 * fermeture (#1101) : leur horodatage est la seule date dont on dispose, un
 * `check_date` étant rare (un chemin sur 29, mesuré le 29/12). Le tri fin —
 * `foot` qui l'emporte, la chaussée qu'on écarte — se fait à la lecture.
 */
const SORTIE_DES_ITINERAIRES = `.itineraires out meta geom;
way(r.itineraires)->.chemins;
.chemins out tags;
(way.chemins["access"="no"]; way.chemins["foot"="no"]; way.chemins["highway"="construction"];);
out meta;`

/**
 * Les relations mères, sans géométrie : qui range quoi (#912, #911).
 *
 * OpenStreetMap découpe un long parcours en relations de relations, et un
 * réseau de sentiers en tronçons de poteau à poteau sans nom. Une mère sans
 * chemin à elle n'est « dans » aucune zone : il faut la demander par ses
 * filles. Mesuré le 26/12 : en Isère, 4 968 relations sans nom sur 5 348 ont
 * une mère nommée ; les étapes 7 et 8 du GR 70 n'ont aucun chemin à elles.
 *
 * Deux rangs : le morceau, l'étape, le GR. `out meta` et non `geom` — ce
 * qu'on lit d'une mère est sa liste de membres, 150 ko pour les 3 054
 * tronçons du plus gros réseau de l'Isère, quand la zone en pèse 41 Mo.
 */
const MERES_DES_ITINERAIRES = `rel(br.itineraires)->.m1;
rel(br.m1)->.m2;
((.m1; .m2;); - .itineraires;);
out meta;`

const SORTIE_AVEC_TAGS = `${SORTIE_DES_ITINERAIRES}
${MERES_DES_ITINERAIRES}`

/** Requête Overpass : toutes les relations d'itinéraires pédestres d'une zone. */
export function buildZoneQuery(zoneId: string): string {
  const zone = ZONES.find((z) => z.id === zoneId)
  if (!zone) {
    throw new OverpassError(`Zone inconnue : ${zoneId}`)
  }
  const areas = zone.areaSelectors.map((s) => `  ${s};`).join('\n')
  return `[out:json][timeout:${String(DELAI_SERVEUR_S)}];
(
${areas}
)->.zone;
relation${ROUTE_FILTER}(area.zone)->.itineraires;
${SORTIE_AVEC_TAGS}`
}

/**
 * Couche interne : échappe les métacaractères pour que la ref soit cherchée
 * à la lettre, et non interprétée comme une expression régulière.
 */
function echapperRegex(texte: string): string {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Couche externe : échappe ce qui a un sens dans une chaîne Overpass QL,
 * c'est-à-dire le guillemet qui la délimite et l'antislash qui échappe.
 * S'applique en dernier, sur le résultat de la couche interne — dont les
 * antislashs doivent eux aussi traverser QL intacts.
 */
function echapperQL(texte: string): string {
  return texte.replace(/["\\]/g, '\\$&')
}

/**
 * Requête Overpass : relations route=hiking par ref (ex. « GR 20 »), en France,
 * insensible à la casse et tolérante sur les espaces. La ref traverse deux
 * échappements successifs : celui de la regex, puis celui de la chaîne
 * Overpass QL qui la contient.
 */
export function buildRefQuery(ref: string): string {
  // Deux couches se superposent ici, et les confondre était le défaut de
  // l'issue #164. La ref devient une expression régulière (couche interne),
  // et cette expression s'écrit entre guillemets en Overpass QL (couche
  // externe). Le guillemet double n'est pas un métacaractère de regex : il
  // n'était pas échappé, et fermait la chaîne QL au milieu du filtre.
  const litteral = echapperRegex(ref.trim())
    // Injecté après l'échappement, parce que c'est de la syntaxe voulue :
    // l'espace de « GR 20 » devient optionnel, pour trouver « GR20 ».
    .replace(/\s+/g, ' ?')
    // Et l'espace **omis** l'est aussi : « GR34 » doit trouver « GR 34 »,
    // qui est l'écriture d'OpenStreetMap. La réciproque seule laissait
    // attendre 48 s pour répondre « aucun itinéraire » (parcours de Yann,
    // 26/12). Seule la frontière lettre → chiffre est desserrée : c'est là
    // que le balisage met son espace, et « 34A » reste « 34A ».
    .replace(/(\p{L})(?=\d)/gu, '$1 ?')
  const escaped = echapperQL(litteral)
  const memeNumero = `["ref"~"^${escaped}$",i]`
  // Le numéro ne suffit pas (#912). Les étapes 7 et 8 du GR 70 sont des
  // relations de relations, que le filtre de zone ne voit pas faute de
  // chemins ; leurs morceaux n'ont pas de numéro. Et « GR 5 » ne rendait que
  // six relations : les vingt-cinq tronçons français sont rangés sous une
  // mère sans numéro, elle-même fille d'une « GR 5 ». On remonte donc de deux
  // rangs jusqu'aux mères de même numéro (les souches), et on redescend de
  // trois, en ne gardant que ce qui est en France — le GR 5 commence aux
  // Pays-Bas.
  //
  // Et la souche se cherche aussi **sans** la zone : le GR 34 n'a aucune
  // relation à chemins qui porte son numéro — seulement une mère, que
  // `(area.fr)` ne voit pas. La recherche « GR 34 » ne rendait donc rien,
  // sur 2 000 km de sentier côtier (mesuré le 26/12). Ce qui en descend
  // reste filtré par la France.
  //
  // Seule cette lignée sert de mère dans la réponse : avec toutes les mères,
  // chercher « GR 5 » ferait apparaître l'E2 et le réseau du pays de Gex,
  // réduits aux morceaux qu'ils partagent avec lui. Et de la lignée, seules
  // les mères de ce qui est rendu : « GR 5 Nederland » et « GR 5 België »
  // n'ont aucune fille en France, et passaient pour deux tracés perdus
  // (relecture du 27/12, sur la requête réelle).
  return `[out:json][timeout:${String(DELAI_SERVEUR_S)}];
area["ISO3166-1"="FR"]["admin_level"="2"]->.fr;
relation${ROUTE_FILTER}${memeNumero}(area.fr)->.itineraires;
rel(br.itineraires)->.a1;
rel(br.a1)->.a2;
(rel.a1${memeNumero}; rel.a2${memeNumero}; relation${ROUTE_FILTER}${memeNumero}["type"="superroute"];)->.souches;
rel(r.souches)->.d1;
rel(r.d1)->.d2;
rel(r.d2)->.d3;
(.itineraires; rel.d1(area.fr); rel.d2(area.fr); rel.d3(area.fr);)->.itineraires;
${SORTIE_DES_ITINERAIRES}
(.souches; .d1; .d2;)->.lignee;
rel(br.itineraires)->.m1;
rel(br.m1)->.m2;
((rel.m1.lignee; rel.m2.lignee;); - .itineraires;);
out meta;`
}

/**
 * Rayon d'une recherche « autour d'un lieu ».
 *
 * Une commune n'est pas une zone Overpass, et ses limites administratives ne
 * disent rien de l'endroit où l'on marche : on part du centre et on prend
 * douze kilomètres, la portée d'une sortie à la journée depuis chez soi. Plus
 * large ferait une requête lourde pour des sentiers qu'on n'ira pas voir —
 * sauf là où ces douze kilomètres ne trouvent rien : la recherche s'élargit
 * alors une fois (`RAYON_ELARGI_METERS`, `rechercheAutour.ts`, #591).
 */
export const RAYON_AUTOUR_METERS = 12_000

/**
 * Requête Overpass : les itinéraires pédestres dans un rayon autour d'un point.
 *
 * Attention à l'ordre : Overpass attend `(around:rayon,lat,lon)`, quand le
 * GeoJSON — et donc `LonLat` — donne la longitude d'abord.
 */
export function buildAroundQuery(
  center: LonLat,
  radiusMeters: number = RAYON_AUTOUR_METERS,
): string {
  const [lon, lat] = center
  return `[out:json][timeout:${String(DELAI_SERVEUR_S)}];
relation${ROUTE_FILTER}(around:${String(Math.round(radiusMeters))},${lat.toFixed(6)},${lon.toFixed(6)})->.itineraires;
${SORTIE_AVEC_TAGS}`
}

/** Requête Overpass : une relation par son identifiant (textes de la nuit, #796). */
export function buildRelationQuery(relationId: number): string {
  return `[out:json][timeout:${String(DELAI_SERVEUR_S)}];
relation(${String(Math.trunc(relationId))})->.itineraires;
${SORTIE_AVEC_TAGS}`
}

interface OverpassMember {
  type: string
  ref: number
  role?: string
  geometry?: { lat: number; lon: number }[]
}

interface OverpassElement {
  type: string
  id: number
  /** Dernière modification dans OSM (`out meta`) : relations, et chemins peut-être fermés. */
  timestamp?: string
  tags?: Record<string, string>
  members?: OverpassMember[]
}

export interface OverpassResponse {
  elements: OverpassElement[]
  /**
   * Le motif rendu par le serveur quand la requête n'a pas abouti — ou pas
   * entièrement. Présent avec des données, il annonce un résultat partiel.
   */
  remark?: string
}

function isOverpassResponse(data: unknown): data is OverpassResponse {
  return (
    typeof data === 'object' &&
    data !== null &&
    Array.isArray((data as { elements?: unknown }).elements)
  )
}

/**
 * Overpass ne signale pas ses échecs par un code HTTP.
 *
 * Une requête qui dépasse son délai ou sa mémoire répond **200**, avec un
 * corps JSON bien formé dont `elements` est un tableau vide et dont `remark`
 * porte le motif — « runtime error: Query timed out… », « …run out of
 * memory… ». Rien dans la forme ne distingue cette réponse d'une zone
 * réellement sans sentier.
 *
 * Le code ne lisait pas `remark`, et la conséquence était pire qu'une erreur :
 * l'application annonçait « Aucun itinéraire balisé trouvé dans cette zone sur
 * OpenStreetMap » pour un département qui en compte des milliers. Un miroir
 * en échec coupait aussi la bascule vers le second, puisqu'il passait pour
 * un succès.
 *
 * La règle ne devine rien du texte du motif — il est en anglais, sa forme
 * n'est pas contractuelle, et chercher « error » dedans serait inventer un
 * seuil (CLAUDE.md §2). Elle s'appuie sur ce que le serveur a rendu :
 *
 * - `remark` **et aucune donnée** : la requête n'a rien produit et le serveur
 *   dit pourquoi. C'est un échec de miroir, on essaie le suivant ;
 * - `remark` **avec des données** : un résultat partiel. On le garde — mieux
 *   vaut une zone incomplète que pas de zone — et le motif reste attaché à
 *   la réponse pour que l'appelant puisse le dire.
 *
 * Exportée pour `scripts/sources-reelles.mjs` (#669), qui doit classer une
 * telle réponse comme l'application : un miroir en échec, pas un format
 * changé.
 */
export function estUnEchecDeserveur(data: OverpassResponse): boolean {
  return data.remark !== undefined && data.elements.length === 0
}

/**
 * La même panne, quand Overpass la rend en HTML plutôt qu'en JSON : une page
 * « OSM3S Response » qui porte une erreur en gras. `overpass.kumi.systems`
 * l'a rendue le 07/12 avec un statut 200, sa base absente (« runtime error:
 * open64 … osm3s_osm_base », #813). Les deux marques sont exigées : une
 * autre page HTML qui parlerait d'erreur n'est pas une panne d'Overpass.
 */
export function estUnePageDErreurOverpass(texte: string): boolean {
  return /<title>\s*OSM3S Response\s*<\/title>/.test(texte) && /<strong[^>]*>\s*Error\s*<\/strong>/.test(texte)
}

/**
 * Les seuls tags de chemin qu'on retient (issue #179).
 *
 * Tout garder coûterait sans servir : mesuré sur 3 489 chemins réels, les
 * tags complets pèsent 450 ko dont l'essentiel en `maxspeed`, `lanes`,
 * `source` — qui ne disent rien d'un sentier. La revue du sprint 4 a montré
 * ce que coûte un champ ajouté au cache sans mesure préalable.
 */
const TAGS_RETENUS = [
  'surface',
  'smoothness',
  'tracktype',
  // `highway` est retenu pour ce qu'il permet de **déduire** quand
  // `surface` manque, ce qui est le cas des deux tiers de la longueur.
  // Mesuré sur 1 086 km réels : là où le revêtement est renseigné, une voie
  // carrossable est dure dans 93 à 100 % des cas, un chemin ou un sentier
  // ne l'est que dans 7 à 24 %. Vingt octets par chemin qui font tomber
  // l'inconnu de 67 % à 1,2 %.
  'highway',
  // La largeur (#1115) : 4 à 15 % de la longueur, mesuré le 29/12. Sans
  // incrément de `SCHEMA_ZONE` : une copie d'avant est muette, et la fiche dit
  // alors « largeur inconnue », ce qui reste vrai.
  'width',
] as const

function tagsUtiles(
  bruts: Record<string, string> | undefined,
): TrailWay['tags'] | undefined {
  if (!bruts) return undefined
  const retenus: Record<string, string> = {}
  for (const clef of TAGS_RETENUS) {
    const valeur = bruts[clef]
    if (valeur !== undefined) retenus[clef] = valeur
  }
  // `undefined` et non `{}` : un objet vide se sérialiserait dans le cache
  // pour ne rien dire, sur chaque chemin de chaque zone.
  return Object.keys(retenus).length > 0 ? retenus : undefined
}


/**
 * Le nom d'une relation, ou à défaut celui que ses extrémités lui donnent
 * (#595 : les tronçons du GR NC1 n'ont ni `name` ni `ref`, et s'affichaient
 * « Itinéraire 18301286 »).
 *
 * Seulement sans `ref` : une relation qui en a une s'affiche déjà par elle, et
 * le nom y deviendrait un sous-titre neuf sur toutes les listes. Les deux
 * extrémités, ou rien : une seule ne nomme pas un parcours. Le tiret plutôt
 * qu'une flèche, qu'un lecteur d'écran prononce : tranché au jugement (§2),
 * c'est de la présentation.
 */
function nomDeRelation(tags: Record<string, string>): string | null {
  if (tags.name) return tags.name
  if (tags.ref) return null
  const depart = tags.from?.trim()
  const arrivee = tags.to?.trim()
  return depart && arrivee ? `${depart} – ${arrivee}` : null
}

/**
 * Les relations d'itinéraire dont le tracé n'est nulle part dans ce résultat.
 *
 * ## Pourquoi la question ne se pose pas comme on croit
 *
 * `parseOverpassResponse` écarte toute relation dépourvue de membre `way`.
 * C'est le cas des **super-relations** — un long itinéraire découpé en
 * tronçons, dont les membres sont des relations filles. Écarter n'est pas
 * perdre : si une fille est dans la même réponse, son tracé y est, et la
 * super-relation ne ferait qu'un doublon.
 *
 * Mesuré le 29/08 autour de Porcelette (issue #400) : deux relations sur
 * neuf sont des super-relations — GR 5G et Via Regia — et **les deux nomment
 * les mêmes trois filles**, dont l'une était bien là. Prévenir l'utilisateur
 * dans ce cas-là aurait été un faux positif, c'est-à-dire la façon la plus
 * sûre de lui apprendre à ignorer l'avertissement suivant.
 *
 * La question utile est donc : *le tracé est-il absent de ce qui reste ?*
 *
 * ## Pourquoi elle exige des filles
 *
 * Une première version signalait **toute** relation écartée. La suite l'a
 * refusée sur sa propre fixture : `pilat.json` porte une « Relation sans
 * géométrie » dont l'unique membre est un nœud. Elle disparaît, c'est vrai —
 * mais elle n'a de tracé nulle part, ni ici ni dans OSM. Prévenir pour une
 * relation cassée en amont, c'est le faux positif qui apprend à ignorer
 * l'alerte suivante, et le §1bis dit ce que ça coûte.
 *
 * Exiger au moins une relation fille resserre l'affirmation sur ce qu'on peut
 * soutenir : **le tracé existe, il est ailleurs, il n'est pas venu.** C'est
 * une phrase vraie qu'on peut écrire à l'écran.
 *
 * ## Ce qu'elle lit, et pourquoi
 *
 * Elle compare des identifiants de relations à ceux des itinéraires obtenus.
 * Elle **ne relit pas** la condition qui écarte : ce serait la même règle
 * écrite deux fois, et le §4ter dit ce qu'il advient de ces couples-là. Le
 * bénéfice est concret : une super-relation écartée demain pour un motif
 * qu'on n'a pas prévu sera signalée sans que cette fonction change.
 */
export function relationsPerdues(
  data: OverpassResponse,
  itineraires: Itinerary[],
): number[] {
  const rendus = new Set(itineraires.map((i) => i.osmRelationId))
  const parId = new Map<number, OverpassElement>()
  for (const element of data.elements) {
    if (element.type === 'relation') parId.set(element.id, element)
  }
  const fillesDe = (element: OverpassElement) =>
    (element.members ?? []).filter((m) => m.type === 'relation')
  // Rendue, ou mère — à n'importe quel rang — d'une relation rendue. Depuis
  // #912 la réponse contient deux rangs de mères : l'E4 européen nomme sa
  // partie française, qui nomme les tronçons. Le tracé est là, plus bas.
  //
  // Ou rangée dans sa mère : ses chemins sont alors parmi ceux qui sont
  // rendus. On le lit aux chemins eux-mêmes, pas à la règle qui range —
  // même raison que plus haut.
  const cheminsRendus = new Set<number>()
  for (const itineraire of itineraires) {
    for (const chemin of itineraire.ways) cheminsRendus.add(chemin.osmWayId)
  }
  const aUnTrace = (id: number, vues: Set<number>): boolean => {
    if (rendus.has(id)) return true
    if (vues.has(id)) return false
    vues.add(id)
    const element = parId.get(id)
    if (!element) return false
    if ((element.members ?? []).some((m) => m.type === 'way' && cheminsRendus.has(m.ref))) {
      return true
    }
    return fillesDe(element).some((m) => aUnTrace(m.ref, vues))
  }
  const perdues: number[] = []
  for (const element of parId.values()) {
    // Sans tag `route`, ce n'est pas un itinéraire : une limite
    // administrative ou un multipolygone n'a rien à faire dans la liste.
    if (element.tags?.route === undefined) continue
    // Sans fille, on ne sait pas que le tracé existe : voir ci-dessus.
    if (fillesDe(element).length === 0) continue
    if (aUnTrace(element.id, new Set())) continue
    perdues.push(element.id)
  }
  return perdues
}

/** Ni nom ni numéro : OSM ne dit pas comment s'appelle cette relation. */
function estSansNom(tags: Record<string, string>): boolean {
  return !tags.name && !tags.ref
}

function aDesExtremites(tags: Record<string, string>): boolean {
  return Boolean(tags.from?.trim() && tags.to?.trim())
}

/**
 * Une relation qui peut en ranger d'autres : un réseau de sentiers, ou un
 * itinéraire à pied (`superroute` ou `route`, OSM emploie les deux). Un tour
 * à VTT qui emprunte un sentier n'en fait pas un tronçon de VTT.
 */
function peutEtreMere(tags: Record<string, string>): boolean {
  return tags.type === 'network' || ROUTES_A_PIED.includes(tags.route ?? '')
}

/** Ce qui suit le nom d'un parcours réduit à ce qu'il a rangé. */
const LIBELLE_TRONCONS_SANS_NOM = 'tronçons sans nom'

/**
 * Une mère range-t-elle cette fille en elle, au lieu de la laisser paraître ?
 *
 * Oui quand la fille n'a ni nom ni numéro, et :
 *
 * - qu'elle n'a pas non plus d'extrémités — une miette, qu'on ne saurait
 *   appeler que par son identifiant ;
 * - ou que la mère va elle-même d'un lieu à un autre : la fille est alors un
 *   bout d'étape (« Pont de Montvert → col de la Planette » dans l'étape
 *   « Le Pont-de-Montvert → Florac » du GR 70).
 *
 * Non quand la mère n'a pas d'extrémités et la fille oui : « Tignes →
 * Briançon » sous « GR 5 France » est une étape, pas une miette.
 *
 * Aucun seuil ici (§2) : la règle ne lit que la présence de tags.
 */
function absorbe(mere: Record<string, string>, fille: Record<string, string>): boolean {
  if (!estSansNom(fille)) return false
  return !aDesExtremites(fille) || aDesExtremites(mere)
}

/**
 * Convertit une réponse Overpass (relations avec `out geom`) en itinéraires.
 * Les membres sans géométrie sont ignorés, les chemins répétés dédupliqués,
 * les relations sans tracé écartées.
 *
 * ## Les relations mères (#912, #911)
 *
 * Une relation peut en nommer d'autres parmi ses membres. Deux cas, mesurés
 * le 26/12 sur la donnée réelle :
 *
 * - **le long parcours découpé** : le GR 70 est une relation de douze
 *   relations, dont deux (étapes 7 et 8) sont à leur tour des relations de
 *   morceaux sans nom. Sans dépliage, ces deux étapes n'ont aucun chemin et
 *   disparaissent : un trou de 60 km sur la carte ;
 * - **le réseau de sentiers** : en Isère, 4 968 relations sur 5 348 sont des
 *   tronçons de poteau à poteau, sans nom, rangés sous 21 réseaux nommés.
 *   Rendus un par un, ils faisaient « 183 itinéraires bouclés » de quelques
 *   centaines de mètres.
 *
 * La mère reçoit les chemins des filles qu'elle absorbe (voir `absorbe`),
 * dans l'ordre de ses membres. Une fille absorbée par toutes ses mères ne
 * paraît plus seule ; une fille que l'une de ses mères n'absorbe pas reste un
 * itinéraire, pour que cette mère-là ne perde pas un tronçon.
 *
 * Les longueurs ne changent pas : ce sont les mêmes chemins, rangés
 * autrement. Ce qui change est le **nombre** d'itinéraires, donc ce qu'on
 * appelle « bouclé ».
 */
export function parseOverpassResponse(
  data: OverpassResponse,
  fetchedAt: string,
): Itinerary[] {
  // Les chemins arrivent après les relations dans la réponse, et sont
  // partagés entre itinéraires : on les indexe une fois.
  //
  // Un chemin peut-être fermé y est deux fois : `out tags`, puis `out meta`
  // avec sa date. La seconde remplace la première, et une occurrence sans
  // date n'efface pas celle qui en a une.
  const lusParWay = new Map<number, Pick<TrailWay, 'tags' | 'fermeture'>>()
  for (const element of data.elements) {
    if (element.type !== 'way') continue
    const tags = tagsUtiles(element.tags)
    const fermeture = fermetureDuChemin(element.tags, element.timestamp)
    if (!tags && !fermeture) continue
    if (fermeture && !fermeture.date && lusParWay.get(element.id)?.fermeture?.date) continue
    lusParWay.set(element.id, { ...(tags ? { tags } : {}), ...(fermeture ? { fermeture } : {}) })
  }

  const relations = new Map<number, OverpassElement>()
  for (const element of data.elements) {
    // La première occurrence : une requête peut rendre deux fois une relation.
    if (element.type === 'relation' && !relations.has(element.id)) {
      relations.set(element.id, element)
    }
  }
  const tagsDe = (r: OverpassElement) => r.tags ?? {}

  // Qui est mère de qui, parmi ce que la réponse contient.
  const meresDe = new Map<number, OverpassElement[]>()
  for (const mere of relations.values()) {
    if (!peutEtreMere(tagsDe(mere))) continue
    for (const membre of mere.members ?? []) {
      if (membre.type !== 'relation' || membre.ref === mere.id) continue
      if (!relations.has(membre.ref)) continue
      const connues = meresDe.get(membre.ref) ?? []
      if (!connues.includes(mere)) connues.push(mere)
      meresDe.set(membre.ref, connues)
    }
  }

  const absorbeePar = (fille: OverpassElement): OverpassElement[] =>
    (meresDe.get(fille.id) ?? []).filter((m) => absorbe(tagsDe(m), tagsDe(fille)))

  /** Ses chemins, et ceux des filles qu'elle absorbe, dans l'ordre des membres. */
  const cheminsDe = (
    relation: OverpassElement,
    vues: Set<number>,
    chemins: Map<number, TrailWay>,
    couvertes: Set<number>,
  ): void => {
    if (vues.has(relation.id)) return
    vues.add(relation.id)
    couvertes.add(relation.id)
    for (const membre of relation.members ?? []) {
      if (membre.type === 'way') {
        if (!membre.geometry || chemins.has(membre.ref)) continue
        const coords: LonLat[] = membre.geometry.map((g) => [g.lon, g.lat])
        chemins.set(membre.ref, { osmWayId: membre.ref, coords, ...lusParWay.get(membre.ref) })
      } else if (membre.type === 'relation') {
        const fille = relations.get(membre.ref)
        if (fille && absorbeePar(fille).includes(relation)) {
          cheminsDe(fille, vues, chemins, couvertes)
        }
      }
    }
  }

  /** Les mères dont elle est un tronçon : nommées, et pas des réseaux. */
  const partieDe = (relation: OverpassElement): PartieDe[] =>
    (meresDe.get(relation.id) ?? [])
      .filter((m) => tagsDe(m).type !== 'network' && !estSansNom(tagsDe(m)))
      .filter((m) => !absorbe(tagsDe(m), tagsDe(relation)))
      .map((m) => ({
        osmRelationId: m.id,
        ref: tagsDe(m).ref ?? null,
        name: tagsDe(m).name ?? null,
        rang: (m.members ?? [])
          .filter((x) => x.type === 'relation')
          .findIndex((x) => x.ref === relation.id),
      }))

  const itineraries: Itinerary[] = []
  const couvertes = new Set<number>()
  const rendre = (element: OverpassElement): void => {
    const chemins = new Map<number, TrailWay>()
    cheminsDe(element, new Set(), chemins, couvertes)
    const ways = [...chemins.values()]
    if (ways.length === 0) return

    const tags = tagsDe(element)
    const meres = partieDe(element)
    const nom = nomDeRelation(tags)
    // La mère d'un parcours dont des tronçons paraissent à part ne porte
    // plus, elle, que ce qu'elle a rangé : « GR 5 France » serait 129 km de
    // miettes sous le nom du parcours entier (relecture du 27/12). Elle dit
    // donc ce qu'elle est, et se range après ses propres tronçons. Pas un
    // réseau : lui est fait de ses miettes, c'est son nom qui est juste.
    const filles = (element.members ?? []).filter((m) => m.type === 'relation')
    const resteDeParcours =
      !estSansNom(tags) &&
      tags.type !== 'network' &&
      filles.some((m) => {
        const fille = relations.get(m.ref)
        return (
          fille !== undefined &&
          fille !== element &&
          (meresDe.get(fille.id) ?? []).includes(element) &&
          !absorbe(tags, tagsDe(fille))
        )
      })
    if (resteDeParcours) {
      meres.push({
        osmRelationId: element.id,
        ref: tags.ref ?? null,
        name: tags.name ?? null,
        rang: filles.length,
      })
    }
    itineraries.push({
      osmRelationId: element.id,
      ref: tags.ref ?? null,
      // Sans nom, le numéro reste le titre (`displayName`) et ceci le sous-titre.
      name: !resteDeParcours
        ? nom
        : nom === null
          ? LIBELLE_TRONCONS_SANS_NOM
          : `${nom} — ${LIBELLE_TRONCONS_SANS_NOM}`,
      network: classifyNetwork(tags),
      ways,
      totalMeters: ways.reduce(
        (sum, w) => sum + polylineLengthMeters(w.coords),
        0,
      ),
      fetchedAt,
      osmUpdatedAt: element.timestamp ?? null,
      // Ce qui est peint sur l'arbre (#286). Deux champs seulement, et
      // seulement quand ils existent : le cache de zone ne grossit pas de
      // deux `null` par relation.
      ...(tags['osmc:symbol'] ? { osmcSymbol: tags['osmc:symbol'] } : {}),
      ...(tags.operator ? { operator: tags.operator } : {}),
      ...(aDesExtremites(tags)
        ? { extremites: { depart: (tags.from ?? '').trim(), arrivee: (tags.to ?? '').trim() } }
        : {}),
      ...(meres.length > 0 ? { partieDe: meres } : {}),
      ...(tags.type === 'network' ? { forme: 'reseau' as const } : {}),
    })
  }

  for (const element of relations.values()) {
    const meres = meresDe.get(element.id) ?? []
    // Paraît seule : celle qui n'a pas de mère, ou qu'une mère au moins
    // laisse entière.
    if (meres.length > 0 && absorbeePar(element).length === meres.length) continue
    rendre(element)
  }
  // Ce que rien n'a recueilli — deux relations qui se nomment l'une l'autre.
  // Un tracé ne se perd pas pour un défaut de rangement en amont.
  for (const element of relations.values()) {
    if (!couvertes.has(element.id)) rendre(element)
  }
  return itineraries
}

export type FetchLike = (
  url: string,
  init?: RequestInit,
) => Promise<Response>

export interface FetchOverpassOptions {
  fetchFn?: FetchLike
  mirrors?: readonly string[]
  timeoutMs?: number
  /** Appelé avant chaque tentative de miroir — permet à l'appelant d'afficher
   *  une progression (« interrogation… » puis « nouvelle tentative… »). */
  onAttempt?: (mirrorIndex: number, totalMirrors: number) => void
  /**
   * Appelé pendant le téléchargement avec le nombre d'octets déjà reçus,
   * cumulé depuis le début de la réponse.
   *
   * Volontairement pas de pourcentage : la réponse arrive compressée et sans
   * `Content-Length` exploitable — l'en-tête, quand il existe, décrit les
   * octets compressés alors que le lecteur en rend des décompressés. Une
   * barre calculée là-dessus avancerait n'importe comment. Un compteur
   * d'octets ne promet rien qu'il ne tienne.
   */
  onProgress?: (octetsRecus: number) => void
}

/**
 * Lit le corps de la réponse en signalant l'avancement.
 *
 * Sans `onProgress` — ou sans flux, ce qui arrive sur d'anciens navigateurs
 * et dans les doublures de test — on retombe sur `response.json()`.
 */
async function lireCorps(
  response: Response,
  onProgress?: (octetsRecus: number) => void,
): Promise<unknown> {
  const flux = response.body
  if (!onProgress || !flux) return response.json()

  const lecteur = flux.getReader()
  const morceaux: Uint8Array[] = []
  let recus = 0
  for (;;) {
    const { done, value } = await lecteur.read()
    if (done) break
    morceaux.push(value)
    recus += value.byteLength
    onProgress(recus)
  }

  const entier = new Uint8Array(recus)
  let position = 0
  for (const morceau of morceaux) {
    entier.set(morceau, position)
    position += morceau.byteLength
  }
  return JSON.parse(new TextDecoder().decode(entier))
}

/**
 * Le délai, en secondes, qu'un miroir annonce avant d'accepter à nouveau.
 *
 * `Retry-After` est facultatif, et la RFC 9110 lui donne deux formes : un
 * nombre de secondes, ou une date HTTP. Seule la première est lue ici. La
 * seconde se compare à l'horloge du navigateur — une horloge en avance
 * rendrait un délai négatif, une horloge en retard un délai qui promet plus
 * qu'il ne tient. Rendre `null` fait dire à l'interface qu'elle ne sait pas,
 * ce qui est vrai, plutôt qu'un nombre dont on ne répond pas (CLAUDE.md §2).
 *
 * **Le cas ordinaire est `null`, et pas pour la raison qu'on croit.** Mesuré
 * le 25/08 en écrivant le test e2e : `Retry-After` n'est pas dans la liste
 * sûre du CORS, donc un navigateur le **cache** sur une réponse venue d'un
 * autre domaine, à moins que le serveur ne l'annonce dans
 * `Access-Control-Expose-Headers`. Le délai ne s'affichera donc que si
 * Overpass l'expose — ce que nous ne décidons pas. Le message sans délai
 * n'est pas le repli exceptionnel, c'est celui qu'on verra le plus souvent.
 */
export function delaiDeReessai(entete: string | null): number | null {
  if (entete === null) return null
  if (!/^\s*\d+\s*$/.test(entete)) return null
  const secondes = Number(entete.trim())
  return secondes > 0 ? secondes : null
}

/**
 * Ce délai, écrit pour être lu.
 *
 * Le passage aux minutes au-delà de soixante secondes ne change rien à ce qui
 * est calculé : c'est de la présentation, et le §2 l'autorise à condition de
 * l'écrire. `Math.ceil` plutôt qu'un arrondi, parce qu'annoncer moins que le
 * délai réel fait retaper sur un serveur qui vient de dire non.
 */
function delaiEnFrancais(secondes: number): string {
  if (secondes < 60) return `${secondes} secondes`
  const minutes = Math.ceil(secondes / 60)
  if (minutes < 60) return minutes === 1 ? '1 minute' : `${minutes} minutes`
  // Au-delà de l'heure, en heures : « 958 minutes » demandait une division
  // (vu le 26/12). Toujours de la présentation, et le même arrondi vers le
  // haut, porté par les minutes.
  const reste = minutes % 60
  const heures = `${Math.floor(minutes / 60)}\u00a0h`
  return reste === 0 ? heures : `${heures}\u00a0${String(reste).padStart(2, '0')}`
}

/**
 * Interroge Overpass en POST, en essayant chaque miroir dans l'ordre.
 * Résout avec le JSON brut (à passer à parseOverpassResponse), rejette avec
 * une OverpassError en français si tous les miroirs échouent.
 */
export async function fetchOverpass(
  query: string,
  options: FetchOverpassOptions = {},
): Promise<OverpassResponse> {
  const fetchFn: FetchLike =
    options.fetchFn ?? ((url, init) => fetch(url, init))
  const mirrors = options.mirrors ?? OVERPASS_MIRRORS
  const timeoutMs = options.timeoutMs ?? OVERPASS_TIMEOUT_MS
  /** Le motif du dernier miroir ayant répondu qu'il n'y arrivait pas. */
  let dernierMotif: string | undefined
  /** Vrai dès qu'un miroir a répondu 429 : il a répondu, et il a dit non. */
  let unMiroirLimite = false
  /*
    Le plus court des délais annoncés, et non le dernier : il suffit d'un
    miroir qui accepte pour que la requête passe, donc le premier à rouvrir
    est le moment qu'on peut annoncer sans mentir.
  */
  let delaiLePlusCourt: number | null = null

  for (const [mirrorIndex, mirror] of mirrors.entries()) {
    options.onAttempt?.(mirrorIndex, mirrors.length)
    try {
      // AbortSignal.timeout peut manquer sur d'anciens navigateurs : dans ce
      // cas on lance la requête sans limite plutôt que d'échouer d'office.
      let signal: AbortSignal | undefined
      try {
        signal = AbortSignal.timeout(timeoutMs)
      } catch {
        signal = undefined
      }
      const response = await fetchFn(mirror, {
        method: 'POST',
        body: `data=${encodeURIComponent(query)}`,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        ...(signal ? { signal } : {}),
      })
      if (!response.ok) {
        /*
          Un 429 n'est pas un serveur injoignable : c'est un serveur qui a
          répondu, et précisément. Les confondre — ce que faisait ce `continue`
          jusqu'au 25/08 — fait afficher « impossible de joindre », et envoie
          chercher son réseau quelqu'un dont le réseau va très bien (#319).
        */
        if (response.status === 429) {
          unMiroirLimite = true
          const delai = delaiDeReessai(response.headers.get('Retry-After'))
          if (
            delai !== null &&
            (delaiLePlusCourt === null || delai < delaiLePlusCourt)
          ) {
            delaiLePlusCourt = delai
          }
        }
        continue
      }
      const data = await lireCorps(response, options.onProgress)
      if (!isOverpassResponse(data)) continue
      if (estUnEchecDeserveur(data)) {
        dernierMotif = data.remark
        continue
      }
      return data
    } catch {
      // Miroir injoignable ou réponse illisible : on tente le suivant.
    }
  }

  // Un serveur qui a répondu, mais en disant qu'il n'y arrivait pas, n'est pas
  // un serveur injoignable : le conseil « réessayez dans quelques minutes »
  // serait faux — une zone trop vaste le restera à la tentative suivante.
  if (dernierMotif !== undefined) {
    throw new OverpassError(
      'Cette zone est trop vaste pour les serveurs OpenStreetMap : la requête ' +
        'a été interrompue avant d’aboutir. Essayez un secteur plus petit — ' +
        'une recherche autour d’une ville, ou un itinéraire par son nom.',
    )
  }

  if (unMiroirLimite) {
    throw new OverpassError(
      'Les serveurs OpenStreetMap limitent le nombre de requêtes, et viennent ' +
        'de refuser la nôtre. Votre connexion n’est pas en cause. ' +
        (delaiLePlusCourt === null
          ? 'Ils ne disent pas combien de temps attendre : réessayez un peu ' +
            'plus tard, ou ouvrez une zone déjà enregistrée.'
          : `Réessayez dans ${delaiEnFrancais(delaiLePlusCourt)}.`),
    )
  }

  throw new OverpassError(
    'Impossible de joindre les serveurs de données OpenStreetMap (Overpass). ' +
      'Ils sont peut-être surchargés : réessayez dans quelques minutes.',
  )
}

/**
 * Le libellé à afficher pour une zone en cache.
 *
 * Une copie en cache garde le libellé du jour où elle a été écrite, et le
 * cache tient trente jours : renommer une zone n'aurait rien changé pour qui
 * l'avait déjà chargée (AUDIT_UX.md, constat U7). On préfère donc celui que
 * `ZONES` porte aujourd'hui, quand la clé en désigne une.
 *
 * Ce qui n'est pas une zone — une recherche par ref, une recherche autour
 * d'une ville — garde le sien : lui seul le connaît.
 */
export function libelleDeZone(zoneKey: string, stocke: string): string {
  return ZONES.find((zone) => zone.id === zoneKey)?.label ?? stocke
}
