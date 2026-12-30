// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { lireLExportStrava, sportAutreQuAPied } from '../../src/core/activitesStrava.ts'
import { parseFit } from '../../src/core/fit.ts'
import { parseGpx } from '../../src/core/gpx.ts'
import { phraseDesMisDeCote, raisonDeLaMise } from '../../src/core/misDeCote.ts'
import { autreSportDe, nomDuSportFit } from '../../src/core/sportDuFichier.ts'
import { parseTcx } from '../../src/core/tcx.ts'
import { trancheImport } from '../../src/store/trancheImport.ts'
import { buildFit } from '../fixtures/fit.ts'
import { buildZip } from '../fixtures/zip.ts'
import { espionner } from './harnaisImport.ts'

const trk = (type: string | null, lat = 45.4) =>
  `<trk>${type === null ? '' : `<type>${type}</type>`}<trkseg>
    <trkpt lat="${String(lat)}" lon="4.5"><type>vélo</type></trkpt>
    <trkpt lat="${String(lat + 0.001)}" lon="4.502"></trkpt>
  </trkseg></trk>`
const gpx = (...trks: string[]) =>
  `<gpx version="1.1" creator="t" xmlns="http://www.topografix.com/GPX/1/1">${trks.join('')}</gpx>`
const points = [
  { timestamp: 1, lat: 45.4, lon: 4.5 },
  { timestamp: 2, lat: 45.401, lon: 4.502 },
]

describe('le sport qu’un fichier déclare (#910)', () => {
  it('GPX : le type de la trace, pas celui d’un point', () => {
    const lire = (texte: string) => parseGpx(texte, new DOMParser()).sports
    expect(lire(gpx(trk('cycling')))).toEqual(['cycling'])
    expect(lire(gpx(trk(null)))).toEqual([''])
  })

  it('FIT : le champ sport de la séance, dans les deux boutismes', () => {
    expect(parseFit(buildFit(points, { sports: [2] })).sports).toEqual(['Vélo'])
    expect(parseFit(buildFit(points, { sports: [17], bigEndian: true })).sports).toEqual(['sport 17'])
    expect(parseFit(buildFit(points)).sports).toEqual([])
  })

  it('TCX : l’attribut Sport de l’activité', () => {
    const tcx = `<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
      <Activities><Activity Sport="Biking"></Activity></Activities></TrainingCenterDatabase>`
    expect(parseTcx(tcx, new DOMParser()).sports).toEqual(['Biking'])
  })
})

describe('autreSportDe', () => {
  it.each([
    [['cycling'], 'Vélo'],
    [['Biking'], 'Vélo'],
    [['mountain_biking'], 'VTT'],
    [['lap_swimming'], 'lap swimming'],
    [['kayaking'], 'kayaking'],
    [[], null],
    [[''], null],
    [['hiking'], null],
    [['Running'], null],
    [['4'], null],
    // Un raid vélo et marche garde sa marche.
    [['cycling', 'hiking'], null],
    [['cycling', ''], null],
    [['downhill_skiing'], 'downhill skiing'],
    [['resort_skiing'], 'resort skiing'],
    [['stand_up_paddleboarding_v2'], 'stand up paddleboarding v2'],
    // Le ski de fond et le fauteuil restent : ils suivent les mêmes chemins.
    [['skate_skiing_ws'], null],
    [['wheelchair_push_walk'], null],
  ])('%j donne %j', (sports, attendu) => {
    expect(autreSportDe(sports)).toBe(attendu)
  })

  it('tout sport FIT nommé est reconnu comme un autre sport, et les autres passent', () => {
    // Une faute dans la table rendrait un numéro muet sans rien casser.
    const nommes = Array.from({ length: 80 }, (_, n) => nomDuSportFit(n))
    const ecartes = nommes.flatMap((nom, n) => (sportAutreQuAPied(nom) ? [n] : []))
    expect(ecartes).toEqual([2, 5, 13, 14, 15, 19, 21, 25, 30, 32, 37, 38, 41, 43, 44])
    expect(ecartes).toHaveLength(nommes.filter((nom) => !nom.startsWith('sport ')).length)
  })
})

describe('à l’import, un fichier d’un autre sport attend un avis', () => {
  it('est mis de côté avec son sport, et s’ajoute si on le demande', async () => {
    const { deps, etat } = espionner()
    const actions = trancheImport(deps)
    await actions.importGpxFiles([
      new File([gpx(trk('cycling'))], 'velo.gpx'),
      new File([gpx(trk('hiking', 46))], 'rando.gpx'),
      new File([buildFit(points.map((p) => ({ ...p, lat: p.lat + 2 })), { sports: [5] })], 'nage.fit'),
    ])
    expect(etat().tracks.map((t) => t.filename)).toEqual(['rando.gpx'])
    expect(etat().importDoublons.map((d) => [d.filename, d.autreSport])).toEqual([
      ['velo.gpx', 'Vélo'],
      ['nage.fit', 'Natation'],
    ])
    await actions.importerDoublon(etat().importDoublons[0]!.id)
    expect(etat().tracks.map((t) => t.filename)).toEqual(['rando.gpx', 'velo.gpx'])
  })

  it('déposé deux fois, il ne peut pas s’ajouter deux fois sans le dire', async () => {
    const { deps, etat } = espionner()
    const actions = trancheImport(deps)
    const velo = () => new File([gpx(trk('cycling'))], 'velo.gpx')
    await actions.importGpxFiles([velo(), velo()])
    await actions.importGpxFiles([velo()])
    expect(etat().importDoublons.map((d) => d.ressembleA)).toEqual([null, 'velo.gpx', 'velo.gpx'])
  })

  it('plusieurs s’importent d’un geste, avec un seul recalcul', async () => {
    const { deps, etat } = espionner()
    let recalculs = 0
    const actions = trancheImport({
      ...deps,
      recompute: async () => {
        recalculs += 1
        await Promise.resolve()
      },
    })
    await actions.importGpxFiles([
      new File([gpx(trk('cycling'))], 'a.gpx'),
      new File([gpx(trk('cycling', 46))], 'b.gpx'),
      new File([gpx(trk('cycling', 47))], 'c.gpx'),
    ])
    recalculs = 0
    const [a, b] = etat().importDoublons
    await actions.importerDoublon(a!.id, b!.id)
    expect(etat().tracks.map((t) => t.filename)).toEqual(['a.gpx', 'b.gpx'])
    expect(etat().importDoublons.map((d) => d.filename)).toEqual(['c.gpx'])
    expect(recalculs).toBe(1)
  })

  it('le tableau de Strava l’emporte sur le fichier', async () => {
    const { deps, etat } = espionner()
    const zip = await buildZip([
      { nom: 'activities.csv', contenu: 'Activity Type,Filename\nHike,activities/1.gpx\n' },
      { nom: 'activities/1.gpx', contenu: gpx(trk('cycling')) },
      { nom: 'activities/2.gpx', contenu: gpx(trk('cycling', 46)) },
    ])
    await trancheImport(deps).importGpxFiles([new File([zip], 'export.zip')])
    expect(etat().tracks).toHaveLength(1)
    expect(etat().importDoublons).toHaveLength(1)
  })

  it('dans un export Strava, le tableau dit le sport, et le fichier ne se relit pas', () => {
    const csv = 'Activity Type,Filename\nHike,activities/1.gpx\n'
    const { sportDit } = lireLExportStrava(
      csv,
      ['export/activities/1.gpx', 'export/activities/2.gpx'],
      'export/',
    )
    expect(sportDit).toEqual([true, false])
  })
})

describe('ce qu’on en dit', () => {
  const doublon = { filename: 'b.gpx', ressembleA: 'a.gpx' }
  const velo = { filename: 'v.gpx', ressembleA: null, autreSport: 'Vélo' }

  it('nomme la raison de chaque fichier', () => {
    expect(raisonDeLaMise(doublon)).toBe('ressemble à « a.gpx »')
    expect(raisonDeLaMise({ filename: 'a.gpx', ressembleA: 'a.gpx' })).toBe(
      'ressemble à une sortie du même nom',
    )
    expect(raisonDeLaMise(velo)).toBe('sport déclaré : Vélo')
  })

  it.each([
    [[doublon], 'Un fichier ressemble à une sortie déjà importée.'],
    [[doublon, doublon], '2 fichiers ressemblent à des sorties déjà importées.'],
    [[velo], 'Un fichier vient d’un autre sport. Sentiers compte ce qui est fait à pied.'],
    [[velo, velo], '2 fichiers viennent d’un autre sport. Sentiers compte ce qui est fait à pied.'],
    [[velo, doublon], '2 fichiers n’ont pas été ajoutés : une sortie déjà importée, ou un autre sport que la marche.'],
  ])('%j', (fichiers, attendu) => {
    expect(phraseDesMisDeCote(fichiers)).toBe(attendu)
  })
})
