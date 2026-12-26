import { describe, it, expect } from 'vitest'
import { nomsDesActivites, nommerLesEntrees } from '../../src/core/activitesStrava.ts'
import { developperArchives } from '../../src/store/lecture.ts'
import { buildZip } from '../fixtures/zip.ts'

/**
 * Le `activities.csv` d'un export Strava, lu pour nommer les sorties (#910).
 *
 * Sans lui, 151 sorties s'appelaient `4557037315.gpx` : il fallait les
 * reconnaître à leur numéro de fichier.
 */

const EN_TETE =
  'Activity ID,Activity Date,Activity Name,Activity Type,Activity Description,Elapsed Time,Distance,Filename'

describe('nomsDesActivites', () => {
  it('rend le nom de chaque activité, rangé par son fichier', () => {
    const csv = [
      EN_TETE,
      '1,"12 mai 2024, 08:00:00",Tour du lac,Hike,,3600,12.1,activities/1.gpx',
      '2,"13 mai 2024, 08:00:00",Col du matin,Hike,,3600,9.4,activities/2.fit.gz',
    ].join('\n')
    expect([...nomsDesActivites(csv)]).toEqual([
      ['activities/1.gpx', 'Tour du lac'],
      ['activities/2.fit.gz', 'Col du matin'],
    ])
  })

  it('lit un champ entre guillemets : virgule, guillemet doublé, retour à la ligne', () => {
    const csv = [
      EN_TETE,
      '1,"12 mai 2024, 08:00:00","Le « grand », tour ""bis""",Hike,"ligne une\nligne deux",3600,12.1,activities/1.gpx',
    ].join('\r\n')
    expect(nomsDesActivites(csv).get('activities/1.gpx')).toBe(
      'Le « grand », tour "bis"',
    )
  })

  it('reconnaît l’en-tête d’un compte en français, et ignore la casse', () => {
    const csv = [
      "ID de l'activité,Date de l'activité,NOM DE L'ACTIVITÉ,Type d'activité,Nom du fichier",
      '1,x,Tour du lac,Randonnée,activities/1.gpx',
    ].join('\n')
    expect(nomsDesActivites(csv).get('activities/1.gpx')).toBe('Tour du lac')
  })

  it('ne devine rien devant un en-tête qu’il ne connaît pas', () => {
    // Prendre « la troisième colonne » nommerait les sorties par leur type
    // ou leur date le jour où l'ordre change : mieux vaut le numéro.
    const csv = ['Id,Datum,Naam,Soort,Bestand', '1,x,Rondje,Wandeling,activities/1.gpx'].join('\n')
    expect(nomsDesActivites(csv).size).toBe(0)
  })

  it('laisse de côté une activité sans fichier ou sans nom', () => {
    const csv = [
      EN_TETE,
      '1,x,Saisie à la main,Hike,,1,1,',
      '2,x,   ,Hike,,1,1,activities/2.gpx',
      '3,x,Tour du lac,Hike,,1,1,activities/3.gpx',
    ].join('\n')
    expect([...nomsDesActivites(csv).keys()]).toEqual(['activities/3.gpx'])
  })

  it('retire d’un nom ce qui ne tient pas dans un nom de fichier', () => {
    const csv = [EN_TETE, '1,x,  Aller/retour\\col\u0007 :  suite  ,Hike,,1,1,activities/1.gpx'].join('\n')
    expect(nomsDesActivites(csv).get('activities/1.gpx')).toBe('Aller retour col : suite')
  })

  it('garde les lignes lues avant un guillemet jamais refermé', () => {
    const csv = [
      EN_TETE,
      '1,x,Tour du lac,Hike,,1,1,activities/1.gpx',
      '2,x,"Col du matin,Hike,,1,1,activities/2.gpx',
      '3,x,Crête,Hike,,1,1,activities/3.gpx',
    ].join('\n')
    expect([...nomsDesActivites(csv).keys()]).toEqual(['activities/1.gpx'])
  })

  it('reconnaît l’en-tête français écrit avec une apostrophe typographique', () => {
    const csv = ['Nom de l’activité,Nom du fichier', 'Tour du lac,activities/1.gpx'].join('\n')
    expect(nomsDesActivites(csv).get('activities/1.gpx')).toBe('Tour du lac')
  })

  it('ne coupe pas un nom au milieu d’un caractère', () => {
    // 🏔 tient sur deux unités UTF-16 : coupé entre les deux, il s'affichait « � ».
    const csv = [EN_TETE, `1,x,${'a'.repeat(79)}🏔 suite,Hike,,1,1,activities/1.gpx`].join('\n')
    expect(nomsDesActivites(csv).get('activities/1.gpx')).toBe(`${'a'.repeat(79)}🏔`)
  })

  it('coupe un nom interminable à quatre-vingts caractères', () => {
    const csv = [EN_TETE, `1,x,${'a'.repeat(79)} ${'b'.repeat(40)},Hike,,1,1,activities/1.gpx`].join('\n')
    // Coupé à 80, puis l'espace resté en bout est retiré.
    expect(nomsDesActivites(csv).get('activities/1.gpx')).toBe('a'.repeat(79))
  })
})

describe('nommerLesEntrees', () => {
  const noms = new Map([
    ['activities/1.gpx', 'Tour du lac'],
    ['activities/2.fit.gz', 'Tour du lac'],
    ['activities/3.gpx.gz', 'Tour du lac'],
  ])

  it('donne le nom de l’activité, sans extension', () => {
    const nomme = nommerLesEntrees(['activities/1.gpx', 'activities/2.fit.gz'], new Map([
      ['activities/1.gpx', 'Tour du lac'],
      ['activities/2.fit.gz', 'Col du matin'],
    ]))
    expect(nomme).toEqual(['Tour du lac', 'Col du matin'])
  })

  it('numérote les homonymes, pour qu’on puisse les distinguer', () => {
    expect(
      nommerLesEntrees(['activities/1.gpx', 'activities/2.fit.gz', 'activities/3.gpx.gz'], noms),
    ).toEqual(['Tour du lac', 'Tour du lac (2)', 'Tour du lac (3)'])
  })

  it('rend le nom du fichier à une entrée que le CSV ne connaît pas', () => {
    expect(nommerLesEntrees(['activities/9.gpx.gz', 'autre/x.tcx'], noms)).toEqual([
      '9.gpx',
      'x.tcx',
    ])
  })

  it('retrouve une entrée quelle que soit la casse de son chemin', () => {
    expect(nommerLesEntrees(['Activities/1.GPX'], noms)).toEqual(['Tour du lac'])
  })
})

describe('une archive Strava déposée', () => {
  it('nomme ses sorties d’après activities.csv', async () => {
    const archive = await buildZip([
      {
        nom: 'activities.csv',
        contenu: [EN_TETE, '1,x,Tour du lac,Hike,,1,1,activities/4557037315.gpx'].join('\n'),
      },
      { nom: 'activities/4557037315.gpx', contenu: '<gpx/>' },
      { nom: 'activities/4557037316.gpx', contenu: '<gpx/>' },
    ])
    const { fichiers, erreurs } = await developperArchives(
      [new File([archive], 'export.zip')],
      () => undefined,
    )
    expect(erreurs).toEqual([])
    expect(fichiers.map((f) => f.name)).toEqual(['Tour du lac', '4557037316.gpx'])
  })

  /*
    « Compresser » sur macOS, après avoir ouvert l'export : tout descend d'un
    cran, sous un dossier racine. Ni les noms ni le tri de `routes/` ne
    s'appliquaient, sans un mot (relecture du lot, 26/12).
  */
  it('reconnaît un export rezippé avec son dossier racine', async () => {
    const archive = await buildZip([
      {
        nom: 'export_123/activities.csv',
        contenu: [EN_TETE, '1,x,Tour du lac,Hike,,1,1,activities/1.gpx'].join('\n'),
      },
      { nom: 'export_123/activities/1.gpx', contenu: '<gpx/>' },
      { nom: 'export_123/routes/9.gpx', contenu: '<gpx/>' },
    ])
    const { fichiers } = await developperArchives(
      [new File([archive], 'export.zip')],
      () => undefined,
    )
    expect(fichiers.map((f) => f.name)).toEqual(['Tour du lac'])
  })

  it('importe quand même si activities.csv est illisible', async () => {
    const archive = await buildZip([
      { nom: 'activities.csv', contenu: '"guillemet jamais fermé' },
      { nom: 'activities/1.gpx', contenu: '<gpx/>' },
    ])
    const { fichiers, erreurs } = await developperArchives(
      [new File([archive], 'export.zip')],
      () => undefined,
    )
    expect(erreurs).toEqual([])
    expect(fichiers.map((f) => f.name)).toEqual(['1.gpx'])
  })
})
