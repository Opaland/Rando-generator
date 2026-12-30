import { useEffect, useMemo, type RefObject } from 'react'
import type { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl'
import {
  buildDeclaresGeoJSON,
  buildTracksGeoJSON,
  cheminsDeCarte,
  tracesDeBase,
  tronconsParcourus,
} from '../../core/mapdata.ts'
import { traceProvisoire } from '../../core/sortieEnCours.ts'
import { positionAncienne } from '../../core/geolocation.ts'
import { useAppStore } from '../../store/appStore.ts'
import { useReseauxVisibles } from '../../store/reseauxVisibles.ts'
import { itinerairesVisibles } from '../../core/lisibilite.ts'
import { poisToGeoJSON, revetementToGeoJSON } from './style.ts'
import {
  chargerReseauDeFond,
  useReseauDeFond,
} from '../../store/reseauDeFond.ts'
import { useFondParcouru } from '../../store/comptageDuFond.ts'
import { poserUneSourceCreditee } from './sourceCreditee.ts'
import { creditDesTracesPeints } from '../../lib/attribution.ts'

/**
 * Pousse les données de l'application dans les sources GeoJSON de la carte.
 *
 * Toutes ces mises à jour partagent la même précaution : après un setStyle
 * (repli sur le fond OSM), les sources sont recréées vides — d'où le
 * `styleEpoch` en dépendance et le report sur « idle » quand le style n'est
 * pas encore chargé.
 */
/**
 * Applique une mise à jour dès que les sources qu'elle écrit existent, et
 * rend de quoi annuler l'attente.
 *
 * `setData` est sans effet sur une source absente — et l'appel passe par un
 * `?.`, donc en silence. Il faut donc bien attendre quelque chose. Mais
 * attendre *quoi* a coûté deux corrections.
 *
 * Un `apply` laissé en attente ferme sur les données de *son* rendu : si
 * l'effet rejoue avant que l'attente se lève, le vieil `apply` reprend la
 * main et écrase le nouveau. C'est ainsi que le repère du profil
 * altimétrique disparaissait (#186), d'où le nettoyage rendu par cette
 * fonction — que l'appelant doit rendre à React.
 *
 * L'attente elle-même portait sur `isStyleLoaded()`, puis sur « idle ».
 * Or les deux exigent, dans MapLibre, que **toutes** les sources de la
 * carte soient chargées — le fond raster compris, qui n'a rien à voir avec
 * les sources GeoJSON écrites ici. Quand le fond boucle en erreur (les e2e
 * avortent toutes les requêtes de tuiles ; un utilisateur hors ligne est
 * dans le même cas), « idle » peut ne jamais venir : la mise à jour restait
 * en attente pour toujours, et le repère n'arrivait jamais. Mesuré : aucun
 * « idle » en cinq secondes sur les runs en échec, plusieurs dizaines sur
 * ceux qui passaient.
 *
 * La condition porte donc sur ce qu'on veut réellement savoir — la source
 * visée existe-t-elle — et le réveil sur « styledata », qui se déclenche à
 * chaque changement du style sans dépendre du chargement des tuiles.
 */
export function appliquerQuandPret(
  map: MaplibreMap,
  sources: readonly string[],
  apply: () => void,
): (() => void) | undefined {
  const pretes = () => sources.every((id) => map.getSource(id) !== undefined)
  if (pretes()) {
    apply()
    return undefined
  }
  const reessayer = () => {
    // « styledata » se déclenche plusieurs fois pendant la mise en place du
    // style : on ne se désabonne que lorsqu'on a vraiment appliqué.
    if (!pretes()) return
    map.off('styledata', reessayer)
    apply()
  }
  map.on('styledata', reessayer)
  return () => {
    map.off('styledata', reessayer)
  }
}

/**
 * Les sources écrites par chaque effet. Nommées plutôt que recopiées : une
 * liste en désaccord avec les `setData` qui suivent produirait soit une
 * attente inutile, soit une écriture silencieusement perdue.
 */
const SOURCES_TRACES = ['trails'] as const
const SOURCES_FAITS = ['trails-done'] as const
const SOURCES_DECLARES = ['trails-declares'] as const
const SOURCES_TERRAIN = ['trails-revetement'] as const
const SOURCES_SORTIES = ['tracks'] as const
const SOURCES_POIS = ['pois'] as const
const SOURCES_DESSIN = ['draw', 'draw-points'] as const
const SOURCES_POSITION = ['user-position'] as const
const SOURCES_REPERE = ['elevation-hover'] as const
const SOURCES_FOND = ['pdipr', 'pdipr-parcouru'] as const

/** Ce qui a été remis à la carte, pour les tests e2e : aucun ne lit le pixel. */
interface TemoinDeCarte {
  base: number
  done: number
  /**
   * La source `tracks` porte les traces importées **et** la sortie en cours :
   * c'est le seul moyen, sans WebGL, de vérifier qu'on la dessine pendant
   * qu'on la marche.
   */
  traces: number
  /** Le déclaratif ne se lit pas au pixel non plus (#158). */
  declares: number
  /** La génération de style des derniers tracés (repli du fond de carte). */
  styleEpoch: number
}

function temoigner(vu: Partial<TemoinDeCarte>): void {
  const fenetre = window as { __sentiersTrailStats?: Partial<TemoinDeCarte> }
  fenetre.__sentiersTrailStats = { ...fenetre.__sentiersTrailStats, ...vu }
}

export function useMapSources(
  mapRef: RefObject<MaplibreMap | null>,
  ready: boolean,
  styleEpoch: number,
): void {
  const itineraries = useAppStore((s) => s.itineraries)
  const customItineraries = useAppStore((s) => s.customItineraries)
  const matching = useAppStore((s) => s.matching)
  const customMatching = useAppStore((s) => s.customMatching)
  const tracks = useAppStore((s) => s.tracks)
  const enregistrement = useAppStore((s) => s.enregistrement)
  const pois = useAppStore((s) => s.pois)
  const userPosition = useAppStore((s) => s.userPosition)
  const ancienne = useAppStore(positionAncienne)
  const elevationHover = useAppStore((s) => s.elevationHover)
  const drawPath = useAppStore((s) => s.drawPath)
  const parcoursDeclares = useAppStore((s) => s.parcoursDeclares)
  const drawWaypoints = useAppStore((s) => s.drawWaypoints)
  const detailItineraryId = useAppStore((s) => s.detailItineraryId)
  const zoneKey = useAppStore((s) => s.zoneKey)
  const reseauDeFond = useReseauDeFond((s) => s.reseau)
  const creditDuFond = useReseauDeFond((s) => s.attribution)
  const fondParcouru = useFondParcouru((s) => s.parcouru)
  /*
    Les réseaux repliés ne sont pas dessinés (#322).

    Le filtre s'applique aux **itinéraires**, avant la fusion des chemins, et
    c'est ce qui rend juste le cas partagé : un chemin porté à la fois par un
    GR et un PR reste peint, aux couleurs du PR, parce que le PR est encore
    là pour le réclamer. Filtrer après la fusion l'aurait fait disparaître
    avec le GR.

    Les itinéraires persos ne passent pas par là : ils ont leur propre
    section et leur propre réseau, que le panneau ne propose pas de filtrer.
  */
  const reseauxVisibles = useReseauxVisibles((s) => s.reseauxVisibles)

  /*
    Une source, un effet (#1125). Réunies, elles repartaient toutes dès que
    l'une changeait, et les tracés de la zone avec elles : sur la Savoie,
    25 000 lignes recopiées sur le fil principal à la fin du calcul, à
    l'ouverture d'une fiche, à chaque point GPS d'une sortie enregistrée.
  */
  const montres = useMemo(
    () => itinerairesVisibles(itineraries, new Set(reseauxVisibles)),
    [itineraries, reseauxVisibles],
  )
  const chemins = useMemo(() => cheminsDeCarte(montres), [montres])
  const cheminsPerso = useMemo(
    () => cheminsDeCarte(customItineraries),
    [customItineraries],
  )

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      // Les itinéraires persos partagent les mêmes couches que la zone.
      const base = tracesDeBase(chemins)
      base.features.push(...tracesDeBase(cheminsPerso).features)
      // Le crédit suit ce qui est peint (#676) : une boucle de la Métropole
      // repliée par son filtre ne crédite plus la Métropole.
      poserUneSourceCreditee(
        map,
        'trails',
        base,
        creditDesTracesPeints([...montres, ...customItineraries]),
      )
      temoigner({ base: base.features.length, styleEpoch })
    }
    // Après un setStyle (repli OSM), les sources se rechargent : on ré-applique.
    return appliquerQuandPret(map, SOURCES_TRACES, apply)
  }, [mapRef, chemins, cheminsPerso, montres, customItineraries, ready, styleEpoch])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      const done = tronconsParcourus(chemins, matching?.samples ?? [])
      // Les persos ont leur propre matching.
      done.features.push(
        ...tronconsParcourus(cheminsPerso, customMatching?.samples ?? []).features,
      )
      void map.getSource<GeoJSONSource>('trails-done')?.setData(done)
      temoigner({ done: done.features.length })
    }
    return appliquerQuandPret(map, SOURCES_FAITS, apply)
  }, [mapRef, chemins, cheminsPerso, matching, customMatching, ready, styleEpoch])

  // Le déclaratif (issue #158) : sa propre source, et rien de commun avec
  // les échantillons du matching.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      const declares = buildDeclaresGeoJSON(
        [...montres, ...customItineraries],
        parcoursDeclares,
      )
      void map.getSource<GeoJSONSource>('trails-declares')?.setData(declares)
      temoigner({ declares: declares.features.length })
    }
    return appliquerQuandPret(map, SOURCES_DECLARES, apply)
  }, [mapRef, montres, customItineraries, parcoursDeclares, ready, styleEpoch])

  /*
    Le terrain, seulement pour l'itinéraire qu'on regarde.

    Peindre le revêtement de tous les itinéraires de la zone couvrirait
    la carte de bandes parallèles et rendrait le balisage illisible — on
    aurait échangé une information contre du bruit. La bande accompagne
    donc la fiche ouverte, comme le profil altimétrique qu'elle prolonge.

    Sans fiche ouverte, la source est vidée plutôt que laissée en place :
    une couche qui garde ses données après la fermeture peint le terrain
    d'un itinéraire qu'on ne regarde plus.
  */
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      const regarde = [...itineraries, ...customItineraries].filter(
        (i) => i.osmRelationId === detailItineraryId,
      )
      void map
        .getSource<GeoJSONSource>('trails-revetement')
        ?.setData(revetementToGeoJSON(regarde))
    }
    return appliquerQuandPret(map, SOURCES_TERRAIN, apply)
  }, [mapRef, itineraries, customItineraries, detailItineraryId, ready, styleEpoch])

  // La sortie en cours passe par la même source que les traces importées :
  // une seule source, deux couches. Sans elle, on marche deux heures en
  // regardant une carte vide.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      const provisoire = traceProvisoire(enregistrement)
      const tracesDessinees = buildTracksGeoJSON(
        provisoire ? [...tracks, provisoire] : tracks,
      )
      void map.getSource<GeoJSONSource>('tracks')?.setData(tracesDessinees)
      temoigner({ traces: tracesDessinees.features.length })
    }
    return appliquerQuandPret(map, SOURCES_SORTIES, apply)
  }, [mapRef, tracks, enregistrement, ready, styleEpoch])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      void map.getSource<GeoJSONSource>('pois')?.setData(poisToGeoJSON(pois))
    }
    return appliquerQuandPret(map, SOURCES_POIS, apply)
  }, [mapRef, pois, ready, styleEpoch])

  // Tracé en cours : ligne calculée + étapes posées.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      void map.getSource<GeoJSONSource>('draw')?.setData({
        type: 'FeatureCollection',
        features:
          drawPath.length >= 2
            ? [
                {
                  type: 'Feature',
                  geometry: { type: 'LineString', coordinates: drawPath },
                  properties: {},
                },
              ]
            : [],
      })
      void map.getSource<GeoJSONSource>('draw-points')?.setData({
        type: 'FeatureCollection',
        features: drawWaypoints.map((coord) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: coord },
          properties: {},
        })),
      })
    }
    return appliquerQuandPret(map, SOURCES_DESSIN, apply)
  }, [mapRef, drawPath, drawWaypoints, ready, styleEpoch])

  // Position de l'utilisateur.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      void map.getSource<GeoJSONSource>('user-position')?.setData({
        type: 'FeatureCollection',
        features: userPosition
          ? [
              {
                type: 'Feature',
                geometry: {
                  type: 'Point',
                  coordinates: [userPosition.lon, userPosition.lat],
                },
                properties: { ancienne },
              },
            ]
          : [],
      })
    }
    return appliquerQuandPret(map, SOURCES_POSITION, apply)
  }, [mapRef, userPosition, ancienne, ready, styleEpoch])

  // Point survolé sur le profil altimétrique.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      void map.getSource<GeoJSONSource>('elevation-hover')?.setData({
        type: 'FeatureCollection',
        features: elevationHover
          ? [
              {
                type: 'Feature',
                geometry: { type: 'Point', coordinates: elevationHover.point },
                properties: {},
              },
            ]
          : [],
      })
    }
    return appliquerQuandPret(map, SOURCES_REPERE, apply)
  }, [mapRef, elevationHover, ready, styleEpoch])

  // Le réseau balisé du Département (PDIPR, #87) : demandé à chaque
  // changement de zone, vide hors des zones qu'un PDIPR couvre.
  useEffect(() => {
    void chargerReseauDeFond(zoneKey)
  }, [zoneKey])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      poserUneSourceCreditee(map, 'pdipr', reseauDeFond, creditDuFond)
      // Témoin pour les e2e, comme `__sentiersTrailStats` : un fond ne se
      // lit pas au pixel sans WebGL.
      ;(window as { __sentiersReseauDeFond?: number }).__sentiersReseauDeFond =
        reseauDeFond.features.length
    }
    return appliquerQuandPret(map, SOURCES_FOND, apply)
  }, [mapRef, reseauDeFond, creditDuFond, ready, styleEpoch])

  // Ce que les traces ont parcouru de ce réseau (#909).
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    const apply = () => {
      void map.getSource<GeoJSONSource>('pdipr-parcouru')?.setData(fondParcouru)
      // Témoin pour les e2e, comme `__sentiersReseauDeFond`.
      ;(window as { __sentiersFondParcouru?: number }).__sentiersFondParcouru =
        fondParcouru.features.length
    }
    return appliquerQuandPret(map, SOURCES_FOND, apply)
  }, [mapRef, fondParcouru, ready, styleEpoch])
}
