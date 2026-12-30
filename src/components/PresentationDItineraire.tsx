import { useMemo } from 'react'
import { sePresente, texteDItineraireAAfficher } from '../core/faitsDItineraire.ts'
import { estUneZonePredefinie } from '../core/faitsDeZone.ts'
import type { Itinerary } from '../core/types.ts'
import { useTextesDeNuit } from '../lib/useTextesDeNuit.ts'
import { useAppStore } from '../store/appStore.ts'
import { TexteDeLaNuit } from './TexteDeLaNuit.tsx'
import styles from './ItineraryDetail.module.css'

/** Un GR ou un GR de Pays, présenté en quelques phrases écrites la nuit (#795). */
export function PresentationDItineraire({ itin }: { itin: Itinerary }) {
  const zoneKey = useAppStore((s) => s.zoneKey)
  const zone = useAppStore((s) => s.itineraries)
  // Hors d'une zone prédéfinie, les voisins ne sont pas ceux de la nuit.
  const possible = estUneZonePredefinie(zoneKey) && sePresente(itin)
  const textes = useTextesDeNuit('itineraires', possible)
  const texte = useMemo(
    () => (possible ? texteDItineraireAAfficher(textes, itin, zone) : null),
    [possible, textes, itin, zone],
  )
  return <TexteDeLaNuit texte={texte} className={styles.hint} testid="texte-d-itineraire" />
}
