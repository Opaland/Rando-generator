import { describe, expect, it } from 'vitest'
import { ecartDesTraces } from '../../src/core/ecartDesTraces.ts'
import { cheminsDeCarte, tracesDeBase } from '../../src/core/mapdata.ts'
import type { Itinerary, LonLat, Network } from '../../src/core/types.ts'

/**
 * Le code même de MapLibre, qui ne l'exporte pas. Par une adresse calculée :
 * ses sources ne passent pas nos règles de typage.
 */
const SOURCES_MAPLIBRE = '../../node_modules/maplibre-gl/src/source/geojson_source_diff.ts'
type Peints = Map<number, { properties: object }>
const { applySourceDiff, toUpdateable } = (await import(/* @vite-ignore */ SOURCES_MAPLIBRE)) as {
  toUpdateable: (jeu: object, promoteId: string) => Peints | undefined
  applySourceDiff: (peints: Peints, ecart: object, promoteId: string) => unknown
}

const ligne = (n: number): LonLat[] => [[n, 45], [n + 0.01, 45]]
const COORDS = new Map(Array.from({ length: 12 }, (_, n) => [n, ligne(n)]))

const itineraire = (id: number, network: Network, chemins: number[], ferme?: number): Itinerary =>
  ({
    osmRelationId: id,
    network,
    ways: chemins.map((c) => ({
      osmWayId: c,
      coords: COORDS.get(c),
      ...(c === ferme ? { fermeture: { depuis: null } } : {}),
    })),
  }) as unknown as Itinerary

const traces = (...itineraires: Itinerary[]) => tracesDeBase(cheminsDeCarte(itineraires)).features

const PR = itineraire(1, 'PR', [0, 1, 2, 3, 4, 5, 6, 7])
/** Partage les chemins 6 et 7 avec le PR ; le 7 y est marqué fermé. */
const GR = itineraire(2, 'GR', [6, 7, 8, 9], 7)

/** Applique l'écart avec le code de MapLibre, tel que la carte le fera. */
function appliquer(avant: ReturnType<typeof traces>, apres: ReturnType<typeof traces>) {
  const ecart = ecartDesTraces(avant, apres)
  if (!ecart) return null
  const collection = { type: 'FeatureCollection' as const, features: avant }
  const peints = toUpdateable(collection, 'wayId')
  if (!peints) throw new Error('la carte refuserait ce jeu')
  applySourceDiff(peints, ecart, 'wayId')
  return new Map([...peints].map(([id, t]) => [id, { ...t, properties: { ...t.properties } }]))
}

const parId = (t: ReturnType<typeof traces>) => new Map(t.map((x) => [x.properties.wayId, x]))

describe('ecartDesTraces', () => {
  it('cocher un réseau : la carte finit identique à un envoi complet', () => {
    expect(appliquer(traces(PR), traces(PR, GR))).toEqual(parId(traces(PR, GR)))
  })

  it('décocher : les chemins partagés reprennent leur couleur et perdent la fermeture', () => {
    expect(appliquer(traces(PR, GR), traces(PR))).toEqual(parId(traces(PR)))
  })

  it('n’envoie que les chemins neufs, et les seules propriétés changées', () => {
    const ecart = ecartDesTraces(traces(PR), traces(PR, GR))
    expect(ecart?.add.map((t) => t.properties.wayId)).toEqual([8, 9])
    expect(ecart?.remove).toEqual([])
    expect(ecart?.update.map((u) => u.id)).toEqual([6, 7])
    expect(ecart?.update[0]?.addOrUpdateProperties.map((p) => p.key).sort()).toEqual([
      'itineraryId',
      'itineraryIds',
      'network',
    ])
  })

  it('rien n’a changé : rien ne part', () => {
    expect(ecartDesTraces(traces(PR), traces(PR))).toEqual({ remove: [], add: [], update: [] })
  })

  it('une géométrie refaite est renvoyée', () => {
    const refait = { ...PR, ways: PR.ways.map((w, i) => (i === 0 ? { ...w, coords: ligne(99) } : w)) }
    expect(appliquer(traces(PR), traces(refait))).toEqual(parId(traces(refait)))
  })

  it('renvoie tout quand un chemin est en double, avant ou après', () => {
    const double = [...traces(PR), ...traces(itineraire(3, 'PERSO', [0]))]
    expect(ecartDesTraces(double, traces(PR))).toBeNull()
    expect(ecartDesTraces(traces(PR), double)).toBeNull()
  })

  it('renvoie tout quand c’est une autre zone', () => {
    expect(ecartDesTraces(traces(PR), traces(itineraire(4, 'PR', [9, 10, 11])))).toBeNull()
  })
})
