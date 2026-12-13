import { describe, it, expect } from 'vitest'
import { fillElevationGaps } from '../../src/core/elevation.ts'

/**
 * #836, relecture adverse : le profil d'un enregistrement garde toutes ses
 * positions, et ses altitudes manquantes (`null`). `fillElevationGaps`
 * recopiait et retournait la liste des altitudes connues pour **chaque**
 * trou : quadratique — 40 000 points à 10 % de trous prenaient 766 ms, et
 * deux jours à 1 Hz figeaient l'écran de l'enregistrement plusieurs
 * secondes à chaque position.
 *
 * Le budget de 500 ms est un jugement, pas une mesure de produit : un
 * calcul linéaire tient en quelques millisecondes, le quadratique en
 * dizaines de secondes à cette taille. Il ne sépare que les deux ordres de
 * grandeur (§2 : ne change aucun calcul).
 */
describe('fillElevationGaps — performance', () => {
  it('comble 200 000 altitudes à 10 % de trous en moins de 500 ms', () => {
    const altitudes = Array.from({ length: 200_000 }, (_, i) => (i % 10 === 3 ? null : 500 + (i % 700)))
    const debut = performance.now()
    const comble = fillElevationGaps(altitudes)
    const duree = performance.now() - debut
    expect(comble).toHaveLength(200_000)
    expect(comble.every((v) => Number.isFinite(v))).toBe(true)
    expect(duree).toBeLessThan(500)
  })
})
