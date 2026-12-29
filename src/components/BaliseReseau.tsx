import type { Network } from '../core/types.ts'
import { figureDuBalisage } from '../lib/balisageDisplay.ts'
import { BALISES, HAUTEUR_BALISE, LARGEUR_BALISE } from '../lib/balisesDeReseau.ts'
import { NETWORK_BADGES } from '../lib/networkDisplay.ts'
import { BalisePeinte } from './BalisePeinte.tsx'
import styles from './BaliseReseau.module.css'

/**
 * Le réseau d'un itinéraire : sa balise, et son nom à l'encre (#1095).
 *
 * **Une seule balise par itinéraire.** Quand OpenStreetMap décrit celle du
 * terrain et qu'on sait la dessiner, c'est elle qui prend la place : deux
 * balises côte à côte se contrediraient, et celle de l'arbre est celle qu'on
 * cherche en marchant (#290). Le nom, lui, dit toujours le réseau.
 */
export function BaliseReseau({
  network,
  tag,
  testId,
  empilee = false,
}: {
  network: Network
  /** La balise du terrain, `osmc:symbol`, si elle est connue. */
  tag?: string | null | undefined
  /** Le nom de la balise du terrain dans les tests. */
  testId?: string | undefined
  /** Le nom sous la balise : la colonne étroite d'une liste. */
  empilee?: boolean
}) {
  const terrain = tag ?? undefined
  return (
    <span className={empilee ? styles.empilee : styles.reseau} data-reseau={network}>
      {figureDuBalisage(terrain) ? (
        <BalisePeinte tag={terrain} testId={testId} />
      ) : (
        <svg
          viewBox={`0 0 ${String(LARGEUR_BALISE)} ${String(HAUTEUR_BALISE)}`}
          className={styles.balise}
          aria-hidden="true"
          focusable="false"
        >
          <rect width={LARGEUR_BALISE} height={HAUTEUR_BALISE} fill="var(--blanc-balisage)" />
          {BALISES[network].map(({ x, y, l, h, jeton }) => (
            <rect key={`${String(x)}-${String(y)}`} x={x} y={y} width={l} height={h} fill={`var(${jeton})`} />
          ))}
        </svg>
      )}
      <span>{NETWORK_BADGES[network]}</span>
    </span>
  )
}
