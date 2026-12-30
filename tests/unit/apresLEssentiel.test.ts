import { describe, expect, it, vi } from 'vitest'
import { apresLEssentiel } from '../../src/lib/apresLEssentiel.ts'

function magasin(zoneLoading: boolean) {
  let etat = { zoneLoading }
  const ecouteurs = new Set<(e: typeof etat) => void>()
  return {
    getState: () => etat,
    subscribe: (f: (e: typeof etat) => void) => {
      ecouteurs.add(f)
      return () => ecouteurs.delete(f)
    },
    poser: (z: boolean) => {
      etat = { zoneLoading: z }
      for (const f of [...ecouteurs]) f(etat)
    },
    ecouteurs,
  }
}

const souffler = () => new Promise((r) => setTimeout(r, 0))

describe('apresLEssentiel', () => {
  it('attend la carte, puis la zone en route', async () => {
    const m = magasin(true)
    let carteLa: () => void = () => undefined
    const fini = vi.fn()
    void apresLEssentiel(() => new Promise<void>((r) => (carteLa = r)), m).then(fini)
    await souffler()
    expect(fini).not.toHaveBeenCalled()
    carteLa()
    await souffler()
    m.poser(true) // un point de progression n'est pas une fin
    await souffler()
    expect(fini).not.toHaveBeenCalled()
    m.poser(false)
    await souffler()
    expect(fini).toHaveBeenCalledOnce()
    expect(m.ecouteurs.size).toBe(0)
  })

  it('part dès la carte quand aucune zone ne charge, et même si elle manque', async () => {
    await apresLEssentiel(() => Promise.resolve(), magasin(false))
    await apresLEssentiel(() => Promise.reject(new Error('404')), magasin(false))
  })
})
