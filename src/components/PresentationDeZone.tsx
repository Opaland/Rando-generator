import { useMemo } from 'react'
import { estUneZonePredefinie, texteDeZoneAAfficher } from '../core/faitsDeZone.ts'
import { useTextesDeNuit } from '../lib/useTextesDeNuit.ts'
import { useAppStore } from '../store/appStore.ts'
import { TexteDeLaNuit } from './TexteDeLaNuit.tsx'
import styles from './ZonePicker.module.css'

/** La zone ouverte, présentée en quelques phrases écrites la nuit (#797). */
export function PresentationDeZone() {
  const zoneKey = useAppStore((s) => s.zoneKey)
  const itineraires = useAppStore((s) => s.itineraries)
  const predefinie = estUneZonePredefinie(zoneKey)
  const textes = useTextesDeNuit('zones', predefinie)
  const texte = useMemo(
    () => (predefinie ? texteDeZoneAAfficher(textes, zoneKey, itineraires) : null),
    [predefinie, textes, zoneKey, itineraires],
  )
  return <TexteDeLaNuit texte={texte} className={styles.presentation} testid="texte-de-zone" />
}
