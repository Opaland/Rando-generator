import { describe, it, expect } from 'vitest'
import { emprise, empriseDesNouvelles } from '../../src/core/emprise.ts'
import type { LonLat } from '../../src/core/types.ts'

/**
 * Cadrer une trace ouverte ou importée (#743, audit du 02/12, U7) : avant,
 * la carte restait où elle était, et la trace y faisait quelques pixels.
 */
describe('emprise', () => {
  it('rend le rectangle qui contient tous les points', () => {
    const points: LonLat[] = [
      [4.5, 45.4],
      [4.7, 45.2],
      [4.6, 45.5],
    ]
    expect(emprise(points)).toEqual([
      [4.5, 45.2],
      [4.7, 45.5],
    ])
  })

  it('ne rend rien sans point : rien à cadrer', () => {
    expect(emprise([])).toBeNull()
  })
})

describe('empriseDesNouvelles', () => {
  const trace = (id: string, points: LonLat[]) => ({ id, points })

  it('cadre les seules traces arrivées, et toutes ensemble', () => {
    const avant = [trace('a', [[0, 0], [1, 1]])]
    const apres = [
      ...avant,
      trace('b', [[4.5, 45.4], [4.6, 45.5]]),
      trace('c', [[4.4, 45.3]]),
    ]
    expect(empriseDesNouvelles(avant, apres)).toEqual([
      [4.4, 45.3],
      [4.6, 45.5],
    ])
  })

  it('ne cadre rien quand aucune trace n’est arrivée (doublons, erreurs)', () => {
    const avant = [trace('a', [[0, 0]])]
    expect(empriseDesNouvelles(avant, avant)).toBeNull()
  })
})
