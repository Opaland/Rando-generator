import { describe, expect, it } from 'vitest'
import { largeurDeLItineraire, largeurLue, phraseDeLargeur } from '../../src/core/largeur.ts'
import { parseOverpassResponse } from '../../src/core/overpass.ts'
import type { LonLat } from '../../src/core/types.ts'

/** Un chemin nord-sud, long de `part` centièmes de degré. */
const chemin = (part: number, width?: string) => ({
  osmWayId: part,
  coords: [[4.5, 45], [4.5, 45 + part / 100]] as LonLat[],
  ...(width === undefined ? {} : { tags: { width } }),
})

describe('largeurLue (#1115)', () => {
  it.each([
    ['1.5', 1.5],
    ['1,5', 1.5],
    [' 2 m ', 2],
    ['0.8m', 0.8],
    ['0', null],
    ['2-3', null],
    ['<1', null],
    ["3'6\"", null],
    ['80 cm', null],
    // Deux chiffres, et les deux bornes, comprises.
    ['12 m', 12],
    ['0.1', 0.1],
    ['30', 30],
    ['30.5', null],
    ['narrow', null],
    // Des centimètres sans unité, et ce qui s'afficherait « 0 m ».
    ['80', null],
    ['150', null],
    ['0.001', null],
    ['', null],
    [undefined, null],
  ])('%j se lit %j', (valeur, attendu) => {
    expect(largeurLue(valeur)).toBe(attendu)
  })
})

describe('les trois états de la largeur', () => {
  it('connue : partout, et la plus petite l’emporte', () => {
    const largeur = largeurDeLItineraire({ ways: [chemin(1, '3'), chemin(1, '1.25')] })
    expect(phraseDeLargeur(largeur)).toBe('Largeur : 1,25 m au plus étroit.')
  })

  it('partielle : la part se compte en longueur, et le reste est dit inconnu', () => {
    // Un chemin sur deux, mais un cinquième de la longueur.
    const largeur = largeurDeLItineraire({ ways: [chemin(1, '0.8'), chemin(4)] })
    expect(largeur.partConnue).toBeCloseTo(0.2, 3)
    expect(phraseDeLargeur(largeur)).toMatch(
      /^Largeur connue sur (19|20) % du parcours : 0,8 m au plus étroit\. Ailleurs, le chemin peut être plus étroit\.$/,
    )
  })

  it('une part infime ne s’arrondit ni à zéro, ni à cent', () => {
    expect(phraseDeLargeur({ minMetres: 1, partConnue: 0.004 })).toContain('moins de 1 %')
    expect(phraseDeLargeur({ minMetres: 1, partConnue: 0.996 })).toContain('sur 99 %')
  })

  it('inconnue : aucune largeur, ou une valeur illisible', () => {
    for (const ways of [[], [chemin(1)], [chemin(1, '2-3')]]) {
      const largeur = largeurDeLItineraire({ ways })
      expect(largeur).toEqual({ minMetres: null, partConnue: 0 })
      expect(phraseDeLargeur(largeur)).toContain('Largeur inconnue.')
    }
  })

  it('la largeur reçue d’Overpass arrive jusqu’au chemin', () => {
    const [itin] = parseOverpassResponse(
      {
        elements: [
          { type: 'way', id: 10, tags: { highway: 'path', width: '0.9' } },
          {
            type: 'relation',
            id: 42,
            tags: { ref: 'PR 1', network: 'lwn', route: 'hiking' },
            members: [
              { type: 'way', ref: 10, role: '', geometry: [{ lat: 45.4, lon: 4.6 }, { lat: 45.41, lon: 4.61 }] },
            ],
          },
        ],
      },
      '2026-12-29T00:00:00Z',
    )
    expect(itin && largeurDeLItineraire(itin)).toEqual({ minMetres: 0.9, partConnue: 1 })
  })
})
