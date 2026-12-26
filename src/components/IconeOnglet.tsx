import type { ReactNode } from 'react'
import type { Onglet } from '../core/maquetteOnglets.ts'

/**
 * Les quatre icônes de la barre d'onglets, tracées à l'encre.
 *
 * C'étaient des émojis : dessinés par la police du système, donc différents
 * sur chaque appareil, et sourds au thème comme à l'état de l'onglet. Un
 * tracé en `currentColor` prend la couleur du libellé qu'il accompagne —
 * encre douce au repos, encre pleine sur l'onglet actif.
 *
 * Le dessin de « Progression » est celui que la carte et sa légende
 * emploient déjà : trait épais pour le parcouru, trait fin pour le reste.
 *
 * La taille est posée par `BarreOnglets.module.css`, en `rem` : l'icône
 * grandit avec la taille de texte du système, comme le faisait l'émoji. Le
 * choix des dessins est un jugement (§2), pas une mesure ; ce qui se mesure
 * est dans `tests/e2e/icones-onglets.spec.ts`.
 */
const TRACES: Record<Onglet, ReactNode> = {
  carte: (
    <>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  sorties: (
    <>
      <path d="M4 19c3-9 5 2 8-6s5-1 8-8" />
      <circle cx="4" cy="19" r="1.5" />
      <circle cx="20" cy="5" r="1.5" />
    </>
  ),
  progression: (
    <>
      <path d="M3 12h10" strokeWidth="5" />
      <path d="M13 12h8" strokeWidth="1.5" />
    </>
  ),
  reglages: (
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  ),
}

export function IconeOnglet({ onglet }: { onglet: Onglet }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
    >
      {TRACES[onglet]}
    </svg>
  )
}
