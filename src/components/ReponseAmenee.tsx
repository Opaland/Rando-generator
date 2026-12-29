import type { ComponentProps } from 'react'
import { useDefilerVersAlerte } from '../lib/useDefilerVersAlerte.ts'
import { AvisDuMessage } from './AvisDuMessage.tsx'

/**
 * La réponse à une action, amenée à l'écran quand elle arrive ou change.
 *
 * Sous les boutons de « Sauvegarde », elle se peignait sous la barre
 * d'onglets du téléphone : on ne savait pas si la restauration avait eu lieu
 * (#1039).
 */
export function ReponseAmenee(props: Omit<ComponentProps<typeof AvisDuMessage>, 'boite'>) {
  const ref = useDefilerVersAlerte<HTMLDivElement>(true, props.message)
  return <AvisDuMessage {...props} boite={ref} />
}
