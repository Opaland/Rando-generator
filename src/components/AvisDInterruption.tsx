import { useAppStore } from '../store/appStore.ts'
import { Avis } from './Avis.tsx'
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
      <Avis
        ton="discret"
        mot="Votre sortie précédente avait été interrompue"
        className={styles.reprise}
        role="status"
        testId="sortie-interrompue"
      >
        {' '}
        : elle est rangée avec les autres.
      </Avis>
    )
  }
  if (issue === 'illisible') {
    return (
      <Avis
        ton="echec"
        mot="Sortie précédente perdue."
        className={styles.erreur}
        role="alert"
        testId="sortie-interrompue"
      >
        {' '}
        Elle avait été interrompue et n’a pas pu être relue. Celle-ci
        s’enregistre normalement.
      </Avis>
    )
  }
  return (
    <Avis
      ton="echec"
      mot="Sortie précédente non enregistrée."
      className={styles.erreur}
      role="alert"
      testId="sortie-interrompue"
    >
      {' '}
      Exportez-la en GPX, dans « Mes sorties », avant de fermer Sentiers.
    </Avis>
  )
}
