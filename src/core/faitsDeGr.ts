import { itineraryCoords } from './mapdata.ts'
import { estUnCouchage } from './couchage.ts'
import { buildSamples } from './matching.ts'
import { parseOverpassResponse, type OverpassResponse } from './overpass.ts'
import { MAX_POIS, parsePoiResponse } from './poi.ts'
import { poisDuChemin, situerPois } from './poiDistance.ts'
import {
  COUCHAGE_SANS_NOM,
  couchagesDeLItineraire,
  DEFAULT_STAGE_METERS,
  etapesCalees,
} from './stages.ts'
import { texteAMontrer, type Candidat } from './textesDeNuit.ts'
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
  /** `couchage` : `null` si aucun n'est repéré, `nom: null` s'il n'en a pas. */
  etapes: { etape: number; km: number; couchage: { nom: string | null } | null }[]
  /** Absent : la liste d'Overpass était coupée, le compte serait faux. */
  pointsDEau?: number
}

const unDecimal = (x: number): number => Math.round(x * 10) / 10

/** `null` quand l'itinéraire est trop court pour être découpé. */
export function faitsDeGr(
  itineraire: Itinerary,
  pois: PointOfInterest[],
  eauxCompletes = true,
): FaitsDeGr | null {
  const trace = itineraryCoords(itineraire)
  const etapes = etapesCalees(
    itineraire,
    buildSamples([itineraire], STEP_METERS),
    couchagesDeLItineraire(itineraire, pois),
    DEFAULT_STAGE_METERS,
  )
  if (etapes.length === 0) return null
  const eaux = poisDuChemin(situerPois(pois, trace)).retenus.filter((p) => p.kind === 'water')
  return {
    ref: itineraire.ref,
    nom: itineraire.name,
    // La longueur que la fiche affiche (#564), pas la somme des échantillons.
    km: unDecimal(itineraire.totalMeters / 1000),
    etapes: etapes.map((e) => ({
      etape: e.index,
      km: unDecimal(e.meters / 1000),
      couchage: e.couchage
        ? { nom: e.couchage.nom === COUCHAGE_SANS_NOM ? null : e.couchage.nom }
        : null,
    })),
    ...(eauxCompletes ? { pointsDEau: eaux.length } : {}),
  }
}

/**
 * Le candidat d'un GR à partir des deux réponses d'Overpass, ou la raison de
 * ne rien écrire : une réponse partielle (`remark`) ou des couchages coupés
 * par leur plafond (`MAX_POIS`) feraient payer un texte faux. La liste des
 * autres points a son propre plafond (#900) : coupée, elle fait seulement
 * taire le nombre de points d'eau.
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
  const lus = parsePoiResponse(p)
  const couchages = lus.filter((x) => estUnCouchage(x.kind)).length
  if (couchages >= MAX_POIS) {
    return { candidat: null, raison: 'liste des couchages coupée' }
  }
  // La requête retire les couchages de la seconde liste : le reste, c'est elle.
  const eauxCompletes = (p.elements?.length ?? 0) - couchages < MAX_POIS
  const [itineraire] = parseOverpassResponse(r, maintenant)
  const faits = itineraire ? faitsDeGr(itineraire, lus, eauxCompletes) : null
  if (!itineraire || !faits) return { candidat: null, raison: 'pas d’itinéraire à découper' }
  return {
    candidat: {
      cle: String(itineraire.osmRelationId),
      faits,
      sources: ['© les contributeurs d’OpenStreetMap (ODbL)'],
    },
  }
}

/**
 * Le texte de la nuit à montrer sur une fiche, ou `null` (#796). Les faits
 * sont recalculés ici, par les mêmes fonctions que la nuit : un nombre qui ne
 * correspond plus à ce que la fiche calcule cache le texte entier.
 */
export function texteDeGrAAfficher(
  fichier: unknown,
  itineraire: Itinerary,
  pois: PointOfInterest[],
): { texte: string; sources: string[] } | null {
  if (fichier === null || typeof fichier !== 'object') return null
  const cle = String(itineraire.osmRelationId)
  const entree = Object.hasOwn(fichier, cle) ? (fichier as Record<string, unknown>)[cle] : null
  if (!entree) return null
  const eauxCompletes = pois.filter((p) => !estUnCouchage(p.kind)).length < MAX_POIS
  const faits = faitsDeGr(itineraire, pois, eauxCompletes)
  return faits ? texteAMontrer(entree, cle, faits) : null
}
