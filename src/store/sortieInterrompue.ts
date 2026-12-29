import { terminer, type Enregistrement } from '../core/recorder.ts'
import { versTrace } from '../core/sortieEnCours.ts'
import type { Track } from '../core/types.ts'
import type { EtatSortie, PortsSortie } from './enregistrementSlice.ts'

/**
 * La promesse de reprise est tenue par `reprendreAuDemarrage`, qui relit le
 * tampon laissé en place — vérifié par un test (#560). Elle cesse de l'être
 * si une autre sortie démarre d'ici là, puisque démarrer efface le tampon :
 * le message le dit plutôt que de le taire.
 */
export const MESSAGE_SORTIE_NON_RANGEE =
  'La sortie n’a pas pu être enregistrée sur l’appareil (stockage plein ou ' +
  'indisponible). Elle reste visible pendant cette visite, et sera ' +
  'reproposée au prochain lancement de Sentiers si vous ne démarrez pas ' +
  'd’autre sortie d’ici là.'

/** Quand le tampon non plus n'a pas pu tout garder : rien à promettre (#1003). */
export const MESSAGE_SORTIE_SANS_COPIE =
  'La sortie n’a pas pu être enregistrée sur l’appareil (stockage plein ou ' +
  'indisponible). Elle disparaîtra, au moins en partie, à la fermeture de ' +
  'Sentiers : exportez-la en GPX, dans « Mes sorties », avant de fermer.'

/** À part quand une autre est en cours : ses alertes à elle l'effaceraient. */
export function direNonRangee(gardee: boolean, ports: PortsSortie): void {
  if (ports.lire().enregistrement.etat !== 'repos') {
    ports.poser({ sortieInterrompue: 'non-ecrite' })
    return
  }
  ports.poser({
    sortieErreur: gardee ? MESSAGE_SORTIE_NON_RANGEE : MESSAGE_SORTIE_SANS_COPIE,
  })
}

/**
 * Au départ d'une sortie, qui efface le tampon : celle d'avant n'est-elle plus
 * qu'en mémoire ? Le conseil de l'exporter doit alors survivre (#1013).
 */
export function resteAExporter(e: EtatSortie): 'non-ecrite' | null {
  return e.sortieInterrompue === 'non-ecrite' ||
    e.sortieErreur === MESSAGE_SORTIE_NON_RANGEE ||
    e.sortieErreur === MESSAGE_SORTIE_SANS_COPIE
    ? 'non-ecrite'
    : null
}

/**
 * Range comme une trace la sortie interrompue, quand une autre a démarré
 * avant qu'on l'ait relue (#1000). L'effacement demandé par `demarrerSortie`
 * attend derrière : c'est ici qu'elle se sauve, ou jamais.
 */
export async function rangerLInterrompue(
  repris: Enregistrement,
  ports: PortsSortie,
  instant: number,
): Promise<void> {
  const trace = versTrace(
    terminer(repris, instant),
    `sortie-${String(repris.demarreA ?? 0)}`,
  )
  if (!trace) return
  const ecrite = await ports.rangerTrace(trace)
  ports.poser({ sortieInterrompue: ecrite ? 'rangee' : 'non-ecrite' })
}

/**
 * Une sortie terminée avant même que la base soit ouverte (#1000) : ses
 * points attendaient, et seraient allés au tampon après coup — la même
 * sortie aurait été rangée *et* reproposée. On écrit la trace d'abord ; si
 * elle ne passe pas, le tampon reste, comme pour toute autre (#560).
 */
export async function rangerApresCoup(trace: Track, ports: PortsSortie): Promise<boolean> {
  const base = ports.base()
  if (!base) {
    // Aucun stockage : la trace n'est qu'en mémoire, et il faut le dire (#1012).
    direNonRangee(false, ports)
    return false
  }
  try {
    await base.saveTrack(trace)
  } catch {
    direNonRangee(false, ports)
    return false
  }
  if (ports.lire().enregistrement.etat !== 'repos') return false
  await base.effacerEnregistrement()
  return true
}
