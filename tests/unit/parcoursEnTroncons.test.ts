import { describe, expect, it } from 'vitest'
import { runMatching } from '../../src/core/matching.ts'
import { parseOverpassResponse } from '../../src/core/overpass.ts'
import {
  avancementDuParcours,
  grouperLesTroncons,
  nomDuTroncon,
  texteDesParcours,
} from '../../src/core/parcoursEnTroncons.ts'
import type { Itinerary, PartieDe } from '../../src/core/types.ts'
import gr70 from '../fixtures/overpass/gr70.json'
import { makeItinerary, straightLine } from '../fixtures/synthetic.ts'

/**
 * Le GR comme un seul objet dans la liste (#912) : ses tronçons ensemble,
 * dans l'ordre où on les marche, et un total fait / restant.
 */

const GR = (rang: number, id = 900, ref: string | null = 'GR 900'): PartieDe => ({
  osmRelationId: id,
  ref,
  name: 'Le Grand Tour',
  rang,
})

function troncon(
  id: number,
  partieDe: PartieDe[],
  extremites?: [string, string],
  metres = 1_000,
): Itinerary {
  return {
    ...makeItinerary(id, [
      { osmWayId: id * 10, coords: straightLine(4 + id * 0.05, 45, metres, 100) },
    ]),
    ref: null,
    name: `Part ${String(id)}`,
    partieDe,
    ...(extremites ? { extremites: { depart: extremites[0], arrivee: extremites[1] } } : {}),
  }
}

const ids = (its: Itinerary[]) => its.map((i) => i.osmRelationId)

describe('grouperLesTroncons', () => {
  it('range le vrai GR 70 du Puy à Alès, dans l’ordre de la marche', () => {
    const itineraires = parseOverpassResponse(gr70, 'x')
    const { parcours, seuls } = grouperLesTroncons(itineraires)
    expect(seuls).toEqual([])
    expect(parcours).toHaveLength(1)
    expect(parcours[0]?.ref).toBe('GR 70')
    // OSM range « Liaison 1 » (Le Puy – Le Monastier) en onzième, après les
    // étapes : l'ordre des membres ne suffit pas, les villes le corrigent.
    // La variante sans extrémités vient après, elle n'est pas une étape.
    expect(parcours[0]?.troncons.map(nomDuTroncon)).toEqual([
      'Le Puy-en-Velay – Le Monastier-sur-Gazeille',
      'Le Monastier-sur-Gazeille – Le Bouchet-Saint-Nicolas',
      'Le Bouchet-Saint-Nicolas – Langogne',
      'Langogne – Luc',
      'Luc – La Bastide-Puylaurent',
      'La Bastide-Puylaurent – Le Bleymard',
      'Le Bleymard – Le Pont-de-Montvert',
      'Le Pont-de-Montvert – Florac',
      'Florac – Saint-Germain-de-Calberte',
      'Saint-Germain-de-Calberte – Saint-Jean-du-Gard',
      'Saint-Jean-du-Gard – Alès',
      'Chemin de Stevenson - Part 9/2 - utilisée',
    ])
  })

  it('suit le rang d’OSM quand les tronçons n’ont pas d’extrémités', () => {
    const { parcours } = grouperLesTroncons([
      troncon(1, [GR(2)]),
      troncon(2, [GR(0)]),
      troncon(3, [GR(1)]),
    ])
    expect(ids(parcours[0]?.troncons ?? [])).toEqual([2, 3, 1])
  })

  it('range la variante après l’étape qu’elle double, pas à sa place', () => {
    const { parcours } = grouperLesTroncons([
      troncon(1, [GR(0)], ['A', 'B']),
      troncon(2, [GR(1)], ['B', 'C']),
      troncon(3, [GR(2)], ['C', 'D']),
      troncon(4, [GR(3)], ['B', 'C']),
    ])
    expect(ids(parcours[0]?.troncons ?? [])).toEqual([1, 2, 3, 4])
  })

  it('n’en perd aucun quand le parcours est une boucle', () => {
    const { parcours } = grouperLesTroncons([
      troncon(1, [GR(1)], ['B', 'C']),
      troncon(2, [GR(2)], ['C', 'A']),
      troncon(3, [GR(0)], ['A', 'B']),
    ])
    expect(ids(parcours[0]?.troncons ?? [])).toEqual([3, 1, 2])
  })

  it('laisse seul le tronçon dont le parcours n’en a pas d’autre ici', () => {
    const { parcours, seuls } = grouperLesTroncons([
      troncon(1, [GR(0)]),
      troncon(2, []),
    ])
    expect(parcours).toEqual([])
    expect(ids(seuls)).toEqual([1, 2])
  })

  it('laisse à chaque parcours tous ses tronçons, partagés compris', () => {
    // Dans le Rhône, le Tour des Coteaux du Lyonnais partage trois de ses six
    // tronçons avec celui des Monts : n'en garder que trois annonçait 49,7 km
    // et « 3 tronçons chargés », faux tous les deux.
    const autre = (rang: number) => GR(rang, 901, 'GR 901')
    const { parcours, seuls } = grouperLesTroncons([
      troncon(1, [autre(0), GR(0)]),
      troncon(2, [GR(1)]),
      troncon(4, [autre(1)]),
      troncon(5, []),
    ])
    expect(parcours.map((p) => [p.osmRelationId, ids(p.troncons)])).toEqual([
      [901, [1, 4]],
      [900, [1, 2]],
    ])
    expect(ids(seuls)).toEqual([5])
  })
})

describe('avancementDuParcours', () => {
  it('compte une fois le chemin que deux tronçons partagent', () => {
    const partage = { osmWayId: 1, coords: straightLine(4, 45, 1_000, 100) }
    const a = makeItinerary(1, [partage])
    const b = makeItinerary(2, [
      partage,
      { osmWayId: 2, coords: straightLine(4.2, 45, 1_000, 100) },
    ])
    const { samples } = runMatching([a, b], partage.coords, {
      toleranceMeters: 50,
      computedAt: 'x',
    })
    const { total, fait, pct } = avancementDuParcours([a, b], samples)
    expect(total).toBeCloseTo(2_000, 0)
    expect(fait).toBeCloseTo(1_000, 0)
    expect(pct).toBeCloseTo(50, 5)
  })

  it('dit zéro, pas NaN, sans aucune trace', () => {
    const a = makeItinerary(1, [{ osmWayId: 1, coords: straightLine(4, 45, 1_000, 100) }])
    expect(avancementDuParcours([a], [])).toMatchObject({ fait: 0, pct: 0 })
  })
})

describe('les noms', () => {
  it('nomme un tronçon par ses villes, sinon par son nom', () => {
    expect(nomDuTroncon(troncon(1, [], ['Luc', 'Langogne']))).toBe('Luc – Langogne')
    expect(nomDuTroncon(troncon(1, []))).toBe('Part 1')
  })

  it('laisse retrouver un tronçon par le numéro de son parcours et par ses villes', () => {
    const texte = texteDesParcours(troncon(1, [GR(0)], ['Tignes', 'Briançon']))
    expect(texte).toContain('GR 900')
    expect(texte).toContain('Le Grand Tour')
    expect(texte).toContain('Tignes')
  })
})
