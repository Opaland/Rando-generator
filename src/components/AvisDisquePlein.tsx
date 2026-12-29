import { useDefilerVersAlerte } from '../lib/useDefilerVersAlerte.ts'
import { useAppStore } from '../store/appStore.ts'
import { Avis } from './Avis.tsx'
import styles from './Enregistreur.module.css'

/**
 * Le disque refuse la sortie en cours (#1003). Se dit tout de suite : à
 * « Terminer », il est trop tard pour faire de la place. S'en va dès qu'un
 * point repasse, puisque ce qui manquait est écrit avec lui.
 */
export function AvisDisquePlein() {
  const refuse = useAppStore((s) => s.disqueRefuse)
  const ref = useDefilerVersAlerte<HTMLDivElement>(refuse, 'disque')
  if (!refuse) return null
  return (
    <Avis
      boite={ref}
      ton="echec"
      mot="Stockage plein ou indisponible"
      className={styles.erreur}
      role="alert"
      testId="sortie-disque-plein"
    >
      {' '}
      : la suite n’est plus enregistrée sur l’appareil. Gardez Sentiers ouvert
      et libérez de la place.
    </Avis>
  )
}
