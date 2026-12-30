import type { LonLat } from './types.ts'

/**
 * Ce qui change entre deux jeux de tracés, au lieu du jeu entier.
 *
 * Cocher un réseau renvoyait à la carte tous les chemins de la zone, recopiés
 * un par un sur le fil principal : sur la Savoie, l'écran se figeait 1,8 s
 * (`docs/MESURE_GROSSE_ZONE_30_12.md`). La plupart n'avaient pas bougé.
 */
interface Trace<P> {
  type: 'Feature'
  geometry: { type: 'LineString'; coordinates: LonLat[] }
  properties: P
}

/** La forme que `GeoJSONSource.updateData` attend. */
export interface EcartDesTraces<P> {
  remove: number[]
  add: Trace<P>[]
  update: {
    id: number
    removeProperties: string[]
    addOrUpdateProperties: { key: string; value: unknown }[]
  }[]
}

/** Par chemin, ou `null` si un même chemin y figure deux fois. */
function parChemin<P extends { wayId: number }>(
  traces: readonly Trace<P>[],
): Map<number, Trace<P>> | null {
  const rangees = new Map(traces.map((trace) => [trace.properties.wayId, trace]))
  return rangees.size === traces.length ? rangees : null
}

/** Des propriétés de carte : des mots, des nombres, et des listes de nombres. */
const pareil = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/**
 * `null` quand il vaut mieux tout renvoyer : un chemin en double (un tracé
 * perso qui reprend un chemin de la zone), que MapLibre ne sait pas mettre à
 * jour ; ou plus de la moitié des tracés à envoyer, ce qui est une autre zone.
 * Cette moitié est un jugement (CLAUDE.md §2) : la carte est la même dans les
 * deux cas, seul le chemin pour y arriver change.
 *
 * La géométrie se compare par identité : la relire point par point coûterait
 * ce qu'on veut éviter. Une copie égale part donc une fois pour rien.
 */
export function ecartDesTraces<P extends { wayId: number }>(
  avant: readonly Trace<P>[],
  apres: readonly Trace<P>[],
): EcartDesTraces<P> | null {
  const anciens = parChemin(avant)
  const nouveaux = parChemin(apres)
  if (!anciens || !nouveaux) return null
  const ecart: EcartDesTraces<P> = { remove: [], add: [], update: [] }
  for (const id of anciens.keys()) if (!nouveaux.has(id)) ecart.remove.push(id)
  for (const [id, trace] of nouveaux) {
    const ancien = anciens.get(id)
    if (ancien?.geometry.coordinates !== trace.geometry.coordinates) {
      ecart.add.push(trace)
      continue
    }
    const vieilles = ancien.properties as Record<string, unknown>
    const neuves = trace.properties as Record<string, unknown>
    const removeProperties = Object.keys(vieilles).filter((cle) => !(cle in neuves))
    const addOrUpdateProperties = Object.entries(neuves)
      .filter(([cle, valeur]) => !pareil(vieilles[cle], valeur))
      .map(([key, value]) => ({ key, value }))
    if (removeProperties.length + addOrUpdateProperties.length > 0) {
      ecart.update.push({ id, removeProperties, addOrUpdateProperties })
    }
  }
  return ecart.add.length * 2 > apres.length ? null : ecart
}
