import type { Network } from '../core/types.ts'
import { useDeborde } from '../lib/deborde.ts'
import {
  NETWORK_COLORS,
  NETWORK_EXPLANATIONS,
  NETWORK_LABELS,
  NETWORK_TIRETS,
} from '../lib/networkDisplay.ts'
import { Definitions } from './Definitions.tsx'
import styles from './MapLegend.module.css'

/**
 * Les réseaux de la légende, et ce que leurs sigles veulent dire (#763).
 *
 * La définition ne vivait que dans l'infobulle, qu'aucun doigt n'atteint. La
 * rangée entière se touche et les déplie toutes : une cible de 44 px par
 * réseau aurait doublé la hauteur de la légende sur la carte.
 */
export function ReseauxDeLaLegende({ reseaux }: { reseaux: readonly Network[] }) {
  const [poser, deborde] = useDeborde()
  return (
    <details className={styles.reseaux}>
      <summary className="acc-summary" data-testid="legende-reseaux">
        <span className={styles.networks}>
          {reseaux.map((network) => (
            <span
              key={network}
              className={styles.item}
              title={NETWORK_EXPLANATIONS[network]}
              data-reseau={network}
            >
              <span
                className={styles.swatch}
                style={{
                  background: NETWORK_TIRETS.includes(network)
                    ? `repeating-linear-gradient(90deg, ${NETWORK_COLORS[network]} 0 4px, transparent 4px 8px)`
                    : NETWORK_COLORS[network],
                }}
              />
              {NETWORK_LABELS[network]}
            </span>
          ))}
        </span>
        <span className="sr-only">: que veulent dire ces mots&nbsp;?</span>
      </summary>
      {/* Focalisable quand il y a à défiler, comme la fiche (`deborde.ts`). */}
      <div
        ref={poser}
        className={`${styles.definitions} ombres-defilement`}
        data-testid="legende-definitions"
        role="group"
        aria-label="Ce que veulent dire les réseaux"
        {...(deborde ? { tabIndex: 0 } : {})}
      >
        <Definitions
          entrees={reseaux.map((network) => ({
            terme: NETWORK_LABELS[network],
            sens: NETWORK_EXPLANATIONS[network],
          }))}
        />
      </div>
    </details>
  )
}
