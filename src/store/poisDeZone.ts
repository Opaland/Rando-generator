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
 *
 * Une fonction et non une constante : chaque changement de zone pose un
 * tableau **neuf**, et c'est à ce tableau qu'une demande en vol reconnaît
 * que la zone a changé (`chargerPoisDeLaZone`). Ni l'identité des
 * itinéraires ni leur sur-ensemble ne le disaient : un département qui
 * contient le GR cherché juste avant laissait passer les points de ce seul
 * GR (revue de passage du 16/12).
 */
export function poisDeZoneVides(): EtatPoisDeZone {
  return { poisZone: [], poisZoneTronque: false, poisZoneLoading: false }
}

/**
 * Vrai si chaque itinéraire de `demandes` est encore dans `affiches`.
 *
 * Employée par le bilan d'une sortie (#839), qui ne nomme que des
 * itinéraires : un bilan dont un itinéraire a disparu — démonstration
 * quittée, tracé perso supprimé — ne se montre pas. Elle ne dit pas « même
 * zone » : un département qui contient l'ancienne zone passe. Le bilan s'en
 * garde en vérifiant aussi qu'il est encore ouvert, puisque `setItineraries`
 * le referme.
 */
export function reponseEncoreValable(
  demandes: readonly Itinerary[],
  affiches: readonly Itinerary[],
): boolean {
  const ids = new Set(affiches.map((i) => i.osmRelationId))
  return demandes.every((i) => ids.has(i.osmRelationId))
}
