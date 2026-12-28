import { describe, it, expect } from 'vitest'
import swSource from '../../public/sw.js?raw'

/**
 * Un extrait de zone est déjà rangé dans la base de l'appareil (#915). Le
 * service worker garde tout ce que le site sert : sans exception, chaque zone
 * ouverte occupait sa place deux fois, jusqu'à 9 Mo la seconde. Les e2e ne le
 * voient pas, ils tournent sans service worker.
 */
function prisEnCharge(adresse: string): boolean {
  let gestionnaire: ((event: unknown) => void) | undefined
  const self = {
    __PRECACHE__: [] as string[],
    location: { origin: 'https://exemple.test', href: 'https://exemple.test/Rando-generator/sw.js' },
    addEventListener: (type: string, f: (event: unknown) => void) => {
      if (type === 'fetch') gestionnaire = f
    },
  }
  const caches = { open: () => new Promise(() => undefined) }
  // Même dérogation, et même raison, que dans `swPrecharger.test.ts`.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const fabrique = new Function('self', 'caches', 'fetch', swSource) as (
    ...globales: unknown[]
  ) => void
  fabrique(self, caches, () => new Promise(() => undefined))
  let pris = false
  gestionnaire?.({
    request: { method: 'GET', url: adresse, mode: 'cors' },
    respondWith: () => {
      pris = true
    },
  })
  return pris
}

describe('le service worker et les extraits de zone', () => {
  it('laisse passer un extrait sans le garder', () => {
    expect(prisEnCharge('https://exemple.test/Rando-generator/data/zones/savoie.json')).toBe(false)
  })

  it('garde toujours les autres fichiers du site', () => {
    expect(prisEnCharge('https://exemple.test/Rando-generator/data/contours-de-zone.json')).toBe(true)
  })
})
