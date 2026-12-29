import type { ReactNode, Ref } from 'react'
import { IconeAvis, type SigneDAvis } from './IconeAvis.tsx'

/** Les tons du socle (`src/index.css`, `.avis-*`). `tests/unit/avis.test.ts` tient l'accord. */
export type TonDAvis = 'attention' | 'erreur' | 'neutre' | 'discret' | 'echec' | 'attente'

/** Le signe d'un ton. L'attente n'en a pas : elle tourne. */
const SIGNES: Record<Exclude<TonDAvis, 'attente'>, SigneDAvis> = {
  attention: 'attention',
  erreur: 'erreur',
  neutre: 'fait',
  discret: 'info',
  echec: 'erreur',
}

/**
 * Un avis : un filet, un signe, un premier mot en gras, puis la phrase
 * (#728, #1098).
 *
 * `mot` est obligatoire : sans lui, le ton reposait sur la couleur et sur la
 * phrase entière. L'attente est le même objet, avec un cercle qui tourne à la
 * place du signe.
 */
export function Avis({
  ton,
  mot,
  signe,
  className = '',
  boite,
  role,
  live,
  testId,
  geste,
  suite,
  children,
}: {
  ton: TonDAvis
  mot: ReactNode
  /** Un autre signe que celui du ton. */
  signe?: SigneDAvis
  className?: string | undefined
  boite?: Ref<HTMLDivElement>
  role?: 'alert' | 'status' | undefined
  live?: 'polite'
  testId?: string
  /** Au bout de la ligne : une croix, « Quitter ». */
  geste?: ReactNode
  /** Sous la ligne, sur toute la largeur : ce qui se lit après. */
  suite?: ReactNode
  children?: ReactNode
}) {
  return (
    <div
      ref={boite}
      className={`avis avis-${ton} ${className}`}
      role={role}
      aria-live={live}
      data-testid={testId}
    >
      {ton === 'attente' ? (
        <span className="avis-signe avis-tourne" aria-hidden="true" />
      ) : (
        <IconeAvis signe={signe ?? SIGNES[ton]} />
      )}
      <div className="avis-corps">
        <strong className="avis-mot">{mot}</strong>
        {children}
      </div>
      {geste}
      {suite && <div className="avis-suite">{suite}</div>}
    </div>
  )
}
