import { describe, it, expect } from 'vitest'
import { portionQuiAvanceLePlus } from '../../src/core/portion.ts'
import { resumeObjectif } from '../../src/core/objectifs.ts'
import type { Itinerary, LonLat, Sample } from '../../src/core/types.ts'

/** 100 m en degrés de longitude à 45,4° nord. */
const PAS = 0.00128081
const est = (n: number) => 4.5 + n * PAS

interface Chemin {
  id: number
  coords: LonLat[]
  samples: Sample[]
}

/**
 * Un chemin droit partant de `depart` (en pas de 100 m). `x` fait, `.` à
 * faire : un échantillon tous les 100 m. `metres` règle sa longueur réelle.
 */
function chemin(id: number, depart: number, motif: string, metres = motif.length * 100): Chemin {
  return {
    id,
    coords: [
      [est(depart), 45.4],
      [est(depart + metres / 100), 45.4],
    ],
    samples: Array.from(motif).map((c, i) => ({
      lon: est(depart + i),
      lat: 45.4,
      wayId: id,
      itineraryIds: [1],
      done: c === 'x',
      // Comme `buildSamples` : sa part de la longueur du chemin (#971).
      metres: metres / motif.length,
    })),
  }
}

function monter(...chemins: Chemin[]): [Itinerary, Sample[]] {
  return [
    {
      osmRelationId: 1,
      ref: 'GR 7',
      name: null,
      network: 'GR',
      ways: chemins.map((c) => ({ osmWayId: c.id, coords: c.coords })),
      totalMeters: 0,
      fetchedAt: '2026-08-20T00:00:00Z',
    },
    chemins.flatMap((c) => c.samples),
  ]
}

const options = { distanceMetres: 400, traversee: true, stepMeters: 100 }
const proposer = (chemins: Chemin[], choix = options) =>
  portionQuiAvanceLePlus(...monter(...chemins), choix)

describe('portionQuiAvanceLePlus (#802)', () => {
  it('prend la fenêtre qui contient le plus de mètres non parcourus', () => {
    const p = proposer([chemin(10, 0, 'x..xxx...x.x')])
    expect(p?.gagnesMetres).toBeCloseTo(300, 0)
    expect(p?.depart).toEqual([est(6), 45.4])
    expect(p?.arrivee).toEqual([est(8), 45.4])
  })

  it('ne fait pas marcher ce qui est déjà fait aux deux bouts', () => {
    const p = proposer([chemin(10, 0, 'xx..xx')], { ...options, distanceMetres: 600 })
    expect(p?.portionMetres).toBeCloseTo(200, 0)
    expect(p?.depart).toEqual([est(2), 45.4])
  })

  it('en aller-retour, ne va qu’à la moitié de la distance', () => {
    const p = proposer([chemin(10, 0, '......')], { ...options, traversee: false })
    expect(p?.portionMetres).toBeCloseTo(200, 0)
    expect(p?.marcheMetres).toBeCloseTo(400, 0)
  })

  it('compte la longueur réelle des chemins, pas un pas par échantillon', () => {
    // Quatre chemins de 250 m, trois échantillons chacun : 300 m « au pas »,
    // donc 1 200 m pour 1 000 de chemin.
    const chemins = [0, 1, 2, 3].map((i) => chemin(10 + i, i * 2.5, '...', 250))
    const p = proposer(chemins, { ...options, distanceMetres: 2_000 })
    expect(p?.marcheMetres).toBeCloseTo(1_000, 0)
  })

  it('annonce le gain que la progression comptera', () => {
    const [itin, samples] = monter(chemin(10, 0, 'x.......xx'))
    const p = portionQuiAvanceLePlus(itin, samples, options)
    const apres = samples.map((s, i) => (i >= 1 && i <= 4 ? { ...s, done: true } : s))
    expect(p?.gagnePct).toBeCloseTo(
      resumeObjectif(itin, apres, 100).pct - resumeObjectif(itin, samples, 100).pct,
    )
    expect(p?.gagnePct).toBeCloseTo(40)
  })

  it('n’enjambe pas une coupure du balisage', () => {
    const p = proposer([chemin(10, 0, '..'), chemin(11, 200, '...')])
    expect(p?.portionMetres).toBeCloseTo(300, 0)
    expect(p?.gagnesMetres).toBeCloseTo(300, 0)
  })

  it('enchaîne deux chemins qui se touchent, même dessinés à rebours', () => {
    // Le second part de son extrémité est : ses « à faire » sont à la jonction.
    const second = chemin(11, 10, 'xxxxxxxx..')
    second.coords.reverse()
    second.samples.forEach((s, i) => {
      s.lon = est(20 - i)
    })
    const p = proposer([chemin(10, 0, 'xxxxxxxx..'), second])
    expect(p?.gagnesMetres).toBeCloseTo(400, 0)
  })

  it('sur une boucle, passe par le point de départ', () => {
    const aller = chemin(10, 0, '..xxxxxx')
    const retour = chemin(11, 0, 'xxxxxx..')
    // Le retour repasse un peu au nord et se referme sur le départ.
    retour.coords = [[est(8), 45.4], [est(4), 45.4005], [est(0), 45.4]]
    const p = proposer([aller, retour], { ...options, distanceMetres: 500 })
    expect(p?.gagnesMetres).toBeGreaterThan(350)
  })

  it('dit si elle passe par un tronçon fermé, sans changer de portion (#1104)', () => {
    const [itin, samples] = monter(chemin(1, 0, '..........'), chemin(2, 10, 'xxxxx'))
    const fermer = (id: number) => ({
      ...itin,
      ways: itin.ways.map((w) =>
        w.osmWayId === id ? { ...w, fermeture: { motif: 'pied' as const } } : w,
      ),
    })
    const choix = { distanceMetres: 500, traversee: true }
    const libre = portionQuiAvanceLePlus(itin, samples, choix)
    expect(libre?.ferme).toBe(false)
    expect(portionQuiAvanceLePlus(fermer(1), samples, choix)).toEqual({ ...libre, ferme: true })
    // Fermé, mais hors de la portion proposée.
    expect(portionQuiAvanceLePlus(fermer(2), samples, choix)?.ferme).toBe(false)
  })

  it('ne propose rien quand tout est fait', () => {
    expect(proposer([chemin(10, 0, 'xxxx')])).toBeNull()
  })
})
