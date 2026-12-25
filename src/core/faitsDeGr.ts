import { itineraryCoords } from './mapdata.ts'
import { buildSamples } from './matching.ts'
import { parseOverpassResponse, type OverpassResponse } from './overpass.ts'
import { MAX_POIS, parsePoiResponse } from './poi.ts'
import { poisDuChemin, situerPois } from './poiDistance.ts'
import {
  COUCHAGE_SANS_NOM,
  couchagesLeLongDuTrace,
  DEFAULT_STAGE_METERS,
  etapesCalees,
} from './stages.ts'
import type { Candidat } from './textesDeNuit.ts'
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
  pointsDEau: number
}

const unDecimal = (x: number): number => Math.round(x * 10) / 10

/** `null` quand l'itinéraire est trop court pour être découpé. */
export function faitsDeGr(itineraire: Itinerary, pois: PointOfInterest[]): FaitsDeGr | null {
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
    // La longueur que la fiche affiche (#564), pas la somme des échantillons.
    km: unDecimal(itineraire.totalMeters / 1000),
    etapes: etapes.map((e) => {
      const nom = e.couchage?.nom ?? null
      return {
        etape: e.index,
        km: unDecimal(e.meters / 1000),
        couchage: nom === COUCHAGE_SANS_NOM ? null : nom,
      }
    }),
    pointsDEau: eaux.length,
  }
}

/**
 * Le candidat d'un GR à partir des deux réponses d'Overpass, ou la raison de
 * ne rien écrire : une réponse partielle (`remark`) ou coupée par le plafond
 * des points (`MAX_POIS`, #900) ferait payer un texte faux.
 */
export function candidatDeGr(
  relation: unknown,
  points: unknown,
  maintenant: string,
): { candidat: Candidat; raison?: undefined } | { candidat: null; raison: string } {
  const r = relation as OverpassResponse & { remark?: string }
  const p = points as { elements?: unknown[]; remark?: string }
  if (r.remark !== undefined || p.remark !== undefined) {
    return { candidat: null, raison: 'réponse partielle d’Overpass' }
  }
  if ((p.elements?.length ?? 0) >= MAX_POIS) {
    return { candidat: null, raison: 'liste des points d’intérêt coupée (#900)' }
  }
  const [itineraire] = parseOverpassResponse(r, maintenant)
  const faits = itineraire ? faitsDeGr(itineraire, parsePoiResponse(p)) : null
  if (!itineraire || !faits) return { candidat: null, raison: 'pas d’itinéraire à découper' }
  return {
    candidat: {
      cle: String(itineraire.osmRelationId),
      faits,
      sources: ['© les contributeurs d’OpenStreetMap (ODbL)'],
    },
  }
}
