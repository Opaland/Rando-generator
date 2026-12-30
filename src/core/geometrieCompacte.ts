import type { Itinerary, LonLat, TrailWay } from './types.ts'

/**
 * Une zone dont les coordonnées tiennent dans un seul tableau de nombres
 * (#1126).
 *
 * Passer une zone au worker ou à IndexedDB, c'est la faire recopier par le
 * navigateur **sur le fil principal**, objet par objet. La Savoie, ce sont
 * 687 000 petits tableaux `[lon, lat]` : une seconde de blocage à chaque
 * recopie, sur un processeur de téléphone. Un `Float64Array` se recopie d'un
 * bloc, ou se cède sans copie.
 *
 * **Sans perte** : un `number` est déjà un flottant de 64 bits. Ce qui ressort
 * est ce qui est entré, au bit près, donc les mêmes pourcentages. C'est la
 * différence avec `extraitDeZone.ts`, qui écrit des entiers pour le poids du
 * fichier et n'est exact que sur les sept décimales d'OpenStreetMap.
 */
export interface ItinerairesCompacts {
  itineraires: (Omit<Itinerary, 'ways'> & { chemins: number[] })[]
  chemins: (Omit<TrailWay, 'coords'> & { points: number })[]
  /** Longitude, latitude, longitude… de tous les chemins, bout à bout. */
  coords: Float64Array<ArrayBuffer>
}

export function compacterLesPoints(points: readonly LonLat[]): Float64Array<ArrayBuffer> {
  const coords = new Float64Array(points.length * 2)
  let k = 0
  for (const point of points) {
    coords[k++] = point[0]
    coords[k++] = point[1]
  }
  return coords
}

/** Les points de `debut` (compris) à `fin` (exclu), comptés en points. */
export function relireLesPoints(
  coords: Float64Array,
  debut = 0,
  fin = coords.length / 2,
): LonLat[] {
  const points: LonLat[] = []
  for (let i = debut * 2; i < fin * 2; i += 2) {
    points.push([coords[i] as number, coords[i + 1] as number])
  }
  return points
}

export function compacter(itineraries: readonly Itinerary[]): ItinerairesCompacts {
  // Par objet et non par identifiant : un chemin partagé n'est écrit qu'une
  // fois, et deux chemins de même numéro mais de géométrie différente restent
  // deux chemins.
  const rangs = new Map<TrailWay, number>()
  let total = 0
  const itineraires = itineraries.map(({ ways, ...reste }) => ({
    ...reste,
    chemins: ways.map((way) => {
      let rang = rangs.get(way)
      if (rang === undefined) {
        rang = rangs.size
        rangs.set(way, rang)
        total += way.coords.length
      }
      return rang
    }),
  }))
  const coords = new Float64Array(total * 2)
  let k = 0
  const chemins = [...rangs.keys()].map(({ coords: points, ...reste }) => {
    for (const point of points) {
      coords[k++] = point[0]
      coords[k++] = point[1]
    }
    return { ...reste, points: points.length }
  })
  return { itineraires, chemins, coords }
}

export function decompacter({ itineraires, chemins, coords }: ItinerairesCompacts): Itinerary[] {
  let debut = 0
  const relus = chemins.map(({ points, ...reste }): TrailWay => {
    const fin = debut + points
    const way = { ...reste, coords: relireLesPoints(coords, debut, fin) }
    debut = fin
    return way
  })
  return itineraires.map(({ chemins: rangs, ...reste }) => ({
    ...reste,
    ways: rangs.map((rang) => relus[rang] as TrailWay),
  }))
}
