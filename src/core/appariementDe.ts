import type { Itinerary } from './types.ts'

/**
 * L'appariement où chercher un itinéraire : les tracés personnels ont le leur
 * (#1051). Une règle, lue par la fiche et par les objectifs.
 */
export function appariementDe<T>(
  itineraire: Pick<Itinerary, 'network'>,
  { matching, customMatching }: { matching: T; customMatching: T },
): T {
  return itineraire.network === 'PERSO' ? customMatching : matching
}
