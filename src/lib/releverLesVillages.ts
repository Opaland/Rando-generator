import { interruptionsDuTrace, itineraryCoords } from '../core/mapdata.ts'
import { fetchOverpass } from '../core/overpass.ts'
import type { Itinerary } from '../core/types.ts'
import { lireLesVillages, requeteDesVillages, type ReleveDesVillages } from '../core/village.ts'
import type { SentiersDb } from '../db/database.ts'

type Reserve = Pick<SentiersDb, 'ecrireVillagesEmportes'>

/**
 * Demande les commerces et services des villages, et garde la réponse sur
 * l'appareil (#1135). Une seule fonction pour « Au village » et « Emporter » :
 * ce qu'on a cherché une fois est là hors réseau, par l'un ou par l'autre.
 *
 * Rejette si Overpass ne répond pas, et n'écrit alors rien : la réserve d'hier
 * vaut mieux que « rien ici ». Une base qui refuse n'enlève pas la réponse ;
 * `garde` dit si elle sera là demain.
 */
export async function releverLesVillages(
  itin: Itinerary,
  base: Reserve | null,
  demander: (requete: string) => Promise<unknown> = (requete) => fetchOverpass(requete),
): Promise<{ releve: ReleveDesVillages; garde: boolean }> {
  const trace = itineraryCoords(itin)
  const reponse = await demander(requeteDesVillages(trace))
  const releve: ReleveDesVillages = {
    ...lireLesVillages(reponse, trace, interruptionsDuTrace(itin)),
    releveLe: new Date().toISOString(),
  }
  try {
    await base?.ecrireVillagesEmportes(itin.osmRelationId, releve)
    return { releve, garde: base !== null }
  } catch {
    return { releve, garde: false }
  }
}
