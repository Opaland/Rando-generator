import { useAppStore } from '../store/appStore.ts'
import styles from './Enregistreur.module.css'

/**
 * Le disque refuse la sortie en cours (#1003). Se dit tout de suite : à
 * « Terminer », il est trop tard pour faire de la place. S'en va dès qu'un
 * point repasse, puisque ce qui manquait est écrit avec lui.
 */
export function AvisDisquePlein() {
  const refuse = useAppStore((s) => s.disqueRefuse)
  if (!refuse) return null
  return (
    <p className={`avis avis-echec ${styles.erreur}`} role="alert" data-testid="sortie-disque-plein">
      Stockage plein ou indisponible : la suite de cette sortie n’est pas
      enregistrée sur l’appareil. Gardez Sentiers ouvert, et libérez de la
      place si vous le pouvez.
    </p>
  )
}
