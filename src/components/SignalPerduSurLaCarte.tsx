import { positionAncienne, signalPerdu } from '../core/geolocation.ts'
import { useAppStore } from '../store/appStore.ts'
import { Avis } from './Avis.tsx'
import styles from './LocateButton.module.css'

/**
 * Le signal GPS manque à la sortie en cours, et l'on regarde la carte : son
 * alerte n'est peinte que sous « Sorties », panneau déplié (#954). Muet quand la carte suit
 * aussi la position : elle dit déjà qu'elle la cherche.
 */
export function SignalPerduSurLaCarte() {
  const perdu = useAppStore((s) => signalPerdu(s.sortieErreur) && !positionAncienne(s))
  if (!perdu) return null
  return (
    <Avis
      // Posé sur la carte : `echec` n'a pas de fond, le relief passerait dessous.
      ton="erreur"
      mot="Signal GPS introuvable."
      className={styles.error}
      role="alert"
      testId="signal-perdu-carte"
    >
      {' '}
      La sortie continue.
    </Avis>
  )
}
