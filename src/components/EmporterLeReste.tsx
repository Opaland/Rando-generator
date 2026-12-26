import { attributionDe, gpxDuReste, gpxFilename } from '../core/gpxExport.ts'
import { portionsRestantes } from '../core/objectifs.ts'
import type { Itinerary, Sample } from '../core/types.ts'
import { downloadTextFile } from '../lib/download.ts'
import { displayName } from '../lib/format.ts'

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
  return (
    <button
      type="button"
      className="btn-secondary"
      data-testid={`objectif-reste-gpx-${itineraire.osmRelationId}`}
      onClick={() => {
        downloadTextFile(
          gpxFilename(`${nom} reste`),
          gpxDuReste({
            name: nom,
            portions: portionsRestantes(itineraire, samples),
            attribution: attributionDe(itineraire),
            createdAt: new Date().toISOString(),
          }),
        )
      }}
    >
      Emporter ce qu’il reste (GPX)
    </button>
  )
}
