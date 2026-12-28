import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import swSource from '../../public/sw.js?raw'

/** #1015 : ce qui restait du réseau présent mais muet (#1006). */
type Evenement = { waitUntil: (p: Promise<unknown>) => void }

function charger(fetch: () => Promise<unknown>) {
  const cache = { match: () => Promise.resolve('la copie'), put: () => Promise.resolve() }
  const self = {
    __PRECACHE__: [],
    location: { origin: 'https://exemple.test', href: 'https://exemple.test/sw.js' },
    addEventListener: () => undefined,
    clients: { matchAll: () => Promise.resolve([]) },
  }
  // La chaîne évaluée est le fichier du dépôt, comme dans `swQuotaPlein`.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const fabrique = new Function(
    'self',
    'caches',
    'fetch',
    `${swSource}\nreturn { reseauPuisCache, reseauPuisTerrain }`,
  ) as (...a: unknown[]) => {
    reseauPuisCache: (r: unknown, c: string, s?: string, e?: Evenement) => Promise<unknown>
    reseauPuisTerrain: (r: unknown) => Promise<unknown>
  }
  return fabrique(self, { open: () => Promise.resolve(cache) }, fetch)
}

const requete = { url: 'https://exemple.test/x', method: 'GET' }
const muet = () => new Promise<never>(() => undefined)

describe('réseau muet (#1015)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('rend le profil emporté sans attendre sans fin', async () => {
    const rendu = charger(muet).reseauPuisTerrain(requete)
    await vi.advanceTimersByTimeAsync(4000)
    expect(await rendu).toBe('la copie')
  })

  it('tient le service worker éveillé jusqu’à la réponse tardive', async () => {
    const retenues: Promise<unknown>[] = []
    const rendu = charger(muet).reseauPuisCache(requete, 'c', undefined, {
      waitUntil: (p) => retenues.push(p),
    })
    await vi.advanceTimersByTimeAsync(4000)
    expect(await rendu).toBe('la copie')
    expect(retenues).toHaveLength(1)
  })
})
