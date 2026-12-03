import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { DependancesZone } from '../../src/store/trancheZone.ts'

/*
  #717 — le réseau de fond quand un chargement de zone devient périmé, sur le
  **vrai** `reseauDeFond.ts` (pas un double) : c'est sa règle, et non l'appel,
  qui décide de ce qui reste peint.

  Deux cas tirent en sens contraire, et le premier correctif n'en tenait
  qu'un (relecture adverse) :
  - la zone a été **re-choisie** pendant l'attente : le chargement périmé ne
    doit pas effacer le réseau que le suivant a redemandé ;
  - un autre chargement (`loadRef`) a pris la main puis **échoué** : le
    chargement périmé doit encore revenir à la zone affichée, sans quoi
    l'Isère reste peinte et créditée sous la Loire (#700).

  Overpass est retenu, puis rejeté à la main ; le fichier PDIPR de l'Isère
  rend un tronçon dans son emprise.
*/
const enAttente: ((e: Error) => void)[] = []
vi.mock('../../src/core/overpass.ts', async () => {
  const vrai = await vi.importActual<typeof import('../../src/core/overpass.ts')>(
    '../../src/core/overpass.ts',
  )
  return {
    ...vrai,
    fetchOverpass: () => new Promise((_, rejeter) => enAttente.push(rejeter)),
  }
})

const TRONCON_ISERE = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {},
      geometry: { type: 'MultiLineString', coordinates: [[[5.7, 45.1], [5.71, 45.11]]] },
    },
  ],
}

async function modules() {
  vi.resetModules()
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve(url.includes('isere') ? TRONCON_ISERE : { type: 'FeatureCollection', features: [] }),
      } as Response),
    ),
  )
  const { trancheZone } = await import('../../src/store/trancheZone.ts')
  const { useReseauDeFond } = await import('../../src/store/reseauDeFond.ts')
  let etat = { zoneKey: 'loire' as string | null, db: null }
  const deps = {
    set: (partiel: object) => {
      etat = { ...etat, ...partiel }
    },
    etat: () => etat,
    baseOuverte: () => Promise.resolve(null),
    persistLastZone: () => Promise.resolve(),
    recompute: () => Promise.resolve(),
    setItineraries: () => {},
    sortirDeLaDemonstration: () => Promise.resolve(),
    oublierLesLieux: () => {},
  } as unknown as DependancesZone
  return { actions: trancheZone(deps), peints: () => useReseauDeFond.getState().reseau.features.length }
}

const repos = () => new Promise((r) => setTimeout(r, 0))

describe('un chargement de zone périmé et le réseau de fond (#717)', () => {
  beforeEach(() => {
    enAttente.length = 0
  })

  it('n’efface pas le réseau d’une zone re-choisie pendant l’attente', async () => {
    const { actions, peints } = await modules()
    const premier = actions.loadZone('isere')
    await repos()
    actions.cancelZoneLoad()
    void actions.loadZone('isere')
    await repos()
    expect(peints()).toBe(1)
    // La première requête échoue enfin ; la seconde attend toujours.
    enAttente[0]?.(new Error('injoignable'))
    await premier
    await repos()
    expect(peints()).toBe(1)
  })

  it('revient à la zone affichée quand le chargement qui l’a dépassé échoue', async () => {
    const { actions, peints } = await modules()
    const zone = actions.loadZone('isere')
    await repos()
    expect(peints()).toBe(1)
    const ref = actions.loadRef('GR 9')
    await repos()
    for (const rejeter of enAttente) rejeter(new Error('injoignable'))
    await Promise.all([zone, ref])
    await repos()
    expect(peints()).toBe(0)
  })

  it('revient à la zone affichée quand la zone choisie échoue seule', async () => {
    const { actions, peints } = await modules()
    const zone = actions.loadZone('isere')
    await repos()
    expect(peints()).toBe(1)
    enAttente[0]?.(new Error('injoignable'))
    await zone
    await repos()
    expect(peints()).toBe(0)
  })
})
