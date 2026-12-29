import { useDefilerVersAlerte } from '../lib/useDefilerVersAlerte.ts'
import { useAppStore } from '../store/appStore.ts'
import { AvisDuMessage } from './AvisDuMessage.tsx'
import styles from './Enregistreur.module.css'

/**
 * L'alerte de l'enregistreur : signal perdu, localisation refusée, sortie
 * que le disque n'a pas voulue.
 *
 * Elle s'amène à l'écran quand elle apparaît ou change. Sans cela, sur un
 * panneau qui défile, elle pouvait naître sous la barre d'onglets : vue le
 * 26/12 à 1 280 × 720, son centre était recouvert (#913).
 */
export function AlerteDeSortie() {
  const message = useAppStore((s) => s.sortieErreur)
  // Ce qui a été marché est sur le disque : seulement alors, on le dit.
  const enregistree = useAppStore(
    (s) =>
      s.enregistrement.etat !== 'repos' &&
      s.db !== null &&
      !s.disqueRefuse,
  )
  const ref = useDefilerVersAlerte<HTMLDivElement>(message !== null, message ?? '')
  if (message === null) return null
  return (
    <AvisDuMessage
      boite={ref}
      ton="echec"
      message={message}
      defaut="Sortie à vérifier."
      className={styles.erreur}
      role="alert"
      testId="sortie-erreur"
    >
      {/*
        Au repos, une sortie que le disque a refusée se dit encore après
        « Terminer » (#560) — sans la promesse de cette seconde phrase. De
        même tant que le disque refuse la sortie en cours (#1003).
      */}
      {enregistree ? ' Ce qui a été marché est enregistré.' : ''}
    </AvisDuMessage>
  )
}
