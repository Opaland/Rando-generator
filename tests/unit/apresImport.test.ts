import { describe, expect, it } from 'vitest'
import { bilanDeLImport } from '../../src/core/apresImport.ts'

/** #769 — « 3 traces importées. » s'effaçait, le pourcentage était ailleurs. */
const zone = (doneMeters: number, totalMeters = 100_000) => ({
  doneMeters,
  totalMeters,
  pct: (doneMeters / totalMeters) * 100,
})

describe('bilanDeLImport', () => {
  it('dit ce qui a avancé sur la zone, et où elle en est', () => {
    expect(bilanDeLImport({ ajoutees: 3, avant: zone(8_000), apres: zone(12_200) })).toBe(
      '3 traces importées : 4,2 km de plus sur les itinéraires de la zone, parcourue à 12,2 %.',
    )
  })

  it('part de zéro quand rien n’était compté', () => {
    expect(bilanDeLImport({ ajoutees: 1, avant: null, apres: zone(900) })).toBe(
      '1 trace importée : 900 m de plus sur les itinéraires de la zone, parcourue à 0,9 %.',
    )
  })

  it('dit quand la zone n’a pas avancé, sans dire que la sortie ne compte pas', () => {
    for (const apres of [zone(8_000), zone(8_000.4), zone(7_999)]) {
      expect(bilanDeLImport({ ajoutees: 2, avant: zone(8_000), apres })).toBe(
        '2 traces importées. Rien de nouveau sur les itinéraires de la zone chargée.',
      )
    }
  })

  it('sans zone, dit ce qu’il faut pour lire un chiffre', () => {
    for (const apres of [null, zone(0, 0)]) {
      expect(bilanDeLImport({ ajoutees: 1, avant: null, apres })).toBe(
        '1 trace importée. Choisissez une zone, sous « Carte », pour lire votre progression.',
      )
    }
  })
})
