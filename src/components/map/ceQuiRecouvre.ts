import type { EaseToOptions, LngLat, Map as MaplibreMap } from 'maplibre-gl'
import { margeBasseRecouverte, margeHautePanneau } from '../../lib/mapPadding.ts'

/**
 * Ce que le panneau (la feuille, au téléphone), la fiche d'un itinéraire et
 * le crédit recouvrent du bas de la carte, en pixels, mesuré à l'instant.
 *
 * La fiche n'est pas dans le panneau : au téléphone, c'est elle qui recouvre
 * le bas quand on touche une étape (revue du 21/12).
 */
export function recouvrementDuBas(map: MaplibreMap): number {
  const cadre = map.getContainer().getBoundingClientRect()
  return margeBasseRecouverte(cadre, [
    document.querySelector('[data-testid="sidebar"]')?.getBoundingClientRect(),
    document.querySelector('[data-testid="itinerary-detail"]')?.getBoundingClientRect(),
    map.getContainer().querySelector('.maplibregl-ctrl-attrib')?.getBoundingClientRect(),
  ])
}

/** Ce que la légende couvre du haut de la carte, mesuré à l'instant (#1033). */
export function recouvrementDuHaut(map: MaplibreMap): number {
  return margeHautePanneau(
    map.getContainer().getBoundingClientRect(),
    document.querySelector('[data-testid="map-legend"]')?.getBoundingClientRect(),
  )
}

/**
 * Le décalage qui pose un point au milieu de ce qu'on voit, pour les
 * recentrages (`easeTo`) — le même milieu que celui de « + » et « − », sans
 * quoi zoomer éloigne ce qu'on vient de centrer.
 */
export function versLeMilieuVisible(map: MaplibreMap): [number, number] {
  return [0, -recouvrementDuBas(map) / 2]
}

/** Le lieu au milieu de ce qu'on voit de la carte, et non de la carte entière. */
function centreVisible(map: MaplibreMap): LngLat {
  const { clientWidth, clientHeight } = map.getContainer()
  return map.unproject([clientWidth / 2, (clientHeight - recouvrementDuBas(map)) / 2])
}

/**
 * « + » et « − » zooment autour de ce qu'on voit (#815).
 *
 * MapLibre zoome autour du centre de toute la carte. Au téléphone, il est
 * sous la feuille : trois touches sur « + » après avoir choisi la
 * Haute-Garonne menaient en Espagne, l'écran vide.
 *
 * Les deux méthodes que le bouton appelle sont remplacées sur cette carte.
 * Écarté : une marge de caméra permanente (`setPadding`), que tous les
 * cadrages additionneraient à la leur.
 */
export function zoomerSurCeQuOnVoit(map: MaplibreMap): void {
  for (const geste of ['zoomIn', 'zoomOut'] as const) {
    const origine = map[geste].bind(map)
    map[geste] = (options, donnees) => {
      // `around` va jusqu'à `easeTo`, qui le lit ; le type de `zoomIn` l'oublie.
      const autour: EaseToOptions = { ...options, around: centreVisible(map) }
      return origine(autour, donnees)
    }
  }
}
