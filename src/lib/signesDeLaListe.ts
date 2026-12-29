import {
  LIBELLE_REGLE_ESTIMATION,
  SEUIL_FACILE_MINUTES,
  SEUIL_MOYEN_MINUTES,
  SUR_LA_DISTANCE_SEULE,
  type ItineraryFacts,
} from '../core/discovery.ts'
import { PORTEE_D_UN_TRACE_TROUE } from '../core/dataQuality.ts'
import { isCompleted, phraseBoucle } from '../core/milestones.ts'
import { estUnReseauDeSentiers } from '../core/network.ts'
import type { Itinerary } from '../core/types.ts'
import { formatDuration } from './format.ts'

/**
 * Ce que veulent dire les signes d'une ligne de la liste (#763).
 *
 * Ces phrases ne vivaient que dans des `title`, qu'aucun doigt n'atteint.
 * L'infobulle et l'explication dépliable lisent les mêmes.
 */
export const TRACE_INCOMPLET = 'Tracé incomplet dans OpenStreetMap'
export const TRACE_INCOMPLET_EXPLIQUE = `${TRACE_INCOMPLET} : ${PORTEE_D_UN_TRACE_TROUE}`
export const DUREE_ESTIMEE = `Durée estimée : ${LIBELLE_REGLE_ESTIMATION}`
export const DUREE_ANNONCEE = 'Durée annoncée par la source'
export const DETOUR_EAU = 'Détour aller-retour depuis le tracé, à vol d’oiseau'

const PALIERS_D_EFFORT =
  `Effort estimé d’après la durée : facile jusqu’à ${formatDuration(SEUIL_FACILE_MINUTES)}, ` +
  `moyen jusqu’à ${formatDuration(SEUIL_MOYEN_MINUTES)}, soutenu au-delà`

/** Ce qu'une ligne affiche, et qui décide des signes qu'elle porte. */
export interface LigneAExpliquer {
  itin: Itinerary
  facts: ItineraryFacts | undefined
  eau: number | null | undefined
  troue: boolean
  pct: number
}

export interface Definition {
  terme: string
  sens: string
}

/** Les signes présents dans la liste, et eux seuls, dans l'ordre d'une ligne. */
export function signesPresents(
  lignes: readonly LigneAExpliquer[],
  seuilBoucle: number,
): Definition[] {
  // Un réseau de sentiers n'affiche ni durée, ni eau, ni effort (#911).
  const avecFaits = lignes.filter((l) => l.facts && !estUnReseauDeSentiers(l.itin))
  const estimees = avecFaits.filter((l) => l.facts?.minutesSource === 'estimated')
  const signes: [boolean, string, string][] = [
    [lignes.some((l) => l.troue), '⚠', TRACE_INCOMPLET_EXPLIQUE],
    [estimees.length > 0, '≈', DUREE_ESTIMEE],
    [estimees.length < avecFaits.length, 'durée sans ≈', DUREE_ANNONCEE],
    [
      estimees.some((l) => l.facts?.gainMeters === null),
      'sans dénivelé',
      `Durée et effort estimés ${SUR_LA_DISTANCE_SEULE}`,
    ],
    [avecFaits.some((l) => l.eau !== null && l.eau !== undefined), 'eau à…', DETOUR_EAU],
    [avecFaits.length > 0, 'facile, moyen, soutenu', PALIERS_D_EFFORT],
    [lignes.some((l) => isCompleted(l.pct, seuilBoucle)), '✓', phraseBoucle(seuilBoucle)],
  ]
  return signes.filter(([present]) => present).map(([, terme, sens]) => ({ terme, sens }))
}
