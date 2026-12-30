import { afterEach, describe, it, expect, vi } from 'vitest'
import { copieOuExtrait } from '../../src/store/extraitServi.ts'
import { annoncerLaTaille, ecrireLExtrait } from '../../src/core/extraitDeZone.ts'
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

  /** Un site qui rend l'extrait en cinq morceaux, puis se tait ou finit. */
  function siteLent(texte: string, pause: number, morceauxServis: number) {
    const octets = new TextEncoder().encode(texte)
    const taille = Math.ceil(octets.length / 5)
    vi.stubGlobal('fetch', (_: string, { signal }: { signal: AbortSignal }) => {
      let rang = 0
      const corps = new ReadableStream<Uint8Array>({
        start(flux) {
          signal.addEventListener('abort', () => {
            flux.error(new DOMException('abandon', 'AbortError'))
          })
        },
        async pull(flux) {
          if (rang === morceauxServis && rang < 5) return new Promise(() => undefined)
          await new Promise((r) => setTimeout(r, pause))
          if (signal.aborted) return
          flux.enqueue(octets.slice(rang * taille, (rang + 1) * taille))
          rang += 1
          if (rang === 5) flux.close()
        },
      })
      return Promise.resolve(new Response(corps))
    })
  }

  it('attend un extrait lent tant que des octets arrivent (#1111)', async () => {
    vi.useFakeTimers()
    // Un accent coupé entre deux morceaux doit rester un accent.
    const extrait = zone('2026-12-21T04:00:00.000Z', 'é'.repeat(200))
    siteLent(ecrireLExtrait(extrait), 15_000, 5)
    const recus: number[] = []
    const attente = copieOuExtrait('gers', undefined, MAINTENANT, base(vi.fn()), (n) => {
      recus.push(n)
      return true
    })
    // 75 s en tout : plus que l'ancien délai de 45 s sur la durée totale.
    await vi.advanceTimersByTimeAsync(80_000)
    expect(await attente).toEqual(extrait)
    expect(recus).toHaveLength(5)
    expect(recus).toEqual([...recus].sort((a, b) => a - b))
    vi.useRealTimers()
  })

  it('dit combien il en reste, quand l’extrait annonce sa taille (#1111)', async () => {
    const texte = annoncerLaTaille(ecrireLExtrait(zone('2026-12-21T04:00:00.000Z', 'é'.repeat(200))))
    siteLent(texte, 0, 5)
    const parts: (number | null)[] = []
    await copieOuExtrait('gers', undefined, MAINTENANT, base(vi.fn()), (recus, total) => {
      parts.push(total === null ? null : Math.round((100 * recus) / total))
      return true
    })
    expect(parts).toEqual([20, 40, 60, 80, 100])

    parts.length = 0
    siteLent(ecrireLExtrait(zone('2026-12-21T04:00:00.000Z')), 0, 5)
    await copieOuExtrait('gers', undefined, MAINTENANT, base(vi.fn()), (_, total) => {
      parts.push(total)
      return true
    })
    expect(parts).toEqual([null, null, null, null, null])
  })

  it('arrête l’extrait d’une zone quittée au morceau suivant (#1111)', async () => {
    vi.useFakeTimers()
    siteLent(ecrireLExtrait(zone('2026-12-21T04:00:00.000Z')), 1_000, 5)
    const recus: number[] = []
    const attente = copieOuExtrait('gers', undefined, MAINTENANT, base(vi.fn()), (n) => {
      recus.push(n)
      return recus.length < 2
    })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(await attente).toBeUndefined()
    expect(recus).toHaveLength(2)
    vi.useRealTimers()
  })

  it('laisse la place à Overpass quand l’extrait s’arrête en route (#1111)', async () => {
    vi.useFakeTimers()
    siteLent(ecrireLExtrait(zone('2026-12-21T04:00:00.000Z')), 1_000, 2)
    const fini = vi.fn()
    const attente = copieOuExtrait('gers', undefined, MAINTENANT, base(vi.fn())).then((z) => {
      fini()
      return z
    })
    await vi.advanceTimersByTimeAsync(20_000)
    expect(fini).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(5_000)
    expect(fini).toHaveBeenCalled()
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
