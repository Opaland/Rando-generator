import { useRef } from 'react'
import { NOUVEAUTES, VERSION } from '../core/version.ts'
import styles from './Version.module.css'

const VERSIONS = 'https://github.com/opaland/rando-generator/releases'

/** Le numéro de version ; un clic dit ce qu'il apporte. */
export function Version() {
  const dialog = useRef<HTMLDialogElement | null>(null)
  const fermer = () => dialog.current?.close()

  return (
    <>
      <button
        type="button"
        className={`btn-sur-sombre ${styles.numero}`}
        aria-label={`Version ${VERSION} : voir les nouveautés`}
        data-testid="version-open"
        onClick={() => dialog.current?.showModal()}
      >
        v{VERSION}
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="version-titre"
        data-testid="version-dialog"
        onClick={(event) => {
          // Clic sur le fond : fermer.
          if (event.target === dialog.current) fermer()
        }}
      >
        <div className={styles.contenu}>
          <header className={styles.titre}>
            <h2 className="titre-1" id="version-titre">
              Nouveautés {VERSION}
            </h2>
            <button type="button" className="btn-icon-close" aria-label="Fermer" onClick={fermer}>
              ×
            </button>
          </header>
          <ul>
            {NOUVEAUTES.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <a href={VERSIONS} target="_blank" rel="noreferrer">
            Toutes les versions
          </a>
        </div>
      </dialog>
    </>
  )
}
