import { describe, expect, it } from 'vitest'
import { chiffresDeCompletion } from '../../src/core/declaratif.ts'
import { runMatching } from '../../src/core/matching.ts'
import { isCompleted, reachedMilestone } from '../../src/core/milestones.ts'
import { suggestNextOutings } from '../../src/core/nextOuting.ts'
import { resumeObjectif } from '../../src/core/objectifs.ts'
import { avancementDuParcours } from '../../src/core/parcoursEnTroncons.ts'
import { buildStages } from '../../src/core/stages.ts'
import type { LonLat } from '../../src/core/types.ts'
import { makeItinerary, straightLine } from '../fixtures/synthetic.ts'

/**
 * #971 — un tronçon pèse sa longueur, pas son nombre d'échantillons.
 *
 * Un tronçon de 80 m porte un échantillon, comme un de 100 m ; un de 5 km en
 * porte 51. Compter les échantillons faisait donc dire 4,63 km à qui avait
 * marché cinq kilomètres. Tranché par Cédric le 28/12 : les mètres de chemin,
 * et la même règle partout où l'on annonce une progression (§4ter).
 */
const LONG = straightLine(4.5, 45.4, 5_000, 50)
const COURTS = straightLine(4.7, 45.4, 4_000, 10)
const itineraire = makeItinerary(1, [
  { osmWayId: 1, coords: LONG },
  ...Array.from({ length: 50 }, (_, i) => ({
    osmWayId: 100 + i,
    coords: COURTS.slice(i * 8, i * 8 + 9),
  })),
])

it('le jeu d’essai : un tronçon de 5 km, cinquante de 80 m', () => {
  expect(itineraire.ways).toHaveLength(51)
  expect(itineraire.ways.every((w) => w.coords.length >= 9)).toBe(true)
})

const marcher = (trace: LonLat[]) =>
  runMatching([itineraire], trace, {
    toleranceMeters: 50,
    computedAt: '2026-12-28T00:00:00Z',
  })

describe.each([
  ['le tronçon long', LONG, 5_000],
  ['les cinquante courts', COURTS, 4_000],
])('%s marché en entier, sur neuf kilomètres', (_, trace, metres) => {
  const m = marcher(trace)
  const pct = (metres / 9_000) * 100

  it('le bilan dit ce qui a été marché', () => {
    for (const total of [m.global, m.byNetwork.GR, m.results[0]]) {
      expect(total?.totalMeters).toBeCloseTo(9_000, -1)
      expect(total?.doneMeters).toBeCloseTo(metres, -1)
      expect(total?.pct).toBeCloseTo(pct, 1)
    }
  })

  it('l’objectif, le GR entier et la prochaine sortie disent la même chose', () => {
    const objectif = resumeObjectif(itineraire, m.samples)
    expect(objectif.pct).toBeCloseTo(pct, 1)
    expect(objectif.remainingMeters).toBeCloseTo(9_000 - metres, -1)

    const entier = avancementDuParcours([itineraire], m.samples)
    expect(entier.pct).toBeCloseTo(pct, 1)
    expect(entier.fait).toBeCloseTo(metres, -1)

    const [suite] = suggestNextOutings([itineraire], m.samples)
    expect(suite?.remainingMeters).toBeCloseTo(9_000 - metres, -1)
  })

  it('ce qu’on déclare complète la mesure, dans la même unité', () => {
    const c = chiffresDeCompletion(m, [
      { itineraryId: 1, date: null, declareLe: '2026-12-28T00:00:00Z' },
    ])
    expect(c.metresDeclares).toBeCloseTo(9_000 - metres, -1)
    expect(c.pctMesure + c.pctDeclare).toBeCloseTo(100, 6)
  })

  it('une étape qui couvre tout dit le pourcentage de l’itinéraire', () => {
    const [etape] = buildStages(itineraire, m.samples, { minStagedMeters: 0 })
    expect(etape?.pct).toBeCloseTo(pct, 1)
    expect(etape?.doneMeters).toBeCloseTo(metres, -1)
  })
})

/**
 * Dix-huit échantillons sur vingt, c'est 90 %. Une somme de mètres rendait
 * 89,99999999999999 : « 90 % » affiché, et le palier manqué.
 */
it('un seuil atteint pile est atteint', () => {
  const chemin = straightLine(4.5, 45.4, 1_920, 50)
  const seul = makeItinerary(2, [{ osmWayId: 1, coords: chemin }])
  const { results, samples } = runMatching([seul], straightLine(4.5, 45.4, 1_720, 10), {
    toleranceMeters: 25,
    computedAt: '2026-12-28T00:00:00Z',
  })
  expect(samples.filter((s) => s.done)).toHaveLength(18)
  expect(samples).toHaveLength(20)
  const pct = results[0]?.pct ?? 0
  expect(pct).toBe(90)
  expect(isCompleted(pct, 90)).toBe(true)
  expect(reachedMilestone(pct)).toBe(90)
  expect(resumeObjectif(seul, samples).pct).toBe(90)
  expect(avancementDuParcours([seul], samples).pct).toBe(90)
})
