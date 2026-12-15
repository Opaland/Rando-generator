import type { PointOfInterest } from '../core/types.ts'

/**
 * Les points d'intérêt d'une zone, tant qu'on ne les a pas demandés.
 *
 * L'état de départ du magasin, et celui qu'on repose à chaque changement de
 * zone : les points chargés sont ceux de l'ancienne, les garder les peindrait
 * sur la nouvelle carte, et la notice « réponse tronquée » parlerait d'une
 * requête d'ailleurs (#837). Une demande encore en vol se reconnaît dans
 * `chargerPoisDeLaZone` et se jette d'elle-même.
 *
 * Nommé plutôt qu'écrit deux fois (CLAUDE.md §4) : le départ et le
 * changement de zone sont la même règle.
 */
export const POIS_DE_ZONE_VIDES: {
  poisZone: PointOfInterest[]
  poisZoneTronque: boolean
  poisZoneLoading: boolean
} = { poisZone: [], poisZoneTronque: false, poisZoneLoading: false }
