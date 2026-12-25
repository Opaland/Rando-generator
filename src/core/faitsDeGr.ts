import { itineraryCoords } from './mapdata.ts'
import { buildSamples } from './matching.ts'
import { poisDuChemin, situerPois } from './poiDistance.ts'
import { couchagesLeLongDuTrace, DEFAULT_STAGE_METERS, etapesCalees } from './stages.ts'
import type { Itinerary, PointOfInterest } from './types.ts'
import { STEP_METERS } from './types.ts'

/**
 * Ce que Claude a le droit de raconter d'un GR (#796) : le découpage en
 * étapes que la fiche calcule, par les mêmes fonctions (§4ter), et rien
 * d'autre. L'application recalculera ces faits pour vérifier le texte avant
 * de le montrer.
 */
export interface FaitsDeGr {
  ref: string | null
  nom: string | null
  km: number
  etapes: { etape: number; km: number; couchage: string | null }[]
  /** `null` : la réponse d'Overpass était coupée, le compte serait faux. */
  pointsDEau: number | null
}

const unDecimal = (x: number): number => Math.round(x * 10) / 10

/**
 * `null` quand l'itinéraire est trop court pour être découpé.
 * `pointsComplets` : faux quand la requête des points d'intérêt a atteint son
 * plafond (`MAX_POIS`) — il manque alors des points, sans qu'on sache
 * lesquels.
 */
export function faitsDeGr(
  itineraire: Itinerary,
  pois: PointOfInterest[],
  pointsComplets: boolean,
): FaitsDeGr | null {
  const trace = itineraryCoords(itineraire)
  const etapes = etapesCalees(
    itineraire,
    buildSamples([itineraire], STEP_METERS),
    couchagesLeLongDuTrace(pois, trace),
    DEFAULT_STAGE_METERS,
  )
  if (etapes.length === 0) return null
  const eaux = poisDuChemin(situerPois(pois, trace)).retenus.filter((p) => p.kind === 'water')
  return {
    ref: itineraire.ref,
    nom: itineraire.name,
    km: unDecimal(etapes.reduce((total, e) => total + e.meters, 0) / 1000),
    etapes: etapes.map((e) => ({
      etape: e.index,
      km: unDecimal(e.meters / 1000),
      couchage: e.couchage?.nom ?? null,
    })),
    pointsDEau: pointsComplets ? eaux.length : null,
  }
}
