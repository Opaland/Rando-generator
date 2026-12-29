import { parSelecteur } from '../lib/focusSuivant.ts'
import styles from './AideClavierDuTrace.module.css'

const carte = parSelecteur('.maplibregl-canvas')

/**
 * Tracer sans souris (#758) : ce que font les touches, et de quoi rejoindre
 * la carte, qui précède le panneau de plusieurs arrêts de tabulation.
 */
export function AideClavierDuTrace() {
  return (
    <div className={styles.clavier}>
      <p className={styles.aide} id="aide-clavier-trace">
        Au clavier : les flèches déplacent la carte, + et − zooment, Entrée
        pose une étape sous le viseur.
      </p>
      <button
        type="button"
        className="btn-secondary"
        data-testid="route-drawer-clavier"
        aria-describedby="aide-clavier-trace"
        onClick={() => {
          carte()?.focus({ preventScroll: true })
        }}
      >
        Tracer au clavier
      </button>
    </div>
  )
}
