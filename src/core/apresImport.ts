import { formatDistance, formatPct } from '../lib/format.ts'
import type { AggregateStats } from './matching.ts'

/** Ce qu'il faut lire du magasin, juste avant et juste après l'import. */
interface EtatAutourDeLImport {
  tracks: readonly { id: string }[]
  itineraries: unknown
  zoneKey: string | null
  matching: { global: AggregateStats } | null
  matchingBusy: boolean
  demonstration: boolean
}

interface BilanDImport {
  phrase: string
  /** Y a-t-il un chiffre à aller voir ? */
  chiffre: boolean
}

/**
 * Ce qu'un import a changé, en une phrase (#769), ou `null` s'il n'a rien
 * ajouté.
 *
 * « 3 sorties importées. » répondait à « est-ce passé ? ». La question
 * d'après — « et alors ? » — se lisait dans un autre onglet.
 *
 * Les kilomètres gagnés d'abord : sur un département, une belle sortie
 * bouge le pourcentage d'un dixième, parfois de rien à l'affichage. Mais ils
 * ne se disent que si les deux bilans se comparent : même zone, calcul fini
 * des deux côtés, et hors démonstration. Une zone arrivée pendant l'import
 * aurait mis sa progression entière au compte de la nouvelle trace.
 */
export function bilanDeLImport(
  avant: EtatAutourDeLImport,
  apres: EtatAutourDeLImport,
): BilanDImport | null {
  // Par identifiant, et non par différence de longueur : l'import retire
  // les trois sorties de la démonstration.
  const connues = new Set(avant.tracks.map((t) => t.id))
  const ajoutees = apres.tracks.filter((t) => !connues.has(t.id)).length
  if (ajoutees === 0) return null

  const debut = ajoutees === 1 ? '1 sortie importée' : `${String(ajoutees)} sorties importées`
  if (apres.zoneKey === null) {
    return {
      phrase: `${debut}. Choisissez une zone, sous « Carte », pour lire votre progression.`,
      chiffre: false,
    }
  }
  const global = apres.matching?.global
  if (!global || global.totalMeters === 0 || apres.matchingBusy) {
    return { phrase: `${debut}.`, chiffre: false }
  }

  const comparables =
    avant.matching !== null &&
    !avant.matchingBusy &&
    !avant.demonstration &&
    avant.zoneKey === apres.zoneKey &&
    avant.itineraries === apres.itineraries
  if (!comparables) {
    return {
      phrase: `${debut}. La zone est parcourue à ${formatPct(global.pct)}.`,
      chiffre: true,
    }
  }
  const gagnes = global.doneMeters - (avant.matching?.global.doneMeters ?? 0)
  // En dessous, `formatDistance` arrondit à « 0 m de plus ».
  if (gagnes < 5) {
    return {
      phrase: `${debut}. Rien de nouveau sur les itinéraires de la zone chargée.`,
      chiffre: true,
    }
  }
  return {
    phrase: `${debut} : ${formatDistance(gagnes)} de plus sur les itinéraires de la zone, parcourue à ${formatPct(global.pct)}.`,
    chiffre: true,
  }
}
