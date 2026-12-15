import { describe, it, expect } from 'vitest'
import {
  assemblerPourLAppariement,
  segmentsDe,
} from '../../src/core/segmentsDeTrace.ts'
import { trackDistanceMeters } from '../../src/core/history.ts'
import { distanceMeters } from '../../src/core/geo.ts'
import { gpxDocumentFromTrack } from '../../src/core/gpxExport.ts'
import { buildTracksGeoJSON } from '../../src/core/mapdata.ts'
import type { LonLat, Track } from '../../src/core/types.ts'

/**
 * Issue #560, sous-point 3 — une trace se coupe là où rien n'a été marché.
 *
 * Une sortie avec une pause était rangée comme une seule ligne : le trajet
 * fait pendant la pause (en voiture, mesuré par la revue : 5 km) se
 * comptait dans l'historique, se dessinait sur la carte et partait dans
 * l'export GPX. L'écran de fin disait 2 km, l'historique 7.
 *
 * `debutsDeSegment` dit où commence chaque tronçon. Absent, la trace est
 * d'un seul tenant — c'est le cas de toutes celles déjà en base.
 */

const est = (i: number): LonLat => [4.8 + i / 1000, 45.75]

function trace(points: LonLat[], debutsDeSegment?: number[]): Track {
  return {
    id: 't',
    filename: 'a.gpx',
    points,
    date: null,
    importedAt: '',
    ...(debutsDeSegment && { debutsDeSegment }),
  }
}

describe('les tronçons d’une trace', () => {
  it('ne coupe rien sans coupure déclarée', () => {
    const points = [est(0), est(1), est(2)]
    expect(segmentsDe(trace(points))).toEqual([points])
  })

  it('coupe là où commence chaque tronçon', () => {
    expect(segmentsDe(trace([est(0), est(1), est(50), est(51)], [2]))).toEqual([
      [est(0), est(1)],
      [est(50), est(51)],
    ])
  })

  /*
    Une sauvegarde peut avoir été modifiée à la main (`core/backup.ts` ne
    revalide que les points) : une coupure à 0, au-delà de la fin, en double
    ou non entière ne doit ni planter ni inventer un tronçon vide.
  */
  it('ignore une coupure absurde', () => {
    const points = [est(0), est(1), est(2), est(3)]
    expect(segmentsDe(trace(points, [0, 4, 2, 2, -1, 1.5, 9]))).toEqual([
      [est(0), est(1)],
      [est(2), est(3)],
    ])
  })
})

describe('la longueur d’une trace', () => {
  it('ne compte pas le trait entre deux tronçons', () => {
    const t = trace([est(0), est(1), est(50), est(51)], [2])
    const attendu =
      distanceMeters(est(0), est(1)) + distanceMeters(est(50), est(51))
    expect(trackDistanceMeters(t)).toBeCloseTo(attendu, 6)
  })
})

describe('l’assemblage pour l’appariement', () => {
  it('ne relie ni deux tronçons, ni deux traces', () => {
    /*
      Les traces sont mises bout à bout pour l'appariement : sans coupure à
      la jonction, la fin d'une sortie de 2023 et le début d'une de 2024 à
      500 m de là se reliaient, et le sentier entre les deux était crédité.
    */
    const a = trace([est(0), est(1)])
    const b = { ...trace([est(5), est(6), est(9)], [2]), times: [1, 2, 3] }
    const assemble = assemblerPourLAppariement([a, b])
    expect(assemble.trackPoints).toHaveLength(5)
    expect(assemble.trackTimes).toEqual([null, null, 1, 2, 3])
    expect(assemble.coupures).toEqual([2, 4])
  })
})

describe('l’export GPX', () => {
  it('écrit un <trkseg> par tronçon', () => {
    const gpx = gpxDocumentFromTrack(
      trace([est(0), est(1), est(50), est(51)], [2]),
    )
    expect(gpx.match(/<trkseg>/g)).toHaveLength(2)
    expect(gpx.match(/<trkpt /g)).toHaveLength(4)
  })

  it('n’en écrit qu’un sans coupure', () => {
    const gpx = gpxDocumentFromTrack(trace([est(0), est(1)]))
    expect(gpx.match(/<trkseg>/g)).toHaveLength(1)
  })
})

describe('la carte', () => {
  it('dessine chaque tronçon à part, sous le même identifiant', () => {
    const { features } = buildTracksGeoJSON([
      trace([est(0), est(1), est(50), est(51)], [2]),
    ])
    expect(features).toHaveLength(2)
    expect(features.map((f) => f.properties.trackId)).toEqual(['t', 't'])
    expect(features[1]?.geometry.coordinates).toEqual([est(50), est(51)])
  })
})

describe('assemblerPourLAppariement, une trace très longue (#836)', () => {
  it('assemble une trace de 200 000 points sans lever d’erreur', () => {
    // Une traversée de deux jours à 1 Hz : environ 170 000 points. Étalés
    // dans `push(...)`, V8 levait « Maximum call stack size exceeded » vers
    // 150 000, et plus aucun pourcentage ne se calculait (revue globale du
    // 12/12).
    const n = 200_000
    const points = Array.from({ length: n }, (_, i) => [4.5 + i * 1e-6, 45.4] as [number, number])
    const times = Array.from({ length: n }, (_, i) => i * 1000)
    const trace = { id: 'longue', filename: 'longue.gpx', points, times } as unknown as Track
    const r = assemblerPourLAppariement([trace, trace])
    expect(r.trackPoints).toHaveLength(2 * n)
    expect(r.trackTimes).toHaveLength(2 * n)
    expect(r.trackTimes[n]).toBe(0)
    expect(r.coupures).toContain(n)
  })
})

describe('assemblerPourLAppariement, des horodatages mal formés (#835, point 3)', () => {
  const pts = (n: number, lat: number) =>
    Array.from({ length: n }, (_, i) => [4.5 + i * 1e-4, lat] as [number, number])

  it('un `times` plus court que les points ne décale pas les traces suivantes', () => {
    const a = { id: 'a', filename: 'a.gpx', points: pts(3, 45), times: [1000] } as unknown as Track
    const b = { id: 'b', filename: 'b.gpx', points: pts(2, 46), times: [5000, 6000] } as unknown as Track
    const r = assemblerPourLAppariement([a, b])
    expect(r.trackTimes).toEqual([1000, null, null, 5000, 6000])
  })

  it('un `times` qui n’est pas un tableau ne bloque pas le calcul', () => {
    const a = { id: 'a', filename: 'a.gpx', points: pts(2, 45), times: 5 } as unknown as Track
    expect(() => assemblerPourLAppariement([a])).not.toThrow()
    expect(assemblerPourLAppariement([a]).trackTimes).toEqual([null, null])
  })

  it('un horodatage infini (1e999 dans une sauvegarde) devient un trou (revue de passage du 13/12)', () => {
    const a = { id: 'a', filename: 'a.gpx', points: pts(3, 45), times: [0, Infinity, 2000] } as unknown as Track
    expect(assemblerPourLAppariement([a]).trackTimes).toEqual([0, null, 2000])
  })

  it('un `times` en chaîne ne glisse pas de caractères dans les horodatages', () => {
    const a = { id: 'a', filename: 'a.gpx', points: pts(3, 45), times: 'abc' } as unknown as Track
    expect(assemblerPourLAppariement([a]).trackTimes).toEqual([null, null, null])
  })
})
