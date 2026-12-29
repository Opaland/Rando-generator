import { useDefilerVersAlerte } from '../lib/useDefilerVersAlerte.ts'
import { AvisDuMessage } from './AvisDuMessage.tsx'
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
  /** `null` quand il n'y a pas encore de chiffre à voir. */
  onVoirLaProgression: (() => void) | null
}) {
  const ref = useDefilerVersAlerte<HTMLDivElement>(true, texte)
  return (
    <AvisDuMessage
      boite={ref}
      ton="neutre"
      message={texte}
      defaut="Import terminé."
      className={styles.success}
      role="status"
      live="polite"
      testId="gpx-import-success"
    >
      {' '}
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
    </AvisDuMessage>
  )
}
