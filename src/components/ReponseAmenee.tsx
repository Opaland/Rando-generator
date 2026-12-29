import type { ReactNode } from 'react'
import { useDefilerVersAlerte } from '../lib/useDefilerVersAlerte.ts'

/**
 * La réponse à une action, amenée à l'écran quand elle arrive ou change.
 *
 * Sous les boutons de « Sauvegarde », elle se peignait sous la barre
 * d'onglets du téléphone : on ne savait pas si la restauration avait eu lieu
 * (#1039).
 */
export function ReponseAmenee({
  texte,
  className,
  role,
  testId,
  children,
}: {
  texte: string
  className: string | undefined
  role: 'status' | 'alert'
  testId: string
  children?: ReactNode
}) {
  const ref = useDefilerVersAlerte<HTMLParagraphElement>(true, texte)

  return (
    <p ref={ref} className={className} role={role} data-testid={testId}>
      {texte}
      {children}
    </p>
  )
}
