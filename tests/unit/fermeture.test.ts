import { describe, expect, it } from 'vitest'
import { cheminsFermes, fermetureDuChemin, motifDeFermeture } from '../../src/core/fermeture.ts'
import {
  buildAroundQuery,
  buildRefQuery,
  buildZoneQuery,
  parseOverpassResponse,
} from '../../src/core/overpass.ts'

/** Ce qu'OpenStreetMap dit d'une fermeture à pied (#1100, #1101). */
describe('motifDeFermeture', () => {
  it.each([
    ['travaux', { highway: 'construction' }],
    ['pied', { highway: 'path', foot: 'no' }],
    ['acces', { highway: 'path', access: 'no' }],
    // Un vélo admis n'ouvre rien à pied quand `foot=no` parle du marcheur.
    ['pied', { highway: 'path', foot: 'no', bicycle: 'yes' }],
  ])('%s', (motif, tags) => {
    expect(motifDeFermeture(tags)).toBe(motif)
  })

  it.each(['path', 'footway', 'track', 'steps', 'bridleway'])('lit access=no sur %s', (highway) => {
    expect(motifDeFermeture({ highway, access: 'no' })).toBe('acces')
  })

  it.each(['yes', 'designated', 'permissive', 'destination', 'official'])(
    'foot=%s l’emporte sur access=no et sur les travaux',
    (foot) => {
      expect(motifDeFermeture({ highway: 'path', access: 'no', foot })).toBeNull()
      expect(motifDeFermeture({ highway: 'construction', foot })).toBeNull()
    },
  )

  it.each([
    ['rien', {}],
    ['un chemin privé', { highway: 'path', access: 'private' }],
    ['une condition', { highway: 'path', 'access:conditional': 'no @ (Dec 15-Mar 15)' }],
    // La rue Général de Gaulle (D 523a) et une piste du Finistère, relevées le 29/12.
    ['la chaussée d’une route', { highway: 'secondary', foot: 'no' }],
    ['une route interdite', { highway: 'residential', access: 'no' }],
    ['une piste ouverte aux voitures', { highway: 'track', access: 'no', motor_vehicle: 'yes' }],
    ['une voie cyclable', { highway: 'path', access: 'no', bicycle: 'designated' }],
    ['un couloir de bus', { highway: 'track', access: 'no', psv: 'yes' }],
    ['une piste cavalière', { highway: 'bridleway', access: 'no', horse: 'designated' }],
    ['un ancien chemin', { 'abandoned:highway': 'path' }],
  ])('écarte %s', (_, tags) => {
    expect(motifDeFermeture(tags)).toBeNull()
  })
})

describe('fermetureDuChemin', () => {
  const ferme = { highway: 'path', access: 'no' }

  it('prend check_date, et sinon la dernière modification, en disant laquelle', () => {
    expect(fermetureDuChemin({ ...ferme, check_date: '2026-10-01' }, '2026-10-02T08:00:00Z')).toEqual({
      motif: 'acces',
      date: '2026-10-01',
      source: 'verification',
    })
    expect(fermetureDuChemin(ferme, '2025-11-12T09:30:00Z')).toEqual({
      motif: 'acces',
      date: '2025-11-12',
      source: 'modification',
    })
    expect(fermetureDuChemin(ferme)).toEqual({ motif: 'acces' })
  })

  it('accepte une vérification du jour même de la modification', () => {
    expect(fermetureDuChemin({ ...ferme, check_date: ' 2026-10-02 ' }, '2026-10-02T08:00:00Z')).toEqual({
      motif: 'acces',
      date: '2026-10-02',
      source: 'verification',
    })
    // Sans horodatage, rien ne contredit la date écrite.
    expect(fermetureDuChemin({ ...ferme, check_date: '2026-10-02' })?.date).toBe('2026-10-02')
  })

  it.each(['2026', 'oui', '2026-09-45', '2027-10-01', '2026-09-01 08:00', 'le 2026-09-01'])('écarte un check_date de « %s »', (check_date) => {
    expect(fermetureDuChemin({ ...ferme, check_date }, '2026-10-02T08:00:00Z')?.source).toBe('modification')
  })

  it('ne rend rien d’un chemin ouvert, même daté', () => {
    expect(fermetureDuChemin({ highway: 'path' }, '2025-11-12T09:30:00Z')).toBeUndefined()
    expect(fermetureDuChemin(undefined)).toBeUndefined()
  })
})

describe('la zone lue d’Overpass', () => {
  const geometry = [
    { lat: 45.4, lon: 4.5 },
    { lat: 45.4, lon: 4.51 },
  ]
  const relation = {
    type: 'relation',
    id: 1,
    // Le GR 5 est en grande partie en `iwn` : ne pas filtrer par réseau.
    tags: { type: 'route', route: 'hiking', network: 'iwn', ref: 'GR 5' },
    members: [10, 11].map((ref) => ({ type: 'way', ref, geometry })),
  }
  const ferme = { type: 'way', id: 10, tags: { highway: 'path', access: 'no' } }
  const date = { ...ferme, timestamp: '2025-11-12T09:30:00Z' }
  const ouvert = { type: 'way', id: 11, tags: { highway: 'path' } }

  it.each([
    ['tags puis date, comme la requête les rend', [ferme, ouvert, date]],
    ['date puis tags', [date, ferme, ouvert]],
  ])('garde la fermeture et sa date : %s', (_, chemins) => {
    const [itin] = parseOverpassResponse({ elements: [relation, ...chemins] }, '2026-12-29T00:00:00Z')
    expect(itin?.network).toBe('INTERNATIONAL')
    expect(cheminsFermes(itin!)).toHaveLength(1)
    expect(itin?.ways[0]).toMatchObject({
      osmWayId: 10,
      tags: { highway: 'path' },
      fermeture: { motif: 'acces', date: '2025-11-12' },
    })
    // Rien sur un chemin ouvert : le cache ne s'alourdit pas pour lui.
    expect(itin?.ways[1]).not.toHaveProperty('fermeture')
  })

  it('les trois requêtes demandent la date des chemins peut-être fermés', () => {
    for (const q of [buildZoneQuery('pilat'), buildRefQuery('GR 7'), buildAroundQuery([4.5, 45.4])]) {
      expect(q).toMatch(/"access"="no".*"foot"="no".*"highway"="construction".*;\nout meta;/)
    }
  })
})
