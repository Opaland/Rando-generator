import type { ReactNode } from 'react'

/** Ce que le dessin dit, avant la couleur et avant la phrase (#1098). */
export type SigneDAvis = 'attention' | 'erreur' | 'fait' | 'info' | 'demonstration' | 'hors-ligne'

/*
  Tracés de la planche (`docs/design-26-12/maquette.html`), en `currentColor`
  comme ceux des onglets : le ton donne la couleur, la forme dit le reste —
  triangle, octogone, coche.
*/
const TRACES: Record<SigneDAvis, ReactNode> = {
  attention: (
    <>
      <path d="M12 3.5l9.5 17h-19z" />
      <path d="M12 10v5M12 17.6v.1" />
    </>
  ),
  erreur: (
    <>
      <path d="M8.2 3h7.6L21 8.2v7.6L15.8 21H8.2L3 15.8V8.2z" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </>
  ),
  fait: <path d="M4.5 12.5l5 5 10-11" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6M12 7.5v.1" />
    </>
  ),
  demonstration: <path d="M2.5 19.5l6.5-11 4 6 2.5-3.5 6 8.5z" />,
  'hors-ligne': (
    <>
      <path d="M7.5 18.5h9.8a4 4 0 0 0 1-7.9 6 6 0 0 0-9.6-3.3M6 9.6a4.6 4.6 0 0 0 1.5 8.9" />
      <path d="M3.5 3.5l17 17" />
    </>
  ),
}

export function IconeAvis({ signe }: { signe: SigneDAvis }) {
  return (
    <svg
      className="avis-signe"
      data-signe={signe}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {TRACES[signe]}
    </svg>
  )
}
