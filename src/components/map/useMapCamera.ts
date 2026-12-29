import { useEffect, type RefObject, useRef } from 'react'
import { LngLatBounds, type LngLatBoundsLike, type Map as MaplibreMap } from 'maplibre-gl'
import { itineraryCoords } from '../../core/mapdata.ts'
import { bearingDegrees } from '../../core/geo.ts'
import { boucleAMontrer } from '../../core/demonstration.ts'
import { empriseACadrer } from '../../core/emprisesDeZone.ts'
import { margeBasseCadrable, margeBassePanneau } from '../../lib/mapPadding.ts'
import { REQUETE_COMPACTE } from '../../lib/ecran.ts'
import {
  BORD_DE_CADRAGE,
  margeDeDroite,
  margeDuHaut,
  recouvrementDuBas,
  versLeMilieuVisible,
} from './ceQuiRecouvre.ts'
import { useAppStore } from '../../store/appStore.ts'
import type { LonLat } from '../../core/types.ts'

interface Bords {
  top: number
  left: number
  right: number
  bottom: number
}

/**
 * Les bords d'un cadrage qui laisse voir ce qu'il cadre : le bas réserve ce
 * que le panneau (la feuille, au téléphone), la fiche d'un itinéraire et le
 * crédit recouvrent de la carte, le haut ce que la légende recouvre (#1033),
 * la droite ce que les commandes recouvrent au téléphone (#1077).
 * Nommé parce que tous les `fitBounds` s'en servent (#743, §4) : écrit à part
 * avec un bord plat, l'un d'eux cachait le bas d'une trace sous la feuille.
 */
function bordsHorsDuPanneau(map: MaplibreMap, bas = recouvrementDuBas(map)): Bords {
  const cadre = map.getContainer().getBoundingClientRect()
  const b = BORD_DE_CADRAGE
  // Feuille pleine, la marge dépassait la carte et MapLibre refusait de
  // cadrer : la zone choisie n'était nulle part à l'écran (#704).
  const recouvre = margeBasseCadrable(cadre, b, bas)
  return { top: margeDuHaut(map, recouvre), left: b, right: margeDeDroite(map), bottom: b + recouvre }
}

/** Une seule reprise par carte : deux se disputeraient la caméra. */
const repriseEnCours = new WeakMap<MaplibreMap, () => void>()

/**
 * Cadre, puis reprend tant que la mise en page mesurée n'est pas celle qui
 * reste (26/12, `cadrage-demonstration.spec.ts`). Rend de quoi arrêter.
 *
 * « Voir un exemple », à 390 × 664 : la feuille vient de passer à
 * mi-hauteur, sa hauteur est encore en transition, et le crédit est déplié
 * au-dessus d'elle. Le cadrage réservait ses 393 px ; 35 ms plus tard
 * `useCreditReplie` le repliait, et la place réservée restait vide. Le choix
 * d'un itinéraire a le même défaut dans l'autre sens : la feuille se replie
 * pendant qu'on la mesure (27/12, `cadrage-selection.spec.ts`).
 *
 * Trois signaux, donc, et eux seuls : la classe du crédit, la fin de la
 * transition de la feuille, et la taille de la légende — le réseau du
 * Département lui ajoute une ligne quand il arrive, après le cadrage
 * (#1033). Aucun ne recadre pendant que la feuille bouge, son rectangle
 * n'étant alors celui d'aucun état.
 *
 * Ce que la reprise ne fait **pas** : suivre la personne. Elle s'arrête à son
 * premier geste, où qu'il tombe — la carte, la feuille, le clavier. Recadrer
 * quand elle replie la feuille est la question de #872, qui se décide et ne
 * se glisse pas ici.
 */
function cadrerJusquaCeQuePose(
  map: MaplibreMap,
  bounds: LngLatBoundsLike,
  options: { duration: number; maxZoom?: number },
): () => void {
  repriseEnCours.get(map)?.()
  let marges = ''
  const cadrer = () => {
    const padding = bordsHorsDuPanneau(map)
    const mesurees = `${String(padding.top)}/${String(padding.right)}/${String(padding.bottom)}`
    if (mesurees === marges) return
    marges = mesurees
    map.fitBounds(bounds, { ...options, padding })
  }
  cadrer()

  const panneau = document.querySelector('[data-testid="sidebar"]')
  const credit = map.getContainer().querySelector('.maplibregl-ctrl-attrib')
  const GESTES = ['pointerdown', 'wheel', 'keydown'] as const
  const reprendre = () => {
    if (panneau && panneau.getAnimations().length > 0) return
    cadrer()
  }
  // Les transitions des enfants de la feuille remontent jusqu'à elle :
  // seule la sienne dit que sa hauteur est posée.
  const feuillePosee = (evenement: Event) => {
    if (evenement.target === panneau) reprendre()
  }
  const observateur = new MutationObserver(reprendre)
  const taille = new ResizeObserver(reprendre)
  // La légende n'est là que si elle a quelque chose à nommer.
  const suivreLaLegende = () => {
    taille.disconnect()
    const legende = map.getContainer().querySelector('[data-testid="map-legend"]')
    if (legende) taille.observe(legende)
  }
  const presence = new MutationObserver(suivreLaLegende)
  const lacher = () => {
    observateur.disconnect()
    taille.disconnect()
    presence.disconnect()
    panneau?.removeEventListener('transitionend', feuillePosee)
    for (const geste of GESTES) document.removeEventListener(geste, lacher, true)
  }
  if (credit) {
    observateur.observe(credit, { attributes: true, attributeFilter: ['class'] })
  }
  suivreLaLegende()
  presence.observe(map.getContainer(), { childList: true })
  panneau?.addEventListener('transitionend', feuillePosee)
  for (const geste of GESTES) document.addEventListener(geste, lacher, true)
  repriseEnCours.set(map, lacher)
  return lacher
}

/**
 * Tout ce qui déplace la caméra : cadrage de la zone, zoom sur la sélection,
 * vue 3D, recentrages demandés depuis la fiche détail.
 *
 * Regroupé ici parce que ces effets se disputent la même ressource — la
 * position de la caméra — et qu'il vaut mieux les lire les uns à côté des
 * autres que dispersés dans un composant de 600 lignes (issue #9).
 */
export function useMapCamera(
  mapRef: RefObject<MaplibreMap | null>,
  ready: boolean,
): void {
  const itineraries = useAppStore((s) => s.itineraries)
  const customItineraries = useAppStore((s) => s.customItineraries)
  const selectedItineraryId = useAppStore((s) => s.selectedItineraryId)
  const detailItineraryId = useAppStore((s) => s.detailItineraryId)
  const view3D = useAppStore((s) => s.view3D)
  const focusTarget = useAppStore((s) => s.focusTarget)
  const focusBounds = useAppStore((s) => s.focusBounds)

  // La zone choisie, avant que son réseau n'arrive : Overpass peut mettre des
  // minutes, et le réseau du Département était déjà là, hors de l'écran (#774).
  const zoneDemandee = useAppStore((s) => s.zoneDemandee)
  const demandee = useRef<string | null>(null)
  useEffect(() => {
    const map = mapRef.current
    const avant = demandee.current
    demandee.current = zoneDemandee
    // Demande abandonnée ou en échec : retour à la zone affichée.
    const { zoneKey } = useAppStore.getState()
    const retour = avant !== null && avant !== zoneKey ? zoneKey : null
    const emprise = empriseACadrer(zoneDemandee ?? retour)
    if (!map || !ready || !emprise) return
    const [ouest, sud, est, nord] = emprise
    return cadrerJusquaCeQuePose(map, new LngLatBounds([ouest, sud], [est, nord]), {
      duration: 400,
    })
  }, [mapRef, ready, zoneDemandee])

  // Cadrage sur la zone chargée (ou sur les itinéraires persos sans zone).
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    // Au téléphone, l'exemple montre une boucle et non 55 miettes (#914).
    const { zoneKey, demonstration } = useAppStore.getState()
    const boucle =
      demonstration && window.matchMedia(REQUETE_COMPACTE).matches
        ? boucleAMontrer(itineraries)
        : null
    const source = boucle
      ? [boucle]
      : itineraries.length > 0
        ? itineraries
        : customItineraries
    // L'emprise de la zone, et non celle de ce qu'elle a rapporté : un GR de
    // grande traversée y arrive en entier et emportait le cadrage (#578).
    //
    // La clé et le drapeau se lisent sans s'abonner. Chaque chargement les pose dans le
    // même `set` que les itinéraires (`setItineraries`), donc l'effet repart
    // déjà avec eux ; ils ne changent seuls qu'à la sortie de démonstration,
    // et y recadrer arrachait la carte à ce qu'on regardait (revue du
    // sprint 1, `demonstration.spec.ts`).
    // Au téléphone, la zone se choisit dans la feuille, qui reste ouverte sur
    // le bas de la carte : sans marge, le sud de la zone tombait dessous
    // (démonstration du sprint 1, au nom de Paul). Même règle que la fiche.
    // Et le crédit, quand il est déplié au-dessus de la feuille : rien ne
    // se pose dessus, le sud de la zone non plus (#668).
    const emprise = empriseACadrer(zoneKey)
    let bounds: LngLatBounds | null = null
    // Une zone qui n'a rien rendu se cadre aussi : son emprise ne dépend pas
    // de ce qu'elle a rapporté, et sans elle la carte restait sur la vue
    // d'avant sous le nom de la nouvelle zone (#592).
    if (emprise) {
      const [ouest, sud, est, nord] = emprise
      bounds = new LngLatBounds([ouest, sud], [est, nord])
    } else {
      const recus = new LngLatBounds()
      for (const itin of source) {
        for (const way of itin.ways) {
          for (const [lon, lat] of way.coords) recus.extend([lon, lat])
        }
      }
      if (!recus.isEmpty()) bounds = recus
    }
    if (!bounds) return
    const aCadrer = bounds

    return cadrerJusquaCeQuePose(map, aCadrer, { duration: 400 })
  }, [mapRef, itineraries, customItineraries, ready])

  // Zoom sur l'itinéraire quand il est sélectionné (liste ou clic carte).
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || selectedItineraryId === null) return
    // « y aller » sélectionne et vise un point du même geste : cadrer tout
    // l'itinéraire reprendrait la main à la fin de la transition (#802).
    if (useAppStore.getState().focusTarget) return
    const itin =
      itineraries.find((i) => i.osmRelationId === selectedItineraryId) ??
      customItineraries.find((i) => i.osmRelationId === selectedItineraryId)
    if (!itin) return
    const bounds = new LngLatBounds()
    for (const [lon, lat] of itineraryCoords(itin)) bounds.extend([lon, lat])
    if (bounds.isEmpty()) return
    return cadrerJusquaCeQuePose(map, bounds, { duration: 500, maxZoom: 15 })
    // Ne dépend QUE de la sélection : re-zoomer sur les mêmes coordonnées à
    // chaque recalcul de matching serait agaçant (perte de la position pan/zoom
    // de l'utilisateur pendant qu'il regarde la carte).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef, selectedItineraryId, ready])

  /**
   * Fiche détail ouverte : recadre l'itinéraire au-dessus du panneau.
   *
   * Sur téléphone, la fiche occupe le bas de la carte. Sans marge, le tracé
   * dont on lit la fiche se retrouvait dessous — et le marqueur posé en
   * parcourant le profil altimétrique avec lui, ce qui vidait ce geste de son
   * sens (issue #80). La hauteur est mesurée sur le panneau réel plutôt que
   * devinée : elle dépend du contenu de la fiche.
   */
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || detailItineraryId === null) return
    const itin =
      itineraries.find((i) => i.osmRelationId === detailItineraryId) ??
      customItineraries.find((i) => i.osmRelationId === detailItineraryId)
    if (!itin) return
    const bounds = new LngLatBounds()
    for (const [lon, lat] of itineraryCoords(itin)) bounds.extend([lon, lat])
    if (bounds.isEmpty()) return
    const cadre = map.getContainer().getBoundingClientRect()
    const panneau = document
      .querySelector('[data-testid="itinerary-detail"]')
      ?.getBoundingClientRect()
    // Ce que la fiche recouvre réellement du bas de la carte : la règle vit
    // dans lib/mapPadding, où elle est vérifiée sur les deux dispositions —
    // et où une piste écartée est écrite, pour qu'on ne la reprenne pas.
    map.fitBounds(bounds, {
      padding: bordsHorsDuPanneau(map, margeBassePanneau(cadre, panneau)),
      duration: 500,
      maxZoom: 15,
    })
    // Volontairement limité à l'ouverture de la fiche : recadrer à chaque
    // recalcul de matching reprendrait la carte des mains de l'utilisateur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapRef, detailItineraryId, ready])

  // Vue 3D : incline la caméra sur l'itinéraire en fiche détail, dans le sens
  // du premier tronçon. Reste une perspective (pitch/bearing MapLibre), pas
  // un relief calculé à partir d'un modèle numérique de terrain.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    if (!view3D || detailItineraryId === null) {
      // Ne remettre à plat que ce qui ne l'est pas. L'effet repart dès que
      // `itineraries` change d'identité — l'altimétrie qui arrive après
      // l'ouverture de la fiche, par exemple — et un `easeTo` lancé sur une
      // carte déjà à plat coupait en plein vol le `fitBounds` de la fiche et
      // celui de la zone : mesuré, zoom final 10,0 au lieu de 14,2 (#572).
      if (map.getPitch() !== 0 || map.getBearing() !== 0) {
        map.easeTo({ pitch: 0, bearing: 0, duration: 600 })
      }
      return
    }
    const itin =
      itineraries.find((i) => i.osmRelationId === detailItineraryId) ??
      customItineraries.find((i) => i.osmRelationId === detailItineraryId)
    const coords = itin ? itineraryCoords(itin) : []
    if (coords.length < 2) return
    const bearing = bearingDegrees(coords[0] as LonLat, coords[1] as LonLat)
    const bounds = new LngLatBounds()
    for (const [lon, lat] of coords) bounds.extend([lon, lat])
    const center = bounds.isEmpty() ? map.getCenter() : bounds.getCenter()
    map.easeTo({ center, pitch: 60, bearing, duration: 900, offset: versLeMilieuVisible(map) })
  }, [mapRef, view3D, detailItineraryId, itineraries, customItineraries, ready])


  // Centre la carte sur un point d'intérêt cliqué dans la fiche détail
  // (consommé une seule fois : on efface la cible aussitôt après usage).
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !focusTarget) return
    map.easeTo({
      center: focusTarget,
      zoom: Math.max(map.getZoom(), 15),
      duration: 500,
      offset: versLeMilieuVisible(map),
    })
    useAppStore.getState().clearFocusTarget()
  }, [mapRef, focusTarget, ready])

  // Cadre une étape d'un long itinéraire : un point centré ne dirait pas
  // jusqu'où elle va.
  // Une trace qu'on importe ou qu'on ouvre aussi (#743) : au téléphone, la
  // feuille est ouverte à ce moment-là, d'où la même marge que la zone.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || !focusBounds) return
    // Pas rendu à React : effacer la cible relance l'effet, et arrêterait la
    // reprise aussitôt. Le geste suivant, ou le cadrage suivant, l'arrête.
    cadrerJusquaCeQuePose(map, focusBounds, { duration: 500, maxZoom: 14 })
    useAppStore.getState().clearFocusBounds()
  }, [mapRef, focusBounds, ready])

  useEffect(() => {
    const map = mapRef.current
    return () => {
      if (map) repriseEnCours.get(map)?.()
    }
  }, [mapRef, ready])

}
