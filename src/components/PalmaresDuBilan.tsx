import { useMemo, useState } from 'react'
import { palmares, PALMARES_MAX } from '../core/palmares.ts'
import type { CompletionResult, Itinerary } from '../core/types.ts'
import { displayName, formatPct } from '../lib/format.ts'
import { useAppStore } from '../store/appStore.ts'
import { ProgressBalise } from './ProgressBalise.tsx'
import styles from './Dashboard.module.css'

/**
 * Les itinéraires les plus avancés, sortis de `Dashboard.tsx` (#803).
 *
 * Sur une période, la suite se déplie : la liste des itinéraires, elle,
 * compte depuis toujours, et « combien du GR 7 cette année ? » n'aurait de
 * réponse nulle part pour le sixième.
 */
export function PalmaresDuBilan({
  results,
  itineraries,
  periode,
}: {
  results: readonly CompletionResult[]
  itineraries: readonly Itinerary[]
  /** « en 2026 », ou `null` depuis toujours. */
  periode: string | null
}) {
  const selectItinerary = useAppStore((s) => s.selectItinerary)
  // La période dont la suite est dépliée : une autre repart repliée.
  const [depliee, setDepliee] = useState<string | null>(null)
  const byId = useMemo(
    () => new Map(itineraries.map((i) => [i.osmRelationId, i])),
    [itineraries],
  )
  const tous = useMemo(
    () => palmares(results, itineraries, Infinity),
    [results, itineraries],
  )
  if (tous.length === 0) return null
  const toutMontrer = periode !== null && depliee === periode
  const montres = toutMontrer ? tous : tous.slice(0, PALMARES_MAX)
  return (
    <div className={styles.top}>
      <h3 className={`titre-3 ${styles.subtitle}`}>
        {periode === null
          ? `Vos ${String(PALMARES_MAX)} itinéraires les plus avancés`
          : `Vos itinéraires les plus avancés ${periode}`}
      </h3>
      <ol className={styles.topList} data-testid="top5">
        {montres.map((result) => {
          const itin = byId.get(result.itineraryId)
          if (!itin) return null
          return (
            <li key={result.itineraryId}>
              <button
                type="button"
                className={styles.topItem}
                onClick={() => {
                  selectItinerary(result.itineraryId)
                }}
              >
                <span className={styles.topName}>{displayName(itin)}</span>
                <ProgressBalise
                  pct={result.pct}
                  network={itin.network}
                  label={`Progression ${displayName(itin)}`}
                />
                <span className={styles.topPct}>{formatPct(result.pct)}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {periode !== null && tous.length > PALMARES_MAX && (
        <button
          type="button"
          className="btn-link"
          data-testid="top-suite"
          aria-expanded={toutMontrer}
          onClick={() => {
            setDepliee(toutMontrer ? null : periode)
          }}
        >
          {toutMontrer ? 'Réduire' : `Voir les ${String(tous.length)} itinéraires`}
        </button>
      )}
    </div>
  )
}
