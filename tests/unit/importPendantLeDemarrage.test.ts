// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { trancheImport } from '../../src/store/trancheImport.ts'
import { espionner } from './harnaisImport.ts'

/**
 * Une trace déposée pendant que l'application démarre ne compte qu'une fois
 * (#1014).
 *
 * L'import écrit la trace en base, le démarrage lit la base et l'affiche,
 * puis l'import la dépose à son tour dans la liste. Vu en rejouant tous les
 * parcours : trois fichiers, quatre lignes, et des kilomètres en double.
 */
function gpx(decalage: number): File {
  const points = Array.from(
    { length: 5 },
    (_, i) => `<trkpt lat="${String(45.4 + decalage)}" lon="${String(4.5 + i * 0.001)}"></trkpt>`,
  ).join('')
  return new File(
    [`<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${points}</trkseg></trk></gpx>`],
    `${String(decalage)}.gpx`,
  )
}

describe('importer pendant le démarrage', () => {
  it('ne montre qu’une fois la trace que le démarrage a déjà relue en base', async () => {
    const { deps, etat } = espionner()
    const base = await deps.baseOuverte()
    if (!base) throw new Error('le harnais doit fournir une base')
    let relue = false
    const tranche = trancheImport({
      ...deps,
      baseOuverte: () =>
        Promise.resolve({
          ...base,
          // Le démarrage lit la base juste après la première écriture.
          saveTrack: async (trace) => {
            await base.saveTrack(trace)
            if (relue) return
            relue = true
            deps.set({ tracks: [trace] })
          },
        }),
    })

    await tranche.importGpxFiles([gpx(0), gpx(1), gpx(2)])

    expect(relue).toBe(true)
    expect(etat().tracks.map((t) => t.filename)).toEqual(['0.gpx', '1.gpx', '2.gpx'])
  })
})
