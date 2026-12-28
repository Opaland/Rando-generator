import { afterEach, describe, it, expect, vi } from 'vitest'
import { copieOuExtrait } from '../../src/store/extraitServi.ts'
import { ecrireLExtrait } from '../../src/core/extraitDeZone.ts'
import { SCHEMA_ZONE, type CachedZone, type SentiersDb } from '../../src/db/database.ts'

const MAINTENANT = '2026-12-27T12:00:00.000Z'

const zone = (fetchedAt: string, label = 'Gers'): CachedZone => ({
  zoneKey: 'gers',
  label,
  fetchedAt,
  schema: SCHEMA_ZONE,
  partielle: false,
  perdues: 0,
  itineraries: [],
})

function site(reponse: () => Response) {
  const appels: string[] = []
  vi.stubGlobal('fetch', (url: string) => {
    appels.push(url)
    return Promise.resolve(reponse())
  })
  return appels
}

function base(saveZone: SentiersDb['saveZone']) {
  return () => Promise.resolve({ saveZone } as SentiersDb)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('copieOuExtrait (#915)', () => {
  it('rend l’extrait du site, et le range pour le hors-ligne', async () => {
    const extrait = zone('2026-12-21T04:00:00.000Z')
    const appels = site(() => new Response(ecrireLExtrait(extrait)))
    const saveZone = vi.fn(() => Promise.resolve())
    expect(await copieOuExtrait('gers', undefined, MAINTENANT, base(saveZone))).toEqual(extrait)
    expect(appels).toEqual(['/data/zones/gers.json'])
    expect(saveZone).toHaveBeenCalledWith(extrait)
  })

  it('ne demande rien quand la copie de l’appareil répond encore', async () => {
    const appels = site(() => new Response(ecrireLExtrait(zone(MAINTENANT))))
    const copie = zone('2026-12-10T04:00:00.000Z', 'la copie')
    expect(await copieOuExtrait('gers', copie, MAINTENANT, base(vi.fn()))).toBe(copie)
    expect(appels).toEqual([])
  })

  it('ne demande rien pour une recherche libre', async () => {
    const appels = site(() => new Response(''))
    expect(await copieOuExtrait('ref:GR 70', undefined, MAINTENANT, base(vi.fn()))).toBeUndefined()
    expect(appels).toEqual([])
  })

  it('garde un extrait périmé en repli seulement, et le range pour le prochain démarrage', async () => {
    const vieux = zone('2026-10-01T04:00:00.000Z')
    site(() => new Response(ecrireLExtrait(vieux)))
    const saveZone = vi.fn(() => Promise.resolve())
    expect(await copieOuExtrait('gers', undefined, MAINTENANT, base(saveZone))).toEqual(vieux)
    expect(saveZone).toHaveBeenCalledTimes(1)
    const copie = zone('2026-11-01T04:00:00.000Z', 'la copie')
    expect(await copieOuExtrait('gers', copie, MAINTENANT, base(saveZone))).toBe(copie)
    expect(saveZone).toHaveBeenCalledTimes(1)
  })

  it('ignore un extrait d’un autre schéma', async () => {
    site(() => new Response(ecrireLExtrait({ ...zone(MAINTENANT), schema: SCHEMA_ZONE - 1 })))
    expect(await copieOuExtrait('gers', undefined, MAINTENANT, base(vi.fn()))).toBeUndefined()
  })

  it('n’attend pas sans fin un site qui se tait', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', (_: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_resoudre, rejeter) => {
        signal.addEventListener('abort', () => {
          rejeter(new DOMException('abandon', 'AbortError'))
        })
      }),
    )
    const attente = copieOuExtrait('gers', undefined, MAINTENANT, base(vi.fn()))
    await vi.advanceTimersByTimeAsync(60_000)
    expect(await attente).toBeUndefined()
    vi.useRealTimers()
  })

  it.each([
    ['absent', () => new Response('', { status: 404 })],
    ['remplacé par une page', () => new Response('<!doctype html>')],
    ['injoignable', () => { throw new TypeError('Failed to fetch') }],
  ])('laisse la place à Overpass quand l’extrait est %s', async (_, reponse) => {
    site(reponse)
    expect(await copieOuExtrait('gers', undefined, MAINTENANT, base(vi.fn()))).toBeUndefined()
  })

  it('montre la zone même si l’appareil est plein', async () => {
    const extrait = zone('2026-12-21T04:00:00.000Z')
    site(() => new Response(ecrireLExtrait(extrait)))
    const plein = base(() => Promise.reject(new Error('QuotaExceededError')))
    expect(await copieOuExtrait('gers', undefined, MAINTENANT, plein)).toEqual(extrait)
  })
})
