import { describe, it, expect } from 'vitest'
import {
  buildAroundQuery,
  buildRefQuery,
  buildZoneQuery,
  parseOverpassResponse,
  relationsPerdues,
  type OverpassResponse,
} from '../../src/core/overpass.ts'
import { assessItinerary, hasGaps } from '../../src/core/dataQuality.ts'
import { estUnReseauDeSentiers } from '../../src/core/network.ts'
import gr70 from '../fixtures/overpass/gr70.json'

/*
  Les relations « mères » (#912, #911).

  `gr70.json` est la vraie réponse d'Overpass du 26/12/2026 pour le GR 70,
  relations mères et filles comprises ; seule la géométrie est réduite à
  trois chemins de deux points par relation. La structure — qui est mère de
  qui, qui porte un nom, un numéro, des extrémités — est celle d'OSM.
*/

const QUAND = '2026-12-26T22:00:00Z'

const chemin = (id: number, lon: number) => ({
  type: 'way',
  ref: id,
  role: '',
  geometry: [
    { lat: 45, lon },
    { lat: 45.001, lon },
  ],
})
const fille = (id: number, role = '') => ({ type: 'relation', ref: id, role })

describe('le GR 70 tel qu’OpenStreetMap le range', () => {
  const itineraires = parseOverpassResponse(gr70, QUAND)
  const parId = new Map(itineraires.map((i) => [i.osmRelationId, i]))

  it('rend les étapes 7 et 8, qui n’ont pas de chemin à elles', () => {
    // 7501125 et 7501509 sont des relations de relations : sans dépliage,
    // le GR a un trou du Pont-de-Montvert à Saint-Germain-de-Calberte.
    expect(parId.get(7501125)?.name).toBe('Chemin de Stevenson - Part 7')
    expect(parId.get(7501509)?.name).toBe('Chemin de Stevenson - Part 8')
  })

  it('leur donne les chemins de leurs morceaux, dans l’ordre des membres', () => {
    // Part 7 : 20103015, 3376180, 20102445, 20102636, 20102446.
    const brut = (id: number) =>
      (gr70.elements.find((e) => e.id === id)?.members ?? [])
        .filter((m) => m.type === 'way')
        .map((m) => m.ref)
    const attendus = [20103015, 3376180, 20102445, 20102636, 20102446].flatMap(brut)
    expect(parId.get(7501125)?.ways.map((w) => w.osmWayId)).toEqual([
      ...new Set(attendus),
    ])
  })

  it('ne montre plus les morceaux sans nom comme des itinéraires', () => {
    for (const id of [20101968, 20102445, 20102446, 20102447, 20102448, 20102636]) {
      expect(parId.has(id), String(id)).toBe(false)
    }
  })

  it('range aussi dans l’étape les morceaux qui n’ont que des extrémités', () => {
    // 20103015 va « du Pont de Montvert au col de la Planette » : c'est un
    // bout de l'étape 7, qui va elle-même d'une ville à une autre.
    expect(parId.has(20103015)).toBe(false)
    expect(parId.has(3376180)).toBe(false)
  })

  it('ne fait pas un itinéraire du GR entier : ses étapes le sont déjà', () => {
    expect(parId.has(223039)).toBe(false)
  })

  it('rend douze tronçons, et aucun n’est sans nom', () => {
    expect(itineraires).toHaveLength(12)
    expect(itineraires.every((i) => i.name !== null)).toBe(true)
  })

  it('dit de chaque tronçon de quel GR il fait partie, et à quel rang', () => {
    const rangs = itineraires
      .map((i) => ({
        id: i.osmRelationId,
        mere: i.partieDe?.find((p) => p.osmRelationId === 223039),
      }))
      .sort((a, b) => (a.mere?.rang ?? 99) - (b.mere?.rang ?? 99))
    expect(rangs.every((r) => r.mere !== undefined)).toBe(true)
    expect(rangs.map((r) => r.id)).toEqual([
      7500107, 7500197, 7500492, 7500636, 7500734, 7500898, 7501125, 7501509,
      7501585, 15692999, 7499883, 7499963,
    ])
    expect(rangs[0]?.mere).toMatchObject({ ref: 'GR 70', name: 'Chemin de Stevenson' })
  })

  it('garde les extrémités qu’OSM donne à un tronçon', () => {
    expect(parId.get(7500107)?.extremites).toEqual({
      depart: 'Le Monastier-sur-Gazeille',
      arrivee: 'Le Bouchet-Saint-Nicolas',
    })
    // Une seule extrémité ne nomme pas un parcours (#595).
    expect(parId.get(15692999)?.extremites).toBeUndefined()
  })

  it('ne tient plus aucun tracé pour perdu', () => {
    expect(relationsPerdues(gr70, itineraires)).toEqual([])
  })
})

describe('un réseau de sentiers et ses tronçons de poteau à poteau', () => {
  // La forme mesurée en Isère le 26/12 : 4 968 relations sans nom ni numéro
  // sur 5 348 sont les tronçons de 21 réseaux (`type=network`) nommés.
  const reponse: OverpassResponse = {
    elements: [
      { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking', network: 'lwn' }, members: [chemin(11, 5.1)] },
      { type: 'relation', id: 2, tags: { type: 'route', route: 'hiking', network: 'lwn' }, members: [chemin(12, 5.2)] },
      { type: 'relation', id: 3, tags: { type: 'route', route: 'hiking', network: 'lwn' }, members: [chemin(13, 5.3)] },
      { type: 'relation', id: 4, tags: { type: 'route', route: 'hiking', network: 'lwn', name: 'Boucle du lac' }, members: [chemin(14, 5.4)] },
      {
        type: 'relation',
        id: 100,
        tags: { type: 'network', network: 'lwn', name: 'Réseau pédestre du Vercors' },
        members: [fille(1), fille(2), fille(3), fille(4), fille(999)],
      },
      {
        type: 'relation',
        id: 200,
        tags: { type: 'superroute', route: 'hiking', network: 'nwn', ref: 'GR 9', name: 'Du Jura à la Méditerranée' },
        members: [fille(2)],
      },
    ],
  }
  const itineraires = parseOverpassResponse(reponse, QUAND)
  const parId = new Map(itineraires.map((i) => [i.osmRelationId, i]))

  it('rend le réseau comme un seul objet, fait de ses tronçons sans nom', () => {
    const reseau = parId.get(100)
    expect(reseau?.name).toBe('Réseau pédestre du Vercors')
    expect(reseau?.ways.map((w) => w.osmWayId)).toEqual([11, 12, 13])
    expect(reseau?.forme).toBe('reseau')
  })

  it('ne tient pas ses tronçons disjoints pour des trous', () => {
    // Les trois chemins sont à des kilomètres les uns des autres : c'est la
    // nature d'un réseau, pas un tracé incomplet.
    const reseau = parId.get(100)!
    expect(estUnReseauDeSentiers(reseau)).toBe(true)
    const qualite = assessItinerary(reseau, QUAND)
    expect(hasGaps(qualite)).toBe(false)
    expect(qualite.warnings.join(' ')).not.toMatch(/morceaux/)
    // Témoin : les mêmes chemins, sans la forme, sont bien « en morceaux ».
    const parcours = { ...reseau }
    delete parcours.forme
    expect(hasGaps(assessItinerary(parcours, QUAND))).toBe(true)
  })

  it('compte le tronçon partagé dans le réseau et dans le GR', () => {
    expect(parId.get(200)?.ways.map((w) => w.osmWayId)).toEqual([12])
    expect(parId.get(200)?.forme).toBeUndefined()
  })

  it('laisse à part l’itinéraire qui porte un nom, et dit de quel réseau il est', () => {
    expect(parId.get(4)?.name).toBe('Boucle du lac')
    // Un réseau n'est pas un parcours dont on serait une étape.
    expect(parId.get(4)?.partieDe).toBeUndefined()
  })

  it('ne rend plus les tronçons un par un', () => {
    expect(itineraires.map((i) => i.osmRelationId).sort((a, b) => a - b)).toEqual([4, 100, 200])
  })

  it('ne change pas la longueur totale des chemins rendus', () => {
    const chemins = new Set(itineraires.flatMap((i) => i.ways.map((w) => w.osmWayId)))
    expect([...chemins].sort()).toEqual([11, 12, 13, 14])
  })
})

describe('ce que le dépliage ne doit pas faire', () => {
  it('laisse entier un tronçon nommé par ses extrémités quand sa mère n’en a pas', () => {
    // « GR 5 France » (18308154) : vingt-cinq tronçons, dont dix-sept n'ont
    // que `from` et `to` — « Tignes → Briançon ». Ce sont des étapes, pas
    // des miettes.
    const reponse: OverpassResponse = {
      elements: [
        { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking', from: 'Tignes', to: 'Briançon' }, members: [chemin(11, 6.9)] },
        { type: 'relation', id: 2, tags: { type: 'route', route: 'hiking' }, members: [chemin(12, 7)] },
        { type: 'relation', id: 9, tags: { type: 'superroute', route: 'hiking', name: 'GR 5 France' }, members: [fille(1), fille(2)] },
      ],
    }
    const itineraires = parseOverpassResponse(reponse, QUAND)
    expect(itineraires.map((i) => [i.osmRelationId, i.name])).toEqual([
      [1, 'Tignes – Briançon'],
      // Pas « GR 5 France » tout court : ce qui reste sous ce nom n'est pas
      // le GR 5, ce sont ses miettes (129 km sur la donnée réelle). La ligne
      // dit ce qu'elle est, et se range avec les autres tronçons.
      [9, 'GR 5 France — tronçons sans nom'],
    ])
    expect(itineraires[0]?.partieDe).toEqual([
      { osmRelationId: 9, ref: null, name: 'GR 5 France', rang: 0 },
    ])
    expect(itineraires[1]?.ways.map((w) => w.osmWayId)).toEqual([12])
    expect(itineraires[1]?.partieDe).toEqual([
      { osmRelationId: 9, ref: null, name: 'GR 5 France', rang: 2 },
    ])
  })

  it('laisse le numéro en titre quand la mère n’a que lui', () => {
    const reponse: OverpassResponse = {
      elements: [
        { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking', from: 'Tignes', to: 'Briançon' }, members: [chemin(11, 6.9)] },
        { type: 'relation', id: 2, tags: { type: 'route', route: 'hiking' }, members: [chemin(12, 7)] },
        { type: 'relation', id: 9, tags: { type: 'superroute', route: 'hiking', ref: 'GR 5' }, members: [fille(1), fille(2)] },
      ],
    }
    const reste = parseOverpassResponse(reponse, QUAND).find((i) => i.osmRelationId === 9)
    expect([reste?.ref, reste?.name]).toEqual(['GR 5', 'tronçons sans nom'])
  })

  it('garde son nom à la mère qui range toutes ses filles', () => {
    const reponse: OverpassResponse = {
      elements: [
        { type: 'relation', id: 2, tags: { type: 'route', route: 'hiking' }, members: [chemin(12, 7)] },
        { type: 'relation', id: 9, tags: { type: 'superroute', route: 'hiking', name: 'GR 5 France' }, members: [fille(2)] },
      ],
    }
    const [seul] = parseOverpassResponse(reponse, QUAND)
    expect(seul?.name).toBe('GR 5 France')
    expect(seul?.partieDe).toBeUndefined()
  })

  it('ne renomme pas un réseau dont un tronçon paraît aussi ailleurs', () => {
    const reponse: OverpassResponse = {
      elements: [
        { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking', name: 'Tour du lac' }, members: [chemin(11, 6.9)] },
        { type: 'relation', id: 2, tags: { type: 'route', route: 'hiking' }, members: [chemin(12, 7)] },
        { type: 'relation', id: 9, tags: { type: 'network', name: 'Chartreuse' }, members: [fille(1), fille(2)] },
      ],
    }
    const reseau = parseOverpassResponse(reponse, QUAND).find((i) => i.osmRelationId === 9)
    expect(reseau?.name).toBe('Chartreuse')
    expect(reseau?.partieDe).toBeUndefined()
  })

  it('rend à part, et dans l’étape, le morceau qu’une autre mère ne range pas', () => {
    // Le GR 68 partage « Pont de Montvert → col de la Planette » avec
    // l'étape 7 du GR 70. L'étape l'absorbe ; le GR 68, qui n'a pas
    // d'extrémités, le garde comme un tronçon : il ne doit pas le perdre.
    const reponse: OverpassResponse = {
      elements: [
        { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking', from: 'A', to: 'B' }, members: [chemin(11, 3.7)] },
        { type: 'relation', id: 7, tags: { type: 'superroute', route: 'hiking', ref: 'GR 70', from: 'A', to: 'C' }, members: [fille(1)] },
        { type: 'relation', id: 68, tags: { type: 'superroute', route: 'hiking', ref: 'GR 68' }, members: [fille(1)] },
      ],
    }
    const itineraires = parseOverpassResponse(reponse, QUAND)
    expect(itineraires.map((i) => i.osmRelationId)).toEqual([1, 7])
    expect(itineraires[0]?.partieDe?.map((p) => p.osmRelationId)).toEqual([68])
    expect(itineraires[1]?.ways.map((w) => w.osmWayId)).toEqual([11])
  })

  it('ne tourne pas en rond quand deux relations se nomment l’une l’autre', () => {
    const reponse: OverpassResponse = {
      elements: [
        { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking' }, members: [chemin(11, 5), fille(2)] },
        { type: 'relation', id: 2, tags: { type: 'route', route: 'hiking' }, members: [chemin(12, 5.1), fille(1)] },
      ],
    }
    const itineraires = parseOverpassResponse(reponse, QUAND)
    const chemins = new Set(itineraires.flatMap((i) => i.ways.map((w) => w.osmWayId)))
    expect([...chemins].sort()).toEqual([11, 12])
  })

  it('ne prend pas pour mère une relation qui n’est ni un réseau ni un itinéraire à pied', () => {
    const reponse: OverpassResponse = {
      elements: [
        { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking' }, members: [chemin(11, 5)] },
        { type: 'relation', id: 9, tags: { type: 'route', route: 'mtb', name: 'Tour à VTT' }, members: [fille(1)] },
      ],
    }
    expect(parseOverpassResponse(reponse, QUAND).map((i) => i.osmRelationId)).toEqual([1])
  })
})

describe('une grand-mère n’est pas un tracé perdu', () => {
  // Mesuré le 26/12 sur l'Isère : l'E4 européen nomme « E4, partie
  // française », qui nomme les tronçons rendus. Le tracé est bien là, deux
  // rangs plus bas : prévenir serait le faux positif que `relationsPerdues`
  // s'interdit.
  const reponse: OverpassResponse = {
    elements: [
      { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking', name: 'Tronçon' }, members: [chemin(11, 5)] },
      { type: 'relation', id: 2, tags: { type: 'superroute', route: 'hiking', name: 'E4, partie française' }, members: [fille(1)] },
      { type: 'relation', id: 3, tags: { type: 'superroute', route: 'hiking', ref: 'E4' }, members: [fille(2), fille(404)] },
      { type: 'relation', id: 4, tags: { type: 'superroute', route: 'hiking', ref: 'GR 0' }, members: [fille(405)] },
    ],
  }
  const itineraires = parseOverpassResponse(reponse, QUAND)

  it('ne signale pas celle dont une petite-fille est rendue', () => {
    expect(relationsPerdues(reponse, itineraires)).not.toContain(3)
    expect(relationsPerdues(reponse, itineraires)).not.toContain(2)
  })

  it('signale toujours celle dont rien n’est venu', () => {
    expect(relationsPerdues(reponse, itineraires)).toEqual([4])
  })
})

describe('une relation rangée dans sa mère n’est pas perdue non plus', () => {
  // Isère, 26/12 : 18674216, tronçon de réseau sans nom, a lui-même une
  // fille. Ni l'un ni l'autre ne paraît — leurs chemins sont dans le réseau.
  const reponse: OverpassResponse = {
    elements: [
      { type: 'relation', id: 1, tags: { type: 'route', route: 'hiking' }, members: [chemin(11, 5)] },
      { type: 'relation', id: 2, tags: { type: 'route', route: 'hiking' }, members: [chemin(12, 5.1), fille(1)] },
      { type: 'relation', id: 3, tags: { type: 'network', name: 'Réseau' }, members: [fille(2)] },
    ],
  }

  it('son tracé est dans ce qui est rendu', () => {
    const itineraires = parseOverpassResponse(reponse, QUAND)
    expect(itineraires.map((i) => i.osmRelationId)).toEqual([3])
    expect(itineraires[0]?.ways.map((w) => w.osmWayId)).toEqual([12, 11])
    expect(relationsPerdues(reponse, itineraires)).toEqual([])
  })
})

describe('les requêtes demandent les relations mères', () => {
  const sansEspaces = (q: string) => q.replace(/\s+/g, '')

  it.each([
    ['une zone', buildZoneQuery('isere')],
    ['autour d’un lieu', buildAroundQuery([5.7, 45.2])],
  ])('%s : deux rangs de mères, sans leur géométrie', (_nom, q) => {
    const brut = sansEspaces(q)
    expect(brut).toContain('rel(br.itineraires)->.m1;rel(br.m1)->.m2;')
    expect(brut).toContain('((.m1;.m2;);-.itineraires;);outmeta;')
    // Les itinéraires d'abord : `faitsDeGr` lit le premier.
    expect(brut.indexOf('.itinerairesoutmetageom;')).toBeLessThan(brut.indexOf('rel(br.itineraires)'))
  })

  it('un numéro : remonte aux relations de même numéro, puis redescend en France', () => {
    const brut = sansEspaces(buildRefQuery('GR 70'))
    const motif = '["ref"~"^GR?70$",i]'
    expect(brut).toContain('rel(br.itineraires)->.a1;rel(br.a1)->.a2;')
    expect(brut).toContain(`(rel.a1${motif};rel.a2${motif};`)
    // Le GR 34 n'a de numéro que sur sa mère, qu'aucune zone ne contient :
    // elle se cherche sans `(area.fr)`.
    expect(brut).toContain(`relation["route"~"^(hiking|foot|walking|pilgrimage)$"]${motif}["type"="superroute"];)->.souches;`)
    expect(brut).toContain('rel(r.souches)->.d1;rel(r.d1)->.d2;rel(r.d2)->.d3;')
    expect(brut).toContain('(.itineraires;rel.d1(area.fr);rel.d2(area.fr);rel.d3(area.fr);)->.itineraires;')
    // Seule la lignée du numéro sert de mère : chercher « GR 5 » ne doit
    // pas faire apparaître l'E2 ni le réseau du pays de Gex.
    expect(brut).toContain('(.souches;.d1;.d2;)->.lignee;')
    // Et de la lignée, seulement les mères de ce qui est rendu : « GR 5
    // Nederland » n'a aucune fille en France et passerait pour un tracé perdu.
    expect(brut).toContain('((rel.m1.lignee;rel.m2.lignee;);-.itineraires;);outmeta;')
    expect(brut).not.toContain('((.m1;.m2;);-.itineraires;)')
  })
})
