import type { CachedZone } from '../db/database.ts'
import type { Itinerary, LonLat } from './types.ts'

/**
 * Une zone, telle que le site la sert (#915).
 *
 * Choisir sa zone interrogeait un serveur Overpass public : 20 à 80 s
 * d'attente, jusqu'à 62 Mo reçus, et un refus quand il est chargé. Le flux
 * « Extraits de zone » pose la question une fois par semaine pour tout le
 * monde ; ce module écrit la réponse et la relit.
 *
 * **Sans perte.** OSM donne ses coordonnées à sept décimales : elles sont
 * gardées toutes les sept, en entiers. Arrondir à cinq (un mètre) diviserait
 * le poids par deux, mais changerait ce qui est calculé, et ce seuil-là ne
 * s'invente pas (CLAUDE.md §2).
 *
 * Ce qui allège : ne garder que ce que l'application lit, écrire une seule
 * fois un chemin que plusieurs itinéraires empruntent, et noter chaque point
 * par son écart au précédent. La Savoie passe de 62 à 9 Mo, 3,4 compressés.
 */
export const FORMAT_EXTRAIT = 1

const ECHELLE = 1e7

type Chemin = Itinerary['ways'][number]

interface CheminEcrit {
  /** Longitude, latitude, puis les écarts, en dix-millionièmes de degré. */
  d: number[]
  /** Tout ce que le chemin porte d'autre que ses coordonnées. */
  r: Omit<Chemin, 'coords'>
}

/**
 * L'extrait est une base dérivée d'OpenStreetMap, servie à qui la demande :
 * l'ODbL veut qu'elle nomme sa source et garde sa licence.
 */
const LICENCE =
  '© les contributeurs OpenStreetMap — ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/'

interface Extrait {
  format: number
  licence: string
  zone: Omit<CachedZone, 'itineraries'>
  itineraires: (Omit<Itinerary, 'ways'> & { chemins: number[] })[]
  chemins: CheminEcrit[]
}

function ecrireLesPoints(coords: LonLat[]): number[] {
  const d: number[] = []
  let x = 0
  let y = 0
  for (const [lon, lat] of coords) {
    const a = Math.round(lon * ECHELLE)
    const b = Math.round(lat * ECHELLE)
    d.push(a - x, b - y)
    x = a
    y = b
  }
  return d
}

function relireLesPoints(d: number[]): LonLat[] {
  const coords: LonLat[] = []
  let x = 0
  let y = 0
  for (let i = 0; i + 1 < d.length; i += 2) {
    x += d[i] as number
    y += d[i + 1] as number
    coords.push([x / ECHELLE, y / ECHELLE])
  }
  return coords
}

export function ecrireLExtrait({ itineraries, ...zone }: CachedZone): string {
  const rangs = new Map<number, number>()
  const chemins: CheminEcrit[] = []
  const itineraires = itineraries.map(({ ways, ...reste }) => ({
    ...reste,
    chemins: ways.map(({ coords, ...r }) => {
      const deja = rangs.get(r.osmWayId)
      if (deja !== undefined) return deja
      rangs.set(r.osmWayId, chemins.length)
      return chemins.push({ d: ecrireLesPoints(coords), r }) - 1
    }),
  }))
  const extrait: Extrait = { format: FORMAT_EXTRAIT, licence: LICENCE, zone, itineraires, chemins }
  return JSON.stringify(extrait)
}

const TAILLE = /^\{"taille":(\d+),/

/**
 * Écrit en tête le nombre d'octets du fichier, pour que l'attente dise où elle
 * en est : le navigateur ne donne que le poids compressé, et compte ce qu'il
 * a décompressé. Un extrait déjà annoncé l'est de nouveau, pas deux fois.
 */
export function annoncerLaTaille(texte: string): string {
  const nu = texte.replace(TAILLE, '{')
  const octets = new TextEncoder().encode(nu).byteLength
  const entete = (n: number) => `"taille":${String(n)},`
  return `{${entete(octets + entete(octets).length)}${nu.slice(1)}`
}

/** La taille annoncée au début du fichier, ou `null` s'il n'en dit rien. */
export function tailleAnnoncee(debut: string): number | null {
  const lue = TAILLE.exec(debut)
  return lue ? Number(lue[1]) : null
}

/**
 * `null` pour tout ce qui n'est pas un extrait de cette zone, dans ce
 * format : un fichier absent est servi comme une page par certains serveurs,
 * et un extrait d'une autre version de l'application ne se devine pas.
 * L'appelant interroge alors Overpass, comme avant.
 */
export function relireLExtrait(texte: string, zoneKey: string): CachedZone | null {
  let lu: Partial<Extrait> | null
  try {
    lu = JSON.parse(texte) as Partial<Extrait> | null
  } catch {
    return null
  }
  if (lu?.format !== FORMAT_EXTRAIT || lu.zone?.zoneKey !== zoneKey) return null
  const { zone, itineraires, chemins } = lu
  if (!Array.isArray(itineraires) || !Array.isArray(chemins)) return null
  const relus = chemins.map(({ d, r }): Chemin => ({ ...r, coords: relireLesPoints(d) }))
  const itineraries: Itinerary[] = []
  for (const { chemins: rangs, ...reste } of itineraires) {
    const ways = rangs.map((rang) => relus[rang])
    // Un rang qui ne mène nulle part : fichier abîmé, on ne le montre pas à moitié.
    if (ways.some((way) => way === undefined)) return null
    itineraries.push({ ...reste, ways: ways as Chemin[] })
  }
  return { ...zone, itineraries }
}
