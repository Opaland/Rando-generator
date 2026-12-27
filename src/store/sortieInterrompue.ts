import { terminer, type Enregistrement } from '../core/recorder.ts'
import { versTrace } from '../core/sortieEnCours.ts'
import type { PortsSortie } from './enregistrementSlice.ts'

export const MESSAGE_ANCIENNE_RANGEE =
  'Votre sortie précédente avait été interrompue : elle est rangée avec les autres.'
export const MESSAGE_ANCIENNE_NON_RANGEE =
  'Votre sortie précédente avait été interrompue, et n’a pas pu être ' +
  'enregistrée sur l’appareil. Exportez-la en GPX depuis vos sorties avant ' +
  'de fermer Sentiers.'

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
  ports.poser({
    sortieErreur: ecrite ? MESSAGE_ANCIENNE_RANGEE : MESSAGE_ANCIENNE_NON_RANGEE,
  })
}
