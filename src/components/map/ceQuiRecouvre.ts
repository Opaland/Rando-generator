import type { EaseToOptions, LngLat, Map as MaplibreMap } from 'maplibre-gl'
import {
  margeBasseCadrable,
  margeBasseRecouverte,
  margeDroiteCadrable,
  margeHauteCadrable,
  margeHautePanneau,
} from '../../lib/mapPadding.ts'
import { REQUETE_COMPACTE } from '../../lib/ecran.ts'

/**
 * Le bord laissé autour de ce qu'on cadre. Nommé parce que les marges doivent
 * connaître celui que reçoit `fitBounds`, et le milieu de ce qu'on voit
 * aussi : écrits à part, ils finiraient par diverger (CLAUDE.md §4).
 */
export const BORD_DE_CADRAGE = 48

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

/**
 * La marge haute d'un cadrage, sous la légende quand elle barre la carte
 * (#1033). `bas` est ce qui est déjà couvert en bas.
 */
export function margeDuHaut(map: MaplibreMap, bas: number): number {
  const cadre = map.getContainer().getBoundingClientRect()
  const legende = map
    .getContainer()
    .querySelector('[data-testid="map-legend"]')
    ?.getBoundingClientRect()
  return margeHauteCadrable(cadre, BORD_DE_CADRAGE, margeHautePanneau(cadre, legende), bas)
}

/** Ce qui se pose à droite de la carte, au téléphone. */
const COMMANDES_DE_DROITE =
  '.maplibregl-ctrl-top-right, [data-testid="demarrer-rapide"], [data-testid="locate-toggle"]'

/**
 * La marge droite d'un cadrage, avant les commandes (#1077). Au téléphone
 * seulement : au bureau elles n'occupent qu'un coin d'une carte large, et
 * leur réserver toute la hauteur tasserait ce qu'on cadre.
 */
export function margeDeDroite(map: MaplibreMap): number {
  if (!window.matchMedia(REQUETE_COMPACTE).matches) return BORD_DE_CADRAGE
  const cadre = map.getContainer().getBoundingClientRect()
  const commandes = [...document.querySelectorAll(COMMANDES_DE_DROITE)]
  return margeDroiteCadrable(
    cadre,
    BORD_DE_CADRAGE,
    commandes.map((c) => c.getBoundingClientRect()),
  )
}

/**
 * De combien le milieu de ce qu'on voit est décalé de celui de la carte : vers
 * la droite, puis vers le bas. Le même milieu que celui des cadrages : sinon chaque « + »
 * éloignerait ce qu'on vient de cadrer.
 *
 * La même limite qu'eux, aussi : une fiche qui couvre la carte de haut en bas
 * ne laisse rien à viser au-dessus d'elle. Sur une tablette en gros texte,
 * « + » visait le bord haut de la carte (#1038).
 */
function decalageDuMilieu(map: MaplibreMap): [number, number] {
  const cadre = map.getContainer().getBoundingClientRect()
  const bas = margeBasseCadrable(cadre, BORD_DE_CADRAGE, recouvrementDuBas(map))
  return [
    (BORD_DE_CADRAGE - margeDeDroite(map)) / 2,
    (margeDuHaut(map, bas) - BORD_DE_CADRAGE - bas) / 2,
  ]
}

/** Le décalage qui pose un point au milieu de ce qu'on voit (`easeTo`). */
export function versLeMilieuVisible(map: MaplibreMap): [number, number] {
  return decalageDuMilieu(map)
}

/** Le lieu au milieu de ce qu'on voit de la carte, et non de la carte entière. */
function centreVisible(map: MaplibreMap): LngLat {
  const { clientWidth, clientHeight } = map.getContainer()
  const [x, y] = decalageDuMilieu(map)
  return map.unproject([clientWidth / 2 + x, clientHeight / 2 + y])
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
