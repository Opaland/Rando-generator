import type { Network } from '../core/types.ts'
import { NETWORK_BADGES } from './networkDisplay.ts'

/**
 * Les deux réseaux dont le badge ne se lit pas dans une phrase : « 12 ?
 * masqués », « 3 Boucle masqués ». Les autres sont des sigles invariables.
 */
const MOTS: Partial<Record<Network, readonly [un: string, plusieurs: string]>> = {
  LOCAL: ['boucle', 'boucles'],
  INCONNU: ['sans réseau déclaré', 'sans réseau déclaré'],
}

/**
 * « 4 INTER, 23 GR » et l'accord qui va avec, pour les deux surfaces qui
 * disent ce que le filtre de réseau retire : la liste et la carte (#759).
 *
 * Chacune garde sa tournure ; ce qui se compte et s'accorde ne s'écrit
 * qu'ici (CLAUDE.md §4ter).
 */
export function direLesMasques(
  masques: readonly { network: Network; nombre: number }[],
): { compte: string; pluriel: boolean; participe: string } {
  const compte = masques
    .map(({ network, nombre }) => {
      const mot = MOTS[network]?.[nombre === 1 ? 0 : 1] ?? NETWORK_BADGES[network]
      return `${String(nombre)} ${mot}`
    })
    .join(', ')
  const pluriel = masques.reduce((total, m) => total + m.nombre, 0) > 1
  // Féminin pour des boucles seules ; un mélange s'accorde au masculin.
  const feminin = masques.length > 0 && masques.every((m) => m.network === 'LOCAL')
  return {
    compte,
    pluriel,
    participe: `masqué${feminin ? 'e' : ''}${pluriel ? 's' : ''}`,
  }
}
