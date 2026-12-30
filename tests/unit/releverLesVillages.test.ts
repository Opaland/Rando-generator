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

const RIEN = () => Promise.resolve(undefined)

describe('releverLesVillages', () => {
  it('range la réponse sous l’itinéraire, datée', async () => {
    const ecrireVillagesEmportes = vi.fn(() => Promise.resolve())
    const { releve, garde } = await releverLesVillages(ITIN, { ecrireVillagesEmportes, lirePoisEmportes: RIEN }, () =>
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
      releverLesVillages(ITIN, { ecrireVillagesEmportes, lirePoisEmportes: RIEN }, () => Promise.reject(new Error('429'))),
    ).rejects.toThrow('429')
    expect(ecrireVillagesEmportes).not.toHaveBeenCalled()
  })

  it('ne remplace pas une réserve complète par une réponse interrompue', async () => {
    const ecrireVillagesEmportes = vi.fn(() => Promise.resolve())
    const demander = () => Promise.resolve({ ...REPONSE, remark: 'Query timed out' })
    const avec = (interrompu?: true) => ({
      ecrireVillagesEmportes,
      lirePoisEmportes: () =>
        Promise.resolve({
          itineraryId: 7,
          pois: [],
          recuperesLe: 'hier',
          villages: { villages: [], coupes: [], releveLe: 'hier', ...(interrompu && { interrompu }) },
        }),
    })
    await expect(releverLesVillages(ITIN, avec(), demander)).rejects.toThrow('déjà gardé')
    expect(ecrireVillagesEmportes).not.toHaveBeenCalled()
    // Sans réserve, ou sur une moitié, une moitié vaut mieux que rien, dite telle.
    for (const base of [{ ecrireVillagesEmportes, lirePoisEmportes: RIEN }, avec(true)]) {
      const { releve, garde } = await releverLesVillages(ITIN, base, demander)
      expect(garde).toBe(true)
      expect(releve.interrompu).toBe(true)
    }
  })

  it('rend la réponse même sans place pour la garder, et le dit', async () => {
    const plein = { lirePoisEmportes: RIEN, ecrireVillagesEmportes: () => Promise.reject(new Error('quota')) }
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
    useVillages.getState().poser(8, releve('hier'), 'recu')
    expect(useVillages.getState().releve).toBeNull()
  })

  it('ne recouvre pas une réponse fraîche par une réserve lue en retard', () => {
    useVillages.getState().poser(7, releve('frais'), 'recu')
    useVillages.getState().poser(7, releve('garde'), 'reserve')
    expect(useVillages.getState()).toMatchObject({ releve: { releveLe: 'frais' }, origine: 'recu' })
    useVillages.getState().poser(7, releve('plus frais'), 'recu')
    expect(useVillages.getState().releve?.releveLe).toBe('plus frais')
  })

  it('oublie la fiche précédente', () => {
    useVillages.getState().poser(7, releve('frais'), 'recu')
    useVillages.getState().ouvrir(8)
    expect(useVillages.getState()).toMatchObject({ itineraryId: 8, releve: null })
  })
})
