import { describe, it, expect } from 'vitest'
import { faitsDeGr } from '../../src/core/faitsDeGr.ts'
import { verdictDuTexte, CONSIGNE_GR } from '../../src/core/redactionClaude.ts'
import { buildRelationQuery } from '../../src/core/overpass.ts'
import type { Itinerary, PointOfInterest, TrailWay } from '../../src/core/types.ts'

const M = 1 / 111_320
const LAT = 42

function tronc(id: number, metres: number): TrailWay {
  // Un point tous les 100 m, comme un chemin réel : le refuge se cale sur
  // le point du tracé le plus proche.
  const coords: [number, number][] = []
  for (let d = 0; d <= metres; d += 100) coords.push([9, LAT + d * M])
  return { osmWayId: id, coords }
}

function gr(metres: number): Itinerary {
  return {
    osmRelationId: 7,
    ref: 'GR 20',
    name: 'GR 20 Principale',
    network: 'GR',
    ways: [tronc(1, metres)],
    totalMeters: metres,
    fetchedAt: '2026-12-25T00:00:00Z',
  }
}

function poi(kind: PointOfInterest['kind'], metres: number, name: string | null = null, lonDecalage = 0): PointOfInterest {
  return { id: `node/${kind}${metres}${lonDecalage}`, kind, name, lat: LAT + metres * M, lon: 9 + lonDecalage, details: {} as PointOfInterest['details'] }
}

describe('faitsDeGr', () => {
  it('découpe en étapes et cale sur un refuge, avec son nom', () => {
    const faits = faitsDeGr(gr(60_000), [poi('hut', 18_000, 'Refuge de l’Ortu')], true)
    expect(faits?.ref).toBe('GR 20')
    expect(faits?.etapes).toHaveLength(3)
    expect(faits?.etapes[0]).toEqual({ etape: 1, km: 18, couchage: 'Refuge de l’Ortu' })
    expect(faits?.etapes[1]?.couchage).toBeNull()
    expect(faits?.km).toBeCloseTo(60, 0)
  })

  it('compte les points d’eau à portée du tracé, pas les lointains', () => {
    const faits = faitsDeGr(gr(60_000), [poi('water', 1_000), poi('water', 2_000), poi('water', 3_000, null, 0.1)], true)
    expect(faits?.pointsDEau).toBe(2)
  })

  it('tait le nombre de points d’eau quand la réponse Overpass était coupée', () => {
    const faits = faitsDeGr(gr(60_000), [poi('water', 1_000)], false)
    expect(faits?.pointsDEau).toBeNull()
  })

  it('rend null pour un itinéraire trop court pour avoir des étapes', () => {
    expect(faitsDeGr(gr(20_000), [], true)).toBeNull()
  })

  it('les nombres des faits sont ceux qu’un texte peut citer', () => {
    const faits = faitsDeGr(gr(60_000), [poi('hut', 18_000, 'Refuge')], true)
    expect(verdictDuTexte('Trois étapes, la première de 18 km.', faits).montrable).toBe(true)
    expect(verdictDuTexte('La première étape fait 25 km.', faits).montrable).toBe(false)
  })
})

describe('la consigne et la requête d’un GR', () => {
  it('la consigne reprend les règles des nombres et interdit de dire qu’il manque un couchage', () => {
    expect(CONSIGNE_GR).toContain('Règles absolues')
    expect(CONSIGNE_GR).toContain('couchage à null')
  })
  it('interroge la relation par son identifiant, avec les tags des chemins', () => {
    const q = buildRelationQuery(12484370)
    expect(q).toContain('relation(12484370)')
    expect(q).toContain('out meta geom')
    expect(q).toContain('way(r.itineraires)')
  })
})
