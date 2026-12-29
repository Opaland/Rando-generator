import { describe, expect, it } from 'vitest'
import { largestWalkedRun } from '../../src/core/connected.ts'
import { runMatching } from '../../src/core/matching.ts'
import { portionsRestantes } from '../../src/core/objectifs.ts'
import { phraseDuSeulTenant, seulTenant } from '../../src/core/seulTenant.ts'
import {
  DEFAULT_TOLERANCE_METERS,
  type Itinerary,
  type LonLat,
  type Sample,
} from '../../src/core/types.ts'

/** 100 m vers l'est ou vers le nord, à 45,4° nord. */
const EST = 0.00128081
const NORD = 100 / 111_194.93
const p = (x: number, y = 0): LonLat => [4.5 + x * EST, 45.4 + y * NORD]

interface Chemin {
  id: number
  coords: LonLat[]
  samples: Sample[]
}

/** Un chemin et ses échantillons : `x` fait, `.` à faire, 100 m chacun. */
function chemin(id: number, motif: string, coords: LonLat[], itineraires = [1]): Chemin {
  return {
    id,
    coords,
    samples: Array.from(motif).map((c) => ({
      lon: 0,
      lat: 0,
      wayId: id,
      itineraryIds: itineraires,
      done: c === 'x',
      metres: 100,
    })),
  }
}

/** Droit vers l'est depuis `x`, aussi long que son motif. */
const droit = (id: number, x: number, motif: string) =>
  chemin(id, motif, [p(x), p(x + motif.length)])

const itineraire = (chemins: Chemin[], extra: Partial<Itinerary> = {}): Itinerary => ({
  osmRelationId: 1,
  ref: 'GR 7',
  name: null,
  network: 'GR',
  ways: chemins.map((c) => ({ osmWayId: c.id, coords: c.coords })),
  totalMeters: 0,
  fetchedAt: '2026-12-29T00:00:00Z',
  ...extra,
})

const lire = (chemins: Chemin[], extra?: Partial<Itinerary>) =>
  seulTenant(itineraire(chemins, extra), chemins.flatMap((c) => c.samples))

describe('seulTenant (#807)', () => {
  it('dit le plus long morceau et le nombre de trous', () => {
    expect(lire([droit(10, 0, 'xxx..xxxxx.xx')])).toEqual({
      plusLongMetres: 500,
      morceaux: 3,
      trous: 2,
    })
  })

  it('un seul échantillon manqué est déjà un trou : aucun seuil', () => {
    expect(lire([droit(10, 0, 'xxxx.xxx')])).toMatchObject({ plusLongMetres: 400, trous: 1 })
  })

  it('un morceau et un trou passent d’un chemin au suivant', () => {
    expect(
      lire([droit(10, 0, 'xxxx'), droit(11, 4, 'xx..'), droit(12, 8, '..xx')]),
    ).toEqual({ plusLongMetres: 600, morceaux: 2, trous: 1 })
  })

  it('ne dépend ni de l’ordre ni du sens des chemins, même après une coupure', () => {
    // Trou coupé par le tracé, puis un second trou de trois chemins donnés
    // dans le désordre, dont un à l'envers.
    const envers = chemin(23, '....', [p(28), p(24)])
    const chemins = [droit(10, 0, 'xxxx....'), droit(22, 20, '....'), envers, droit(21, 16, '....')]
    expect(lire(chemins)).toEqual({ plusLongMetres: 400, morceaux: 1, trous: 2 })
    expect(lire([...chemins].reverse())).toEqual(lire(chemins))
  })

  it('le départ d’une boucle ne coupe pas le morceau qui le traverse', () => {
    const boucle = chemin(10, 'xxxx....xxxxx...xxxx', [p(0), p(5), p(5, 5), p(0, 5), p(0)])
    expect(lire([boucle])).toEqual({ plusLongMetres: 800, morceaux: 2, trous: 2 })
  })

  it('un embranchement parcouru tient au reste ; ses trous se touchent aussi', () => {
    const branche = (motif: string) => chemin(12, motif, [p(4), p(4, 4)])
    expect(lire([droit(10, 0, 'xxxx'), droit(11, 4, 'xxxx'), branche('xxxx')])).toEqual({
      plusLongMetres: 1200,
      morceaux: 1,
      trous: 0,
    })
    expect(lire([droit(10, 0, 'xxxx'), droit(11, 4, '....'), branche('....')])?.trous).toBe(1)
  })

  it('une coupure du tracé n’est pas un trou, et n’est pas enjambée', () => {
    expect(lire([droit(10, 0, 'xxxx'), droit(11, 9, 'xxxxx')])).toEqual({
      plusLongMetres: 500,
      morceaux: 2,
      trous: 0,
    })
  })

  it('un chemin partagé compte pour chacun, les chemins des autres pour aucun', () => {
    const partage = chemin(10, 'xxxx', [p(0), p(4)], [2, 1])
    const autre = chemin(11, 'xxxx....', [p(4), p(12)], [2])
    const samples = [...partage.samples, ...autre.samples]
    expect(seulTenant(itineraire([partage]), samples)).toEqual({
      plusLongMetres: 400,
      morceaux: 1,
      trous: 0,
    })
  })

  it('se tait à 0 %, sans échantillon, et sur un réseau de sentiers', () => {
    expect(lire([droit(10, 0, '....')])).toBeNull()
    expect(seulTenant(itineraire([droit(10, 0, 'xxxx')]), [])).toBeNull()
    expect(lire([droit(10, 0, 'xx..')], { forme: 'reseau' })).toBeNull()
  })

  it('compte les trous du fichier « Emporter ce qu’il reste »', () => {
    const chemins = [droit(10, 0, '..xxx...xxx'), droit(11, 11, 'xxx....')]
    const samples = chemins.flatMap((c) => c.samples)
    const itin = itineraire(chemins)
    expect(seulTenant(itin, samples)?.trous).toBe(3)
    expect(portionsRestantes(itin, samples)).toHaveLength(3)
  })

  it('au vrai calcul : la moitié d’un GR, dans les mètres de la complétion', () => {
    // La géométrie du GR 7 de la fixture des e2e, et leur demi-sortie.
    const itin = itineraire([
      { id: 100, coords: [[4.5, 45.4], [4.51, 45.4]], samples: [] },
      { id: 101, coords: [[4.51, 45.4], [4.52, 45.4]], samples: [] },
      { id: 200, coords: [[4.52, 45.4], [4.53, 45.4]], samples: [] },
    ])
    const apparier = (fin: number) => {
      const sortie: LonLat[] = []
      for (let lon = 4.5; lon <= fin; lon += 0.0002) sortie.push([lon, 45.4 + 15 / 111_195])
      return runMatching([itin], sortie, {
        toleranceMeters: DEFAULT_TOLERANCE_METERS,
        computedAt: '2026-12-29T00:00:00Z',
      })
    }
    const moitie = apparier(4.5151)
    const lu = seulTenant(itin, moitie.samples)
    expect(lu).toMatchObject({ morceaux: 1, trous: 1 })
    expect(lu?.plusLongMetres).toBeCloseTo(moitie.results[0]?.doneMeters ?? 0, 6)
    expect(lu && phraseDuSeulTenant(lu)).toBe(
      'Plus long morceau d’un seul tenant : 1,3 km ; il reste 1 trou.',
    )

    // Tout fait : la même longueur que `largestWalkedRun`, et aucun trou.
    const { samples } = apparier(4.5301)
    const tout = seulTenant(itin, samples)
    expect(tout).toMatchObject({ morceaux: 1, trous: 0 })
    expect(tout?.plusLongMetres).toBeCloseTo(largestWalkedRun([itin], samples).meters, 6)
  })
})

describe('phraseDuSeulTenant', () => {
  const dire = (morceaux: number, trous: number) =>
    phraseDuSeulTenant({ plusLongMetres: 12_400, morceaux, trous })

  it('accorde le trou, et dit autrement ce qui est fini', () => {
    expect(dire(4, 3)).toBe('Plus long morceau d’un seul tenant : 12,4 km ; il reste 3 trous.')
    expect(dire(2, 1)).toBe('Plus long morceau d’un seul tenant : 12,4 km ; il reste 1 trou.')
    expect(dire(1, 0)).toBe('Parcouru d’un seul tenant, sans aucun trou.')
    expect(dire(2, 0)).toBe(
      'Plus long morceau d’un seul tenant : 12,4 km ; il ne reste aucun trou, le tracé lui-même est coupé.',
    )
  })
})
