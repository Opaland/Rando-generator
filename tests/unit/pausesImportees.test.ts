// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { trancheImport } from '../../src/store/trancheImport.ts'
import { trackDistanceMeters } from '../../src/core/history.ts'
import { FIT_EPOCH_SECONDS, parseFit } from '../../src/core/fit.ts'
import { espionner } from './harnaisImport.ts'
import { buildFit } from '../fixtures/fit.ts'

/**
 * Le trajet fait pendant une pause ne se compte pas (#560). La règle valait
 * pour le GPX et l'enregistreur ; le TCX, le FIT et « Mes itinéraires » la
 * manquaient.
 */

// Deux tronçons d'environ 78 m, à une quarantaine de kilomètres l'un de l'autre.
const A = [[4.5, 45.4], [4.501, 45.4]] as const
const B = [[5, 45.4], [5.001, 45.4]] as const

async function sortieDe(contenu: BlobPart, nom: string) {
  const { deps, etat } = espionner()
  await trancheImport(deps).importGpxFiles([new File([contenu], nom)])
  expect(etat().importErrors.filter((e) => !e.includes('espac'))).toEqual([])
  return etat().tracks[0]!
}

const gpx = `<gpx version="1.1"><trk>${[A, B]
  .map((s) => `<trkseg>${s.map(([lon, lat]) => `<trkpt lat="${String(lat)}" lon="${String(lon)}"/>`).join('')}</trkseg>`)
  .join('')}</trk></gpx>`

const track = (s: readonly (readonly [number, number])[]) =>
  `<Track>${s
    .map(
      ([lon, lat]) =>
        `<Trackpoint><Position><LatitudeDegrees>${String(lat)}</LatitudeDegrees><LongitudeDegrees>${String(lon)}</LongitudeDegrees></Position></Trackpoint>`,
    )
    .join('')}</Track>`
const tcx = (laps: string) =>
  `<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Hiking">${laps}</Activity></Activities></TrainingCenterDatabase>`

describe('une pause relue dans un fichier de montre', () => {
  it('TCX : deux <Track> d’un même tour ne se relient pas', async () => {
    const sortie = await sortieDe(tcx(`<Lap>${track(A)}${track(B)}</Lap>`), 'a.tcx')
    expect(sortie.debutsDeSegment).toEqual([2])
    expect(trackDistanceMeters(sortie)).toBeLessThan(200)
  })

  it('TCX : un tour automatique ne coupe pas la marche', async () => {
    const sortie = await sortieDe(
      tcx(`<Lap>${track(A)}</Lap><Lap>${track([[4.502, 45.4], [4.503, 45.4]])}</Lap>`),
      'a.tcx',
    )
    expect(sortie.debutsDeSegment).toEqual([])
  })

  it('FIT : le chronomètre arrêté puis relancé coupe la trace', async () => {
    const [a1, a2] = A
    const [b1, b2] = B
    const sortie = await sortieDe(
      buildFit([
        { timestamp: 1_000_000, lon: a1[0], lat: a1[1], chrono: 'depart' },
        { timestamp: 1_000_010, lon: a2[0], lat: a2[1] },
        { timestamp: 1_003_600, lon: b1[0], lat: b1[1], chrono: 'pause' },
        { timestamp: 1_003_610, lon: b2[0], lat: b2[1] },
      ]),
      'a.fit',
    )
    expect(sortie.debutsDeSegment).toEqual([2])
    expect(trackDistanceMeters(sortie)).toBeLessThan(200)
  })

  it('FIT : une pause avant la première position ne coupe rien', () => {
    const lu = parseFit(
      buildFit([
        { timestamp: 1 },
        { timestamp: 2, lon: 4.5, lat: 45.4, chrono: 'pause' },
        { timestamp: 3, lon: 4.501, lat: 45.4 },
      ]),
    )
    expect(lu.debutsDeSegment).toEqual([])
  })

  it('FIT : l’heure écrite dans l’en-tête compressé est lue, passage des 32 s compris', () => {
    const depart = 1_000_000 // 1_000_000 & 31 === 0
    const lu = parseFit(
      buildFit([
        { timestamp: depart, lon: 4.5, lat: 45.4 },
        { timestamp: depart + 30, lon: 4.501, lat: 45.4, heureCompressee: true },
        { timestamp: depart + 35, lon: 4.502, lat: 45.4, heureCompressee: true },
      ]),
    )
    expect(lu.times.map((t) => (t ?? 0) / 1000 - FIT_EPOCH_SECONDS - depart)).toEqual([0, 30, 35])
  })
})

describe('un itinéraire importé en plusieurs tronçons', () => {
  it.each([
    ['GPX', gpx, 'a.gpx'],
    ['TCX', tcx(`<Lap>${track(A)}${track(B)}</Lap>`), 'a.tcx'],
  ])('%s : le trait entre les tronçons n’est ni tracé ni compté', async (_, contenu, nom) => {
    const { deps, etat } = espionner()
    await trancheImport(deps).importCustomGpx([new File([contenu], nom)])
    const [itineraire] = etat().customItineraries
    expect(etat().customItineraries).toHaveLength(1)
    expect(itineraire?.ways.map((w) => w.coords)).toEqual([A, B])
    expect(itineraire?.totalMeters).toBeLessThan(200)
  })
})
