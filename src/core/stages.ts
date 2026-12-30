import { formatKm } from '../lib/format.ts'
import { emprise } from './emprise.ts'
import { distanceMeters } from './geo.ts'
import { chainWays } from './chainage.ts'
import { interruptionsDuTrace, itineraryCoords, type Interruption } from './mapdata.ts'
import { metresDe, partFaite } from './sampling.ts'
import { estUnCouchage } from './couchage.ts'
import type { GpxWaypoint } from './gpxExport.ts'
import type {
  Itinerary,
  LonLat,
  PointOfInterest,
  Sample,
} from './types.ts'
import { STEP_METERS } from './types.ts'

/**
 * Découpage d'un long itinéraire en étapes.
 *
 * « 12 % du GR 7 » ne dit rien d'utile sur 400 km : ni où on en est, ni ce
 * qu'il reste de faisable en une sortie. Les topo-guides raisonnent en
 * étapes ; on fait pareil, sauf qu'on n'a pas le droit de reprendre leur
 * découpage — les étapes officielles sont éditoriales et protégées. Celles-ci
 * sont donc calculées, régulières, et présentées comme telles.
 *
 * Le découpage passe entre deux échantillons de matching, et **tout se compte
 * en mètres de chemin** (`metresDe`) : la longueur d'une étape, ses bornes, la
 * part faite, la place des couchages. Tranché par Cédric le 30/12 (#838) :
 * compter cent mètres par échantillon annonçait 300 km d'étapes sur le GR 5
 * des Vosges, qui en fait 234, et cherchait le refuge au mauvais endroit.
 */

/** Longueur visée d'une étape : une journée de marche soutenue. */
export const DEFAULT_STAGE_METERS = 20_000

/** En dessous, découper n'apprend rien — une étape unique n'est pas une étape. */
export const MIN_STAGED_METERS = 30_000

/** Un reliquat plus court que cette part d'étape est rattaché à la précédente. */
const MERGE_RATIO = 0.5

export interface Stage {
  /** Numéro d'étape, à partir de 1. */
  index: number
  startMeters: number
  endMeters: number
  meters: number
  doneMeters: number
  pct: number
  start: LonLat
  end: LonLat
  /** Cadre englobant [sud-ouest, nord-est], pour zoomer dessus. */
  bounds: [LonLat, LonLat]
}

interface StageOptions {
  stageMeters?: number
  stepMeters?: number
  minStagedMeters?: number
}

/** Échantillons de cet itinéraire, remis dans l'ordre de la marche. */
function orderedSamples(itinerary: Itinerary, samples: Sample[]): Sample[] {
  const parWay = new Map<number, Sample[]>()
  for (const sample of samples) {
    if (!sample.itineraryIds.includes(itinerary.osmRelationId)) continue
    const liste = parWay.get(sample.wayId)
    if (liste) liste.push(sample)
    else parWay.set(sample.wayId, [sample])
  }
  const ordonnes: Sample[] = []
  for (const maillon of chainWays(itinerary.ways)) {
    const groupe = parWay.get(maillon.wayId)
    if (!groupe) continue
    parWay.delete(maillon.wayId)
    ordonnes.push(...(maillon.reversed ? [...groupe].reverse() : groupe))
  }
  // Tronçons sans place dans la chaîne (géométrie absente) : conservés.
  for (const groupe of parWay.values()) ordonnes.push(...groupe)
  return ordonnes
}

/**
 * Les mètres de chemin parcourus **avant** chaque échantillon ; le dernier
 * nombre est la longueur entière.
 */
function metresAvant(ordonnes: Sample[], stepMeters: number): number[] {
  const cumul = [0]
  for (const s of ordonnes) cumul.push((cumul.at(-1) ?? 0) + metresDe(s, stepMeters))
  return cumul
}

/** Le rang de la coupure la plus proche de `metres`. `cumul` est croissant. */
function rangDe(cumul: number[], metres: number): number {
  let bas = 0
  let haut = cumul.length - 1
  while (bas < haut) {
    const milieu = (bas + haut) >> 1
    if ((cumul[milieu] ?? 0) < metres) bas = milieu + 1
    else haut = milieu
  }
  const avant = metres - (cumul[bas - 1] ?? -Infinity)
  return avant < (cumul[bas] ?? 0) - metres ? bas - 1 : bas
}

/** Une somme de flottants ne tombe pas pile sur son seuil. */
const ARRONDI = 1e-6

function boundsOf(points: Sample[]): [LonLat, LonLat] {
  // La même emprise que celle des traces (#743, §4ter). Une tranche vide
  // garde le rectangle inversé d'avant : aucun résultat ne change.
  return (
    emprise(points.map((p): LonLat => [p.lon, p.lat])) ?? [
      [Infinity, Infinity],
      [-Infinity, -Infinity],
    ]
  )
}

/**
 * Ce qu'une tranche d'échantillons ordonnés dit d'une étape : la part
 * faite, le départ, l'arrivée, le cadre. **Une** fonction, appelée par le
 * découpage et par le recalage sur les couchages (§4ter) — ce dernier
 * l'oubliait, et gardait les mesures de la tranche d'avant (#834).
 */
function mesuresDeLaTranche(
  tranche: Sample[],
  stepMeters: number,
): Pick<Stage, 'pct' | 'doneMeters' | 'start' | 'end' | 'bounds'> | null {
  const premier = tranche[0]
  const dernier = tranche[tranche.length - 1]
  if (!premier || !dernier) return null
  let total = 0
  let faits = 0
  for (const s of tranche) {
    const metres = metresDe(s, stepMeters)
    total += metres
    if (s.done) faits += metres
  }
  return {
    pct: partFaite(faits, total),
    // Compté, pas déduit du pourcentage : la somme des étapes retombe sur
    // ce que les échantillons ont mesuré (relecture de #834).
    doneMeters: faits,
    start: [premier.lon, premier.lat],
    end: [dernier.lon, dernier.lat],
    bounds: boundsOf(tranche),
  }
}

/**
 * Découpe l'itinéraire en étapes régulières et calcule la progression de
 * chacune. Retourne une liste vide quand le découpage n'apporte rien.
 */
export function buildStages(
  itinerary: Itinerary,
  samples: Sample[],
  options: StageOptions = {},
): Stage[] {
  const stageMeters = options.stageMeters ?? DEFAULT_STAGE_METERS
  const stepMeters = options.stepMeters ?? STEP_METERS
  const minStaged = options.minStagedMeters ?? MIN_STAGED_METERS

  const ordonnes = orderedSamples(itinerary, samples)
  const cumul = metresAvant(ordonnes, stepMeters)
  const longueur = cumul.at(-1) ?? 0
  if (ordonnes.length === 0 || longueur < minStaged - ARRONDI) return []

  const etapes: Stage[] = []
  let debut = 0
  while (debut < ordonnes.length) {
    // Visée depuis le départ, pas depuis la coupure d'avant : l'écart au
    // dernier échantillon ne s'accumule pas d'une étape à l'autre.
    let fin = Math.max(debut + 1, rangDe(cumul, (etapes.length + 1) * stageMeters))
    // Un reliquat trop court n'est pas une étape : on l'ajoute à celle-ci.
    if (longueur - (cumul[fin] ?? longueur) < stageMeters * MERGE_RATIO - ARRONDI) {
      fin = ordonnes.length
    }
    const startMeters = cumul[debut] ?? 0
    const endMeters = cumul[fin] ?? longueur
    const mesures = mesuresDeLaTranche(ordonnes.slice(debut, fin), stepMeters)
    if (!mesures) break
    etapes.push({
      index: etapes.length + 1,
      startMeters,
      endMeters,
      meters: endMeters - startMeters,
      ...mesures,
    })
    debut = fin
  }
  return etapes
}

/**
 * Les repères à poser sur le GPX d'un itinéraire découpé (issue #161).
 *
 * Camille prépare trois semaines sur la Grande Traversée des Alpes. Jusqu'ici
 * seul l'itinéraire complet s'exportait : elle ne pouvait pas emporter **son
 * découpage**, c'est-à-dire la seule chose qu'elle avait construite ici.
 *
 * Un départ, une fin par étape. La dernière s'appelle « Arrivée » et non
 * « Fin d'étape » : ce n'est pas là qu'on dort, c'est là qu'on s'arrête — et
 * une montre qui affiche vingt et un « Fin d'étape » n'aide personne à
 * reconnaître le dernier.
 */
export function waypointsDesEtapes(stages: Stage[]): GpxWaypoint[] {
  const premiere = stages[0]
  if (!premiere) return []
  const reperes: GpxWaypoint[] = [
    { lon: premiere.start[0], lat: premiere.start[1], name: 'Départ' },
  ]
  for (const [rang, etape] of stages.entries()) {
    const derniere = rang === stages.length - 1
    reperes.push({
      lon: etape.end[0],
      lat: etape.end[1],
      name: derniere
        ? `Arrivée — ${formatKm(etape.endMeters)}`
        : `Fin d’étape ${String(etape.index)} — ${formatKm(etape.endMeters)}`,
    })
  }
  return reperes
}

/**
 * Caler les étapes sur les couchages (issue #161, point 1).
 *
 * Camille prépare trois semaines sur la Grande Traversée des Alpes. Un
 * découpage tous les 22 km qui la fait dormir à 4 km d'un refuge est joli sur
 * le papier et inutilisable sur le terrain. Les refuges sont déjà
 * téléchargés et classés ; le découpage les ignorait.
 *
 * ## La fenêtre ne s'invente pas
 *
 * Déplacer une coupure demande de dire jusqu'où, et ce nombre-là **change ce
 * qui est calculé** : CLAUDE.md §2 interdit de le poser au jugement.
 *
 * Il ne l'est pas. La fenêtre est **la moitié de la longueur d'étape**,
 * parce que c'est le plus grand déplacement qui garde les coupures dans
 * l'ordre : au-delà, une coupure passerait devant sa voisine et les étapes se
 * croiseraient. La géométrie du problème donne la borne ; il n'y avait rien
 * à décider.
 */

/** Un endroit où dormir, situé le long du tracé. */
export interface CouchageSitue {
  nom: string
  /** Mètres de chemin depuis le départ, sauts entre morceaux non comptés. */
  metresLeLongDuTrace: number
  /** Aller-retour depuis le tracé — ce que le détour coûte vraiment. */
  detourMetres: number
}

/** Une étape, et le couchage sur lequel sa fin a été calée s'il y en a un. */
interface EtapeCalee extends Stage {
  couchage: CouchageSitue | null
}

/**
 * Déplace la fin de chaque étape vers le couchage le plus proche, dans la
 * fenêtre. La dernière coupure est l'arrivée : elle ne bouge pas.
 *
 * Un couchage ne sert qu'une fois, et c'est **la garde d'ordre qui l'assure**
 * — pas un registre des couchages déjà pris. J'en avais écrit un ; en
 * l'ôtant, aucun test ne rougissait. C'était du code mort : une fois une
 * coupure calée sur un refuge, l'étape suivante démarre exactement là, et
 * `metresLeLongDuTrace <= startMeters` écarte ce refuge d'elle-même.
 *
 * Le test qui affirmait cet invariant passait donc pour une raison que je
 * n'avais pas voulue (CLAUDE.md §1bis). Il reste, parce que l'invariant
 * compte ; ce qui a disparu, c'est la ceinture qui doublait la bretelle.
 */
export function calerSurCouchages(
  etapes: Stage[],
  couchages: CouchageSitue[],
  stageMeters: number,
): EtapeCalee[] {
  const fenetre = stageMeters / 2
  const calees: EtapeCalee[] = etapes.map((e) => ({ ...e, couchage: null }))

  for (let i = 0; i < calees.length - 1; i++) {
    const etape = calees[i] as EtapeCalee
    const suivante = calees[i + 1] as EtapeCalee
    let meilleur: CouchageSitue | null = null
    let ecartMeilleur = Infinity
    for (const c of couchages) {
      const ecart = Math.abs(c.metresLeLongDuTrace - etape.endMeters)
      if (ecart > fenetre) continue
      // La coupure ne doit ni précéder le départ de son étape, ni dépasser
      // l'arrivée de la suivante : sinon l'ordre se casse.
      if (c.metresLeLongDuTrace <= etape.startMeters) continue
      if (c.metresLeLongDuTrace >= suivante.endMeters) continue
      // Ni laisser à la suivante moins qu'un reliquat que buildStages
      // aurait fusionné (MERGE_RATIO) : un refuge à 40 m de l'arrivée
      // faisait une étape « 29,96 → 30 km » (revue de passage du 13/12).
      if (suivante.endMeters - c.metresLeLongDuTrace < stageMeters * MERGE_RATIO) continue
      if (ecart < ecartMeilleur) {
        meilleur = c
        ecartMeilleur = ecart
      }
    }
    if (!meilleur) continue
    const nouvelleFin = meilleur.metresLeLongDuTrace
    etape.endMeters = nouvelleFin
    etape.meters = nouvelleFin - etape.startMeters
    etape.couchage = meilleur
    suivante.startMeters = nouvelleFin
    suivante.meters = suivante.endMeters - nouvelleFin
  }
  return calees
}

/** Le nom écrit à la place d'un couchage qu'OpenStreetMap ne nomme pas. */
export const COUCHAGE_SANS_NOM = 'Couchage'

/**
 * Les endroits où l'on dort le long d'un tracé, dans l'ordre du parcours.
 *
 * Trois catégories, et la liste se lit comme une question : **peut-on y
 * passer la nuit ?**
 *
 * - `hut`, le refuge gardé, et `bivouac`, la cabane ou le refuge non gardé —
 *   le vocabulaire de la montagne, qui a fondé #161 ;
 * - `gite`, le gîte d'étape, ajouté le 23/08. Sans lui, un chemin de plaine
 *   comme celui de Saint-Jacques n'avait **aucun** couchage connu : ni
 *   refuge gardé ni cabane sur quatre cents kilomètres, et un découpage qui
 *   retombait au kilomètre sans jamais tomber où l'on dort.
 *
 * Un `shelter` reste dehors : c'est un abri météo, prévu pour une pause ou
 * une urgence. Y caler une étape enverrait quelqu'un dormir où l'on ne dort
 * pas, et la distinction existe déjà dans les données.
 */
export function couchagesLeLongDuTrace(
  pois: PointOfInterest[],
  trace: LonLat[],
  interruptions: Interruption[] = [],
): CouchageSitue[] {
  const cumul = distancesCumuleesDuTrace(trace)
  // Un saut entre deux morceaux n'est pas du chemin, et les étapes ne le
  // comptent pas : dans la même unité, ou le refuge glisse d'autant (#838).
  const horsChemin = (metres: number) =>
    interruptions.reduce(
      (t, i) => t + Math.max(0, Math.min(metres, i.finMetres) - i.debutMetres),
      0,
    )
  const couchages: CouchageSitue[] = []
  for (const poi of pois) {
    if (!estUnCouchage(poi.kind)) continue
    let meilleurIndex = 0
    let meilleureDistance = Infinity
    for (const [index, point] of trace.entries()) {
      const d = distanceMeters([poi.lon, poi.lat], point)
      if (d < meilleureDistance) {
        meilleureDistance = d
        meilleurIndex = index
      }
    }
    const surLAxe = cumul[meilleurIndex] ?? 0
    couchages.push({
      nom: poi.name ?? COUCHAGE_SANS_NOM,
      metresLeLongDuTrace: surLAxe - horsChemin(surLAxe),
      detourMetres: meilleureDistance * 2,
    })
  }
  return couchages.sort((a, b) => a.metresLeLongDuTrace - b.metresLeLongDuTrace)
}

/**
 * Les couchages d'un itinéraire, dans l'unité de ses étapes. La fiche et le
 * texte de la nuit passent par ici : aucun ne peut oublier les sauts (§4).
 */
export function couchagesDeLItineraire(
  itinerary: Itinerary,
  pois: PointOfInterest[],
): CouchageSitue[] {
  return couchagesLeLongDuTrace(
    pois,
    itineraryCoords(itinerary),
    interruptionsDuTrace(itinerary),
  )
}

/** Distance cumulée depuis le départ, point par point. */
function distancesCumuleesDuTrace(trace: LonLat[]): number[] {
  const cumul: number[] = [0]
  for (let i = 1; i < trace.length; i++) {
    cumul.push(
      (cumul[i - 1] ?? 0) +
        distanceMeters(trace[i - 1] as LonLat, trace[i] as LonLat),
    )
  }
  return cumul
}

/**
 * Les étapes d'un itinéraire, calées sur les couchages, avec leurs mesures
 * **recalculées** entre les nouvelles bornes (#834, revue globale du 12/12).
 *
 * `calerSurCouchages` ne déplace que les coupures. Seule, elle laissait à
 * une étape raccourcie de 20 à 12 km le pourcentage, l'arrivée et le cadre
 * de ses 20 km : « 0 → 12 km, faite à 100 % » quand 20 l'étaient, l'étape
 * suivante sans les 8 km parcourus, le repère « Fin d'étape » du GPX à 8 km
 * du refuge. La fiche appelle cette fonction, et elle seule, pour qu'aucun
 * appelant n'oublie le recalcul (§4).
 *
 * Bornes et couchages sont en mètres de chemin (#838) : la tranche est prise
 * à l'échantillon le plus proche de chaque borne.
 */
export function etapesCalees(
  itinerary: Itinerary,
  samples: Sample[],
  couchages: CouchageSitue[],
  stageMeters: number,
  stepMeters: number = STEP_METERS,
): EtapeCalee[] {
  const ordonnes = orderedSamples(itinerary, samples)
  const cumul = metresAvant(ordonnes, stepMeters)
  const calees = calerSurCouchages(
    buildStages(itinerary, samples, { stageMeters, stepMeters }),
    couchages,
    stageMeters,
  )
  return calees.map((etape) => {
    if (etape.couchage === null && !calees.some((e) => e.index === etape.index - 1 && e.couchage !== null)) {
      return etape
    }
    // Les bornes prises au même endroit, comme pour la précédente : aucune
    // tranche ne partage un échantillon avec sa voisine. Une tranche vide
    // ne garde pas les mesures d'avant — elle n'a rien de fait (relecture
    // de #834, revue de passage du 13/12).
    const debut = rangDe(cumul, etape.startMeters)
    const fin = rangDe(cumul, etape.endMeters)
    const mesures = mesuresDeLaTranche(ordonnes.slice(debut, fin), stepMeters)
    return mesures ? { ...etape, ...mesures } : { ...etape, pct: 0, doneMeters: 0 }
  })
}
