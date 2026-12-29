import type { Network } from '../core/types.ts'
import styles from './ProgressBalise.module.css'

const NETWORK_COLORS: Record<Network, string> = {
  GR: 'var(--rouge-balisage)',
  GRP: 'var(--orange-grp)',
  PR: 'var(--jaune-pr)',
  INTERNATIONAL: 'var(--bleu-international)',
  LOCAL: 'var(--bleu-local)',
  PERSO: 'var(--vert-noir)',
  INCONNU: 'var(--prune-inconnu)',
}

/**
 * Barre de progression en échelle graphique (#1094) : un aplat à la couleur
 * du réseau, sur une piste graduée à 25, 50 et 75 %.
 */
export function ProgressBalise({
  pct,
  network = 'GR',
  label,
}: {
  pct: number
  network?: Network
  label: string
}) {
  const clamped = Math.max(0, Math.min(100, pct))
  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      {/* À zéro, pas d'aplat : son trait de fin épaissirait le bord. */}
      {clamped > 0 && (
        <div
          className={styles.fill}
          style={{
            width: `${clamped}%`,
            ['--couleur-reseau' as string]: NETWORK_COLORS[network],
            // Le jaune ne porte qu'un trait sombre, les autres un trait blanc :
            // le même partage que le texte des étiquettes de réseau.
            ['--trait-sur-reseau' as string]:
              network === 'PR' ? 'var(--encre-balisage)' : 'var(--blanc-balisage)',
          }}
        />
      )}
    </div>
  )
}
