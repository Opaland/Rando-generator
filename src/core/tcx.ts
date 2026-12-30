import { estDansLeMonde } from './coordonnees.ts'
import { verifierDomaine } from './domaine.ts'
import type { ParsedGpx, XmlParser } from './gpx.ts'
import { dateDeReleve, instantDe, nombreLu } from './valeurLue.ts'
import type { LonLat } from './types.ts'

/**
 * Lecture d'un fichier TCX (Garmin Training Center).
 *
 * Troisième format d'export du monde Garmin, après le GPX et le FIT. On le
 * trouve surtout dans les archives anciennes : sans lui, un export Strava ou
 * Garmin d'il y a quelques années perd une partie de ses activités.
 *
 * C'est du XML, donc bien plus simple que le FIT — l'essentiel du travail
 * tient dans les cas limites, à commencer par les points sans position :
 * une montre horodate avant d'avoir fixé les satellites, et le début d'une
 * activité en est plein.
 */

export class TcxError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TcxError'
  }
}

/** Racine d'un TCX, indépendamment du préfixe de namespace utilisé. */
const RACINE = 'TrainingCenterDatabase'

/** Vrai si le texte ressemble à un TCX, sans le parser entièrement. */
export function looksLikeTcx(text: string): boolean {
  return text.includes(`<${RACINE}`) || text.includes(`:${RACINE}`)
}

/**
 * Cherche par nom local : les TCX déclarent un namespace par défaut, mais
 * certains exports préfixent leurs balises. `getElementsByTagName` compare le
 * nom qualifié et raterait ces derniers.
 */
function enfants(element: Element | Document, nom: string): Element[] {
  return Array.from(element.getElementsByTagNameNS('*', nom))
}

function nombre(element: Element | undefined): number | null {
  return nombreLu(element?.textContent)
}

export function parseTcx(xmlText: string, parser: XmlParser): ParsedGpx {
  let doc: Document
  try {
    doc = parser.parseFromString(xmlText, 'text/xml')
  } catch {
    throw new TcxError(
      'Ce fichier n’est pas un XML valide. Vérifiez qu’il s’agit bien d’un export TCX.',
    )
  }

  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new TcxError(
      'Ce fichier n’est pas un XML valide. Vérifiez qu’il s’agit bien d’un export TCX.',
    )
  }

  if (doc.documentElement.localName !== RACINE) {
    throw new TcxError(
      `Ce fichier n’est pas un TCX (élément racine attendu : <${RACINE}>).`,
    )
  }

  const points: LonLat[] = []
  const elevations: (number | null)[] = []
  const times: (number | null)[] = []
  // Un tour contient plusieurs `<Track>` quand la montre a été mise en pause.
  // D'un tour à l'autre, en revanche, la marche continue : un tour se ferme
  // tout seul à chaque kilomètre.
  const debutsDeSegment: number[] = []
  let trackDuDernierGarde: Element | null = null
  let premiereDate: string | null = null
  let pointsHorsLimites = 0

  for (const trackpoint of enfants(doc, 'Trackpoint')) {
    // L'heure est relevée avant la position : un point non localisé dit quand
    // la sortie a commencé, même s'il ne dit pas où.
    const time = enfants(trackpoint, 'Time')[0]?.textContent.trim()
    premiereDate ??= dateDeReleve(time)
    const position = enfants(trackpoint, 'Position')[0]
    if (!position) continue
    const lat = nombre(enfants(position, 'LatitudeDegrees')[0])
    const lon = nombre(enfants(position, 'LongitudeDegrees')[0])
    if (lat === null || lon === null) continue
    // Le TCX partageait mot pour mot le trou du GPX : seul `Number.isFinite`
    // filtrait des degrés (issue #167).
    if (!estDansLeMonde(lon, lat)) {
      pointsHorsLimites += 1
      continue
    }
    const track = trackpoint.parentElement
    if (
      trackDuDernierGarde !== null &&
      track !== trackDuDernierGarde &&
      track?.parentElement === trackDuDernierGarde.parentElement
    ) {
      debutsDeSegment.push(points.length)
    }
    trackDuDernierGarde = track
    points.push([lon, lat])
    elevations.push(nombre(enfants(trackpoint, 'AltitudeMeters')[0]))
    // Poussé ici et non plus haut : un point horodaté mais non localisé ne
    // doit pas décaler le temps du premier point qui l'est.
    times.push(instantDe(time))
  }

  // Même garde que dans le lecteur GPX, et par la même fonction nommée : un
  // tracé qui franchit ±180° sort du domaine où ces distances sont justes
  // (issue #170). Deux lecteurs, une seule règle — CLAUDE.md §4.
  const horsDomaine = verifierDomaine(points)
  if (horsDomaine) throw new TcxError(horsDomaine)

  // <Id> porte l'heure de début déclarée de l'activité : plus fiable que
  // l'horodatage du premier point, qui peut précéder ou suivre le départ.
  const idActivite = enfants(doc, 'Id')[0]?.textContent.trim()

  return {
    points,
    elevations,
    times,
    // Le schéma TCX ne porte aucune mesure de précision horizontale —
    // vérifié sur TrainingCenterDatabase v2, dont Trackpoint déclare Time,
    // Position, AltitudeMeters, DistanceMeters, HeartRateBpm, Cadence et
    // SensorState. Ni l'une ni l'autre : `null` des deux côtés (#149).
    hdops: null,
    precisionsMetres: null,
    date: dateDeReleve(idActivite) ?? premiereDate,
    debutsDeSegment,
    pointsHorsLimites,
    sports: enfants(doc, 'Activity').map((a) => a.getAttribute('Sport') ?? ''),
  }
}
