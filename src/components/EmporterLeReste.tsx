import { useMemo } from 'react'
import { avertissementDeFermeture, compteDeFermes } from '../core/fermeture.ts'
import { attributionDe, gpxDuReste, gpxFilename } from '../core/gpxExport.ts'
import { fermesDansLeReste, portionsRestantes } from '../core/objectifs.ts'
import type { Itinerary, Sample } from '../core/types.ts'
import { downloadTextFile } from '../lib/download.ts'
import { displayName } from '../lib/format.ts'
import { useAppStore } from '../store/appStore.ts'

/**
 * « Emporter ce qu'il reste » (#801) : le GPX des portions non parcourues
 * d'un objectif, à charger dans une montre.
 *
 * Le fichier porte **tout** ce qui reste, pas les trois tronçons que la
 * liste des objectifs montre : la liste se lit, le fichier se suit. Il est
 * calculé au moment du geste et écrit sur l'appareil — rien ne sort.
 */
export function EmporterLeReste({
  itineraire,
  samples,
}: {
  itineraire: Itinerary
  samples: Sample[]
}) {
  const nom = displayName(itineraire)
  const id = itineraire.osmRelationId
  const zone = useAppStore((s) => s.itineraries)
  const etat = useMemo(() => fermesDansLeReste(itineraire, samples, zone), [itineraire, samples, zone])
  const fermes = etat.fermes.length
  const bouton = (
    <button
      type="button"
      className="btn-secondary"
      data-testid={`objectif-reste-gpx-${id}`}
      aria-describedby={fermes > 0 ? `reste-ferme-${id}` : undefined}
      onClick={() => {
        downloadTextFile(
          gpxFilename(`${nom} reste`),
          gpxDuReste({
            name: nom,
            portions: portionsRestantes(itineraire, samples),
            attribution: attributionDe(itineraire),
            createdAt: new Date().toISOString(),
            // Il part sur une montre : il porte l'avertissement avec lui (#1121).
            avertissement: avertissementDeFermeture(etat),
          }),
        )
      }}
    >
      Emporter ce qu’il reste (GPX)
    </button>
  )
  if (fermes === 0) return bouton
  return (
    <>
      <p id={`reste-ferme-${id}`} data-testid={`objectif-reste-ferme-${id}`}>
        <strong>
          Ce qu’il reste passe par {compteDeFermes(fermes)} dans OpenStreetMap.
        </strong> Le fichier le dit aussi.
      </p>
      {bouton}
    </>
  )
}
