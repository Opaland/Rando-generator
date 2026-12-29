import { ZONES } from './overpass.ts'
import { lireCleAutour } from './rechercheAutour.ts'

/**
 * Les territoires hors métropole dont Sentiers propose la zone entière (#745).
 *
 * Les boîtes, en degrés, ne servent qu'à reconnaître une commune, avec de
 * l'air autour : le géocodeur ne rend que des communes françaises. Celle de la
 * Nouvelle-Calédonie va des Belep à l'île des Pins et prend les Loyauté ;
 * celles des départements d'outre-mer (#1116) sont leurs limites terrestres,
 * élargies. Guadeloupe et Martinique ne se touchent pas : la Dominique est
 * entre les deux.
 */
const TERRITOIRES = [
  { zone: 'nouvelle-caledonie', boite: [163, -23.5, 169, -19] },
  { zone: 'guadeloupe', boite: [-62, 15.7, -60.9, 16.6] },
  { zone: 'martinique', boite: [-61.4, 14.3, -60.7, 15] },
  { zone: 'guyane', boite: [-54.7, 2, -51.5, 6] },
  { zone: 'la-reunion', boite: [55.1, -21.5, 56, -20.8] },
  { zone: 'mayotte', boite: [44.9, -13.1, 45.4, -12.5] },
] as const

/** Le nom de la zone à proposer à une recherche « autour » de cette clé. */
export function zoneDuTerritoire(zoneKey: string | undefined): string | null {
  const autour = zoneKey === undefined ? null : lireCleAutour(zoneKey)
  if (autour === null) return null
  const [lon, lat] = autour.center
  const territoire = TERRITOIRES.find(
    ({ boite: [ouest, sud, est, nord] }) =>
      lon >= ouest && lon <= est && lat >= sud && lat <= nord,
  )
  return ZONES.find((zone) => zone.id === territoire?.zone)?.label ?? null
}
