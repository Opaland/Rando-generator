import type { RefObject } from 'react'
import type { Map as MaplibreMap } from 'maplibre-gl'
import { useTracerAuClavier } from './map/useTracerAuClavier.ts'
import styles from './ViseurDuTrace.module.css'

/** La même croix deux fois : un halo clair, puis un trait sombre dessus. */
const CROIX = 'M22 2v14M22 28v14M2 22h14M28 22h14'

/**
 * Le viseur du tracé au clavier (#758) : il montre où Entrée posera l'étape.
 * Décoratif — ce qu'il montre est dit par le panneau, qui annonce le compte.
 */
export function ViseurDuTrace({
  mapRef,
  ready,
}: {
  mapRef: RefObject<MaplibreMap | null>
  ready: boolean
}) {
  const point = useTracerAuClavier(mapRef, ready)
  if (!point) return null
  return (
    <svg
      className={styles.viseur}
      style={{ left: point.x, top: point.y }}
      viewBox="0 0 44 44"
      aria-hidden="true"
      data-testid="viseur-trace"
    >
      <g className={styles.halo}>
        <path d={CROIX} />
        <circle cx="22" cy="22" r="11" />
      </g>
      <g className={styles.trait}>
        <path d={CROIX} />
        <circle cx="22" cy="22" r="11" />
      </g>
    </svg>
  )
}
