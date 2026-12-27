import { useDefilerVersAlerte } from '../lib/useDefilerVersAlerte.ts'
import styles from './TrackManager.module.css'

/**
 * Ce que l'import a changé, et le chemin vers le chiffre (#769).
 *
 * Amené à l'écran : sous la zone de dépôt, il tombait derrière la barre
 * d'onglets au téléphone.
 */
export function BilanDImport({
  texte,
  onVoirLaProgression,
}: {
  texte: string
  /** `null` sans zone : il n'y aurait pas de chiffre à voir. */
  onVoirLaProgression: (() => void) | null
}) {
  const ref = useDefilerVersAlerte<HTMLParagraphElement>(true, texte)
  return (
    <p
      ref={ref}
      className={`avis avis-neutre ${styles.success}`}
      role="status"
      aria-live="polite"
      data-testid="gpx-import-success"
    >
      {texte}{' '}
      {onVoirLaProgression && (
        <button
          type="button"
          className="btn-link"
          data-testid="import-voir-progression"
          onClick={onVoirLaProgression}
        >
          Voir ma progression
        </button>
      )}
    </p>
  )
}
