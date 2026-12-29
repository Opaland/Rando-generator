// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Map as MaplibreMap } from 'maplibre-gl'
import { versLeMilieuVisible } from '../../src/components/map/ceQuiRecouvre.ts'

/**
 * Le milieu que visent « + », « − » et les centrages (#1038).
 *
 * Les rectangles sont ceux d'une tablette en portrait et en gros texte : la
 * fiche y prend presque toute la carte, en largeur comme en hauteur.
 */
type Boite = [gauche: number, haut: number, droite: number, bas: number]

function poser(testId: string | null, [left, top, right, bottom]: Boite): HTMLElement {
  const element = document.createElement('div')
  if (testId !== null) element.dataset['testid'] = testId
  element.getBoundingClientRect = () =>
    ({ left, top, right, bottom, width: right - left, height: bottom - top }) as DOMRect
  document.body.append(element)
  return element
}

const carte = (boite: Boite) => {
  const cadre = poser(null, boite)
  return { getContainer: () => cadre } as unknown as MaplibreMap
}

let compact = false
beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: compact }))
})
afterEach(() => {
  compact = false
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

describe('le milieu de ce qu’on voit', () => {
  it('reste celui de la carte quand la fiche la couvre de haut en bas', () => {
    const map = carte([390, 72, 820, 1180])
    poser('itinerary-detail', [400, 84, 808, 1104])
    expect(versLeMilieuVisible(map)).toEqual([0, 0])
  })

  it('remonte au-dessus d’une fiche qui n’en prend que le bas', () => {
    const map = carte([0, 60, 390, 844])
    poser('itinerary-detail', [0, 422, 390, 733])
    expect(versLeMilieuVisible(map)).toEqual([0, -(844 - 422) / 2])
  })

  it('passe à gauche des commandes au téléphone, et là seulement (#1077)', () => {
    const map = carte([0, 60, 390, 844])
    poser('demarrer-rapide', [326, 212, 382, 256])
    expect(versLeMilieuVisible(map)).toEqual([0, 0])
    compact = true
    expect(versLeMilieuVisible(map)).toEqual([-(64 + 12 - 48) / 2, 0])
  })
})
