import { beforeEach, describe, expect, it, vi } from 'vitest'
import { releverLesVillages } from '../../src/lib/releverLesVillages.ts'
import { useVillages } from '../../src/store/villages.ts'
import type { Itinerary } from '../../src/core/types.ts'

/** Un relevé demandé est un relevé gardé (#1135). */
const ITIN: Itinerary = {
  osmRelationId: 7,
  ref: null,
  name: null,
  network: 'GR',
  ways: [{ osmWayId: 1, coords: [[4, 45], [4.01, 45]] }],
  totalMeters: 786,
  fetchedAt: '2026-12-30T00:00:00Z',
}
const REPONSE = { elements: [{ type: 'node', id: 1, lon: 4, lat: 45, tags: { shop: 'bakery' } }] }

describe('releverLesVillages', () => {
  it('range la réponse sous l’itinéraire, datée', async () => {
    const ecrireVillagesEmportes = vi.fn(() => Promise.resolve())
    const { releve, garde } = await releverLesVillages(ITIN, { ecrireVillagesEmportes }, () =>
      Promise.resolve(REPONSE),
    )
    expect(garde).toBe(true)
    expect(releve.villages).toHaveLength(1)
    expect(Date.parse(releve.releveLe)).toBeGreaterThan(0)
    expect(ecrireVillagesEmportes).toHaveBeenCalledWith(7, releve)
  })

  it('n’écrit rien quand Overpass ne répond pas', async () => {
    const ecrireVillagesEmportes = vi.fn(() => Promise.resolve())
    await expect(
      releverLesVillages(ITIN, { ecrireVillagesEmportes }, () => Promise.reject(new Error('429'))),
    ).rejects.toThrow('429')
    expect(ecrireVillagesEmportes).not.toHaveBeenCalled()
  })

  it('rend la réponse même sans place pour la garder, et le dit', async () => {
    const plein = { ecrireVillagesEmportes: () => Promise.reject(new Error('quota')) }
    for (const base of [plein, null]) {
      const { releve, garde } = await releverLesVillages(ITIN, base, () => Promise.resolve(REPONSE))
      expect(garde).toBe(false)
      expect(releve.villages).toHaveLength(1)
    }
  })
})

describe('useVillages', () => {
  const releve = (releveLe: string) => ({ villages: [], coupes: [], releveLe })
  beforeEach(() => {
    useVillages.getState().ouvrir(7)
  })

  it('ignore la réponse d’une fiche qu’on a quittée', () => {
    useVillages.getState().poser(8, releve('hier'), false)
    expect(useVillages.getState().releve).toBeNull()
  })

  it('ne recouvre pas une réponse fraîche par une réserve lue en retard', () => {
    useVillages.getState().poser(7, releve('frais'), false)
    useVillages.getState().poser(7, releve('garde'), true)
    expect(useVillages.getState()).toMatchObject({ releve: { releveLe: 'frais' }, garde: false })
    useVillages.getState().poser(7, releve('plus frais'), false)
    expect(useVillages.getState().releve?.releveLe).toBe('plus frais')
  })

  it('oublie la fiche précédente', () => {
    useVillages.getState().poser(7, releve('frais'), false)
    useVillages.getState().ouvrir(8)
    expect(useVillages.getState()).toMatchObject({ itineraryId: 8, releve: null })
  })
})
