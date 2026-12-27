import { useDefilerVersAlerte } from '../lib/useDefilerVersAlerte.ts'
import styles from './Enregistreur.module.css'

/**
 * L'alerte de l'enregistreur : signal perdu, localisation refusée, sortie
 * que le disque n'a pas voulue.
 *
 * Elle s'amène à l'écran quand elle apparaît ou change. Sans cela, sur un
 * panneau qui défile, elle pouvait naître sous la barre d'onglets : vue le
 * 26/12 à 1 280 × 720, son centre était recouvert (#913).
 */
export function AlerteDeSortie({
  message,
  auRepos,
}: {
  message: string
  auRepos: boolean
}) {
  const ref = useDefilerVersAlerte<HTMLParagraphElement>(true, message)
  return (
    <p ref={ref} className={`avis avis-echec ${styles.erreur}`} role="alert" data-testid="sortie-erreur">
      {message}
      {/*
        Au repos, une sortie que le disque a refusée se dit encore après
        « Terminer » (#560) — sans la promesse de cette seconde phrase.
      */}
      {auRepos ? '' : ' Ce qui a été marché est enregistré.'}
    </p>
  )
}
