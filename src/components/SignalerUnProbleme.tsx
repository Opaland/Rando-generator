import { PositionACopier } from './PositionACopier.tsx'
import styles from './ItineraryDetail.module.css'

/**
 * Signaler un balisage effacé ou un danger (#800) : un lien vers Suricate,
 * l'outil national, qui affecte le signalement au gestionnaire. Sentiers
 * n'envoie rien — `rel="noreferrer"` ne dit pas même d'où l'on vient.
 *
 * L'adresse ne documente aucun paramètre (lu le 27/12) : rien n'est
 * pré-rempli, et la phrase dit quoi y écrire.
 */
export function SignalerUnProbleme({ sentier }: { sentier: string }) {
  return (
    <div className={styles.section}>
      <a
        className={`btn-link ${styles.localLink}`}
        data-testid="detail-signaler"
        href="https://sentinelles.sportsdenature.fr/"
        target="_blank"
        rel="noreferrer"
      >
        Signaler un problème sur ce sentier (Suricate) →
      </a>
      <p className={styles.hint} data-testid="detail-signaler-mode">
        Balisage effacé ou danger, en France&nbsp;: dans le formulaire, nommez le sentier
        ({sentier}) et placez le point sur sa carte. Sentiers n’y envoie rien.
      </p>
      <PositionACopier />
    </div>
  )
}
