import { describe, expect, it } from 'vitest'
import * as attributions from '../../src/lib/attribution.ts'
import { ZONES } from '../../src/core/overpass.ts'

/**
 * Un même nom s'écrivait avec deux apostrophes selon la surface (#889). La
 * règle : ce qui se lit porte ’. Le `name` envoyé à Overpass reste celui d'OSM.
 */
describe('les apostrophes de ce qui se lit', () => {
  it('sont typographiques dans les crédits et les libellés de zone', () => {
    const credits = Object.values(attributions)
      .map((v) => (v as { qui?: unknown }).qui)
      .filter((q): q is string => typeof q === 'string')
    expect(credits.length).toBeGreaterThan(10)
    expect([...credits, ...ZONES.map((z) => z.label)].filter((s) => s.includes("'"))).toEqual([])
  })
})
