import { describe, expect, it } from 'vitest'
import { estFermeAPied, releve } from '../../scripts/fermetures/etiquettes.ts'

/** Le relevé des fermetures d'OpenStreetMap sur les GR (#1100). */
const chemin = (id: number, tags: Record<string, string>) => ({ type: 'way', id, tags })

describe('estFermeAPied', () => {
  it('ne compte pas fermé un access=no que foot=designated ouvre aux piétons', () => {
    expect(estFermeAPied({ highway: 'path', access: 'no', foot: 'designated' })).toBe(false)
    expect(estFermeAPied({ highway: 'path', access: 'no' })).toBe(true)
    expect(estFermeAPied({ highway: 'construction' })).toBe(true)
    expect(estFermeAPied({ highway: 'construction', foot: 'yes' })).toBe(false)
  })

  it('ne tranche pas sur un chemin privé ou une condition', () => {
    expect(estFermeAPied({ highway: 'path', access: 'private' })).toBe(false)
    expect(estFermeAPied({ highway: 'path', 'access:conditional': 'no @ (Dec 15-Mar 15)' })).toBe(false)
  })

  it('laisse de côté ce qui ne parle que des véhicules', () => {
    // La rue Général de Gaulle (D 523a) et une piste du Finistère, relevées le 29/12.
    expect(estFermeAPied({ highway: 'secondary', foot: 'no' })).toBe(false)
    expect(estFermeAPied({ highway: 'track', access: 'no', motor_vehicle: 'yes' })).toBe(false)
    expect(estFermeAPied({ highway: 'path', foot: 'no', bicycle: 'yes' })).toBe(true)
  })
})

describe('releve', () => {
  it('compte chaque étiquette, les fermés, et ceux qui portent une date', () => {
    const r = releve({
      elements: [
        chemin(1, { highway: 'path', access: 'no', foot: 'designated' }),
        chemin(2, { highway: 'path', access: 'no', check_date: '2026-10-01' }),
        chemin(3, { highway: 'path', foot: 'no' }),
        chemin(4, { highway: 'path' }),
        { type: 'relation', id: 5 },
      ],
    })
    expect(r?.total).toBe(4)
    expect(r?.parEtiquette['access=no']).toHaveLength(2)
    expect(r?.parEtiquette['access=no, sans foot qui l’annule']).toHaveLength(1)
    expect(r?.fermes.map((c) => c.id)).toEqual([2, 3])
    expect(r?.fermesDates).toBe(1)
  })

  it('ne rend jamais zéro pour une réponse absente, interrompue ou vide', () => {
    expect(releve(null)).toBeNull()
    expect(releve({ elements: [chemin(1, {})], remark: 'runtime error' })).toBeNull()
    expect(releve({ elements: [] })).toBeNull()
  })
})
