import { describe, expect, it } from 'vitest'
import type { Map as MaplibreMap } from 'maplibre-gl'
import { poserUneSourceCreditee } from '../../src/components/map/sourceCreditee.ts'

/**
 * #676 — une source recréée pour changer son crédit doit rendre ses couches
 * **au même rang** : l'ordre des couches est l'ordre de peinture, et
 * `trails` en a plusieurs, entrelacées avec celles d'autres sources.
 *
 * Une carte factice plutôt que MapLibre : sans WebGL, la vraie ne se crée
 * pas sous Vitest, et ce qu'on vérifie ici est une liste, pas un rendu.
 */
interface Couche {
  id: string
  source?: string
}

interface SourceFactice {
  attribution?: string | undefined
  promoteId?: string | undefined
  donnees: unknown
  /** Le même objet à chaque lecture, comme MapLibre. */
  objet?: object
}

function carteFactice(couches: Couche[], presentes: unknown[] = []) {
  const sources = new Map<string, SourceFactice>()
  sources.set('trails', { donnees: null, promoteId: 'wayId' })
  sources.set('pdipr', { donnees: null })
  let ordre = [...couches]
  const appels: string[] = []
  const auRepos: (() => void)[] = []
  const auStyle: (() => void)[] = []
  const carte = {
    once: (evenement: string, f: () => void) => {
      ;(evenement === 'style.load' ? auStyle : auRepos).push(f)
    },
    // Une source recréée qui a perdu ses données (#847).
    querySourceFeatures: () => presentes,
    getSource: (id: string) => {
      const s = sources.get(id)
      if (!s) return undefined
      s.objet ??= {
        attribution: s.attribution,
        promoteId: s.promoteId,
        setData: (d: unknown) => {
          appels.push(`setData ${id}`)
          s.donnees = d
        },
        updateData: (ecart: { add: unknown[] }) => {
          appels.push(`updateData ${id} +${String(ecart.add.length)}`)
        },
      }
      return s.objet
    },
    getStyle: () => ({ layers: ordre }),
    removeLayer: (id: string) => {
      ordre = ordre.filter((c) => c.id !== id)
    },
    removeSource: (id: string) => {
      if (ordre.some((c) => c.source === id)) throw new Error(`${id} encore lue`)
      sources.delete(id)
    },
    addSource: (id: string, spec: { attribution?: string; promoteId?: string; data: unknown }) => {
      appels.push(`addSource ${id}`)
      sources.set(id, {
        attribution: spec.attribution,
        promoteId: spec.promoteId,
        donnees: spec.data,
      })
    },
    addLayer: (couche: Couche, avant?: string) => {
      const rang = avant === undefined ? ordre.length : ordre.findIndex((c) => c.id === avant)
      if (rang < 0) throw new Error(`repère ${String(avant)} absent`)
      ordre.splice(rang, 0, couche)
    },
  }
  return {
    carte: carte as unknown as MaplibreMap,
    ordre: () => ordre.map((c) => c.id),
    attribution: (id: string) => sources.get(id)?.attribution,
    appels,
    changerDeStyle: () => {
      for (const f of auStyle.splice(0)) f()
    },
    reposer: () => {
      for (const f of auRepos.splice(0)) f()
    },
  }
}

const POINTS = [[0, 0], [1, 1]]
const VIDE = { type: 'FeatureCollection' as const, features: [] }

const COUCHES: Couche[] = [
  { id: 'fond' },
  { id: 'pdipr-reseau', source: 'pdipr' },
  { id: 'trails-casing', source: 'trails' },
  { id: 'trails-line', source: 'trails' },
  { id: 'done-line', source: 'trails-done' },
  { id: 'trails-labels', source: 'trails' },
]

describe('poserUneSourceCreditee', () => {
  it('rend chaque couche de la source à son rang, même entrelacée', () => {
    const f = carteFactice(COUCHES)
    poserUneSourceCreditee(f.carte, 'trails', VIDE, 'Boucles locales © Métropole')
    expect(f.ordre()).toEqual(COUCHES.map((c) => c.id))
    expect(f.attribution('trails')).toBe('Boucles locales © Métropole')
  })

  it('une source en dernière position revient en dernière position', () => {
    const f = carteFactice([{ id: 'fond' }, { id: 'a', source: 'trails' }, { id: 'b', source: 'trails' }])
    poserUneSourceCreditee(f.carte, 'trails', VIDE, 'x')
    expect(f.ordre()).toEqual(['fond', 'a', 'b'])
  })

  it('le crédit retiré, la source perd son attribution', () => {
    const f = carteFactice(COUCHES)
    poserUneSourceCreditee(f.carte, 'trails', VIDE, 'x')
    poserUneSourceCreditee(f.carte, 'trails', VIDE, null)
    expect(f.attribution('trails')).toBeUndefined()
    expect(f.ordre()).toEqual(COUCHES.map((c) => c.id))
  })

  it('le même crédit : un simple setData, rien de recréé', () => {
    const f = carteFactice(COUCHES)
    poserUneSourceCreditee(f.carte, 'trails', VIDE, null)
    expect(f.appels).toEqual(['setData trails'])
  })

  const chemins = (...ids: number[]) => ({
    type: 'FeatureCollection' as const,
    features: ids.map((wayId) => ({
      type: 'Feature' as const,
      geometry: { type: 'LineString' as const, coordinates: POINTS },
      properties: { wayId },
    })),
  })

  it('n’envoie que les chemins ajoutés, une fois la zone en place', () => {
    const f = carteFactice(COUCHES)
    poserUneSourceCreditee(f.carte, 'trails', chemins(1, 2, 3), null)
    poserUneSourceCreditee(f.carte, 'trails', chemins(1, 2, 3, 4), null)
    expect(f.appels).toEqual(['setData trails', 'updateData trails +1'])
  })

  it('renvoie tout après un changement de fond, qui vide la source sans la recréer', () => {
    const f = carteFactice(COUCHES)
    const zone = chemins(1, 2, 3)
    for (let k = 0; k < 2; k++) {
      poserUneSourceCreditee(f.carte, 'trails', zone, null)
      f.changerDeStyle()
    }
    poserUneSourceCreditee(f.carte, 'trails', zone, null)
    expect(f.appels).toEqual(['setData trails', 'setData trails', 'setData trails'])
  })

  it('renvoie tout à une source recréée, qui a pu perdre ses données (#847)', () => {
    const f = carteFactice(COUCHES)
    poserUneSourceCreditee(f.carte, 'trails', chemins(1, 2, 3), null)
    poserUneSourceCreditee(f.carte, 'trails', chemins(1, 2, 3), 'x')
    poserUneSourceCreditee(f.carte, 'trails', chemins(1, 2, 3, 4), 'x')
    poserUneSourceCreditee(f.carte, 'trails', chemins(1, 2, 3, 4, 5), 'x')
    expect(f.appels).toEqual([
      'setData trails',
      'addSource trails',
      'setData trails',
      'updateData trails +1',
    ])
  })

  it('ne touche pas aux couches des autres sources', () => {
    const f = carteFactice(COUCHES)
    poserUneSourceCreditee(f.carte, 'pdipr', VIDE, 'Réseau balisé © Isère')
    expect(f.ordre()).toEqual(COUCHES.map((c) => c.id))
    expect(f.attribution('trails')).toBeUndefined()
  })
})

describe('une source recréée qui perd ses données (#847)', () => {
  const ligne = {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        geometry: { type: 'LineString' as const, coordinates: [[0, 0], [1, 1]] },
        properties: {},
      },
    ],
  }

  it('les repose quand la carte est au repos', () => {
    const c = carteFactice(COUCHES)
    poserUneSourceCreditee(c.carte, 'pdipr', ligne, 'Département')
    c.appels.length = 0
    c.reposer()
    expect(c.appels).toEqual(['setData pdipr'])
  })

  it('ne repose rien quand la carte les a gardées', () => {
    const c = carteFactice(COUCHES, [ligne.features[0]])
    poserUneSourceCreditee(c.carte, 'pdipr', ligne, 'Département')
    c.appels.length = 0
    c.reposer()
    expect(c.appels).toEqual([])
  })

  it('ne repose que les dernières demandées', () => {
    const c = carteFactice(COUCHES)
    poserUneSourceCreditee(c.carte, 'pdipr', ligne, 'Département')
    poserUneSourceCreditee(c.carte, 'pdipr', VIDE, 'Département')
    c.appels.length = 0
    c.reposer()
    expect(c.appels).toEqual([])
  })
})
