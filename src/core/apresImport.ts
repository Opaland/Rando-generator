import { formatDistance, formatPct } from '../lib/format.ts'
import type { AggregateStats } from './matching.ts'

/**
 * Ce qu'un import a changé, en une phrase (#769).
 *
 * « 3 traces importées. » répondait à « est-ce passé ? ». La question
 * d'après — « et alors ? » — se lisait dans un autre onglet.
 *
 * Les kilomètres gagnés d'abord : sur un département, une belle sortie
 * bouge le pourcentage d'un dixième, parfois de rien à l'affichage.
 */
export function bilanDeLImport({
  ajoutees,
  avant,
  apres,
}: {
  ajoutees: number
  /** Le bilan de la zone avant l'import, ou `null` s'il n'y en avait pas. */
  avant: AggregateStats | null
  apres: AggregateStats | null
}): string {
  const debut = ajoutees === 1 ? '1 trace importée' : `${String(ajoutees)} traces importées`
  if (!apres || apres.totalMeters === 0) {
    return `${debut}. Choisissez une zone, sous « Carte », pour lire votre progression.`
  }
  const gagnes = apres.doneMeters - (avant?.doneMeters ?? 0)
  // Sous le mètre, l'écran dirait « 0 m de plus ».
  if (gagnes < 1) {
    return `${debut}. Rien de nouveau sur les itinéraires de la zone chargée.`
  }
  return `${debut} : ${formatDistance(gagnes)} de plus sur les itinéraires de la zone, parcourue à ${formatPct(apres.pct)}.`
}
