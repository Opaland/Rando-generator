// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { trancheImport } from '../../src/store/trancheImport.ts'
import { developperArchives } from '../../src/store/archives.ts'
import { buildZip, gzip } from '../fixtures/zip.ts'
import { espionner } from './harnaisImport.ts'

/**
 * Une activité qu'un export Strava dit d'un autre sport n'est pas importée.
 * Une randonnée étiquetée « Ride » par erreur n'avait aucun recours (#963).
 */

const gpx = (lat: number) =>
  `<gpx><trk><trkseg><trkpt lat="${String(lat)}" lon="4.5"/><trkpt lat="${String(lat + 0.001)}" lon="4.502"/></trkseg></trk></gpx>`

const export_ = async (nom = 'export.zip') =>
  new File(
    [
      await buildZip([
        {
          nom: 'activities.csv',
          contenu: [
            'Activity ID,Activity Date,Activity Name,Activity Type,Filename',
            '1,x,Boulot,Ride,activities/1.gpx',
            '2,x,Tour du lac,Hike,activities/2.gpx',
            '3,x,Crêt mal rangé,Ride,activities/3.gpx',
          ].join('\n'),
        },
        { nom: 'activities/1.gpx', contenu: gpx(45) },
        { nom: 'activities/2.gpx', contenu: gpx(46) },
        { nom: 'activities/3.gpx', contenu: gpx(47) },
      ]),
    ],
    nom,
  )

function monter() {
  const { deps, etat } = espionner()
  return { actions: trancheImport(deps), etat }
}

describe('revoir les activités écartées d’un export', () => {
  it('les met de côté une à une, avec leur nom et leur sport', async () => {
    const { actions, etat } = monter()
    await actions.importGpxFiles([await export_()])
    expect(etat().tracks.map((t) => t.filename)).toEqual(['Tour du lac'])
    expect(etat().importEcartees).toHaveLength(1)
    expect(etat().importAvis).toHaveLength(1)

    await actions.revoirLesEcartees()

    expect(etat().importDoublons.map((d) => [d.filename, d.autreSport])).toEqual([
      ['Boulot', 'Ride'],
      ['Crêt mal rangé', 'Ride'],
    ])
    expect(etat().tracks).toHaveLength(1)
    expect(etat().importEcartees).toEqual([])
    // Redit, l'avis annoncerait un second laissé-pour-compte.
    expect(etat().importAvis).toHaveLength(1)

    await actions.importerDoublon(etat().importDoublons[1]!.id)
    expect(etat().tracks.map((t) => t.filename)).toEqual(['Tour du lac', 'Crêt mal rangé'])
  })

  it('la même archive déposée deux fois ne se revoit qu’une', async () => {
    const { actions, etat } = monter()
    await actions.importGpxFiles([await export_()])
    await actions.importGpxFiles([await export_()])
    expect(etat().importEcartees).toHaveLength(1)
    await actions.importGpxFiles([await export_('autre.zip')])
    expect(etat().importEcartees).toHaveLength(2)
  })

  it('« OK » y renonce, avec le reste', async () => {
    const { actions, etat } = monter()
    await actions.importGpxFiles([await export_()])
    actions.clearImportErrors()
    expect(etat().importAvis).toEqual([])
    expect(etat().importEcartees).toEqual([])
  })

  it('un export sans autre sport n’en propose pas', async () => {
    const { actions, etat } = monter()
    const zip = await buildZip([{ nom: 'a.gpx', contenu: gpx(45) }])
    await actions.importGpxFiles([new File([zip], 'a.zip')])
    expect(etat().importEcartees).toEqual([])
  })
})

describe('l’avancement', () => {
  const relever = async (fichiers: File[]) => {
    const vus: string[] = []
    await developperArchives(fichiers, (nom, faits, total) => {
      vus.push(`${nom} ${String(faits)}/${String(total)}`)
    })
    return vus
  }

  it('ne compte pas les activités écartées', async () => {
    expect(await relever([await export_()])).toEqual(['Tour du lac 0/1'])
  })

  it('avance pendant la décompression de `.gz` déposés ensemble', async () => {
    const gz = async (nom: string) => new File([(await gzip(gpx(45))) as BlobPart], nom)
    expect(await relever([await gz('a.gpx.gz'), await gz('b.gpx.gz')])).toEqual([
      'a.gpx.gz 0/2',
      'b.gpx.gz 1/2',
    ])
  })
})
