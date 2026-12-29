import { CLES_A_PROPOS, SECTIONS_A_PROPOS, type SectionAPropos } from '../core/sommaireAPropos.ts'
import styles from './About.module.css'

/** Le sommaire en tête d'« À propos » : treize écrans au téléphone (#768). */
export function SommaireAPropos({ onAller }: { onAller: (section: SectionAPropos) => void }) {
  return (
    <nav aria-label="Sommaire" data-testid="about-sommaire">
      <ul className={styles.sommaire}>
        {CLES_A_PROPOS.map((cle) => (
          <li key={cle}>
            <button
              type="button"
              className={`btn-link ${styles.entree}`}
              onClick={() => {
                onAller(cle)
              }}
            >
              {SECTIONS_A_PROPOS[cle]}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
