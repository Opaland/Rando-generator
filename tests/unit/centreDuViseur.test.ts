import { describe, it, expect } from 'vitest'
import { centreDuViseur } from '../../src/lib/centreDuViseur.ts'
import type { Rect } from '../../src/lib/mapPadding.ts'

/** Où le tracé au clavier pose l'étape (#758) : au milieu de ce qu'on voit. */
const rect = (left: number, top: number, right: number, bottom: number): Rect => ({
  left,
  top,
  right,
  bottom,
  width: right - left,
})

describe('centreDuViseur', () => {
  // Au bureau, la carte commence après la colonne et sous l'en-tête.
  const bureau = rect(390, 60, 1280, 800)

  it('vise le milieu de la carte, compté depuis son propre coin', () => {
    expect(centreDuViseur(bureau, {})).toEqual({ x: 445, y: 370 })
  })

  it('y reste quand le panneau ne couvre qu’un coin', () => {
    const panneau = rect(928, 300, 1268, 770)
    expect(centreDuViseur(bureau, { panneau })).toEqual({ x: 445, y: 370 })
  })

  it('passe à gauche du panneau quand il atteint le milieu (1 024 px)', () => {
    const carte = rect(390, 60, 1024, 800)
    const panneau = rect(672, 200, 1012, 770)
    expect(centreDuViseur(carte, { panneau })).toEqual({ x: 141, y: 370 })
  })

  it('s’écarte aussi d’un panneau qui ne ferait que mordre sur le viseur', () => {
    // Le milieu est à x = 835 : le panneau commence 10 px plus loin.
    const panneau = rect(845, 100, 1268, 770)
    expect(centreDuViseur(bureau, { panneau })).toEqual({ x: 227.5, y: 370 })
  })

  const telephone = rect(0, 60, 390, 844)
  const feuille = rect(0, 736, 390, 788)

  it('au téléphone, passe au-dessus du panneau, sous la légende', () => {
    const panneau = rect(0, 276, 390, 736)
    expect(centreDuViseur(telephone, { panneau, feuille })).toEqual({ x: 195, y: 108 })
    const legende = rect(8, 68, 330, 116)
    expect(centreDuViseur(telephone, { panneau, feuille, legende })).toEqual({ x: 195, y: 136 })
  })

  it('suit la feuille à mi-hauteur', () => {
    expect(centreDuViseur(telephone, { feuille: rect(0, 400, 390, 788) })).toEqual({
      x: 195,
      y: 170,
    })
  })

  it('garde le milieu de la carte quand tout est couvert', () => {
    const panneau = rect(0, 276, 390, 736)
    expect(centreDuViseur(telephone, { panneau, feuille: rect(0, 60, 390, 788) })).toEqual({
      x: 195,
      y: 392,
    })
  })
})
