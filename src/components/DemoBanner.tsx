import { useRef, useState } from 'react'
import { useEcranCompact } from '../lib/ecran.ts'
import { fermerEnRendantLeFocus, parTestId } from '../lib/focusSuivant.ts'
import { useAppStore } from '../store/appStore.ts'
import { FinDeDemonstration } from './FinDeDemonstration.tsx'
import { Avis } from './Avis.tsx'
import styles from './DemoBanner.module.css'

/**
 * Bandeau de démonstration (issue #172).
 *
 * Une démonstration doit être visiblement une démonstration : sans quoi
 * l'utilisateur croit voir ses données, et le produit ment. Elle se quitte
 * d'un seul geste, et n'a de toute façon rien écrit en base.
 * Deux lignes au plus : il cachait le chiffre qu'on vient voir (#1025).
 */
export function DemoBanner() {
  const demonstration = useAppStore((s) => s.demonstration)
  const quitterDemonstration = useAppStore((s) => s.quitterDemonstration)
  const finDeDemonstration = useAppStore((s) => s.finDeDemonstration)
  const [sortie, setSortie] = useState(false)
  const compact = useEcranCompact()
  const bandeau = useRef<HTMLDivElement>(null)

  // Un geste réel l'a éteinte : le dire, plutôt que vider le tableau (#615).
  if (!demonstration && finDeDemonstration) return <FinDeDemonstration />
  if (!demonstration) return null

  return (
    <Avis
      boite={bandeau}
      ton="attention"
      signe="demonstration"
      mot="Démonstration"
      className={styles.bandeau}
      role="status"
      testId="demo-banner"
      geste={
        <button
          type="button"
          className={`btn-link ${styles.quitter}`}
          data-testid="demo-quitter"
          aria-label="Quitter la démonstration"
          disabled={sortie}
          onClick={() => {
            setSortie(true)
            fermerEnRendantLeFocus(
              bandeau.current,
              () => quitterDemonstration().finally(() => { setSortie(false) }),
              compact ? parTestId('guide-dialogue') : undefined,
            )
          }}
        >
          Quitter
        </button>
      }
    >
      {' '}
      : sorties fictives, boucles réelles.
    </Avis>
  )
}
