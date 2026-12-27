import { describe, expect, it } from 'vitest'
import { longueursDeLItineraire } from '../../src/core/longueurAffichee.ts'
import { runMatching } from '../../src/core/matching.ts'
import { makeItinerary, straightLine } from '../fixtures/synthetic.ts'

/**
 * Issue #742 — GR 7 : 2,4 km au tableau de bord, 2,3 km sur la fiche. Deux
 * calculs, pas deux arrondis : échantillons d'un côté, longueur de l'autre.
 *
 * Avec un seul itinéraire à l'écran, la fiche, la barre de son réseau et le
 * bilan parlent de la même chose : ils doivent dire les mêmes kilomètres.
 * Comparé au mètre près, bien en dessous de ce que l'écran arrondit.
 */
const petitsWays = (nombre: number, metres: number) =>
  Array.from({ length: nombre }, (_, i) => ({
    osmWayId: 100 + i,
    coords: straightLine(4.5 + i * 0.02, 45.4, metres, 10),
  }))

const CAS = [
  { nom: 'un way de 1 250 m', ways: petitsWays(1, 1_250) },
  { nom: 'dix ways de 230 m', ways: petitsWays(10, 230) },
  { nom: 'cent ways de 30 m', ways: petitsWays(100, 30) },
]

describe('la fiche et le tableau de bord disent la même longueur (#742)', () => {
  it.each(CAS)('$nom', ({ ways }) => {
    const itin = makeItinerary(1, ways)
    // Le premier way est marché : le parcouru se compare aussi.
    const { results, byNetwork, global } = runMatching([itin], ways[0]?.coords ?? [], {
      toleranceMeters: 50,
      computedAt: '2026-12-27T00:00:00Z',
    })
    const fiche = longueursDeLItineraire(itin, results[0])
    expect(fiche.fait).toBeGreaterThan(0)
    for (const chiffre of [byNetwork[itin.network], global]) {
      expect(Math.abs(chiffre.totalMeters - fiche.total)).toBeLessThan(1)
      expect(Math.abs(chiffre.doneMeters - fiche.fait)).toBeLessThan(1)
    }
  })
})
