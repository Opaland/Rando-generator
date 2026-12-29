import type { ReactNode } from 'react'
import styles from './EtatVide.module.css'

/**
 * Rien à montrer encore : des courbes de niveau, une phrase, et au plus un
 * bouton (#1098).
 *
 * Pour une section ou une liste entière. Une ligne « aucun point d'intérêt à
 * proximité », au milieu d'une fiche qui a tout le reste à dire, reste une
 * phrase.
 */
export function EtatVide({
  mot,
  testId,
  children,
}: {
  mot: string
  testId: string
  children?: ReactNode
}) {
  return (
    <div className={styles.vide} data-testid={testId}>
      <svg
        className={styles.courbes}
        viewBox="0 0 400 120"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M330 62c4-14 26-18 34-6s-4 24-18 22-20-6-16-16z" />
        <path d="M314 64c4-26 44-34 60-14s-2 44-28 42-36-10-32-28z" />
        <path d="M296 66c4-40 66-52 90-24s4 66-38 64-56-16-52-40z" />
        <path d="M274 68C278 12 366-6 402 30s12 92-50 90-82-22-78-52z" />
        <path d="M248 70C250-4 380-34 424 14s22 122-66 122-112-28-110-66z" />
      </svg>
      <p className={styles.texte}>
        <strong>{mot}</strong>
      </p>
      {children}
    </div>
  )
}
