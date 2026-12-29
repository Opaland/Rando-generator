import { useAppStore } from '../store/appStore.ts'
import styles from './Enregistreur.module.css'

/**
 * Ce qu'est devenue la sortie d'avant, quand une autre a démarré : relue trop
 * tard (#1000), refusée par le disque et gardée en mémoire (#1013), ou
 * impossible à relire (#1012).
 *
 * À part de `AlerteDeSortie` : un signal perdu puis retrouvé y remplace le
 * message et l'efface, et celui-ci ne se redit pas.
 */
export function AvisDInterruption() {
  const issue = useAppStore((s) => s.sortieInterrompue)
  if (issue === null) return null
  if (issue === 'rangee') {
    return (
      <p className={`avis avis-discret ${styles.reprise}`} role="status" data-testid="sortie-interrompue">
        Votre sortie précédente avait été interrompue : elle est rangée avec
        les autres.
      </p>
    )
  }
  if (issue === 'illisible') {
    return (
      <p className={`avis avis-echec ${styles.erreur}`} role="alert" data-testid="sortie-interrompue">
        Une sortie précédente avait été interrompue et n’a pas pu être relue :
        elle est perdue. Celle-ci s’enregistre normalement.
      </p>
    )
  }
  return (
    <p className={`avis avis-echec ${styles.erreur}`} role="alert" data-testid="sortie-interrompue">
      Votre sortie précédente n’a pas pu être enregistrée sur l’appareil.
      Exportez-la en GPX, dans « Mes sorties », avant de fermer Sentiers.
    </p>
  )
}
