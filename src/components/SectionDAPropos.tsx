import type { ReactNode } from 'react'
import { SECTIONS_A_PROPOS, type SectionAPropos } from '../core/sommaireAPropos.ts'

/**
 * Une section d'« À propos » : son titre vient de la table du sommaire, et
 * prend le focus quand on y arrive (#768).
 */
export function SectionDAPropos({
  cle,
  className,
  testId,
  children,
}: {
  cle: SectionAPropos
  className?: string | undefined
  testId?: string
  children: ReactNode
}) {
  return (
    <section className={className} data-testid={testId}>
      <h3 className="titre-2" tabIndex={-1} data-a-propos={cle}>
        {SECTIONS_A_PROPOS[cle]}
      </h3>
      {children}
    </section>
  )
}
