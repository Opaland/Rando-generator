import { jeuPdiprPour } from './pdipr.ts'
import { libelleDeZone, ZONES } from './overpass.ts'
import { vientDOpenStreetMap } from './provenance.ts'
import { jsonStable, texteAMontrer, type Candidat } from './textesDeNuit.ts'
import type { Itinerary, Network } from './types.ts'

/**
 * Ce que Claude a le droit de dire d'une zone (#797) : des comptes, et les
 * numéros des GR. La nuit les calcule sur l'extrait publié avec le site,
 * l'application sur la zone qu'elle vient d'ouvrir, par cette même fonction.
 */
export interface FaitsDeZone {
  zone: string
  /** Décrits par OpenStreetMap ; les boucles ajoutées par une autre source n'y sont pas. */
  itinerairesOpenStreetMap: number
  parReseau: {
    internationaux: number
    GR: number
    GRdePays: number
    PR: number
    sansReseauDeclare: number
  }
  /** Les numéros lus tels quels ; un tronçon sans numéro n'en donne pas. */
  numerosDeGR: string[]
  /** Sentiers montre-t-il le réseau publié par le Département ? */
  reseauDuDepartementMontre: boolean
}

/**
 * « GR 5 », « GR7 », « GR 52A », « GR NC1 » — ni « GRP… » ni « GRV », qui n'ont
 * pas de numéro. « GR 655 Est » est rangé au GR 655.
 */
const NUMERO_DE_GR = /^GR\s?((?:(?!P)[A-Z]{1,2}\s?)?\d+\s?[A-Z]?)(?:\s(?:nord|sud|est|ouest))?$/i

export function faitsDeZone(zoneKey: string, itineraires: readonly Itinerary[]): FaitsDeZone {
  const osm = itineraires.filter(vientDOpenStreetMap)
  const combien = (reseau: Network) => osm.filter((i) => i.network === reseau).length
  const numeros = osm.flatMap((i) => {
    const numero = NUMERO_DE_GR.exec(i.ref?.trim() ?? '')?.[1]
    return numero === undefined ? [] : [`GR ${numero.replace(/\s/g, '').toUpperCase()}`]
  })
  return {
    zone: libelleDeZone(zoneKey, zoneKey),
    itinerairesOpenStreetMap: osm.length,
    parReseau: {
      internationaux: combien('INTERNATIONAL'),
      GR: combien('GR'),
      GRdePays: combien('GRP'),
      PR: combien('PR'),
      sansReseauDeclare: combien('INCONNU'),
    },
    numerosDeGR: [...new Set(numeros)].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })),
    reseauDuDepartementMontre: jeuPdiprPour(zoneKey) !== null,
  }
}

export function candidatDeZone(zoneKey: string, itineraires: readonly Itinerary[]): Candidat {
  return {
    cle: zoneKey,
    faits: faitsDeZone(zoneKey, itineraires),
    sources: ['© les contributeurs d’OpenStreetMap (ODbL)'],
  }
}

/**
 * Le texte à montrer pour la zone ouverte, ou `null`.
 *
 * Plus strict que pour un GR : les faits doivent être **les mêmes**, pas
 * seulement les nombres du texte. Ce sont de petits comptes, et un « 12 » qui
 * ne vaut plus pour les GR pourrait encore valoir pour les PR.
 */
export function texteDeZoneAAfficher(
  fichier: unknown,
  zoneKey: string,
  itineraires: readonly Itinerary[],
): { texte: string; sources: string[] } | null {
  if (fichier === null || typeof fichier !== 'object') return null
  if (!Object.hasOwn(fichier, zoneKey)) return null
  const entree = (fichier as Record<string, unknown>)[zoneKey]
  const faits = faitsDeZone(zoneKey, itineraires)
  const ecritsSur = (entree as { faits?: unknown } | null)?.faits
  if (jsonStable(ecritsSur) !== jsonStable(faits)) return null
  return texteAMontrer(entree, zoneKey, faits)
}

/** Une zone prédéfinie : les seules à avoir un extrait, donc un texte. */
export function estUneZonePredefinie(zoneKey: string | null): zoneKey is string {
  return ZONES.some((z) => z.id === zoneKey)
}
