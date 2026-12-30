// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { createElement, act, type RefObject } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl'
import { useMapSources } from '../../src/components/map/useMapSources.ts'
import { useAppStore } from '../../src/store/appStore.ts'
import { useReseauDeFond } from '../../src/store/reseauDeFond.ts'
import { runMatching } from '../../src/core/matching.ts'
import type { Itinerary, TrailWay } from '../../src/core/types.ts'

/**
 * `useMapSources` câble le magasin réel sur les sources GeoJSON de la
 * carte — 124 mutants sans aucune couverture avant le 18/10, malgré un
 * usage réel (`MapView.tsx`). Les transformations qu'il appelle
 * (`buildTrailGeoJSON`, `poisToGeoJSON`…) sont déjà éprouvées pour
 * elles-mêmes ; ce test porte sur le câblage lui-même — en particulier la
 * fusion des itinéraires persos, jamais exercée.
 *
 * Harnais `createRoot` + `act` déjà repris de `useDefilerVersAlerte.test.ts`.
 * La carte factice étend celle de `mapSources.test.ts` : mêmes sources
 * toujours prêtes, avec un `setData` espionné par source.
 */

const etatInitial = { ...useAppStore.getState() }

function way(id: number, coords: [number, number][]): TrailWay {
  return { osmWayId: id, coords }
}

function itineraire(id: number, ref: string): Itinerary {
  return {
    osmRelationId: id,
    ref,
    name: null,
    // PR, pas GR : GR est replié par défaut (`RESEAUX_REPLIES_PAR_DEFAUT`),
    // ce qui masquerait `itineraries` sans rien dire du câblage testé ici.
    network: 'PR',
    ways: [way(id * 10, [[4.5, 45.4], [4.51, 45.4]])],
    totalMeters: 1000,
    fetchedAt: '2026-08-24T00:00:00Z',
  }
}

const SOURCES_CARTE = [
  'trails',
  'trails-done',
  'trails-declares',
  'trails-revetement',
  'tracks',
  'pois',
  'draw',
  'draw-points',
  'user-position',
  'elevation-hover',
  'pdipr',
  'pdipr-parcouru',
]

function carteFactice() {
  const setData = new Map<string, ReturnType<typeof vi.fn>>()
  for (const id of SOURCES_CARTE) setData.set(id, vi.fn())
  const map = {
    getSource: (id: string) =>
      setData.has(id) ? ({ setData: setData.get(id) } as unknown as GeoJSONSource) : undefined,
    on: vi.fn(),
    off: vi.fn(),
    once: vi.fn(),
  } as unknown as MaplibreMap
  return { map, setData }
}

function monterLeHook(mapRef: RefObject<MaplibreMap | null>) {
  function Sonde() {
    useMapSources(mapRef, true, 0)
    return null
  }
  const conteneur = document.createElement('div')
  let racine: Root
  act(() => {
    racine = createRoot(conteneur)
    racine.render(createElement(Sonde))
  })
  return {
    demonter: () => {
      act(() => {
        racine.unmount()
      })
    },
  }
}

describe('useMapSources', () => {
  afterEach(() => {
    useAppStore.setState(etatInitial, true)
    useReseauDeFond.setState({
      reseau: { type: 'FeatureCollection', features: [] },
    })
  })

  it('fusionne les itinéraires persos dans les sources trails/trails-done, sans les perdre', () => {
    /*
      Trouvé par mutation du 18/10 : `base.features.push(...custom.base.features)`
      n'était exercé par aucun test — un oubli de cette ligne resterait
      invisible jusqu'à ce qu'un itinéraire personnel disparaisse de la
      carte en silence.
    */
    useAppStore.setState(
      {
        itineraries: [itineraire(1, 'GR 7')],
        customItineraries: [itineraire(2, 'Mon tracé')],
      },
      false,
    )
    const { map, setData } = carteFactice()
    const { demonter } = monterLeHook({ current: map })

    const base = setData.get('trails')?.mock.calls[0]?.[0] as
      | { features: { properties?: { itineraryId?: number } }[] }
      | undefined
    expect(base?.features.map((f) => f.properties?.itineraryId)).toEqual(
      expect.arrayContaining([1, 2]),
    )
    demonter()
  })

  it('vide la source du terrain quand aucune fiche n’est ouverte', () => {
    // `detailItineraryId` par défaut (null) ne filtre aucun itinéraire réel :
    // `trails-revetement` doit donc rester une collection vide.
    useAppStore.setState({ itineraries: [itineraire(1, 'GR 7')] }, false)
    const { map, setData } = carteFactice()
    const { demonter } = monterLeHook({ current: map })

    const revetement = setData.get('trails-revetement')?.mock.calls[0]?.[0] as
      | { features: unknown[] }
      | undefined
    expect(revetement?.features).toEqual([])
    demonter()
  })

  it('peint le réseau de fond PDIPR reçu dans la source « pdipr » (#87)', () => {
    const reseau = {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: {},
          geometry: {
            type: 'LineString' as const,
            coordinates: [
              [5.7, 45.1],
              [5.71, 45.11],
            ],
          },
        },
      ],
    }
    useReseauDeFond.setState({ reseau })
    const { map, setData } = carteFactice()
    const { demonter } = monterLeHook({ current: map })
    expect(setData.get('pdipr')?.mock.calls.at(-1)?.[0]).toEqual(reseau)
    demonter()
  })

  /*
    #1125 : sur la Savoie, chaque envoi des tracés recopie 25 000 lignes sur le
    fil principal (1,5 à 2,3 s à processeur ×4). Tout tenait dans un seul
    effet : ouvrir une fiche ou recevoir un point GPS les renvoyait.
  */
  it('ne renvoie les tracés de la zone que lorsqu’ils changent (#1125)', () => {
    const itin = itineraire(1, 'PR 1')
    useAppStore.setState({ itineraries: [itin] }, false)
    const { map, setData } = carteFactice()
    const { demonter } = monterLeHook({ current: map })
    const envois = (id: string) => setData.get(id)?.mock.calls.length ?? 0
    const avant = envois('trails')
    expect(avant).toBeGreaterThan(0)

    const poser = (partiel: Partial<ReturnType<typeof useAppStore.getState>>) => {
      act(() => {
        useAppStore.setState(partiel, false)
      })
    }
    const suivis = ['trails-done', 'trails-revetement', 'tracks', 'pois', 'trails-declares']
    const avantSuivis = suivis.map(envois)
    poser({ matching: runMatching([itin], itin.ways[0]?.coords ?? [], { toleranceMeters: 50, computedAt: '' }) })
    poser({ detailItineraryId: 1 })
    poser({ tracks: [{ id: 't', filename: 't.gpx', points: [[4.5, 45.4], [4.51, 45.4]], date: null, importedAt: '' }] })
    poser({ pois: [...useAppStore.getState().pois] })
    poser({ parcoursDeclares: [{ itineraryId: 1, date: null, declareLe: '' }] })
    // Chacune a bien atteint sa propre source : sans cela, « les tracés ne
    // repartent pas » serait vrai d'un crochet débranché.
    expect(suivis.map(envois)).toEqual(avantSuivis.map((n) => n + 1))
    expect(envois('trails')).toBe(avant)
    const faits = setData.get('trails-done')?.mock.calls.at(-1)?.[0] as { features: unknown[] }
    expect(faits.features).toHaveLength(1)

    poser({ itineraries: [itin, itineraire(2, 'PR 2')] })
    expect(envois('trails')).toBe(avant + 1)
    demonter()
  })
})
