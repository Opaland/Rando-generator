import { describe, expect, it } from 'vitest'
import { estNomme, nombreDeBoucles, palmares } from '../../src/core/palmares.ts'
import { buildSummary } from '../../src/core/summary.ts'
import type { CompletionResult, Itinerary } from '../../src/core/types.ts'

function itin(id: number, ref: string | null, name: string | null): Itinerary {
  return {
    osmRelationId: id,
    ref,
    name,
    network: 'PR',
    ways: [],
    totalMeters: 1_000,
    fetchedAt: '2026-12-29T00:00:00Z',
  }
}

function resultat(itineraryId: number, pct: number): CompletionResult {
  return {
    itineraryId,
    pct,
    doneMeters: pct * 10,
    totalMeters: 1_000,
    computedAt: '2026-12-29T00:00:00Z',
  }
}

const itineraires = [
  itin(1, null, null),
  itin(2, 'GR 7', null),
  itin(3, null, 'Tour du Pilat'),
  itin(4, '  ', ''),
]
const results = [
  resultat(1, 100),
  resultat(2, 60),
  resultat(3, 96),
  resultat(4, 100),
]

describe('palmarès et « bouclés » : les itinéraires nommés seulement (#911)', () => {
  it('un nom ou un numéro suffit ; des espaces n’en sont pas un', () => {
    expect(itineraires.map(estNomme)).toEqual([false, true, true, false])
  })

  it('écarte les sans-nom du palmarès, même à 100 %', () => {
    expect(palmares(results, itineraires).map((r) => r.itineraryId)).toEqual([3, 2])
  })

  it('ne compte comme bouclés que les nommés, au seuil choisi', () => {
    expect(nombreDeBoucles(results, itineraires, 95)).toBe(1)
    expect(nombreDeBoucles(results, itineraires, 100)).toBe(0)
  })

  it('l’image du bilan suit la même règle, et le total garde tout', () => {
    const global = { doneMeters: 3_560, totalMeters: 4_000, pct: 89 }
    const bilan = buildSummary({ global, results, itineraries: itineraires, tracks: [] })
    expect(bilan.top.map((l) => l.name)).toEqual(['Tour du Pilat', 'GR 7'])
    expect(bilan.pct).toBe(89)
    expect(bilan.totalMeters).toBe(4_000)
  })
})
