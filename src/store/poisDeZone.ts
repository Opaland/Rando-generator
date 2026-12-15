import type { Itinerary, PointOfInterest } from '../core/types.ts'

export interface EtatPoisDeZone {
  poisZone: PointOfInterest[]
  poisZoneTronque: boolean
  poisZoneLoading: boolean
}

/**
 * Les points d'intérêt d'une zone, tant qu'on ne les a pas demandés.
 *
 * L'état de départ du magasin, et celui que reposent tous les chemins qui
 * changent de zone — `setItineraries`, l'entrée et la sortie de la
 * démonstration : les points chargés sont ceux de l'ancienne, les garder les
 * peindrait sur la nouvelle carte (#837). Nommé plutôt qu'écrit à chaque
 * endroit (CLAUDE.md §4).
 */
export const POIS_DE_ZONE_VIDES: EtatPoisDeZone = {
  poisZone: [],
  poisZoneTronque: false,
  poisZoneLoading: false,
}

/**
 * Vrai si la réponse demandée pour `demandes` vaut encore pour `affiches`.
 *
 * Ni l'identité du tableau ni la clé de zone ne disent « même zone » : la
 * fusion des boucles locales remplace le tableau sans changer de zone, et
 * l'arrêt de la démonstration renomme la zone sans changer d'itinéraires.
 * Ce qui compte est que **chaque** itinéraire demandé soit encore affiché :
 * une fusion (sur-ensemble) et un renommage passent, une autre zone non.
 * Une réponse jetée laisse le drapeau à qui a changé de zone, et qui l'a
 * reposé avec `POIS_DE_ZONE_VIDES`.
 */
export function reponseEncoreValable(
  demandes: readonly Itinerary[],
  affiches: readonly Itinerary[],
): boolean {
  const ids = new Set(affiches.map((i) => i.osmRelationId))
  return demandes.every((i) => ids.has(i.osmRelationId))
}
