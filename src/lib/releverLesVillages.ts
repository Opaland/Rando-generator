import { interruptionsDuTrace, itineraryCoords } from '../core/mapdata.ts'
import { fetchOverpass, OverpassError } from '../core/overpass.ts'
import type { Itinerary } from '../core/types.ts'
import { lireLesVillages, requeteDesVillages, type ReleveDesVillages } from '../core/village.ts'
import type { SentiersDb } from '../db/database.ts'

type Reserve = Pick<SentiersDb, 'ecrireVillagesEmportes' | 'lirePoisEmportes'>

/**
 * Demande les commerces et services des villages, et garde la réponse sur
 * l'appareil (#1135). Une seule fonction pour « Au village » et « Emporter » :
 * ce qu'on a cherché une fois est là hors réseau, par l'un ou par l'autre.
 *
 * Rejette si Overpass ne répond pas, ou s'arrête en route alors qu'une réserve
 * existe, et n'écrit alors rien : le relevé d'hier vaut mieux que « rien ici »
 * ou qu'une moitié. Une base qui refuse n'enlève pas la réponse ;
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
  if (releve.interrompu) {
    const avant = await base?.lirePoisEmportes(itin.osmRelationId).catch(() => undefined)
    if (avant?.villages && !avant.villages.interrompu) {
      throw new OverpassError(
        'La recherche s’est arrêtée avant la fin : le relevé déjà gardé reste en place.',
      )
    }
  }
  try {
    await base?.ecrireVillagesEmportes(itin.osmRelationId, releve)
    return { releve, garde: base !== null }
  } catch {
    return { releve, garde: false }
  }
}
