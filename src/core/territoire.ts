import { ZONES } from './overpass.ts'
import { lireCleAutour } from './rechercheAutour.ts'

/**
 * Les territoires hors métropole dont Sentiers propose la zone entière (#745).
 *
 * La boîte, en degrés, ne sert qu'à reconnaître une commune : elle va des
 * Belep à l'île des Pins et prend les Loyauté, en laissant de l'air autour.
 * Large exprès : le géocodeur ne rend que des communes françaises, et la
 * plus proche hors de Nouvelle-Calédonie est à plus de 1 500 km. Elle ne
 * cadre rien — `scripts/emprises-de-zone.mjs` dit pourquoi ce territoire n'a
 * pas d'emprise.
 */
const TERRITOIRES = [{ zone: 'nouvelle-caledonie', boite: [163, -23.5, 169, -19] }] as const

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
