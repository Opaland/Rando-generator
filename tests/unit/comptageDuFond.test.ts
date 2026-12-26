import { beforeEach, describe, expect, it } from 'vitest'
import type { FeatureCollection, LineString } from 'geojson'
import { reseauVide } from '../../src/core/pdipr.ts'
import {
  STEP_METERS,
  type Itinerary,
  type LonLat,
} from '../../src/core/types.ts'
import {
  apparierLaProgression,
  useFondParcouru,
} from '../../src/store/comptageDuFond.ts'
import { useReseauDeFond } from '../../src/store/reseauDeFond.ts'

/**
 * Le comptage suit le réseau **et** les traces, dans les deux ordres (#909).
 *
 * Le test de bout en bout ne pouvait pas garder l'ordre « réseau après les
 * traces » : changer de zone y relance toujours un calcul, qui recompte de
 * toute façon — l'injection qui retire l'abonnement au réseau y restait
 * verte (26/12, §1). Ici rien d'autre ne recompte.
 */
const LAT = 45.7

/** 0,01° de longitude à cette latitude : environ 777 m. */
const LIGNE: LonLat[] = [
  [4.8, LAT],
  [4.81, LAT],
]

function unReseau(): FeatureCollection<LineString> {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: LIGNE },
      },
    ],
  }
}

function laMarche(): LonLat[] {
  const points: LonLat[] = []
  for (let lon = 4.8; lon <= 4.81 + 1e-9; lon += 0.0001) {
    points.push([Number(lon.toFixed(6)), LAT])
  }
  return points
}

async function marcher(trackPoints: LonLat[]) {
  await apparierLaProgression({
    itineraries: [],
    customItineraries: [],
    trackPoints,
    toleranceMeters: 50,
    stepMeters: STEP_METERS,
    computedAt: '2026-12-26T00:00:00Z',
  })
}

beforeEach(async () => {
  useReseauDeFond.setState({ reseau: reseauVide(), attribution: null })
  await marcher([])
})

describe('le comptage du réseau du Département', () => {
  it('compte quand les traces arrivent après le réseau', async () => {
    useReseauDeFond.setState({ reseau: unReseau() })
    await marcher(laMarche())
    await expect.poll(() => useFondParcouru.getState().doneMeters).toBeGreaterThan(700)
    expect(useFondParcouru.getState().parcouru.features).toHaveLength(1)
  })

  it('compte quand le réseau arrive après les traces', async () => {
    await marcher(laMarche())
    expect(useFondParcouru.getState().doneMeters).toBe(0)
    useReseauDeFond.setState({ reseau: unReseau() })
    await expect.poll(() => useFondParcouru.getState().doneMeters).toBeGreaterThan(700)
  })

  it('ne garde pas le compte d’un réseau qu’on a quitté', async () => {
    useReseauDeFond.setState({ reseau: unReseau() })
    await marcher(laMarche())
    await expect.poll(() => useFondParcouru.getState().doneMeters).toBeGreaterThan(700)
    useReseauDeFond.setState({ reseau: reseauVide() })
    expect(useFondParcouru.getState().doneMeters).toBe(0)
    expect(useFondParcouru.getState().parcouru.features).toHaveLength(0)
  })

  it('garde la marche du dernier calcul demandé, pas du dernier fini', async () => {
    useReseauDeFond.setState({ reseau: unReseau() })
    // Le premier a un itinéraire perso : deux appariements au lieu d'un, il
    // finit donc après le second, lancé juste derrière sans trace.
    const perso: Itinerary = {
      osmRelationId: -1,
      ref: null,
      name: 'perso',
      network: 'INCONNU',
      ways: [{ osmWayId: 1, coords: LIGNE }],
      totalMeters: 0,
      fetchedAt: '2026-12-26T00:00:00Z',
    }
    const lent = apparierLaProgression({
      itineraries: [],
      customItineraries: [perso],
      trackPoints: laMarche(),
      toleranceMeters: 50,
      stepMeters: STEP_METERS,
      computedAt: '2026-12-26T00:00:00Z',
    })
    const rapide = marcher([])
    await Promise.all([lent, rapide])
    await new Promise((fini) => setTimeout(fini, 50))
    expect(useFondParcouru.getState().doneMeters).toBe(0)
  })

  it('ne compte rien sans trace', async () => {
    useReseauDeFond.setState({ reseau: unReseau() })
    await marcher([])
    await new Promise((fini) => setTimeout(fini, 50))
    expect(useFondParcouru.getState().totalMeters).toBe(0)
  })
})
