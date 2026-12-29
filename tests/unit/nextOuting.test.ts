import { describe, it, expect } from 'vitest'
import {
  APPROACH_HALF_LIFE_KM,
  suggestNextOutings,
} from '../../src/core/nextOuting.ts'
import type { Itinerary, LonLat, Sample } from '../../src/core/types.ts'
import { STEP_METERS } from '../../src/core/types.ts'

function itinerary(id: number, name: string, meters = 10_000): Itinerary {
  return {
    osmRelationId: id,
    ref: name,
    name: null,
    network: 'GR',
    ways: [],
    totalMeters: meters,
    fetchedAt: '2026-08-19T00:00:00Z',
  }
}

/** Suite d'échantillons sur un way, `done` donné motif par motif. */
function samples(
  wayId: number,
  itineraryIds: number[],
  faits: boolean[],
  lon0 = 4.5,
  lat = 45.4,
): Sample[] {
  return faits.map((done, i) => ({
    lon: lon0 + i * 0.001,
    lat,
    wayId,
    itineraryIds,
    done,
  }))
}

describe('suggestNextOutings', () => {
  it('marque un tronçon fermé sans changer sa place (#1104)', () => {
    const coords: LonLat[] = [[4.5, 45.4], [4.6, 45.4]]
    const echantillons = [
      ...samples(100, [1], Array<boolean>(6).fill(false)),
      ...samples(200, [2], Array<boolean>(4).fill(false)),
      // Fermé aussi, mais plus court que le 200 : ce n'est pas lui qu'on propose.
      ...samples(201, [2], Array<boolean>(2).fill(false)),
    ]
    const avec = (...fermes: number[]) =>
      suggestNextOutings(
        [[1, 100], [2, 200, 201]].map(([id, ...chemins]) => ({
          ...itinerary(id as number, 'GR'),
          ways: chemins.map((osmWayId) => ({
            osmWayId,
            coords,
            ...(fermes.includes(osmWayId) ? { fermeture: { motif: 'acces' as const } } : {}),
          })),
        })),
        echantillons,
      )
    expect(avec().map((s) => s.ferme)).toEqual([false, false])
    const marquees = avec(100, 201)
    expect(marquees.map((s) => [s.itineraryId, s.ferme])).toEqual([[1, true], [2, false]])
    expect(marquees.map((s) => s.score)).toEqual(avec().map((s) => s.score))
  })

  it('ne propose pas un itinéraire déjà entièrement parcouru', () => {
    const suggestions = suggestNextOutings(
      [itinerary(1, 'GR 7')],
      samples(100, [1], [true, true, true]),
    )
    expect(suggestions).toEqual([])
  })

  it('retient le plus long tronçon non parcouru et son point de départ', () => {
    // Deux trous : un de 2 échantillons, un de 4. C'est le second qui vaut
    // une sortie.
    const faits = [true, false, false, true, false, false, false, false, true]
    const suggestions = suggestNextOutings(
      [itinerary(1, 'GR 7')],
      samples(100, [1], faits),
    )
    expect(suggestions).toHaveLength(1)
    const premiere = suggestions[0]
    expect(premiere?.bestRun.meters).toBe(4 * STEP_METERS)
    expect(premiere?.bestRun.start[0]).toBeCloseTo(4.504, 6)
    // Le reste à parcourir compte tous les trous, pas seulement le plus grand.
    expect(premiere?.remainingMeters).toBe(6 * STEP_METERS)
  })

  it('retient le plus long tronçon même s’il n’est pas le dernier clos', () => {
    /*
      Trouvé par mutation du 17/10 : `if (!acc.best || courant.samples >
      acc.best.samples) acc.best = courant` affecté sans condition
      survivait, parce que le seul test existant avait le plus long tronçon
      en dernière position — « garder le dernier » et « garder le plus
      long » coïncidaient. Ici le plus long (4) vient avant le plus court
      (2).
    */
    const faits = [false, false, false, false, true, false, false]
    const suggestions = suggestNextOutings(
      [itinerary(1, 'GR 7')],
      samples(100, [1], faits),
    )
    expect(suggestions[0]?.bestRun.meters).toBe(4 * STEP_METERS)
  })

  it('garde le premier tronçon en cas d’égalité de longueur', () => {
    // Trouvé par mutation du 17/10 : `>` devenu `>=` survivait, faute d'un
    // test avec deux tronçons de même longueur.
    const faits = [false, false, true, false, false]
    const suggestions = suggestNextOutings(
      [itinerary(1, 'GR 7')],
      samples(100, [1], faits),
    )
    expect(suggestions[0]?.bestRun.start[0]).toBeCloseTo(4.5, 6)
  })

  it('coupe un tronçon au changement de chemin', () => {
    // Deux ways distincts ne se suivent pas forcément sur le terrain :
    // les recoller donnerait un « tronçon » imaginaire.
    const suggestions = suggestNextOutings(
      [itinerary(1, 'GR 7')],
      [
        ...samples(100, [1], [false, false]),
        ...samples(200, [1], [false, false, false], 4.8),
      ],
    )
    expect(suggestions[0]?.bestRun.meters).toBe(3 * STEP_METERS)
    expect(suggestions[0]?.bestRun.wayId).toBe(200)
  })

  it('à gain égal, le plus proche passe devant', () => {
    const proche = samples(100, [1], [false, false, false], 4.5, 45.4)
    const loin = samples(200, [2], [false, false, false], 5.5, 45.4)
    const suggestions = suggestNextOutings(
      [itinerary(1, 'Proche'), itinerary(2, 'Lointain')],
      [...proche, ...loin],
      { from: [4.5, 45.4] as LonLat },
    )
    expect(suggestions.map((s) => s.itineraryId)).toEqual([1, 2])
    expect(suggestions[0]?.awayMeters).toBeLessThan(200)
  })

  it('pénalise le tronçon le plus loin par sa distance, pas par un repli constant', () => {
    /*
      Trouvé par mutation du 17/10 : la pénalité de distance
      (`1 + awayMeters / 1_000 / APPROACH_HALF_LIFE_KM`) remplacée par une
      constante, par un repli à l'envers, ou par une soustraction, survivait
      au test « à gain égal, le plus proche passe devant » — parce que les
      identifiants y coïncidaient déjà avec l'ordre attendu (1 avant 2), et
      le départage par identifiant à égalité de score masquait la panne.
      Ici l'itinéraire le plus loin porte le plus petit identifiant :
      seule une vraie pénalité de distance peut encore le classer second.
    */
    // ~5 km de « from » : assez proche pour qu'une pénalité au signe
    // inversé (`1 - x` plutôt que `1 + x`) change encore le sens du
    // classement, pas seulement son ampleur.
    const loin = samples(100, [1], [false, false, false], 6.4357, 45.4)
    const proche = samples(200, [2], [false, false, false], 6.5, 45.4)
    const suggestions = suggestNextOutings(
      [itinerary(1, 'Lointain'), itinerary(2, 'Proche')],
      [...loin, ...proche],
      { from: [6.5, 45.4] as LonLat },
    )
    expect(suggestions.map((s) => s.itineraryId)).toEqual([2, 1])
  })

  it('départage par identifiant croissant à score strictement égal', () => {
    // Trouvé par mutation du 17/10 : `a.itineraryId - b.itineraryId` devenu
    // `+` survivait, faute d'un test vérifiant l'ordre entre deux
    // suggestions à égalité de score plutôt que leur seul ensemble.
    const suggestions = suggestNextOutings(
      [itinerary(5, 'Cinq'), itinerary(3, 'Trois')],
      [...samples(500, [5], [false, false]), ...samples(300, [3], [false, false])],
    )
    expect(suggestions.map((s) => s.itineraryId)).toEqual([3, 5])
  })

  it('sans position connue, classe sur le seul gain', () => {
    const petit = samples(100, [1], [false, false])
    const grand = samples(200, [2], [false, false, false, false], 5.5)
    const suggestions = suggestNextOutings(
      [itinerary(1, 'Petit'), itinerary(2, 'Grand')],
      [...petit, ...grand],
    )
    expect(suggestions.map((s) => s.itineraryId)).toEqual([2, 1])
    expect(suggestions[0]?.awayMeters).toBeNull()
  })

  it('un long tronçon lointain peut battre un court tronçon proche', () => {
    // La proximité pondère, elle ne décide pas seule : sinon on proposerait
    // éternellement les 200 m qui restent au bout de la rue.
    const court = samples(100, [1], [false], 4.5)
    const long = samples(200, [2], Array<boolean>(30).fill(false), 4.6)
    const suggestions = suggestNextOutings(
      [itinerary(1, 'Court'), itinerary(2, 'Long')],
      [...court, ...long],
      { from: [4.5, 45.4] as LonLat },
    )
    expect(suggestions[0]?.itineraryId).toBe(2)
  })

  it('limite le nombre de propositions', () => {
    const tous = [1, 2, 3, 4].flatMap((id) =>
      samples(id * 100, [id], [false, false], 4.5 + id * 0.1),
    )
    const suggestions = suggestNextOutings(
      [1, 2, 3, 4].map((id) => itinerary(id, `GR ${id}`)),
      tous,
      { limit: 2 },
    )
    expect(suggestions).toHaveLength(2)
  })

  it('compte un chemin partagé pour chacun des itinéraires qui l’empruntent', () => {
    const suggestions = suggestNextOutings(
      [itinerary(1, 'GR 7'), itinerary(2, 'PR')],
      samples(100, [1, 2], [false, false]),
    )
    expect(suggestions.map((s) => s.itineraryId).sort()).toEqual([1, 2])
  })

  it('ignore un itinéraire absent de la liste', () => {
    // Les échantillons peuvent survivre à un changement de zone : proposer
    // un itinéraire qu'on ne peut plus afficher n'aiderait personne.
    expect(
      suggestNextOutings([itinerary(1, 'GR 7')], samples(100, [99], [false])),
    ).toEqual([])
  })

  it('gère l’absence d’échantillons', () => {
    expect(suggestNextOutings([itinerary(1, 'GR 7')], [])).toEqual([])
  })

  it('expose une demi-vie d’approche lisible', () => {
    // La pondération est un choix explicite, pas une constante magique
    // enfouie : à cette distance, un gain vaut moitié moins.
    expect(APPROACH_HALF_LIFE_KM).toBeGreaterThan(0)
  })
})
