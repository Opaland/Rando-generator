import { annonceDeZone } from '../core/annonceDeZone.ts'
import { useAppStore } from '../store/appStore.ts'

/** La région d'annonce de la zone, hors de la feuille (voir `annonceDeZone`). */
export function AnnonceDeZone({ choixHorsDAtteinte }: { choixHorsDAtteinte: boolean }) {
  const texte = useAppStore((s) =>
    annonceDeZone({
      chargement: s.zoneLoading,
      choixHorsDAtteinte,
      erreur: s.zoneError,
      zone:
        s.zoneKey === null
          ? null
          : { nom: s.zoneLabel ?? '', itineraires: s.itineraries.length },
    }),
  )
  return (
    <p className="sr-only" role="status" data-testid="zone-annonce">
      {texte}
    </p>
  )
}
