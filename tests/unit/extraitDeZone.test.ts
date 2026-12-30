import { describe, it, expect } from 'vitest'
import {
  annoncerLaTaille,
  ecrireLExtrait,
  relireLExtrait,
  tailleAnnoncee,
  FORMAT_EXTRAIT,
} from '../../src/core/extraitDeZone.ts'
import { SCHEMA_ZONE, type CachedZone } from '../../src/db/database.ts'
import { parseOverpassResponse } from '../../src/core/overpass.ts'
import reponse from '../fixtures/overpass/pilat.json' with { type: 'json' }
import extrait from '../fixtures/extraits/pilat.json' with { type: 'json' }
import type { Itinerary } from '../../src/core/types.ts'

const PARTAGE = {
  osmWayId: 11,
  // Sept décimales, et une longitude négative : la Bretagne en est faite.
  coords: [
    [-4.4860091, 48.3903943],
    [-4.4860087, 48.3904],
    [-4.3, 48.41],
  ] as [number, number][],
  tags: { surface: 'gravel' },
}

function itineraire(id: number, ways: Itinerary['ways']): Itinerary {
  return {
    osmRelationId: id,
    ref: 'GR 34',
    name: null,
    network: 'GR',
    ways,
    totalMeters: 1234.567,
    fetchedAt: '2026-12-21T04:00:00.000Z',
    extremites: { depart: 'A', arrivee: 'B' },
    partieDe: [{ osmRelationId: 9, ref: 'GR 34', name: null, rang: 0 }],
  }
}

const ZONE: CachedZone = {
  zoneKey: 'finistere',
  label: 'Finistère',
  fetchedAt: '2026-12-21T04:00:00.000Z',
  schema: SCHEMA_ZONE,
  partielle: false,
  perdues: 2,
  itineraries: [
    itineraire(1, [PARTAGE, { osmWayId: 12, coords: [[0.1, 45], [0.3, 45.0000001]] }]),
    itineraire(2, [PARTAGE]),
  ],
}

describe('l’extrait de zone (#915)', () => {
  it('annonce sa taille exacte sans rien changer à la zone, même deux fois (#1111)', () => {
    const texte = ecrireLExtrait(ZONE)
    const annonce = annoncerLaTaille(annoncerLaTaille(texte))
    expect(tailleAnnoncee(annonce)).toBe(new TextEncoder().encode(annonce).byteLength)
    expect(relireLExtrait(annonce, 'finistere')).toEqual(relireLExtrait(texte, 'finistere'))
    expect(tailleAnnoncee(texte)).toBeNull()
  })

  it('garde la fermeture d’un chemin et sa date (#1101)', () => {
    const fermeture = { motif: 'acces', date: '2025-11-12', source: 'modification' } as const
    const zone = { ...ZONE, itineraries: [itineraire(1, [{ ...PARTAGE, fermeture }])] }
    const relu = relireLExtrait(ecrireLExtrait(zone), 'finistere')
    expect(relu?.itineraries[0]?.ways[0]?.fermeture).toEqual(fermeture)
  })

  it('rend exactement ce qu’on lui a confié', () => {
    expect(relireLExtrait(ecrireLExtrait(ZONE), 'finistere')).toEqual(ZONE)
  })

  it('nomme sa source et sa licence', () => {
    expect(ecrireLExtrait(ZONE)).toMatch(/contributeurs OpenStreetMap — ODbL/)
  })

  it('n’écrit qu’une fois un chemin partagé', () => {
    expect(ecrireLExtrait(ZONE).match(/gravel/g)).toHaveLength(1)
  })

  it.each([
    ['une page servie à la place du fichier', '<!doctype html><title>Sentiers</title>'],
    ['un JSON qui n’en est pas un', 'null'],
    ['un autre format', ecrireLExtrait(ZONE).replace(`"format":${String(FORMAT_EXTRAIT)}`, '"format":99')],
    ['un chemin qui manque', ecrireLExtrait(ZONE).replace('"chemins":[0]', '"chemins":[7]')],
  ])('refuse %s', (_, texte) => {
    expect(relireLExtrait(texte, 'finistere')).toBeNull()
  })

  it('refuse l’extrait d’une autre zone', () => {
    expect(relireLExtrait(ecrireLExtrait(ZONE), 'gers')).toBeNull()
  })

  // L'e2e sert cette fixture : si le format bouge, elle doit bouger avec lui.
  it('écrit la fixture que les parcours e2e servent', () => {
    const fetchedAt = '2026-12-21T04:00:00.000Z'
    const zone: CachedZone = {
      zoneKey: 'pilat',
      label: 'Pilat',
      fetchedAt,
      schema: SCHEMA_ZONE,
      partielle: false,
      perdues: 0,
      itineraries: parseOverpassResponse(reponse, fetchedAt),
    }
    expect(JSON.parse(ecrireLExtrait(zone))).toEqual(extrait)
  })
})
