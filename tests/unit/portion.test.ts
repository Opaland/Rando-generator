import { describe, it, expect } from 'vitest'
import { portionQuiAvanceLePlus } from '../../src/core/portion.ts'
import { resumeObjectif } from '../../src/core/objectifs.ts'
import type { Itinerary, LonLat, Sample } from '../../src/core/types.ts'

/** Un itinéraire de chemins horizontaux ; `departs` place chacun (en degrés). */
function itineraire(departs: number[]): Itinerary {
  return {
    osmRelationId: 1,
    ref: 'GR 7',
    name: null,
    network: 'GR',
    ways: departs.map((lon, i) => ({
      osmWayId: 10 + i,
      coords: [[lon, 45.4], [lon + 0.01, 45.4]] as LonLat[],
    })),
    totalMeters: 0,
    fetchedAt: '2026-08-20T00:00:00Z',
  }
}

/** `x` fait, `.` à faire, un échantillon tous les 100 m du chemin. */
function echantillons(wayId: number, depart: number, motif: string): Sample[] {
  return Array.from(motif).map((c, i) => ({
    lon: depart + i * 0.001,
    lat: 45.4,
    wayId,
    itineraryIds: [1],
    done: c === 'x',
  }))
}

const options = { distanceMetres: 400, traversee: true, stepMeters: 100 }

describe('portionQuiAvanceLePlus (#802)', () => {
  it('prend la fenêtre qui contient le plus de mètres non parcourus', () => {
    const p = portionQuiAvanceLePlus(
      itineraire([4.5]),
      echantillons(10, 4.5, 'x..xxx...x.x'),
      options,
    )
    expect(p?.portionMetres).toBe(400)
    expect(p?.gagnesMetres).toBe(300)
    expect(p?.depart).toEqual([4.505, 45.4])
    expect(p?.arrivee).toEqual([4.508, 45.4])
  })

  it('en aller-retour, ne va qu’à la moitié de la distance', () => {
    const p = portionQuiAvanceLePlus(itineraire([4.5]), echantillons(10, 4.5, '......'), {
      ...options,
      traversee: false,
    })
    expect(p?.portionMetres).toBe(200)
    expect(p?.marcheMetres).toBe(400)
  })

  it('annonce le gain que la progression comptera', () => {
    const itin = itineraire([4.5])
    const samples = echantillons(10, 4.5, 'x.......xx')
    const p = portionQuiAvanceLePlus(itin, samples, options)
    const apres = samples.map((s, i) => (i >= 1 && i <= 4 ? { ...s, done: true } : s))
    expect(p?.gagnePct).toBeCloseTo(
      resumeObjectif(itin, apres, 100).pct - resumeObjectif(itin, samples, 100).pct,
    )
    expect(p?.gagnePct).toBeCloseTo(40)
  })

  it('n’enjambe pas une coupure du balisage', () => {
    // Deux chemins à des kilomètres l'un de l'autre : 200 m puis 300 m.
    const p = portionQuiAvanceLePlus(
      itineraire([4.5, 4.7]),
      [...echantillons(10, 4.5, '..'), ...echantillons(11, 4.7, '...')],
      options,
    )
    expect(p?.portionMetres).toBe(300)
    expect(p?.gagnesMetres).toBe(300)
  })

  it('enchaîne deux chemins qui se touchent, même dessinés à rebours', () => {
    const itin = itineraire([4.5, 4.51])
    itin.ways[1]!.coords.reverse()
    const p = portionQuiAvanceLePlus(
      itin,
      // Le second part de son extrémité est : ses « à faire » sont au bout, à la jonction.
      [...echantillons(10, 4.5, 'xxxxxxxx..'), ...echantillons(11, 4.52, 'xxxxxxxx..').map(
        (s, i) => ({ ...s, lon: 4.52 - i * 0.001 }),
      )],
      options,
    )
    expect(p?.gagnesMetres).toBe(400)
  })

  it('ne propose rien quand tout est fait', () => {
    expect(
      portionQuiAvanceLePlus(itineraire([4.5]), echantillons(10, 4.5, 'xxxx'), options),
    ).toBeNull()
  })
})
