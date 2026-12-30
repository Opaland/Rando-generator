import { describe, expect, it, vi } from 'vitest'
import type { Itinerary } from '../../src/core/types.ts'
import type { SentiersDb } from '../../src/db/database.ts'
import { restaurerLaDerniereZone } from '../../src/store/restaurationDeZone.ts'

/** Au démarrage, la dernière zone revient du cache, sans appel réseau (#550). */
const itineraires = [{ osmRelationId: 1 }] as Itinerary[]
const HIER = new Date(Date.now() - 86_400_000).toISOString()

async function restaurer(enCache: object | undefined) {
  const ports = { setItineraries: vi.fn(), poserMessage: vi.fn() }
  const db = { getZone: () => Promise.resolve(enCache) } as unknown as SentiersDb
  return { rendu: await restaurerLaDerniereZone(db, 'pilat', ports), ...ports }
}

describe('restaurerLaDerniereZone', () => {
  it('ne touche à rien quand la zone n’est plus en cache', async () => {
    const { rendu, setItineraries, poserMessage } = await restaurer(undefined)
    expect(rendu).toBe(false)
    expect(setItineraries).not.toHaveBeenCalled()
    expect(poserMessage).not.toHaveBeenCalled()
  })

  it('rend la zone, sa date, et dit qu’elle était tronquée', async () => {
    const { rendu, setItineraries, poserMessage } = await restaurer({
      label: 'Pilat',
      itineraries: itineraires,
      fetchedAt: HIER,
      partielle: true,
    })
    expect(rendu).toBe(true)
    expect(setItineraries).toHaveBeenCalledWith('pilat', expect.any(String), itineraires, HIER)
    expect(poserMessage).toHaveBeenCalledWith(expect.stringMatching(/surestimés/))
  })
})
