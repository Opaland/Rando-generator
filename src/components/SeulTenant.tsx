import { useMemo } from 'react'
import { phraseDuSeulTenant, seulTenant } from '../core/seulTenant.ts'
import type { Itinerary, Sample } from '../core/types.ts'
import styles from './ItineraryDetail.module.css'

/** Le plus long morceau parcouru et les trous qui restent (#807). */
export function SeulTenant({
  itin,
  samples,
}: {
  itin: Itinerary
  samples: Sample[] | undefined
}) {
  const continuite = useMemo(() => seulTenant(itin, samples ?? []), [itin, samples])
  if (!continuite) return null
  return (
    <p className={styles.km} data-testid="detail-seul-tenant">
      {phraseDuSeulTenant(continuite)}
    </p>
  )
}
