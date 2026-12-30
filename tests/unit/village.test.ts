import { describe, expect, it } from 'vitest'
import {
  ECART_AU_VILLAGE_METRES,
  lireLesVillages,
  MAX_SERVICES,
  mentionDuReleve,
  phraseDeRavitaillement,
  ravitaillementParEtape,
  requeteDesVillages,
} from '../../src/core/village.ts'
import type { LonLat } from '../../src/core/types.ts'

/** Ce qu'il y a au village (#285). Un tracé plein est, 0,01° ≈ 780 m. */
const TRACE: LonLat[] = Array.from({ length: 21 }, (_, i): LonLat => [4 + i * 0.01, 45])
let id = 1
const point = (lon: number, lat: number, tags: Record<string, string>, timestamp?: string) => ({
  type: 'node',
  id: id++,
  lon,
  lat,
  tags,
  ...(timestamp ? { timestamp } : {}),
})
const lire = (...elements: unknown[]) => lireLesVillages({ elements }, TRACE)

describe('requeteDesVillages', () => {
  it('demande chaque famille à part, avec son plafond, la date et le centre des surfaces', () => {
    const requete = requeteDesVillages(TRACE)
    for (const valeur of ['bakery', 'guest_house', 'restaurant', 'townhall', 'pharmacy', 'village']) {
      expect(requete).toContain(valeur)
    }
    expect(requete.match(new RegExp(`out meta center ${String(MAX_SERVICES)};`, 'g'))).toHaveLength(5)
    // Déjà dans les points d'intérêt : demandés ici, ils y seraient deux fois.
    expect(requete).not.toMatch(/hostel|alpine_hut/)
  })

  it('borne le nombre de points d’un long GR, et garde ses deux bouts', () => {
    const long = Array.from({ length: 20_000 }, (_, i): LonLat => [4 + i * 0.0005, 45])
    const requete = requeteDesVillages(long)
    const points = (requete.split('\n')[1] as string).match(/45\.00000/g)
    expect(points?.length).toBeGreaterThan(300)
    expect(points?.length).toBeLessThanOrEqual(402)
    expect(requete).toContain('45.00000,4.00000,')
    expect(requete).toContain('45.00000,13.99950)')
  })

  it('élargit la recherche de ce que l’éclaircie écarte, et des villages de 3 km', () => {
    // Un jalon tous les 250 m au moins : 1 000 + 125 m autour, puis 3 000 de plus.
    const requete = requeteDesVillages(TRACE)
    expect(requete).toMatch(/"shop".*around:1125,/)
    expect(requete).toMatch(/"place".*around:4125,/)
  })

  it('refuse un tracé vide', () => {
    expect(() => requeteDesVillages([])).toThrow()
  })
})

describe('lireLesVillages', () => {
  it('range par village, dans l’ordre du chemin, et chaque village par besoin', () => {
    const { villages } = lire(
      point(4.15, 45.002, { place: 'village', name: 'Second' }),
      point(4.02, 45.002, { place: 'village', name: 'Premier' }),
      point(4.15, 45.001, { shop: 'bakery', name: 'Au bon pain' }),
      point(4.021, 45.001, { amenity: 'townhall' }),
      point(4.021, 45.004, { shop: 'convenience' }),
      point(4.021, 45.002, { tourism: 'guest_house', name: 'Chez Lou' }),
    )
    expect(villages.map((v) => [v.nom, v.services.map((s) => s.nature)])).toEqual([
      ['Premier', ['Épicerie', 'Chambre d’hôtes', 'Mairie']],
      ['Second', ['Boulangerie']],
    ])
    // Le plus proche de ses services : la mairie, à 111 m, vers 4,02.
    expect(villages[0]?.ecartMetres).toBeCloseTo(111, 0)
    expect(villages[0]?.metresLeLongDuTrace).toBeCloseTo(1572, -1)
  })

  it('mesure l’écart au tracé, pas à ses sommets, et ne garde rien au-delà', () => {
    const { villages } = lire(
      point(4.005, 45.0085, { shop: 'bakery', name: 'Dedans' }),
      point(4.005, 45.0095, { shop: 'bakery', name: 'Dehors' }),
    )
    const [service, ...autres] = villages.flatMap((v) => v.services)
    expect(autres).toEqual([])
    expect(service?.nom).toBe('Dedans')
    expect(service?.ecartMetres).toBeLessThanOrEqual(ECART_AU_VILLAGE_METRES)
  })

  it('n’attribue pas à un village lointain, et met l’épars à la fin', () => {
    const { villages } = lire(
      point(4.1, 45, { place: 'village', name: 'Loin' }),
      point(4.01, 45.001, { amenity: 'fuel' }),
      point(4.1, 45.001, { shop: 'butcher' }),
    )
    expect(villages.map((v) => v.nom)).toEqual(['Loin', null])
  })

  it('garde l’annonce et sa date, sans dire ouvert ni fermé', () => {
    const { villages } = lire(
      point(4.01, 45, { shop: 'bakery', opening_hours: 'Mo-Sa 08:00-19:00', phone: '04' }, '2026-03-12T10:00:00Z'),
    )
    expect(villages[0]?.services[0]?.details).toMatchObject({
      openingHours: 'Mo-Sa 08:00-19:00',
      phone: '04',
      osmUpdatedAt: '2026-03-12T10:00:00Z',
    })
  })

  it('dit quelle liste a atteint son plafond, même quand rien n’en est gardé', () => {
    const loin = Array.from({ length: MAX_SERVICES }, () => point(4.01, 46, { amenity: 'bar' }))
    expect(lire(...loin)).toEqual({ villages: [], coupes: ['repas'] })
    expect(lire(...loin.slice(1)).coupes).toEqual([])
    expect(lireLesVillages({ elements: [], remark: 'timed out' }, TRACE).interrompu).toBe(true)
  })

  it('lit une surface par son centre, et se tait sur une réponse illisible', () => {
    const surface = { type: 'way', id: 9, center: { lon: 4.01, lat: 45 }, tags: { shop: 'supermarket' } }
    expect(lire(surface).villages[0]?.services[0]?.id).toBe('way/9')
    expect(lire({ type: 'way', id: 9, tags: { shop: 'supermarket' } }).villages).toEqual([])
    expect(lireLesVillages(null, TRACE).villages).toEqual([])
  })
})

/** Quelle étape ravitaille (#1135). Le tracé fait 15,7 km : trois étapes. */
describe('ravitaillementParEtape', () => {
  const ETAPES = [
    { startMeters: 0, endMeters: 5_000 },
    { startMeters: 5_000, endMeters: 10_000 },
    { startMeters: 10_000, endMeters: 15_800 },
  ]
  const village = (nom: string, lon: number) => point(lon, 45.002, { place: 'village', name: nom })

  it('nomme les villages au bord de chaque étape, et eux seuls', () => {
    const lus = lire(
      village('Premier', 4.02),
      point(4.02, 45.001, { shop: 'bakery' }),
      // Une table n'est pas un commerce : on n'y remplit pas son sac.
      village('Second', 4.1),
      point(4.1, 45.001, { amenity: 'restaurant' }),
    )
    expect(ravitaillementParEtape(lus, TRACE, [], ETAPES)).toEqual([
      { villages: ['Premier'], horsVillage: false },
      { villages: [], horsVillage: false },
      { villages: [], horsVillage: false },
    ])
  })

  it('compte un village à cheval sur une coupure pour les deux étapes', () => {
    const lus = lire(village('Coupure', 4.064), point(4.064, 45, { shop: 'convenience' }))
    expect(ravitaillementParEtape(lus, TRACE, [], ETAPES).map((e) => e.villages)).toEqual([
      ['Coupure'],
      ['Coupure'],
      [],
    ])
  })

  it('retrouve le village du départ à l’arrivée d’une boucle', () => {
    const boucle = [...TRACE, ...TRACE.slice(0, -1).reverse()]
    const lus = lireLesVillages(
      { elements: [village('Départ', 4), point(4, 45, { shop: 'bakery' })] },
      boucle,
    )
    const etapes = [0, 1, 2].map((i) => ({ startMeters: i * 10_480, endMeters: (i + 1) * 10_480 }))
    expect(ravitaillementParEtape(lus, boucle, [], etapes).map((e) => e.villages)).toEqual([
      ['Départ'],
      [],
      ['Départ'],
    ])
  })

  it('ne compte pas un saut entre deux morceaux, ni en mètres ni comme du chemin', () => {
    // Deux morceaux de 5 pas, séparés par un trou de 10 pas (7,86 km).
    const pas = 786.3
    const trace = [...TRACE.slice(0, 6), ...TRACE.slice(15)]
    const saut = [{ debutMetres: 5 * pas, finMetres: 15 * pas }]
    const elements = [
      village('Dans le trou', 4.1),
      point(4.1, 45, { shop: 'bakery' }),
      village('Après', 4.18),
      point(4.18, 45, { shop: 'bakery' }),
    ]
    const lus = lireLesVillages({ elements }, trace, saut)
    expect(lus.villages.find((v) => v.nom === 'Après')?.metresLeLongDuTrace).toBeCloseTo(8 * pas, -2)
    const etapes = [
      { startMeters: 0, endMeters: 5 * pas },
      { startMeters: 5 * pas, endMeters: 10 * pas },
    ]
    expect(ravitaillementParEtape(lus, trace, saut, etapes).map((e) => e.villages)).toEqual([
      [],
      ['Après'],
    ])
  })
})

describe('phraseDeRavitaillement', () => {
  it.each([
    [['A'], false, false, 'Ravitaillement : A'],
    [['A', 'B', 'C', 'D'], false, false, 'Ravitaillement : A, B, C et 1 autre'],
    [['A', 'B', 'C', 'D', 'E'], true, true, 'Ravitaillement : A, B, C et 2 autres'],
    [[], true, false, 'Ravitaillement hors d’un village connu'],
    [[], false, false, 'Aucun ravitaillement connu'],
    [[], false, true, 'Ravitaillement : relevé incomplet'],
  ])('%j, hors village %s, liste coupée %s', (villages, horsVillage, coupee, attendu) => {
    expect(phraseDeRavitaillement({ villages, horsVillage }, coupee)).toBe(attendu)
  })
})

it('date un relevé gardé', () => {
  const mention = mentionDuReleve('2026-12-20T10:00:00.000Z', new Date('2026-12-30T10:00:00.000Z'))
  expect(mention).toContain('le 20/12/2026 (il y a 10 jours)')
})
