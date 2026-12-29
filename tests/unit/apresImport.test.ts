import { describe, expect, it } from 'vitest'
import { bilanDeLImport } from '../../src/core/apresImport.ts'

/** #769 — « 3 sorties importées. » s'effaçait, le pourcentage était ailleurs. */
const ITINERAIRES = [{}]
type Etat = Parameters<typeof bilanDeLImport>[0]

const etat = (ids: string[], doneMeters: number | null, autres: Partial<Etat> = {}): Etat => ({
  tracks: ids.map((id) => ({ id })),
  itineraries: ITINERAIRES,
  zoneKey: 'pilat',
  matching:
    doneMeters === null
      ? null
      : { global: { doneMeters, totalMeters: 100_000, pct: doneMeters / 1000 } },
  matchingBusy: false,
  demonstration: false,
  ...autres,
})
const dit = (avant: Etat, apres: Etat) => bilanDeLImport(avant, apres)?.phrase

describe('bilanDeLImport', () => {
  it('dit ce qui a avancé sur la zone, et où elle en est', () => {
    expect(dit(etat(['a'], 8_000), etat(['a', 'b', 'c', 'd'], 12_200))).toBe(
      '3 sorties importées : 4,2 km de plus sur les itinéraires de la zone, parcourue à 12,2 %.',
    )
    expect(dit(etat([], 0), etat(['b'], 900))).toBe(
      '1 sortie importée : 900 m de plus sur les itinéraires de la zone, parcourue à 0,9 %.',
    )
  })

  it('dit quand la zone n’a pas avancé, sans dire que la sortie ne compte pas', () => {
    for (const metres of [8_000, 8_004, 7_999]) {
      expect(dit(etat([], 8_000), etat(['b'], metres))).toBe(
        '1 sortie importée. Rien de nouveau sur les itinéraires de la zone chargée.',
      )
    }
  })

  it('compte la première vraie trace après la démonstration, sans chiffrer un gain', () => {
    const demo = etat(['demo-1', 'demo-2', 'demo-3'], 11_900, {
      demonstration: true,
      zoneKey: 'demonstration',
    })
    expect(dit(demo, etat(['vraie'], 2_000, { zoneKey: 'boucles-lyon' }))).toBe(
      '1 sortie importée. La zone est parcourue à 2 %.',
    )
  })

  it.each([
    ['une autre zone est arrivée pendant l’import', { zoneKey: 'loire' }],
    ['la même zone a été rafraîchie', { itineraries: [{}] }],
    ['un calcul tournait déjà', { matchingBusy: true }],
    ['rien n’était encore calculé', { matching: null }],
  ])('ne met pas au compte de l’import ce qui était acquis : %s', (_, autres) => {
    expect(dit(etat(['a'], 1_000, autres), etat(['a', 'b'], 30_000))).toBe(
      '1 sortie importée. La zone est parcourue à 30 %.',
    )
  })

  it('n’avance aucun chiffre tant que le calcul n’est pas fini, ou sur une zone vide', () => {
    const vide = { global: { doneMeters: 0, totalMeters: 0, pct: 0 } }
    for (const autres of [{ matchingBusy: true }, { matching: null }, { matching: vide }]) {
      expect(bilanDeLImport(etat([], 0), etat(['b'], 900, autres))).toEqual({
        phrase: '1 sortie importée.',
        chiffre: false,
      })
    }
  })

  it('sans zone, dit ce qu’il faut pour lire un chiffre', () => {
    const sans = { zoneKey: null, matching: null }
    expect(bilanDeLImport(etat([], null, sans), etat(['b'], null, sans))).toEqual({
      phrase:
        '1 sortie importée. Choisissez une zone, sous « Carte », pour lire votre progression.',
      chiffre: false,
    })
  })

  it('se tait quand rien n’est entré', () => {
    expect(bilanDeLImport(etat(['a'], 1), etat(['a'], 1))).toBeNull()
  })
})
