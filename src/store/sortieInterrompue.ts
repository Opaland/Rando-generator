import { terminer, type Enregistrement } from '../core/recorder.ts'
import { versTrace } from '../core/sortieEnCours.ts'
import type { Track } from '../core/types.ts'
import type { PortsSortie } from './enregistrementSlice.ts'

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
  'Sentiers : exportez-la en GPX, dans « Mes traces », avant de fermer.'

export const messageNonRangee = (gardee: boolean): string =>
  gardee ? MESSAGE_SORTIE_NON_RANGEE : MESSAGE_SORTIE_SANS_COPIE

/** L'alerte parle-t-elle de la sortie d'avant, plutôt que de celle en cours ? */
export const parleDeLaPrecedente = (alerte: string | null): boolean =>
  alerte === MESSAGE_SORTIE_NON_RANGEE || alerte === MESSAGE_SORTIE_SANS_COPIE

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
  if (!base) return false
  await base.saveTrack(trace)
  if (ports.lire().enregistrement.etat !== 'repos') return false
  await base.effacerEnregistrement()
  return true
}
