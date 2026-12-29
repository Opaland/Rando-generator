import { describe, expect, it } from 'vitest'
import { developperArchives, lireItineraires } from '../../src/store/lecture.ts'
import { sansGzip } from '../../src/store/gzipSeul.ts'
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

  it('refuse, par défaut, au-delà du plafond des archives', async () => {
    const bombe = copie(await gzip(new Uint8Array(65 * 1024 * 1024)))
    await expect(sansGzip(new File([bombe], 'b.gz'), bombe)).rejects.toThrow(/au-delà de 64 Mo/)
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
