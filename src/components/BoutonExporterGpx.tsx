import { attributionDe, buildGpxDocument, gpxFilename } from '../core/gpxExport.ts'
import { itineraryCoords } from '../core/mapdata.ts'
import type { Itinerary } from '../core/types.ts'
import { downloadTextFile } from '../lib/download.ts'
import { displayName } from '../lib/format.ts'

/**
 * « Exporter en GPX » : le tracé d'un itinéraire, crédité à sa source.
 * Sorti d'`ItineraryDetail.tsx` le 27/12 (#911), qui touchait son plafond.
 */
export function BoutonExporterGpx({ itin }: { itin: Itinerary }) {
  return (
    <button
      type="button"
      className="btn-secondary"
      data-testid="itinerary-detail-export"
      onClick={() => {
        const label = displayName(itin)
        downloadTextFile(
          gpxFilename(label),
          buildGpxDocument({
            name: label,
            coords: itineraryCoords(itin),
            attribution: attributionDe(itin),
            createdAt: new Date().toISOString(),
          }),
        )
      }}
    >
      Exporter en GPX
    </button>
  )
}
