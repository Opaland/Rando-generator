import { describe, expect, it } from 'vitest'
import { distanceMeters, distanceToSegmentMeters } from '../../src/core/geo.ts'
import { buildSamples } from '../../src/core/matching.ts'
import { fermesDansLeReste, portionsRestantes, tronconsRestants } from '../../src/core/objectifs.ts'
import { polylineLengthMeters } from '../../src/core/sampling.ts'
import type { Itinerary, LonLat, Sample } from '../../src/core/types.ts'

/**
 * « Emporter ce qu'il reste » (#801) : la géométrie des tronçons non
 * parcourus d'un objectif, pour une montre ou une autre application.
 *
 * Les échantillons viennent de `buildSamples`, pas d'une fabrique locale : le
 * rang d'un échantillon sur son chemin est la convention que `mapdata.ts`
 * tient déjà pour peindre le parcouru, et une fixture qui poserait ses
 * points autrement ne l'éprouverait pas.
 */
const PAS = 100
/** Un degré de longitude à 45° N, en mètres : de quoi écrire des longueurs lisibles. */
const M_PAR_DEG_LON = 78_626.19
const est = (metres: number, lat = 45): LonLat => [4 + metres / M_PAR_DEG_LON, lat]

function itineraire(ways: { id: number; coords: LonLat[] }[], id = 1): Itinerary {
  return {
    osmRelationId: id,
    ref: 'GR 7',
    name: null,
    network: 'GR',
    ways: ways.map((w) => ({ osmWayId: w.id, coords: w.coords })),
    totalMeters: 0,
    fetchedAt: '2026-12-26T00:00:00Z',
  }
}

/** Marque faits les échantillons d'un chemin dont le rang est dans `faits`. */
function marquer(samples: Sample[], wayId: number, faits: number[]): Sample[] {
  let rang = 0
  return samples.map((s) => {
    if (s.wayId !== wayId) return s
    const done = faits.includes(rang)
    rang += 1
    return { ...s, done }
  })
}

function distanceALaPortion(point: LonLat, portion: LonLat[]): number {
  let mini = Infinity
  for (let i = 1; i < portion.length; i += 1) {
    mini = Math.min(
      mini,
      distanceToSegmentMeters(point, portion[i - 1] as LonLat, portion[i] as LonLat),
    )
  }
  return mini
}

describe('portionsRestantes', () => {
  it('rend la portion non peinte : du dernier échantillon fait avant le trou au premier fait après', () => {
    // Un chemin droit de 1 km : onze échantillons, rangs 0 à 10.
    const gr = itineraire([{ id: 10, coords: [est(0), est(1000)] }])
    // ██░░░░█████ : rangs 2 à 5 non faits.
    const samples = marquer(buildSamples([gr], PAS), 10, [0, 1, 6, 7, 8, 9, 10])
    const portions = portionsRestantes(gr, samples, PAS)
    expect(portions).toHaveLength(1)
    const portion = portions[0] as LonLat[]
    // De 100 m (rang 1, le dernier fait) à 600 m (rang 6, le premier refait).
    expect(distanceMeters(portion[0] as LonLat, est(100))).toBeLessThan(1)
    expect(distanceMeters(portion[portion.length - 1] as LonLat, est(600))).toBeLessThan(1)
    expect(polylineLengthMeters(portion)).toBeCloseTo(500, 0)
  })

  it('suit la géométrie du chemin, lacet compris, au lieu de relier les échantillons', () => {
    // Une épingle : 150 m vers l'est, 60 m vers le nord, 150 m vers l'ouest.
    const nord = 45 + 60 / 111_194.93
    const epingle: LonLat[] = [est(0), est(150), est(150, nord), est(0, nord)]
    const gr = itineraire([{ id: 10, coords: epingle }])
    const samples = buildSamples([gr], PAS)
    const portions = portionsRestantes(gr, samples, PAS)
    expect(portions).toHaveLength(1)
    // Les quatre sommets y sont : une ligne d'échantillon en échantillon
    // (0 m, 100 m, 200 m, 300 m) couperait les deux coins.
    expect(portions[0]).toHaveLength(4)
    expect(polylineLengthMeters(portions[0] as LonLat[])).toBeCloseTo(360, 0)
  })

  it('recolle deux chemins qui se touchent, même décrits en sens contraires', () => {
    const gr = itineraire([
      { id: 10, coords: [est(0), est(300)] },
      // Le second est saisi à l'envers : il finit là où le premier finit.
      { id: 11, coords: [est(650), est(300)] },
    ])
    const portions = portionsRestantes(gr, buildSamples([gr], PAS), PAS)
    expect(portions).toHaveLength(1)
    const portion = portions[0] as LonLat[]
    expect(polylineLengthMeters(portion)).toBeCloseTo(650, 0)
    // Le point de jonction n'est pas répété.
    expect(portion).toHaveLength(3)
  })

  it('ne recolle pas deux chemins séparés par un trou', () => {
    const gr = itineraire([
      { id: 10, coords: [est(0), est(300)] },
      { id: 11, coords: [est(800), est(1100)] },
    ])
    const portions = portionsRestantes(gr, buildSamples([gr], PAS), PAS)
    expect(portions).toHaveLength(2)
  })

  it('ne recolle pas à travers un morceau parcouru du même chemin', () => {
    const gr = itineraire([{ id: 10, coords: [est(0), est(1000)] }])
    // ░░░████░░░░ : deux trous, séparés par 300 m de fait.
    const samples = marquer(buildSamples([gr], PAS), 10, [3, 4, 5, 6])
    const portions = portionsRestantes(gr, samples, PAS)
    expect(portions).toHaveLength(2)
    const longueurs = portions.map((p) => polylineLengthMeters(p)).sort((a, b) => a - b)
    // 0 → 300 m (rang 3, premier fait) et 600 m (rang 6, dernier fait) → 1 000 m.
    expect(longueurs[0]).toBeCloseTo(300, 0)
    expect(longueurs[1]).toBeCloseTo(400, 0)
  })

  it('rend tout ce qui reste, pas seulement les huit plus longs tronçons de la liste', () => {
    // Douze chemins séparés, aucun parcouru.
    const ways = Array.from({ length: 12 }, (_, i) => ({
      id: 100 + i,
      coords: [est(i * 1000), est(i * 1000 + 300)],
    }))
    const gr = itineraire(ways)
    const samples = buildSamples([gr], PAS)
    expect(tronconsRestants(gr, samples, PAS)).toHaveLength(8)
    expect(portionsRestantes(gr, samples, PAS)).toHaveLength(12)
  })

  it('ne rend rien quand tout est parcouru', () => {
    const gr = itineraire([{ id: 10, coords: [est(0), est(1000)] }])
    const samples = buildSamples([gr], PAS).map((s) => ({ ...s, done: true }))
    expect(portionsRestantes(gr, samples, PAS)).toEqual([])
  })

  it('ignore les chemins d’un autre itinéraire, et compte les rangs chemin par chemin', () => {
    const autre = itineraire([{ id: 20, coords: [est(0, 46), est(500, 46)] }], 2)
    const gr = itineraire([{ id: 10, coords: [est(0), est(1000)] }])
    // L'autre itinéraire passe devant dans la liste des échantillons.
    const samples = marquer(buildSamples([autre, gr], PAS), 10, [0, 1, 2, 3, 4, 5, 6])
    const portions = portionsRestantes(gr, samples, PAS)
    expect(portions).toHaveLength(1)
    const portion = portions[0] as LonLat[]
    expect(distanceMeters(portion[0] as LonLat, est(600))).toBeLessThan(1)
    expect(distanceMeters(portion[portion.length - 1] as LonLat, est(1000))).toBeLessThan(1)
  })

  it('porte chaque échantillon que la progression compte comme restant, et aucun fait éloigné d’un trou', () => {
    const gr = itineraire([
      { id: 10, coords: [est(0), est(1200)] },
      { id: 11, coords: [est(1200), est(1200, 45.01)] },
    ])
    let samples = marquer(buildSamples([gr], PAS), 10, [0, 1, 2, 3, 8, 9])
    samples = marquer(samples, 11, [5, 6, 7, 8, 9, 10, 11])
    const portions = portionsRestantes(gr, samples, PAS)
    const auPlusPres = (s: Sample) =>
      Math.min(...portions.map((p) => distanceALaPortion([s.lon, s.lat], p)))
    for (const s of samples.filter((x) => !x.done)) {
      expect(auPlusPres(s)).toBeLessThan(1)
    }
    // Le rang 1 du chemin 10 est fait, et à 300 m du premier trou.
    const loin = samples.filter((s) => s.wayId === 10)[1] as Sample
    expect(auPlusPres(loin)).toBeGreaterThan(PAS)
  })
})

/** Ce que le fichier emporte de fermé (#1121). */
describe('fermesDansLeReste', () => {
  // Douze chemins disjoints : plus que les huit tronçons que la liste montre.
  const gr = itineraire(
    Array.from({ length: 12 }, (_, i) => ({
      id: 10 + i,
      coords: [est(i * 2000), est(i * 2000 + 1000 - i * 50)],
    })),
  )
  const avecFermes = (...ids: number[]): Itinerary => ({
    ...gr,
    ways: gr.ways.map((w) =>
      ids.includes(w.osmWayId) ? { ...w, fermeture: { motif: 'acces' as const } } : w,
    ),
  })
  const samples = buildSamples([gr], PAS)
  const ids = (itin: Itinerary, ech: typeof samples, zone: Itinerary[] = []) =>
    fermesDansLeReste(itin, ech, zone, PAS).fermes.map((f) => f.osmWayId)

  // Un itinéraire tracé est un seul chemin perso : tout se lit dans ses pas (#1128).
  it('retrouve, dans le reste d’un tracé dessiné, les chemins fermés de la zone', () => {
    const zone = itineraire([
      { id: 1, coords: [est(0), est(1000)] },
      { id: 2, coords: [est(1000), est(3000)] },
      { id: 3, coords: [est(3000), est(4000)] },
    ])
    zone.ways[1] = { ...zone.ways[1]!, fermeture: { motif: 'pied' } }
    const dessine: Itinerary = {
      ...itineraire([{ id: -5, coords: [est(0), est(1000), est(3000), est(4000)] }]),
      network: 'PERSO',
    }
    const ech = buildSamples([dessine], PAS)
    expect(ids(dessine, ech, [zone])).toEqual([2])
    // Marché jusqu'à mi-chemin : le reste coupe le chemin fermé, et l'emprunte.
    const rangs = (jusqua: number) => Array.from({ length: jusqua / PAS + 1 }, (_, i) => i)
    expect(ids(dessine, marquer(ech, -5, rangs(2000)), [zone])).toEqual([2])
    // Passé : le reste ne l'emprunte plus.
    expect(ids(dessine, marquer(ech, -5, rangs(3200)), [zone])).toEqual([])
    expect(fermesDansLeReste(dessine, ech, [], PAS)).toEqual({ fermes: [], verifie: false })
  })

  it('voit un chemin fermé que la liste des tronçons ne montre pas', () => {
    const ferme = avecFermes(21)
    expect(tronconsRestants(ferme, samples, PAS).some((t) => t.wayIds.includes(21))).toBe(false)
    expect(ids(ferme, samples)).toEqual([21])
  })

  it('compte un chemin fermé à moitié fait, pas un chemin fermé déjà parcouru', () => {
    const ferme = avecFermes(10, 11)
    const tous = Array.from({ length: 20 }, (_, i) => i)
    const marches = marquer(marquer(samples, 10, tous), 11, [0, 1, 2])
    expect(ids(ferme, marches)).toEqual([11])
  })

  it('se tait sans chemin fermé', () => {
    expect(ids(gr, samples)).toEqual([])
  })
})
