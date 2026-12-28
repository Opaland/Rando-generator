import { describe, it, expect } from 'vitest'
import {
  buildBackup,
  compresserBackup,
  estUneSauvegarde,
  serialiserBackup,
} from '../../src/core/backup.ts'
import { gzip } from '../fixtures/zip.ts'

/** #1004 — reconnaître une sauvegarde déposée parmi des traces. */

const texte = (nbTraces = 0) =>
  serialiserBackup(
    buildBackup({
      tracks: Array.from({ length: nbTraces }, (_, i) => ({
        id: `t${String(i)}`,
        filename: `${String(i)}.gpx`,
        points: Array.from({ length: 200 }, (_, j) => [
          4 + Math.sin(i * 7919 + j),
          45 + Math.cos(i * 104729 + j),
        ]),
        date: null,
        importedAt: '2026-12-27T10:00:00.000Z',
      })),
      customItineraries: [],
      parcoursDeclares: [],
      settings: { toleranceMeters: 25, completionPct: 95 },
      exportedAt: '2026-12-27T10:00:00.000Z',
    }),
  )

const fichier = (contenu: BlobPart, nom = 'x') => new File([contenu], nom)

describe('estUneSauvegarde', () => {
  it('reconnaît une sauvegarde compressée, et la même extraite', async () => {
    const octets = await compresserBackup(texte())
    expect(await estUneSauvegarde(fichier(octets as BlobPart))).toBe(true)
    expect(await estUneSauvegarde(fichier(texte()))).toBe(true)
  })

  /** Seul le début est lu : une sauvegarde de plusieurs années est lourde. */
  it('la reconnaît quand elle dépasse ce qui est lu', async () => {
    const octets = await compresserBackup(texte(100))
    expect(octets.length).toBeGreaterThan(70_000)
    expect(await estUneSauvegarde(fichier(octets as BlobPart))).toBe(true)
  })

  it('laisse passer les traces, compressées ou non', async () => {
    const gpx = '<?xml version="1.0"?><gpx><!-- sentiers-sauvegarde --></gpx>'
    expect(await estUneSauvegarde(fichier(gpx))).toBe(false)
    const gz = await gzip(gpx)
    expect(await estUneSauvegarde(fichier(gz as BlobPart))).toBe(false)
  })

  it('laisse passer un autre JSON, un vide et un gzip abîmé', async () => {
    expect(await estUneSauvegarde(fichier('{"type":"FeatureCollection"}'))).toBe(false)
    expect(await estUneSauvegarde(fichier(''))).toBe(false)
    const abime = new Uint8Array([0x1f, 0x8b, 9, 9, 9, 9, 9, 9, 9, 9, 9, 9])
    expect(await estUneSauvegarde(fichier(abime))).toBe(false)
  })
})
