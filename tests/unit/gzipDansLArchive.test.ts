import { describe, expect, it } from 'vitest'
import { developperArchives } from '../../src/store/archives.ts'
import { gzip, buildZip } from '../fixtures/zip.ts'

/** #985 : « le contenu décide », à l'intérieur d'une archive comme dehors. */
const gpx = new TextEncoder().encode('<gpx version="1.1"></gpx>')
const developper = (fichier: File) => developperArchives([fichier], () => undefined)

describe('un gzip caché sous un autre nom', () => {
  it('une archive elle-même compressée est ouverte', async () => {
    const zip = await buildZip([{ nom: 'a.gpx', contenu: gpx }])
    const { fichiers, erreurs } = await developper(
      new File([(await gzip(new Uint8Array(zip))) as BlobPart], 'export.zip.gz'),
    )
    expect(erreurs).toEqual([])
    expect(fichiers.map((f) => f.name)).toEqual(['a.gpx'])
  })

  it('une entrée compressée sans son extension est décompressée', async () => {
    const zip = await buildZip([{ nom: 'a.gpx', contenu: await gzip(gpx) }])
    const { fichiers } = await developper(new File([zip], 'traces.zip'))
    expect(fichiers[0]?.size).toBe(gpx.length)
  })
})
