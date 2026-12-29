import { signesPresents, type LigneAExpliquer } from '../lib/signesDeLaListe.ts'
import { Definitions } from './Definitions.tsx'
import styles from './ItineraryList.module.css'

/**
 * « Que veulent dire ces signes ? », au-dessus de la liste (#763).
 *
 * Une seule fois, et non sous chaque ligne : la liste est dense, et une
 * ligne est déjà un bouton — on ne peut pas y en loger un second.
 */
export function ExplicationDesSignes({
  lignes,
  seuilBoucle,
}: {
  lignes: readonly LigneAExpliquer[]
  seuilBoucle: number
}) {
  const signes = signesPresents(lignes, seuilBoucle)
  if (signes.length === 0) return null
  return (
    <details className={styles.signes} data-testid="signes">
      <summary className="acc-summary" data-testid="signes-titre">
        Que veulent dire ces signes&nbsp;?
      </summary>
      <div data-testid="signes-explication">
        <Definitions entrees={signes} />
      </div>
    </details>
  )
}
