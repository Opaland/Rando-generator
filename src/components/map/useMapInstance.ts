import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  Map as MaplibreMap,
  NavigationControl,
  type ErrorEvent as MapErrorEvent,
} from 'maplibre-gl'
import { creerCompteurDeRepli } from '../../lib/compteurDeRepli.ts'
import { zoomerSurCeQuOnVoit } from './ceQuiRecouvre.ts'
import {
  ATTRIBUTION,
  ATTRIBUTION_OSM,
  IGN_TILES,
  OSM_TILES,
  baseStyle,
} from './style.ts'

/**
 * Les noms des commandes de MapLibre, en français (#749) : sans `locale`, la
 * carte et ses boutons étaient annoncés « Map », « Zoom in » sur une page
 * `lang=fr`. Seules les commandes que l'application pose sont listées.
 */
const LIBELLES_DE_CARTE = {
  'Map.Title': 'Carte',
  'NavigationControl.ZoomIn': 'Zoomer',
  'NavigationControl.ZoomOut': 'Dézoomer',
  'NavigationControl.ResetBearing': 'Glisser pour tourner la carte, cliquer pour remettre le nord en haut',
  'AttributionControl.ToggleAttribution': 'Afficher ou masquer le crédit',
  'Popup.Close': 'Fermer la bulle',
}

/** Nombre d'erreurs de tuiles avant de basculer sur le fond OpenStreetMap. */
const ERREURS_AVANT_REPLI = 3

interface MapInstance {
  mapRef: RefObject<MaplibreMap | null>
  /** Vrai une fois le premier style chargé : les couches existent. */
  ready: boolean
  /**
   * Incrémenté à chaque `style.load` (repli OSM). Les sources recréées par
   * `setStyle` repartent vides : les effets de données doivent se rejouer.
   */
  styleEpoch: number
  /** WebGL indisponible : l'application reste utilisable, sans carte. */
  mapError: boolean
}

/**
 * Crée la carte, une seule fois, et gère le repli du fond de plan.
 *
 * Sorti de MapView (issue #9), où la création, le repli de tuiles, les
 * interactions et la sélection tenaient dans un même effet de cent vingt
 * lignes — impossible à lire d'un trait, et impossible à modifier sans
 * relire le tout.
 */
export function useMapInstance(
  containerRef: RefObject<HTMLDivElement | null>,
): MapInstance {
  const mapRef = useRef<MaplibreMap | null>(null)
  const [ready, setReady] = useState(false)
  const [styleEpoch, setStyleEpoch] = useState(0)
  const [mapError, setMapError] = useState(false)
  // Trois échecs **consécutifs** de tuiles IGN avant le repli (#569).
  const compteurDeRepli = useRef(creerCompteurDeRepli(ERREURS_AVANT_REPLI))

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    let map: MaplibreMap
    try {
      map = new MaplibreMap({
        container: containerRef.current,
        style: baseStyle(IGN_TILES, ATTRIBUTION),
        center: [4.55, 45.5],
        zoom: 9,
        locale: LIBELLES_DE_CARTE,
        // Attribution : dépliée sur grand écran, repliée derrière un « ⓘ »
        // en dessous de 640 px. Dépliée, elle occupait trois lignes et 60 px
        // en bas de carte sur téléphone, par-dessus la légende et l'état
        // d'accueil (docs/AUDIT_MOBILE.md, constat M7). Elle reste
        // accessible : c'est une obligation ODbL et Licence Ouverte, pas un
        // ornement. « Repliée » se lit au sens de MapLibre : dépliée à
        // l'affichage, repliée au premier glisser de la carte.
      })
    } catch {
      // WebGL indisponible : l'application reste utilisable sans carte.
      //
      // MapLibre pose son `<canvas>` dans le conteneur avant de tenter d'en
      // tirer un contexte WebGL, et ne le retire pas quand cette tentative
      // échoue : le conteneur garde donc un canevas vide, sans dimensions
      // déclarées mais occupant toute sa boîte, peint **par-dessus** le
      // message qu'on s'apprête à rendre à sa place — mesuré le 07/09 en
      // vérifiant que la sonde de #499 découvrait vraiment ce cas plutôt que
      // de le supposer résolu (CLAUDE.md §1). On reprend donc la main sur ce
      // conteneur : plus rien n'y sera géré par MapLibre, qui n'a jamais
      // terminé sa construction.
      containerRef.current.replaceChildren()
      // (asynchrone pour ne pas déclencher un re-rendu en cascade dans l'effet)
      queueMicrotask(() => {
        setMapError(true)
      })
      return
    }
    map.addControl(new NavigationControl(), 'top-right')
    zoomerSurCeQuOnVoit(map)
    mapRef.current = map
    // Exposé en lecture pour les tests e2e (état du fond de carte et des sources).
    ;(window as { __sentiersMap?: MaplibreMap }).__sentiersMap = map

    /*
      Prête au premier style chargé, comme le dit `ready` — et non au seul
      `load`, qui attend aussi les tuiles (#545). Mesuré le 18/10 : quand le
      fond IGN échoue et que le repli `setStyle` part pendant le premier
      chargement, MapLibre n'émet parfois jamais `load` (3 lancements sur
      20). `ready` restait faux pour la session, et aucun effet de données
      ne remettait rien à la carte : une carte vide pour qui ouvre
      l'application quand l'IGN répond mal. `load` reste écouté : il ne
      coûte rien, et couvre un style chargé avant que l'écouteur existe.
    */
    map.on('load', () => {
      setReady(true)
    })
    map.on('style.load', () => {
      setReady(true)
      setStyleEpoch((epoch) => epoch + 1)
    })

    // Repli automatique sur les tuiles OSM si le flux IGN échoue — trois
    // fois de suite : une tuile IGN reçue remet le compte à zéro (#569).
    map.on('sourcedata', (event) => {
      const { sourceId, tile } = event as { sourceId?: string; tile?: unknown }
      if (sourceId === 'basemap' && tile !== undefined) {
        compteurDeRepli.current.succes()
      }
    })
    map.on('error', (event: MapErrorEvent) => {
      const sourceId = (event as { sourceId?: string }).sourceId
      if (sourceId !== 'basemap') return
      if (compteurDeRepli.current.echec()) {
        map.setStyle(baseStyle(OSM_TILES, ATTRIBUTION_OSM))
      }
    })

    return () => {
      delete (window as { __sentiersMap?: MaplibreMap }).__sentiersMap
      map.remove()
      mapRef.current = null
    }
  }, [containerRef])

  return { mapRef, ready, styleEpoch, mapError }
}
