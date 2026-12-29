/**
 * Dire une fois que les pourcentages ont changé de calcul (#1089).
 *
 * Depuis #971, chaque chemin pèse sa longueur : tous les chiffres ont bougé
 * d'un coup, et un « bouclé » a pu apparaître ou disparaître. Sans un mot,
 * cela se lit comme une perte de données.
 */

/** La mise en service du nouveau calcul (fusion de #1087). */
export const CALCUL_CHANGE_LE = '2026-12-28T20:27:00.000Z'

/**
 * Seulement pour qui a pu lire l'ancien chiffre : une sortie importée, ou un
 * itinéraire coché, avant le changement. Les dates ISO en UTC se comparent
 * comme du texte.
 */
export function annonceDuCalculVisible(etat: {
  traces: readonly { importedAt: string }[]
  declarations: readonly { declareLe: string }[]
  demonstration: boolean
  /** Déjà fermée sur cet appareil. */
  lue: boolean
}): boolean {
  if (etat.lue || etat.demonstration) return false
  return (
    etat.traces.some((t) => t.importedAt < CALCUL_CHANGE_LE) ||
    etat.declarations.some((d) => d.declareLe < CALCUL_CHANGE_LE)
  )
}
