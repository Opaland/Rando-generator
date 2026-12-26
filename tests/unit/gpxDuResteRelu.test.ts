// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { parseGpx } from '../../src/core/gpx.ts'
import { gpxDuReste } from '../../src/core/gpxExport.ts'
import type { LonLat } from '../../src/core/types.ts'

/**
 * Le fichier de « ce qu'il reste » (#801) est fait pour une montre, mais le
 * premier lecteur qu'on peut interroger est Sentiers lui-même : s'il ne
 * retrouve pas une coupure par portion, une autre application reliera ce
 * qu'on n'a pas à marcher d'une traite.
 */
const PORTIONS: LonLat[][] = [
  [
    [4.5, 45.4],
    [4.505, 45.401],
    [4.51, 45.402],
  ],
  [
    [4.6, 45.5],
    [4.61, 45.5],
  ],
]

describe('gpxDuReste, relu par parseGpx', () => {
  it('rend les mêmes points, et une coupure au début de chaque portion', () => {
    const gpx = gpxDuReste({
      name: 'GR 7',
      portions: PORTIONS,
      attribution: null,
      createdAt: '2026-12-26T10:00:00.000Z',
    })
    const relu = parseGpx(gpx, new DOMParser())
    expect(relu.points).toEqual(PORTIONS.flat())
    expect(relu.debutsDeSegment).toEqual([3])
  })
})
