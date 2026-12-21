import type { LonLat } from './types.ts'

/**
 * Le rectangle qui contient tous les points, sous la forme que la carte
 * cadre (`focusBounds`) : coin sud-ouest, coin nord-est. `null` sans point,
 * parce qu'il n'y a alors rien à cadrer.
 *
 * Une fonction pour toutes les emprises de points : celle d'une étape
 * (`stages.ts`) et celle des traces (#743) se calculaient chacune à sa
 * façon, ou pas du tout (§4ter).
 */
export function emprise(points: Iterable<LonLat>): [LonLat, LonLat] | null {
  let minLon = Infinity
  let minLat = Infinity
  let maxLon = -Infinity
  let maxLat = -Infinity
  for (const [lon, lat] of points) {
    minLon = Math.min(minLon, lon)
    minLat = Math.min(minLat, lat)
    maxLon = Math.max(maxLon, lon)
    maxLat = Math.max(maxLat, lat)
  }
  if (minLon === Infinity) return null
  return [
    [minLon, minLat],
    [maxLon, maxLat],
  ]
}

/**
 * Ce qu'un import a ajouté, à cadrer d'un coup (#743, audit du 02/12, U7).
 *
 * Les traces arrivées se reconnaissent à leur identifiant, pas à leur
 * position dans la liste : un doublon écarté ou un fichier en erreur
 * n'ajoute rien, et une archive en ajoute plusieurs.
 */
export function empriseDesNouvelles(
  avant: readonly { id: string }[],
  apres: readonly { id: string; points: readonly LonLat[] }[],
): [LonLat, LonLat] | null {
  const dejaLa = new Set(avant.map((t) => t.id))
  const nouvelles = apres.filter((t) => !dejaLa.has(t.id))
  return emprise(nouvelles.flatMap((t) => t.points))
}
