import type { SectionAPropos } from '../core/sommaireAPropos.ts'
import { useAPropos } from '../store/aPropos.ts'
import styles from './LienAide.module.css'

/**
 * Le « ? » qui mène à la bonne section d'« À propos » (#768, décision du
 * 29/12).
 *
 * Avec des mots à côté du signe : « ? » est déjà le nom d'une case de réseau
 * (les réseaux non déclarés), juste au-dessus du premier de ces liens.
 */
export function LienAide({
  section,
  children,
}: {
  section: SectionAPropos
  children: string
}) {
  const ouvrir = useAPropos((s) => s.ouvrir)
  return (
    <button
      type="button"
      className={`btn-link ${styles.lien}`}
      data-testid={`aide-${section}`}
      aria-haspopup="dialog"
      onClick={() => {
        ouvrir(section)
      }}
    >
      <span className={styles.signe} aria-hidden="true">
        ?
      </span>
      {children}
    </button>
  )
}
