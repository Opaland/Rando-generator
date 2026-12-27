import { describe, it, expect } from 'vitest'
import { seSignale } from '../../src/core/network.ts'

// #800 — à qui la fiche propose de signaler un balisage.
describe('seSignale', () => {
  it('propose pour un itinéraire balisé', () => {
    for (const network of ['GR', 'GRP', 'PR', 'LOCAL'] as const) {
      expect(seSignale({ network })).toBe(true)
    }
  })

  it('ne propose rien sans balisage constaté, ni pour un tracé personnel', () => {
    expect(seSignale({ network: 'INCONNU' })).toBe(false)
    expect(seSignale({ network: 'PERSO' })).toBe(false)
  })

  it('ne propose rien pour un réseau de sentiers : ce n’est pas un sentier', () => {
    expect(seSignale({ network: 'PR', forme: 'reseau' })).toBe(false)
  })
})
