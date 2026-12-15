import type { MatchResult } from '../core/matching.ts'
import type { Itinerary } from '../core/types.ts'
import { computeMatching, type MatchingInput } from './matchingClient.ts'

/**
 * Apparie les traces au réseau, puis aux itinéraires perso — **séparément**.
 *
 * Séparément pour deux raisons. Les persos ne comptent pas dans les
 * statistiques des réseaux OSM. Et, dans un calcul commun, le départage
 * entre voisins (#151) met en concurrence un chemin du réseau et un tracé
 * perso posé à côté : il retirait au réseau un passage que rien d'autre ne
 * lui disputait.
 *
 * La progression (`recompute`) et le bilan d'une sortie
 * (`toggleOutingDetail`) passent tous deux par ici. Écrit deux fois, le
 * calcul l'était de deux façons, et le bilan retirait un PR que la
 * progression créditait (#839, §4ter).
 */
export async function apparierReseauEtPersos(
  entree: MatchingInput & { customItineraries: Itinerary[] },
): Promise<{ result: MatchResult; customResult: MatchResult | null }> {
  const { customItineraries, ...commun } = entree
  const result = await computeMatching(commun)
  const customResult =
    customItineraries.length > 0
      ? await computeMatching({ ...commun, itineraries: customItineraries })
      : null
  return { result, customResult }
}
