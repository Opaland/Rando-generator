import { DEFAULT_COMPLETION_PCT, isCompleted } from './milestones.ts'
import type { CompletionResult, Itinerary } from './types.ts'

/**
 * Le palmarès et le compte des « bouclés » : des itinéraires qu'on reconnaît.
 *
 * Le 26/12, sur de vraies sorties, les cinq premiers du palmarès étaient cinq
 * relations d'OpenStreetMap sans nom, « Itinéraire 14903975 » à 100 % (#911).
 * Décision de Cédric du 29/12 : on y entre avec un nom ou un numéro, et aucun
 * seuil de longueur. Les sans-nom restent dans les kilomètres et dans le
 * pourcentage, que ce module ne touche pas.
 *
 * Le tableau de bord et l'image du bilan triaient chacun de leur côté : deux
 * écritures de la même règle (CLAUDE.md §4ter), une seule désormais.
 */

/** Au-delà, l'image du bilan devient un tableau qu'on ne lit plus. */
export const PALMARES_MAX = 5

/** Un nom fait d'espaces n'en est pas un : OSM en porte. */
export function estNomme(itin: Pick<Itinerary, 'ref' | 'name'>): boolean {
  return Boolean(itin.ref?.trim()) || Boolean(itin.name?.trim())
}

type Reconnaissable = Pick<Itinerary, 'osmRelationId' | 'ref' | 'name'>

function resultatsNommes(
  results: readonly CompletionResult[],
  itineraires: readonly Reconnaissable[],
): CompletionResult[] {
  const nommes = new Set(
    itineraires.filter(estNomme).map((i) => i.osmRelationId),
  )
  return results.filter((r) => nommes.has(r.itineraryId))
}

/** Les itinéraires nommés les plus avancés ; jamais un qu'on n'a pas foulé. */
export function palmares(
  results: readonly CompletionResult[],
  itineraires: readonly Reconnaissable[],
  max: number = PALMARES_MAX,
): CompletionResult[] {
  return resultatsNommes(results, itineraires)
    .filter((r) => r.pct > 0)
    .sort((a, b) => b.pct - a.pct || b.doneMeters - a.doneMeters)
    .slice(0, max)
}

/** Combien d'itinéraires nommés ont atteint le seuil « bouclé ». */
export function nombreDeBoucles(
  results: readonly CompletionResult[],
  itineraires: readonly Reconnaissable[],
  seuil: number = DEFAULT_COMPLETION_PCT,
): number {
  return resultatsNommes(results, itineraires).filter((r) =>
    isCompleted(r.pct, seuil),
  ).length
}
