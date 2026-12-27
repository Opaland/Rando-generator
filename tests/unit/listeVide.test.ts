import { describe, expect, it } from 'vitest'
import { criteresAElargir, phraseDeListeVide } from '../../src/core/listeVide.ts'

const pair = (n: number) => n % 2 === 0
const grand = (n: number) => n > 10

describe('quel critère vide la liste (#744)', () => {
  it('nomme le seul critère qui, relâché, rend des résultats', () => {
    const criteres = [
      { nom: 'la longueur', passe: grand },
      { nom: 'la forme', passe: pair },
    ]
    // 3 passe ni l'un ni l'autre, 4 est pair mais petit.
    expect(criteresAElargir([3, 4], criteres)).toEqual(['la longueur'])
  })

  it('les nomme tous quand chacun suffit', () => {
    const criteres = [
      { nom: 'la longueur', passe: grand },
      { nom: 'la forme', passe: pair },
    ]
    expect(criteresAElargir([3 + 10, 4], criteres)).toEqual(['la longueur', 'la forme'])
  })

  it('n’en nomme aucun quand aucun ne suffit seul', () => {
    const criteres = [
      { nom: 'la longueur', passe: grand },
      { nom: 'la forme', passe: pair },
    ]
    expect(criteresAElargir([3], criteres)).toEqual([])
    expect(phraseDeListeVide([])).toContain('Élargissez les critères')
  })

  it('dit lequel', () => {
    expect(phraseDeListeVide(['la forme'])).toBe(
      'Aucun itinéraire ne correspond. Élargissez la forme — ou chargez une zone voisine.',
    )
    expect(phraseDeListeVide(['la forme', 'la durée'])).toContain('la forme ou la durée')
  })
})
