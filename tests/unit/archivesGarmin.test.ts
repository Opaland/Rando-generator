// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { trancheImport } from '../../src/store/trancheImport.ts'
import { espionner } from './harnaisImport.ts'
import { buildFit } from '../fixtures/fit.ts'
import { buildZip } from '../fixtures/zip.ts'

/**
 * L'export de compte Garmin range ses `.fit` dans des ZIP, à l'intérieur du
 * ZIP. Le texte de « Mes sorties » promet qu'il se dépose « tel quel ».
 *
 * Structure lue sur les forums d'intervals.icu, pas sur un vrai export.
 */
const DOSSIER = 'DI_CONNECT/DI-Connect-Uploaded-Files'

const marche = (lon: number) =>
  new Uint8Array(
    buildFit([
      { timestamp: 1_000_000, lat: 45.4, lon },
      { timestamp: 1_000_010, lat: 45.401, lon: lon + 0.001 },
    ]),
  )
/** Une nuit de sommeil, une séance en salle : un FIT sans position. */
const sansPosition = () => new Uint8Array(buildFit([{ timestamp: 1_000_000 }]))

async function deposer(...fichiers: File[]) {
  const { deps, etat } = espionner()
  await trancheImport(deps).importGpxFiles(fichiers)
  return etat()
}

describe('un export de compte Garmin, déposé tel quel', () => {
  it('ses sorties sont lues dans les archives qu’il contient', async () => {
    const partie = (n: number) =>
      buildZip([{ nom: `a_${String(n)}.fit`, contenu: marche(4 + n) }])
    const zip = await buildZip([
      { nom: 'DI_CONNECT/DI-Connect-User/profil.json', contenu: '{}' },
      { nom: `${DOSSIER}/Part1.zip`, contenu: new Uint8Array(await partie(1)) },
      { nom: `${DOSSIER}/Part2.zip`, contenu: new Uint8Array(await partie(2)) },
    ])
    const etat = await deposer(new File([zip], 'garmin.zip'))
    expect(etat.importErrors).toEqual([])
    expect(etat.tracks.map((t) => t.filename)).toEqual(['a_1.fit', 'a_2.fit'])
  })

  it('les fichiers sans position d’une archive tiennent en une phrase, pas en erreurs', async () => {
    const zip = await buildZip([
      { nom: 'a.fit', contenu: marche(4) },
      { nom: 'nuit1.fit', contenu: sansPosition() },
      { nom: 'nuit2.fit', contenu: sansPosition() },
    ])
    const etat = await deposer(new File([zip], 'garmin.zip'))
    expect(etat.tracks).toHaveLength(1)
    expect(etat.importErrors).toEqual([])
    expect(etat.importAvis).toHaveLength(1)
    expect(etat.importAvis[0]).toMatch(/^2 fichiers.*aucune position/)
  })

  it('déposé seul, un fichier sans position reste une erreur nommée', async () => {
    const etat = await deposer(new File([sansPosition()], 'nuit.fit'))
    expect(etat.importErrors[0]).toMatch(/nuit\.fit : aucun point GPS/)
    expect(etat.importAvis).toEqual([])
  })

  it('une archive intérieure abîmée se dit, et n’emporte pas les autres', async () => {
    const zip = await buildZip([
      { nom: 'casse.zip', contenu: 'pas un zip' },
      { nom: 'a.fit', contenu: marche(4) },
    ])
    const etat = await deposer(new File([zip], 'garmin.zip'))
    expect(etat.tracks).toHaveLength(1)
    expect(etat.importErrors.join(' ')).toMatch(/casse\.zip/)
  })

  it('sans aucune trace, même dans les archives intérieures, l’archive le dit', async () => {
    const photos = await buildZip([{ nom: 'photo.jpg', contenu: 'x' }])
    const zip = await buildZip([{ nom: 'photos.zip', contenu: new Uint8Array(photos) }])
    const etat = await deposer(new File([zip], 'divers.zip'))
    expect(etat.importErrors).toEqual([
      'divers.zip : aucun fichier GPX, FIT ou TCX dans cette archive.',
    ])
  })
})

describe('une archive faite sous Windows', () => {
  it('garde les accents des noms de fichiers', async () => {
    // « été.gpx » en page de codes 850, sans le drapeau UTF-8.
    const zip = await buildZip([
      { nom: '', nomBrut: [0x82, 0x74, 0x82, 0x2e, 0x66, 0x69, 0x74], contenu: marche(4) },
    ])
    const etat = await deposer(new File([zip], 'windows.zip'))
    expect(etat.tracks[0]?.filename).toBe('été.fit')
  })

  it('protégée par un mot de passe, elle le dit une fois', async () => {
    const zip = await buildZip([
      { nom: 'a.fit', contenu: marche(4), chiffree: true },
      { nom: 'b.fit', contenu: marche(5), chiffree: true },
    ])
    const etat = await deposer(new File([zip], 'secret.zip'))
    expect(etat.importErrors).toHaveLength(1)
    expect(etat.importErrors[0]).toMatch(/^secret\.zip : .*mot de passe/)
  })
})
