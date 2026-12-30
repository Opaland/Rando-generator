import { describe, expect, it } from 'vitest'
import { GpxError } from '../../src/core/gpx.ts'
import { developperArchives } from '../../src/store/archives.ts'
import { lireItineraires } from '../../src/store/lecture.ts'
import { plafondDUnGzip, sansGzip } from '../../src/store/gzipSeul.ts'
import { gzip } from '../fixtures/zip.ts'

/** Ce qui ne passe pas par le magasin (#976, relecture du lot). */
const copie = (octets: Uint8Array): ArrayBuffer => new Uint8Array(octets).buffer

describe('sansGzip', () => {
  it('rend un .fit.gz octet pour octet, sous son nom sans .gz', async () => {
    const fit = new Uint8Array([14, 16, 0, 1, 255, 0, 128, 10])
    const compresse = copie(await gzip(fit))
    const rendu = await sansGzip(new File([compresse], 'montre.FIT.GZ'), compresse)
    expect(rendu.name).toBe('montre.FIT')
    expect(rendu.size).toBe(fit.length)
  })

  it('laisse un fichier ordinaire tel quel', async () => {
    const fichier = new File(['<gpx/>'], 'x.gpx')
    expect(await sansGzip(fichier, new TextEncoder().encode('<gpx/>').buffer)).toBe(fichier)
  })

  /** `messageDeLecture` ne montre la phrase que d'une `GpxError`. */
  it('un .gz abîmé est une `GpxError`, avec une phrase lisible', async () => {
    const entier = await gzip(new TextEncoder().encode('<gpx/>'.repeat(200)))
    const coupe = copie(entier.slice(0, entier.length - 12))
    const echec: unknown = await sansGzip(new File([coupe], 'coupe.gpx.gz'), coupe).catch((e: unknown) => e)
    expect(echec).toBeInstanceOf(GpxError)
    expect((echec as Error).message).toMatch(/endommagé/)
  })

  it('refuse, par défaut, au-delà du plafond des archives', async () => {
    const bombe = copie(await gzip(new Uint8Array(65 * 1024 * 1024)))
    await expect(sansGzip(new File([bombe], 'b.gz'), bombe)).rejects.toThrow(/au-delà de 64 Mo/)
  })

  // #1065 : un ZIP déjà compressé ne rétrécit pas dans un gzip.
  it('ouvre une grosse archive compressée une seconde fois', async () => {
    const taille = 65 * 1024 * 1024
    const dense = new Uint8Array(taille)
    for (let i = 0; i < taille; i += 65_536) crypto.getRandomValues(dense.subarray(i, i + 65_536))
    const compresse = copie(await gzip(dense))
    const rendu = await sansGzip(new File([compresse], 'export.zip.gz'), compresse)
    expect(rendu.size).toBe(taille)
  }, 60_000)

  it('ne laisse jamais plus de deux fois ce qui a été déposé, ou 64 Mo', () => {
    const Mo = 1024 * 1024
    expect(plafondDUnGzip(1 * Mo)).toBe(64 * Mo)
    expect(plafondDUnGzip(300 * Mo)).toBe(600 * Mo)
  })
})

it('un fichier déposé n’est lu qu’une fois avant d’être analysé', async () => {
  let lectures = 0
  const fichier = new File(['<gpx/>'], 'x.gpx')
  Object.defineProperty(fichier, 'arrayBuffer', {
    value: () => {
      lectures++
      return Promise.resolve(new TextEncoder().encode('<gpx/>').buffer)
    },
  })
  await developperArchives([fichier], () => undefined)
  expect(lectures).toBe(1)
})

/** #1038 : trois lectures d'un fichier lourd, là où une suffit. */
it('un fichier de « Mes itinéraires » n’est lu qu’une fois', async () => {
  let lectures = 0
  const geojson = JSON.stringify({
    type: 'Feature',
    properties: { nom: 'Boucle' },
    geometry: { type: 'LineString', coordinates: [[4, 45], [4.1, 45.1]] },
  })
  const fichier = new File([geojson], 'x.geojson')
  Object.defineProperty(fichier, 'arrayBuffer', {
    value: () => {
      lectures++
      return Promise.resolve(new TextEncoder().encode(geojson).buffer)
    },
  })
  expect((await lireItineraires(fichier)).trails).toHaveLength(1)
  expect(lectures).toBe(1)
})
