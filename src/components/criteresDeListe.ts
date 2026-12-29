import { ALL_FILTERS, matchesFilters, type DiscoveryFilters, type ItineraryFacts } from '../core/discovery.ts'
import { texteDesParcours } from '../core/parcoursEnTroncons.ts'
import { pourChercher } from '../core/texte.ts'
import type { Critere } from '../core/listeVide.ts'
import type { Itinerary, Network } from '../core/types.ts'

/**
 * Le nom de la commande qui règle chaque filtre. Un `Record` et non une liste
 * d'appels : un filtre ajouté sans son nom ne compile pas (#1052).
 */
const COMMANDE: Record<keyof DiscoveryFilters, string> = {
  minKm: 'la longueur',
  maxKm: 'la longueur',
  maxMinutes: 'la durée',
  maxGain: 'le dénivelé',
  maxAwayKm: 'la proximité',
  shape: 'la forme',
  sol: 'le sol',
}

/** Un critère par commande de la liste : voir `core/listeVide.ts` (#744). */
export function criteresDeListe({
  query,
  networks,
  factsById,
  filters,
  palierEau,
  detoursById,
}: {
  query: string
  networks: ReadonlySet<Network>
  factsById: ReadonlyMap<number, ItineraryFacts>
  filters: DiscoveryFilters
  palierEau: number | null
  detoursById: ReadonlyMap<number, { water: number | null }>
}): Critere<Itinerary>[] {
  const cherche = pourChercher(query.trim())
  const faits = [...new Set(Object.values(COMMANDE))].map((nom) => {
    const seuls = Object.fromEntries(
      Object.entries(filters).filter(([cle]) => COMMANDE[cle as keyof DiscoveryFilters] === nom),
    ) as Partial<DiscoveryFilters>
    return {
      nom,
      passe: (itin: Itinerary) => {
        const f = factsById.get(itin.osmRelationId)
        return !f || matchesFilters(f, { ...ALL_FILTERS, ...seuls })
      },
    }
  })
  return [
    {
      nom: 'le détour vers l’eau',
      /*
        Le palier d'eau (issue #156). Écarter un itinéraire sans détour connu
        n'est pas dire qu'il n'a pas d'eau : c'est dire qu'on n'en a pas
        trouvé dans le rayon examiné. La phrase sous la liste le rappelle,
        parce que le filtre seul ne peut pas le dire.
      */
      passe: (itin) => {
        if (palierEau === null) return true
        const eau = detoursById.get(itin.osmRelationId)?.water
        return eau !== null && eau !== undefined && eau <= palierEau
      },
    },
    { nom: 'les réseaux affichés', passe: (itin) => networks.has(itin.network) },
    ...faits,
    {
      nom: 'la recherche',
      passe: (itin) =>
        !cherche ||
        pourChercher(
          `${itin.ref ?? ''} ${itin.name ?? ''} ${texteDesParcours(itin)}`,
        ).includes(cherche),
    },
  ]
}
