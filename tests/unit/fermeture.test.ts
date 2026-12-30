import { distanceMeters } from '../../src/core/geo.ts'
import { describe, expect, it } from 'vitest'
import {
  avertissementDeFermeture,
  cheminsFermes,
  etatDesFermetures,
  fermesSurLeTrace,
  fermetureDuChemin,
  motifDeFermeture,
} from '../../src/core/fermeture.ts'
import { buildRoutingGraph, nodeKey, routeThrough } from '../../src/core/routing.ts'
import type { Itinerary, LonLat } from '../../src/core/types.ts'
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

/** Le tracé vient du vrai routage : c'est lui qui perdait l'information (#1121). */
describe('fermesSurLeTrace', () => {
  const A: LonLat = [4.5, 45.4]
  const B: LonLat = [4.51, 45.4]
  const C: LonLat = [4.52, 45.4]
  const NORD: LonLat = [4.51, 45.41]
  const itineraire = (id: number, ferme: boolean): Itinerary => ({
    osmRelationId: id,
    ref: null,
    name: null,
    network: 'GR',
    ways: [
      { osmWayId: 1, coords: [A, B] },
      { osmWayId: 2, coords: [B, C] },
      { osmWayId: 3, coords: [B, NORD], ...(ferme && { fermeture: { motif: 'acces' as const } }) },
    ],
    totalMeters: 0,
    fetchedAt: '2026-12-30T00:00:00Z',
  })
  const trace = (reseau: Itinerary[], ...etapes: LonLat[]): LonLat[] =>
    routeThrough(buildRoutingGraph(reseau), etapes.map((p) => nodeKey(...p))) ?? []

  it('nomme le chemin fermé emprunté, dans les deux sens et une seule fois', () => {
    // Le même chemin porté par deux itinéraires, pris à l'aller et au retour.
    const reseau = [itineraire(1, true), itineraire(2, true)]
    expect(fermesSurLeTrace(trace(reseau, A, NORD), reseau)).toEqual([3])
    expect(fermesSurLeTrace(trace(reseau, NORD, C), reseau)).toEqual([3])
    expect(fermesSurLeTrace(trace(reseau, A, NORD, C), reseau)).toEqual([3])
  })

  it('se tait quand le tracé ne fait que croiser le chemin fermé', () => {
    const reseau = [itineraire(1, true)]
    const chemin = trace(reseau, A, C)
    expect(chemin).toContainEqual(B)
    expect(fermesSurLeTrace(chemin, reseau)).toEqual([])
  })

  it('se tait sur un réseau sans fermeture, et sans tracé', () => {
    const ouvert = [itineraire(1, false)]
    expect(fermesSurLeTrace(trace(ouvert, A, NORD), ouvert)).toEqual([])
    expect(fermesSurLeTrace([], [itineraire(1, true)])).toEqual([])
  })
})

/** Un itinéraire tracé puis enregistré n'est que des points (#1128). */
describe('etatDesFermetures', () => {
  const A: LonLat = [4.5, 45.4]
  const B: LonLat = [4.51, 45.4]
  const C: LonLat = [4.52, 45.4]
  const D: LonLat = [4.53, 45.4]
  const itin = (network: Itinerary['network'], ways: Itinerary['ways']): Itinerary => ({
    osmRelationId: network === 'PERSO' ? -1 : 1,
    ref: null,
    name: null,
    network,
    ways,
    totalMeters: 0,
    fetchedAt: '2026-12-30T00:00:00Z',
  })
  const fermeture = { motif: 'travaux' as const }
  const zone = [
    itin('GR', [
      { osmWayId: 1, coords: [A, B] },
      { osmWayId: 2, coords: [B, C, D], fermeture },
    ]),
  ]
  const dessine = itin('PERSO', [{ osmWayId: -1, coords: [A, B, C] }])

  it('retrouve la fermeture, et ne compte que la part empruntée', () => {
    const { fermes, verifie } = etatDesFermetures(dessine, zone)
    expect(verifie).toBe(true)
    expect(fermes).toEqual([{ osmWayId: 2, fermeture, metres: distanceMeters(B, C) }])
    expect(avertissementDeFermeture({ fermes, verifie })).toContain('1 tronçon marqué fermé')
  })

  it('cesse de le dire quand la fermeture est levée', () => {
    const levee = [itin('GR', zone[0]!.ways.map(({ osmWayId, coords }) => ({ osmWayId, coords })))]
    const etat = etatDesFermetures(dessine, levee)
    expect(etat).toEqual({ fermes: [], verifie: true })
    expect(avertissementDeFermeture(etat)).toBeUndefined()
  })

  it('avoue ne pas savoir hors de sa zone, même pour un seul pas manquant', () => {
    const partielle = [itin('GR', [{ osmWayId: 1, coords: [A, B] }])]
    for (const z of [[], partielle]) {
      const etat = etatDesFermetures(dessine, z)
      expect(etat).toEqual({ fermes: [], verifie: false })
      expect(avertissementDeFermeture(etat)).toContain('non vérifiées')
    }
  })

  it('dit les deux : ce qui est fermé, et ce qu’on n’a pas pu vérifier', () => {
    const long = itin('PERSO', [{ osmWayId: -1, coords: [A, B, C, D, [4.54, 45.4]] }])
    const etat = etatDesFermetures(long, zone)
    expect(etat.fermes).toHaveLength(1)
    expect(etat.verifie).toBe(false)
    expect(avertissementDeFermeture(etat)).toMatch(/1 tronçon marqué fermé.*non vérifiées/)
  })

  it('ne tient pas pour vérifié ce que suit une boucle locale, qui ne dit rien des fermetures', () => {
    const locale = [itin('LOCAL', [{ osmWayId: 9, coords: [A, B, C] }])]
    expect(etatDesFermetures(dessine, locale)).toEqual({ fermes: [], verifie: false })
  })

  it('ne demande pas d’ouvrir une zone pour un fichier déposé', () => {
    expect(etatDesFermetures({ ...dessine, importe: true }, []).verifie).toBe(true)
    expect(etatDesFermetures({ ...dessine, importe: true }, zone).fermes).toHaveLength(1)
  })

  it('lit un itinéraire balisé sur lui-même, et se tait sur une boucle locale', () => {
    expect(etatDesFermetures(zone[0]!, []).fermes).toMatchObject([{ osmWayId: 2 }])
    expect(etatDesFermetures(itin('LOCAL', zone[0]!.ways), zone)).toEqual({ fermes: [], verifie: true })
  })
})
