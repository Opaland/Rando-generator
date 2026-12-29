import type { ComponentProps } from 'react'
import { teteDeMessage } from '../core/teteDeMessage.ts'
import { Avis } from './Avis.tsx'

/** Un avis dont le texte vient du magasin : son premier membre fait le mot en gras. */
export function AvisDuMessage({
  message,
  defaut,
  children,
  ...avis
}: Omit<ComponentProps<typeof Avis>, 'mot'> & {
  message: string
  /** Le mot quand le message commence par une phrase trop longue. */
  defaut: string
}) {
  const { tete, reste } = teteDeMessage(message, defaut)
  return (
    <Avis {...avis} mot={tete}>
      {reste}
      {children}
    </Avis>
  )
}
