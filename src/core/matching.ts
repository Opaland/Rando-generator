import {
  EARTH_RADIUS_METERS,
  cellIndices,
  cellKeyFromIndices,
  distanceMeters,
  distanceToSegmentMeters,
} from './geo.ts'
import { polylineLengthMeters, sampleWay } from './sampling.ts'
import type {
  CompletionResult,
  Itinerary,
  LonLat,
  Network,
  Sample,
} from './types.ts'
import { CELL_SIZE_DEG, STEP_METERS } from './types.ts'

/**
 * Le matching répond à une seule question : quelle part d'un itinéraire
 * l'utilisateur a-t-il réellement parcourue ? Trois garde-fous, chacun
 * corrigeant un faux résultat mesuré (voir tests/unit/matchingQuality.test.ts) :
 *
 * 1. **Distance au segment GPS**, pas au point GPS. Un appareil qui
 *    n'enregistre qu'un point tous les 500 m suit pourtant le sentier entre
 *    deux relevés ; l'ancienne version ne créditait que les abords des points.
 * 2. **Continuité** : un passage n'est crédité que s'il couvre plusieurs
 *    échantillons consécutifs. Couper un GR perpendiculairement ne le parcourt
 *    pas, et ne doit pas créditer les 200 m autour du croisement.
 * 3. **Confirmation de proximité** : un passage n'est crédité que si une part
 *    suffisante de ses échantillons est *nettement* plus proche que la
 *    tolérance. Marcher sur une route qui longe le GR à 30 m produit un écart
 *    constant, jamais la proximité franche d'un vrai passage — c'était le faux
 *    positif le plus grave, il créditait 100 % d'un sentier jamais foulé.
 */

export interface AggregateStats {
  doneMeters: number
  totalMeters: number
  pct: number
}

export interface MatchResult {
  samples: Sample[]
  results: CompletionResult[]
  /** Totaux toutes randos, chaque way partagé compté une seule fois. */
  global: AggregateStats
  byNetwork: Record<Network, AggregateStats>
}

/**
 * Au-delà de cet écart, deux points GPS successifs ne décrivent plus une
 * marche mais une coupure (trajet en voiture, appareil éteint) : le trajet
 * entre les deux n'est pas supposé parcouru.
 *
 * Le seuil est haut à dessein : certains appareils n'enregistrent qu'un point
 * toutes les quelques minutes, soit plusieurs centaines de mètres, sans que
 * la marche ait été interrompue. Reste le seul critère quand `times` est
 * absent (trace sans horodatage) ; sinon, `windowedSpeedMps` (#150) coupe
 * aussi sur la vitesse, plus fin qu'une distance brute.
 */
const MAX_GAP_METERS = 1_000

/**
 * Vitesse au-delà de laquelle un déplacement n'est plus une marche mais un
 * trajet motorisé (issue #150). Ancrée sur le record du monde du 800 m
 * (David Rudisha, 1 min 40,91 s, Jeux olympiques de Londres, 2012) : un
 * effort quasi maximal tenu sur une durée proche de la fenêtre de lissage
 * ci-dessous — choisi plutôt qu'inventé (§2/§6sexies).
 *
 * docs/MESURE_VITESSE_25_08.md établit, sur un corpus de six randonnées
 * réelles (81 km, 21 h), qu'aucune ne dépasse 2,62 m/s sur une fenêtre d'une
 * minute — mais le corpus ne contient pas de course à pied, donc le seuil ne
 * peut pas se caler dessus sans risquer d'amputer un traileur en descente.
 */
const MAX_WALK_SPEED_MPS = 800 / 100.91 // ≈ 7,93 m/s (28,5 km/h)

/**
 * Fenêtre de lissage de la vitesse, en secondes (issue #150).
 *
 * 60 s est la première fenêtre où un FIT natif et son export GPX
 * rééchantillonné à 1 Hz s'accordent à moins de 10 % l'un de l'autre
 * (docs/MESURE_VITESSE_25_08.md). En dessous — et *a fortiori* point à
 * point — la vitesse mesurée reflète le format d'export, pas la marche : le
 * même corpus montre un facteur 20 entre le FIT natif d'une sortie
 * (4,91 m/s) et son export GPX rééchantillonné (93,18 m/s), à cause des
 * paires de points consécutifs identiques qu'un rééchantillonnage produit
 * (jusqu'à 61 % des points sur une des six sorties).
 */
const SPEED_WINDOW_S = 60

/** Échantillons consécutifs minimum pour créditer un passage (~300 m). */
const MIN_RUN_SAMPLES = 3

/** Part de la tolérance en deçà de laquelle un échantillon est « confirmé ». */
const CONFIRM_FACTOR = 0.4

/** Part minimale d'échantillons confirmés pour créditer un passage. */
const CONFIRM_RATIO = 0.25

interface MatchOptions {
  toleranceMeters: number
  stepMeters?: number
  /** Horodatage ISO des résultats — injecté pour garder la fonction pure. */
  computedAt: string
  minRunSamples?: number
  confirmRatio?: number
  /**
   * Horodatage de chaque point de `trackPoints`, en ms depuis l'epoch, même
   * longueur et même ordre que `trackPoints` (issue #150). Absent pour une
   * trace sans horodatage (GPX minimal sans `<time>`, itinéraire tracé) : le
   * matching revient alors à la seule coupure par distance (MAX_GAP_METERS),
   * comme avant cette option.
   */
  trackTimes?: (number | null)[] | undefined
  /**
   * Les indices `i` de `trackPoints` où le pas `i − 1 → i` n'a pas été
   * marché : une pause, la jonction entre deux traces (#560). Jamais
   * reliés, même sous MAX_GAP_METERS. `core/segmentsDeTrace.ts` les calcule.
   */
  coupures?: readonly number[] | undefined
}

/**
 * Échantillonne les ways de tous les itinéraires, en dédupliquant par way id :
 * un way partagé est échantillonné une fois et rattaché à chaque itinéraire.
 */
export function buildSamples(
  itineraries: Itinerary[],
  stepMeters: number,
): Sample[] {
  const byWay = new Map<number, { coords: LonLat[]; itineraryIds: number[] }>()
  for (const itin of itineraries) {
    for (const way of itin.ways) {
      const entry = byWay.get(way.osmWayId)
      if (entry) {
        if (!entry.itineraryIds.includes(itin.osmRelationId)) {
          entry.itineraryIds.push(itin.osmRelationId)
        }
      } else {
        byWay.set(way.osmWayId, {
          coords: way.coords,
          itineraryIds: [itin.osmRelationId],
        })
      }
    }
  }

  const samples: Sample[] = []
  for (const [wayId, { coords, itineraryIds }] of byWay) {
    for (const [lon, lat] of sampleWay(coords, stepMeters)) {
      samples.push({ lon, lat, wayId, itineraryIds, done: false })
    }
  }
  return samples
}

/** Segment de trace GPS ; a === b pour un point isolé. */
interface TrackSegment {
  a: LonLat
  b: LonLat
}

/** Segments de la trace indexés par cellule de hachage spatial. */
type TrackIndex = Map<string, TrackSegment[]>

function addToCells(index: TrackIndex, segment: TrackSegment): void {
  const [ax, ay] = cellIndices(segment.a[0], segment.a[1])
  const [bx, by] = cellIndices(segment.b[0], segment.b[1])
  for (let cx = Math.min(ax, bx); cx <= Math.max(ax, bx); cx++) {
    for (let cy = Math.min(ay, by); cy <= Math.max(ay, by); cy++) {
      const key = cellKeyFromIndices(cx, cy)
      const bucket = index.get(key)
      if (bucket) bucket.push(segment)
      else index.set(key, [segment])
    }
  }
}

/**
 * Vitesse lissée autour du segment [i-1, i], sur une fenêtre d'environ
 * SPEED_WINDOW_S secondes construite à partir des points environnants dont
 * l'horodatage est connu.
 *
 * Ne juge jamais un segment sur son seul écart instantané : un GPX
 * rééchantillonné à 1 Hz alterne des paires de points identiques et des
 * sauts qui doublent la vitesse apparente (docs/MESURE_VITESSE_25_08.md).
 * Lisser sur la fenêtre efface cet artefact sans rien perdre de la distance
 * réellement parcourue — elle est simplement répartie différemment entre
 * les points.
 *
 * Rend `null` quand l'un des deux points du segment n'a pas d'horodatage :
 * le segment est alors jugé uniquement sur la distance (MAX_GAP_METERS),
 * comme avant cette option.
 *
 * Les deux balayages ci-dessous supposent `times` croissant à mesure qu'on
 * s'éloigne de `i` dans le sens attendu — ce que l'appariement garantit
 * pour une trace unique, mais pas pour un lot de plusieurs activités
 * concaténées dont l'horodatage recommence plus tôt. Sans `tPrev > tB` /
 * `tNext < tA`, un écart négatif ne dépasse jamais `windowMs` (positif) et
 * le balayage ne s'arrête plus avant le bord du tableau — trouvé sur #539,
 * où un horodatage qui reculait entre deux activités synthétiques rendait
 * la mise en correspondance quadratique plutôt que linéaire.
 *
 * Exporté pour `tests/unit/lissageDeVitesse.test.ts`, qui en éprouve les
 * bornes sur des valeurs calculées à la main : à travers `runMatching`, une
 * borne décalée d'un point ne change presque jamais un pourcentage, et une
 * cinquantaine de mutants y survivaient (vague du 18/10).
 */
export function windowedSpeedMps(
  points: LonLat[],
  times: (number | null)[],
  i: number,
): number | null {
  const tA = times[i - 1]
  const tB = times[i]
  if (tA == null || tB == null) return null
  const windowMs = SPEED_WINDOW_S * 1000
  let lo = i - 1
  while (lo > 0) {
    const tPrev = times[lo - 1]
    if (tPrev == null || tPrev > tB || tB - tPrev > windowMs) break
    lo--
  }
  let hi = i
  while (hi < points.length - 1) {
    const tNext = times[hi + 1]
    if (tNext == null || tNext < tA || tNext - tA > windowMs) break
    hi++
  }
  const tLo = times[lo]
  const tHi = times[hi]
  if (tLo == null || tHi == null) return null
  const elapsedS = (tHi - tLo) / 1000
  if (!(elapsedS > 0)) return null
  let distance = 0
  for (let k = lo + 1; k <= hi; k++) {
    distance += distanceMeters(points[k - 1] as LonLat, points[k] as LonLat)
  }
  return distance / elapsedS
}

/**
 * Indexe la trace GPS sous forme de segments. Un segment est conservé comme
 * deux points isolés plutôt que comme un segment continu — rien ne dit que
 * l'utilisateur a marché entre les deux — dans deux cas :
 *
 * - l'écart dépasse MAX_GAP_METERS (appareil éteint, gros trou d'échantillon) ;
 * - la vitesse lissée sur la fenêtre autour du segment dépasse
 *   MAX_WALK_SPEED_MPS (trajet motorisé), quand `times` est fourni (#150).
 */
function buildTrackIndex(
  points: LonLat[],
  times?: (number | null)[],
  coupures: ReadonlySet<number> = new Set(),
): TrackIndex {
  const index: TrackIndex = new Map()
  if (points.length === 0) return index
  if (points.length === 1) {
    const only = points[0] as LonLat
    addToCells(index, { a: only, b: only })
    return index
  }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as LonLat
    const b = points[i] as LonLat
    const tropLoin = coupures.has(i) || distanceMeters(a, b) > MAX_GAP_METERS
    const tropRapide =
      times != null &&
      (windowedSpeedMps(points, times, i) ?? 0) > MAX_WALK_SPEED_MPS
    if (tropLoin || tropRapide) {
      addToCells(index, { a, b: a })
      addToCells(index, { a: b, b })
    } else {
      addToCells(index, { a, b })
    }
  }
  return index
}

/**
 * Combien de cellules balayer en longitude pour couvrir la tolérance
 * (issue #170).
 *
 * Le hachage découpe l'espace en carrés **de degrés**, et un degré de
 * longitude rétrécit avec la latitude : la cellule fait 118 m de large à
 * 45°, et 17 m à 84°. Balayer les huit voisines suffisait donc en France et
 * plus du tout au-delà — mesuré, trace nord-sud et passage à 35 m sous une
 * tolérance de 100 m : 100 % jusqu'à 80°, puis **0 %** à 82° ou 84° selon
 * l'endroit où la trace tombe dans la grille. Deux randonnées identiques
 * séparées de 80 m, l'une créditée et l'autre non, sans que rien ne le dise.
 *
 * Ce rayon n'est pas un réglage : il se **dérive** de la largeur d'une
 * cellule à cette latitude et de la tolérance demandée. À 45°, il vaut 1 —
 * la France ne change pas de comportement et ne paie rien.
 *
 * La borne finale n'est pas une coquetterie. `Math.cos(Math.PI / 2)` vaut
 * 6,1 × 10⁻¹⁷ et non zéro : sans elle, le rayon calculé au pôle atteindrait
 * le million de cellules et la boucle ne rendrait jamais la main. Le même
 * piège avait fait tourner un test dix minutes dans `corridor.ts`.
 */
export function rayonCellules(lat: number, toleranceMeters: number): number {
  const cotes = Math.ceil(360 / CELL_SIZE_DEG)
  const largeurCellule =
    EARTH_RADIUS_METERS *
    (Math.PI / 180) *
    Math.cos((lat * Math.PI) / 180) *
    CELL_SIZE_DEG
  if (!(largeurCellule > 0)) return cotes
  return Math.min(cotes, Math.max(1, Math.ceil(toleranceMeters / largeurCellule)))
}

/**
 * Distance du point à la trace, en ne testant que les cellules qui peuvent
 * contenir un passage à portée de la tolérance.
 *
 * Le rayon vaut 1 aux latitudes françaises — soit exactement les neuf
 * cellules d'avant — et s'élargit là où les cellules rétrécissent.
 */
function distanceToTrack(
  index: TrackIndex,
  point: LonLat,
  toleranceMeters: number,
): number {
  const [cx, cy] = cellIndices(point[0], point[1])
  const rayonX = rayonCellules(point[1], toleranceMeters)
  // En latitude, une cellule vaut 167 m partout : le calcul est celui de la
  // longitude à la latitude zéro, et il ne dépend pas du point — hors de la
  // boucle, donc.
  const rayonY = rayonCellules(0, toleranceMeters)
  let best = Infinity
  for (let dx = -rayonX; dx <= rayonX; dx++) {
    for (let dy = -rayonY; dy <= rayonY; dy++) {
      const bucket = index.get(cellKeyFromIndices(cx + dx, cy + dy))
      if (!bucket) continue
      for (const segment of bucket) {
        const distance = distanceToSegmentMeters(point, segment.a, segment.b)
        if (distance < best) best = distance
      }
    }
  }
  return best
}

/** Renseigne la distance de chaque échantillon à la trace, et un premier `done`. */
function matchSamples(
  samples: Sample[],
  index: TrackIndex,
  toleranceMeters: number,
): void {
  for (const sample of samples) {
    const distance = distanceToTrack(
      index,
      [sample.lon, sample.lat],
      toleranceMeters,
    )
    sample.distanceMeters = distance
    sample.done = distance <= toleranceMeters
  }
}

interface ContinuityOptions {
  minRunSamples: number
  confirmMeters: number
  confirmRatio: number
}

/**
 * Invalide les passages trop courts ou jamais franchement proches du sentier.
 * Les échantillons d'un même way sont contigus et ordonnés (cf. buildSamples),
 * ce qui permet de raisonner par suites consécutives.
 */
function applyContinuity(
  samples: Sample[],
  options: ContinuityOptions,
): Passage[] {
  const passages: Passage[] = []
  const byWay = new Map<number, Sample[]>()
  for (const sample of samples) {
    const bucket = byWay.get(sample.wayId)
    if (bucket) bucket.push(sample)
    else byWay.set(sample.wayId, [sample])
  }

  for (const waySamples of byWay.values()) {
    // Un way plus court que le minimum ne doit pas devenir incréditable :
    // on exige alors simplement qu'il soit couvert en entier.
    const minRun = Math.min(options.minRunSamples, waySamples.length)
    let start = 0
    while (start < waySamples.length) {
      if (!(waySamples[start] as Sample).done) {
        start += 1
        continue
      }
      let end = start
      while (end + 1 < waySamples.length && (waySamples[end + 1] as Sample).done) {
        end += 1
      }
      const run = waySamples.slice(start, end + 1)
      const confirmed = run.filter(
        (sample) => (sample.distanceMeters ?? Infinity) <= options.confirmMeters,
      ).length
      const tooShort = run.length < minRun
      const neverClose = confirmed / run.length < options.confirmRatio
      if (tooShort || neverClose) {
        for (const sample of run) sample.done = false
      } else {
        // Les passages retenus sont rendus : c'est entre eux que se joue le
        // départage de #151, et les reconstituer ailleurs reviendrait à
        // recopier cette boucle.
        passages.push({ wayId: (run[0] as Sample).wayId, echantillons: run })
      }
      start = end + 1
    }
  }
  return passages
}

/**
 * Un passage confirmé : les échantillons consécutifs d'un même chemin que la
 * continuité a laissés crédités.
 */
interface Passage {
  wayId: number
  echantillons: Sample[]
}

/**
 * Départage deux chemins qui se disputent le même passage (issue #151).
 *
 * ## Le défaut
 *
 * Mesuré à l'audit du 20/08 : deux sentiers parallèles distants de 15 m,
 * marcher sur l'un créditait l'autre à plus de 95 %. La confirmation de
 * proximité tranche à `confirmMeters` — 20 m au réglage par défaut — et deux
 * chemins plus proches que ce seuil lui sont indiscernables.
 *
 * Baisser le seuil était l'autre voie, et elle est écartée : elle casserait
 * les traces à GPS ordinaire, qui sont la majorité.
 *
 * ## La règle, et pourquoi elle n'invente aucun nombre
 *
 * Un passage n'est retiré que si un chemin rival est **strictement plus
 * proche de la trace à chacun de ses échantillons**. Pas « en moyenne », pas
 * « la plupart du temps » : partout.
 *
 * Ce choix n'est pas de la prudence décorative, il évite d'avoir à inventer
 * une marge — ce que le §2 interdit pour un seuil qui change *ce qui est
 * calculé*. Deux géométries dupliquées dans OSM, distantes de quelques
 * décimètres, voient le plus proche alterner d'un échantillon à l'autre : le
 * rival ne gagne pas partout, et les deux restent crédités. Deux sentiers
 * réellement distincts, eux, perdent ou gagnent de bout en bout.
 *
 * Le sens de l'erreur résiduelle est le bon : en cas de doute on crédite les
 * deux, ce que l'issue juge « sans être juste, pas absurde », plutôt que de
 * retirer à tort un sentier réellement parcouru.
 *
 * ## Ce qui n'est pas concerné
 *
 * Un chemin partagé par plusieurs itinéraires n'a **qu'un** jeu
 * d'échantillons (`buildSamples` regroupe par `osmWayId`) : il ne se dispute
 * rien avec lui-même, et les deux itinéraires continuent d'être crédités.
 */
function departagerLesPassages(
  passages: Passage[],
  confirmMeters: number,
): void {
  if (passages.length < 2) return

  /*
    Les échantillons crédités, rangés par cellule : chercher un rival dans un
    rayon de `confirmMeters` sans index reviendrait à comparer chaque
    échantillon à tous les autres — quadratique sur une zone entière.
  */
  const parCellule = new Map<string, Sample[]>()
  for (const passage of passages) {
    for (const echantillon of passage.echantillons) {
      const [cx, cy] = cellIndices(echantillon.lon, echantillon.lat)
      const clef = cellKeyFromIndices(cx, cy)
      const seau = parCellule.get(clef)
      if (seau) seau.push(echantillon)
      else parCellule.set(clef, [echantillon])
    }
  }

  /*
    Les décisions sont prises sur l'état d'avant, puis appliquées : sans cela,
    retirer un passage changerait le verdict du suivant, et le résultat
    dépendrait de l'ordre de parcours.
  */
  const aRetirer: Passage[] = []
  for (const passage of passages) {
    if (leRivalGagnePartout(passage, parCellule, confirmMeters)) {
      aRetirer.push(passage)
    }
  }
  for (const passage of aRetirer) {
    for (const echantillon of passage.echantillons) echantillon.done = false
  }
}

/**
 * Vrai si un même chemin rival est plus proche de la trace à **chacun** des
 * échantillons du passage.
 *
 * « Un même » compte : deux rivaux différents qui gagneraient chacun sur une
 * moitié ne prouvent rien — c'est la signature d'un carrefour, pas celle d'un
 * sentier qu'on n'a pas pris.
 */
function leRivalGagnePartout(
  passage: Passage,
  parCellule: Map<string, Sample[]>,
  confirmMeters: number,
): boolean {
  let candidats: Set<number> | null = null
  for (const echantillon of passage.echantillons) {
    const gagnants = cheminsPlusProches(
      echantillon,
      parCellule,
      confirmMeters,
      passage.wayId,
    )
    if (gagnants.size === 0) return false
    if (candidats === null) candidats = gagnants
    else {
      for (const wayId of [...candidats]) {
        if (!gagnants.has(wayId)) candidats.delete(wayId)
      }
      if (candidats.size === 0) return false
    }
  }
  return candidats !== null && candidats.size > 0
}

/**
 * La marge du départage : un rival ne gagne qu'en étant plus proche **de
 * plus d'un millimètre** (#547).
 *
 * Le `<` strict faisait de l'arrondi un verdict : à égale distance de deux
 * sentiers parallèles, l'un était retiré à 0 % pour 1,9 × 10⁻⁹ m. Tranché
 * par Cédric le 20/10 : une marge **numérique**, qui efface l'arrondi et
 * rien d'autre. Écartée : une marge à l'échelle du GPS (1 à 3 m), qui
 * changeait le verdict de 8 à 19 chemins sur ses 12 sorties réelles sans
 * qu'on sache s'ils avaient vraiment été parcourus (mesure du 19/10, sur
 * l'issue). Mesurée sur les mêmes sorties, celle-ci n'en change aucun.
 */
const MARGE_DE_DEPARTAGE_METRES = 0.001

/** Les chemins voisins plus proches de la trace que celui-ci, au-delà de la marge. */
function cheminsPlusProches(
  echantillon: Sample,
  parCellule: Map<string, Sample[]>,
  confirmMeters: number,
  wayId: number,
): Set<number> {
  const sienne = echantillon.distanceMeters ?? Infinity
  const gagnants = new Set<number>()
  const [cx, cy] = cellIndices(echantillon.lon, echantillon.lat)
  const rayonX = rayonCellules(echantillon.lat, confirmMeters)
  const rayonY = rayonCellules(0, confirmMeters)
  for (let dx = -rayonX; dx <= rayonX; dx++) {
    for (let dy = -rayonY; dy <= rayonY; dy++) {
      const seau = parCellule.get(cellKeyFromIndices(cx + dx, cy + dy))
      if (!seau) continue
      for (const voisin of seau) {
        if (voisin.wayId === wayId) continue
        const ecart = distanceMeters(
          [echantillon.lon, echantillon.lat],
          [voisin.lon, voisin.lat],
        )
        // Au-delà de la confirmation, les deux chemins sont distinguables :
        // ce n'est plus une dispute, c'est un voisinage.
        if (ecart > confirmMeters) continue
        if (
          (voisin.distanceMeters ?? Infinity) <
          sienne - MARGE_DE_DEPARTAGE_METRES
        ) {
          gagnants.add(voisin.wayId)
        }
      }
    }
  }
  return gagnants
}

function emptyStats(): AggregateStats {
  return { doneMeters: 0, totalMeters: 0, pct: 0 }
}

/**
 * Passe un agrégat compté en échantillons à des mètres vrais (#966).
 *
 * Le pourcentage reste celui des échantillons, à l'identique : c'est lui
 * qui est mesuré. Le total devient la longueur exacte des ways, et le
 * parcouru la part qu'en dit ce pourcentage — la règle tranchée le 20/10
 * pour un itinéraire (#564, `longueursDeLItineraire`), étendue aux totaux.
 *
 * Avant, les deux valaient « échantillons × pas », et chaque way porte un
 * échantillon de plus que sa longueur ÷ pas : 5 km en ways de 80 m
 * s'affichaient 6,3 km.
 *
 * Ce qui reste approché : le parcouru. Le pourcentage pèse chaque way par
 * ses échantillons, donc un way court un peu plus que sa longueur. Sur un
 * way de 5 km et cinquante de 80 m, le long marché en entier s'affiche
 * 4,6 km (relecture du lot). Compter par way serait juste en mètres mais
 * changerait le pourcentage : c'est une décision de calcul (§2), dans #971.
 */
function finalizePct(stats: AggregateStats, longueurMetres: number): void {
  stats.pct =
    stats.totalMeters === 0 ? 0 : (stats.doneMeters / stats.totalMeters) * 100
  stats.totalMeters = longueurMetres
  stats.doneMeters = (stats.pct / 100) * longueurMetres
}

/**
 * La longueur exacte des ways, chacun compté une fois : au total, et par
 * réseau (un way partagé par un GR et un PR compte dans les deux, comme
 * ses échantillons).
 */
function longueursDesWays(itineraries: Itinerary[]): {
  total: number
  parReseau: Map<Network, number>
} {
  const reseauxDuWay = new Map<number, { metres: number; reseaux: Set<Network> }>()
  for (const itin of itineraries) {
    for (const way of itin.ways) {
      const connu = reseauxDuWay.get(way.osmWayId)
      if (connu) connu.reseaux.add(itin.network)
      else {
        reseauxDuWay.set(way.osmWayId, {
          // Un way de moins de deux points ne porte aucun échantillon.
          metres: way.coords.length < 2 ? 0 : polylineLengthMeters(way.coords),
          reseaux: new Set([itin.network]),
        })
      }
    }
  }
  let total = 0
  const parReseau = new Map<Network, number>()
  for (const { metres, reseaux } of reseauxDuWay.values()) {
    total += metres
    for (const r of reseaux) parReseau.set(r, (parReseau.get(r) ?? 0) + metres)
  }
  return { total, parReseau }
}

/**
 * Agrège les échantillons matés en résultats : par itinéraire, globaux
 * (way partagé compté une fois) et par réseau.
 */
function computeCompletion(
  samples: Sample[],
  itineraries: Itinerary[],
  stepMeters: number,
  computedAt: string,
): Omit<MatchResult, 'samples'> {
  const perItinerary = new Map<number, { done: number; total: number }>()
  for (const itin of itineraries) {
    perItinerary.set(itin.osmRelationId, { done: 0, total: 0 })
  }
  const networkOf = new Map<number, Network>(
    itineraries.map((itin) => [itin.osmRelationId, itin.network]),
  )

  const global = emptyStats()
  const byNetwork: Record<Network, AggregateStats> = {
    GR: emptyStats(),
    GRP: emptyStats(),
    PR: emptyStats(),
    INTERNATIONAL: emptyStats(),
    LOCAL: emptyStats(),
    PERSO: emptyStats(),
    INCONNU: emptyStats(),
  }

  for (const sample of samples) {
    global.totalMeters += stepMeters
    if (sample.done) global.doneMeters += stepMeters

    const seenNetworks = new Set<Network>()
    for (const itineraryId of sample.itineraryIds) {
      const counts = perItinerary.get(itineraryId)
      if (counts) {
        counts.total += 1
        if (sample.done) counts.done += 1
      }
      const network = networkOf.get(itineraryId)
      if (network && !seenNetworks.has(network)) {
        seenNetworks.add(network)
        byNetwork[network].totalMeters += stepMeters
        if (sample.done) byNetwork[network].doneMeters += stepMeters
      }
    }
  }

  const longueurs = longueursDesWays(itineraries)
  finalizePct(global, longueurs.total)
  for (const network of Object.keys(byNetwork) as Network[]) {
    finalizePct(byNetwork[network], longueurs.parReseau.get(network) ?? 0)
  }

  const results: CompletionResult[] = itineraries.map((itin) => {
    const counts = perItinerary.get(itin.osmRelationId) ?? {
      done: 0,
      total: 0,
    }
    return {
      itineraryId: itin.osmRelationId,
      doneMeters: counts.done * stepMeters,
      totalMeters: counts.total * stepMeters,
      pct: counts.total === 0 ? 0 : (counts.done / counts.total) * 100,
      computedAt,
    }
  })

  return { results, global, byNetwork }
}

/** Pipeline complet : échantillonnage, index de segments, matching, continuité. */
/**
 * L'espacement médian de cette trace dépasse-t-il ce que le matching sait
 * relier ? Rend la médiane en mètres si oui, null sinon (issue #148).
 *
 * Ce n'est pas une dégradation, c'est une falaise. Mesuré sur un sentier
 * droit de 7,8 km entièrement parcouru, tolérance 50 m, en ne faisant varier
 * que l'espacement : 780 m créditent 100 %, 1,2 km créditent 0 %. Au-delà de
 * `MAX_GAP_METERS`, le segment est cassé en points isolés, la continuité
 * minimale n'est plus satisfaite, et plus rien n'est crédité.
 *
 * Une montre en économie de batterie, un export « smart recording » ou un
 * GPX simplifié tombent tous dans ce cas. L'utilisateur importe une sortie
 * réelle et complète, lit 0 %, et conclut que l'application est cassée.
 *
 * **La médiane, et non le maximum** : une trace dense avec une seule pause
 * de plusieurs kilomètres est précisément ce que `MAX_GAP_METERS` protège —
 * le trajet en voiture entre deux sorties. Avertir dans ce cas serait un
 * faux positif, et transformerait une garde utile en bruit.
 *
 * Ce que cette fonction ne fait PAS : créditer quand même. Un point tous
 * les 1,5 km sur une ligne droite reste de l'information, mais créditer sans
 * rouvrir la faille du trajet en voiture demande une vitesse — les
 * horodatages de #149 et le corpus de traces réelles existent désormais
 * (docs/MESURE_VITESSE_25_08.md, utilisé par MAX_WALK_SPEED_MPS/
 * windowedSpeedMps ci-dessus pour `buildTrackIndex`), mais cette fonction-ci
 * ne les consulte pas : elle reste un simple avertissement de dépistage, pas
 * un calcul de crédit. L'étendre pour créditer un espacement coarse-mais-
 * horodaté resterait un item à part, pas fait ici. Cette fonction supprime
 * la pire conséquence, le silence ; elle ne prétend pas résoudre le fond.
 */
export function espacementTropGrand(points: LonLat[]): number | null {
  if (points.length < 2) return null
  const ecarts: number[] = []
  for (let i = 1; i < points.length; i += 1) {
    ecarts.push(distanceMeters(points[i - 1] as LonLat, points[i] as LonLat))
  }
  ecarts.sort((a, b) => a - b)
  const milieu = Math.floor(ecarts.length / 2)
  const mediane =
    ecarts.length % 2 === 1
      ? (ecarts[milieu] as number)
      : ((ecarts[milieu - 1] as number) + (ecarts[milieu] as number)) / 2
  return mediane > MAX_GAP_METERS ? mediane : null
}

/**
 * La seule porte d'entrée du calcul de complétion.
 *
 * Les étapes intermédiaires (index, échantillonnage, continuité) et les
 * quatre constantes de réglage sont volontairement privées : ce sont elles
 * qui décident de ce qui est « parcouru », et les exposer en ferait une API
 * dont tout changement devient une rupture. Les trois fichiers de tests du
 * matching passent déjà par ici, ce qui est la bonne façon de le tester.
 *
 * `buildSamples` reste exporté : deux tests de modules voisins l'utilisent
 * comme fabrique de données, sans rien décider du calcul.
 */
export function runMatching(
  itineraries: Itinerary[],
  trackPoints: LonLat[],
  options: MatchOptions,
): MatchResult {
  const stepMeters = options.stepMeters ?? STEP_METERS
  const samples = buildSamples(itineraries, stepMeters)
  const index = buildTrackIndex(
    trackPoints,
    options.trackTimes,
    new Set(options.coupures),
  )
  matchSamples(samples, index, options.toleranceMeters)
  const confirmMeters = options.toleranceMeters * CONFIRM_FACTOR
  const passages = applyContinuity(samples, {
    minRunSamples: options.minRunSamples ?? MIN_RUN_SAMPLES,
    confirmMeters,
    confirmRatio: options.confirmRatio ?? CONFIRM_RATIO,
  })
  departagerLesPassages(passages, confirmMeters)
  return {
    samples,
    ...computeCompletion(samples, itineraries, stepMeters, options.computedAt),
  }
}
