import { useAppStore } from '../store/appStore.ts'
import styles from './Enregistreur.module.css'

/**
 * Ce qu'est devenue la sortie d'avant, quand on a démarré avant qu'elle ait
 * été relue (#1000).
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
  return (
    <p className={`avis avis-echec ${styles.erreur}`} role="alert" data-testid="sortie-interrompue">
      Votre sortie précédente avait été interrompue, et n’a pas pu être
      enregistrée sur l’appareil. Exportez-la en GPX depuis vos sorties avant
      de fermer Sentiers.
    </p>
  )
}
