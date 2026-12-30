import { describe, expect, it } from 'vitest'
import {
  compacter,
  compacterLesPoints,
  decompacter,
  relireLesPoints,
} from '../../src/core/geometrieCompacte.ts'
import { runMatching } from '../../src/core/matching.ts'
import type { Itinerary, LonLat, TrailWay } from '../../src/core/types.ts'

/** Des coordonnées qu'aucun arrondi décimal ne rend : seul le bit près passe. */
const TIERS: LonLat[] = [
  [4 + 1 / 3, 45 + 1 / 7],
  [4 + 1 / 3 + 0.004, 45 + 1 / 7],
  [4 + 1 / 3 + 0.008, 45 + 1 / 7 + 1e-12],
]

const partage: TrailWay = { osmWayId: 10, coords: TIERS, tags: { surface: 'gravel' } }
const itineraire = (id: number, ways: TrailWay[]): Itinerary => ({
  osmRelationId: id,
  ref: `PR ${String(id)}`,
  name: null,
  network: 'PR',
  ways,
  totalMeters: 628,
  fetchedAt: '2026-12-30T00:00:00Z',
  extremites: { depart: 'A', arrivee: 'B' },
})
const zone = [
  itineraire(1, [partage, { osmWayId: 11, coords: [] }, { osmWayId: 12, coords: [[-61.5, 16.25]] }]),
  itineraire(2, [{ osmWayId: 13, coords: [[5, 46], [5.01, 46]] }, partage]),
  itineraire(3, []),
]

describe('la géométrie compacte (#1126)', () => {
  it('rend exactement les itinéraires reçus', () => {
    expect(decompacter(compacter(zone))).toEqual(zone)
    expect(decompacter(compacter([]))).toEqual([])
  })

  it('n’écrit qu’une fois un chemin partagé, et le rend partagé', () => {
    const compacts = compacter(zone)
    expect(compacts.chemins).toHaveLength(4)
    expect(compacts.coords).toHaveLength((3 + 0 + 1 + 2) * 2)
    const relus = decompacter(compacts)
    expect(relus[1]?.ways[1]).toBe(relus[0]?.ways[0])
  })

  it('garde distincts deux chemins de même numéro et de géométries différentes', () => {
    const coupe = { osmWayId: 10, coords: TIERS.slice(1) }
    const deux = [itineraire(1, [partage]), itineraire(2, [coupe])]
    expect(decompacter(compacter(deux))).toEqual(deux)
  })

  it('rend les points d’une sortie, et une tranche de ceux-ci', () => {
    expect(relireLesPoints(compacterLesPoints(TIERS))).toEqual(TIERS)
    expect(relireLesPoints(compacterLesPoints(TIERS), 1, 2)).toEqual([TIERS[1]])
  })

  it('donne le même appariement, au bit près', () => {
    const options = { toleranceMeters: 50, computedAt: '' }
    const direct = runMatching(zone, TIERS, options)
    expect(direct.global.doneMeters).toBeGreaterThan(0)
    expect(
      runMatching(decompacter(compacter(zone)), relireLesPoints(compacterLesPoints(TIERS)), options),
    ).toEqual(direct)
  })
})
