import { describe, expect, it } from 'vitest'
import { criteresDeListe } from '../../src/components/criteresDeListe.ts'
import { ALL_FILTERS, type DiscoveryFilters, type ItineraryFacts } from '../../src/core/discovery.ts'
import type { Itinerary } from '../../src/core/types.ts'

/** Chaque filtre écarte sous le nom de sa commande, et d'elle seule (#1052). */
const itin = { osmRelationId: 1, name: 'Boucle', ref: null, network: 'lwn', ways: [] } as unknown as Itinerary
const faits = {
  meters: 10_000,
  gainMeters: 500,
  minutes: 180,
  awayMeters: 20_000,
  shape: 'linear',
  entierementRoulant: false,
} as unknown as ItineraryFacts

const quiEcartent = (filters: Partial<DiscoveryFilters>) =>
  criteresDeListe({
    query: '',
    networks: new Set([itin.network]),
    factsById: new Map([[1, faits]]),
    filters: { ...ALL_FILTERS, ...filters },
    palierEau: null,
    detoursById: new Map(),
  })
    .filter((c) => !c.passe(itin))
    .map((c) => c.nom)

describe('criteresDeListe', () => {
  it.each<[Partial<DiscoveryFilters>, string]>([
    [{ minKm: 12 }, 'la longueur'],
    [{ maxKm: 5 }, 'la longueur'],
    [{ maxMinutes: 60 }, 'la durée'],
    [{ maxGain: 100 }, 'le dénivelé'],
    [{ maxAwayKm: 10 }, 'la proximité'],
    [{ shape: 'loop' }, 'la forme'],
    [{ sol: 'roulant' }, 'le sol'],
  ])('%o écarte par « %s »', (filtre, nom) => {
    expect(quiEcartent(filtre)).toEqual([nom])
  })

  it('n’écarte rien sans filtre', () => {
    expect(quiEcartent({})).toEqual([])
  })
})
