import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import swSource from '../../public/sw.js?raw'

/** #1015 : ce qui restait du réseau présent mais muet (#1006). */
type Evenement = { waitUntil: (p: Promise<unknown>) => void }

function charger(fetch: () => Promise<unknown>, dits: boolean[] = []) {
  const cache = { match: () => Promise.resolve('la copie'), put: () => Promise.resolve() }
  const self = {
    __PRECACHE__: [],
    location: { origin: 'https://exemple.test', href: 'https://exemple.test/sw.js' },
    addEventListener: () => undefined,
    clients: {
      matchAll: () =>
        Promise.resolve([{ postMessage: (m: { cacheFallback: boolean }) => {
          dits.push(m.cacheFallback)
        } }]),
    },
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
    reseauPuisTerrain: (r: unknown, e?: Evenement) => Promise<unknown>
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

  it('efface « Hors connexion » quand la réponse tardive arrive', async () => {
    const tardive = () =>
      new Promise((resoudre) => {
        setTimeout(() => {
          resoudre({ ok: false })
        }, 6000)
      })
    for (const chemin of ['reseauPuisCache', 'reseauPuisTerrain'] as const) {
      const dits: boolean[] = []
      const retenues: Promise<unknown>[] = []
      const evenement = { waitUntil: (p: Promise<unknown>) => void retenues.push(p) }
      const sw = charger(tardive, dits)
      const rendu =
        chemin === 'reseauPuisCache'
          ? sw.reseauPuisCache(requete, 'c', undefined, evenement)
          : sw.reseauPuisTerrain(requete, evenement)
      await vi.advanceTimersByTimeAsync(4000)
      await rendu
      await vi.advanceTimersByTimeAsync(3000)
      await Promise.all(retenues)
      expect(dits, chemin).toEqual([true, false])
    }
  })
})
