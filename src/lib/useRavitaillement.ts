import { useMemo } from 'react'
import { interruptionsDuTrace, itineraryCoords } from '../core/mapdata.ts'
import type { Itinerary } from '../core/types.ts'
import { phraseDeRavitaillement, ravitaillementParEtape } from '../core/village.ts'
import { useVillages } from '../store/villages.ts'

/**
 * Ce que chaque étape dit de son ravitaillement, ou `null` tant qu'aucun
 * relevé des villages n'est là (#1135).
 */
export function useRavitaillement(
  itin: Itinerary,
  etapes: readonly { startMeters: number; endMeters: number }[],
): string[] | null {
  const releve = useVillages((s) => (s.itineraryId === itin.osmRelationId ? s.releve : null))
  // Le découpage est neuf à chaque rendu : ses bornes en tiennent lieu.
  const bornes = JSON.stringify(etapes.map((e) => [e.startMeters, e.endMeters]))
  return useMemo(() => {
    if (!releve) return null
    const decoupage = (JSON.parse(bornes) as [number, number][]).map(
      ([startMeters, endMeters]) => ({ startMeters, endMeters }),
    )
    return ravitaillementParEtape(
      releve,
      itineraryCoords(itin),
      interruptionsDuTrace(itin),
      decoupage,
    ).map((etape) =>
      phraseDeRavitaillement(
        etape,
        releve.interrompu === true || releve.coupes.includes('ravitaillement'),
      ),
    )
  }, [releve, bornes, itin])
}
