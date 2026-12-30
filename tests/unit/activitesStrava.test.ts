import { describe, it, expect } from 'vitest'
import {
  ecarterLesAutresSports,
  nomsDesActivites,
  nommerLesEntrees,
  sportAutreQuAPied,
  sportsDesActivites,
} from '../../src/core/activitesStrava.ts'
import { developperArchives } from '../../src/store/archives.ts'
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

/*
  Le sport (#910). Une archive de 151 activités apportait 1 693 km de vélo
  dans « ce que j'ai marché », et un vélo sur un chemin le créditait comme
  parcouru.

  Décision du 26/12 : n'écarter que ce qu'on **reconnaît** comme un autre
  sport. Un type inconnu, vide ou dans une langue non prévue est gardé —
  mieux vaut une sortie de trop qu'une randonnée perdue sans un mot.
*/
describe('sportAutreQuAPied', () => {
  it.each([
    'Ride',
    'Virtual Ride',
    'E-Bike Ride',
    'Mountain Bike Ride',
    'Sortie à vélo',
    'Vélo',
    'VTT',
    'Swim',
    'Natation',
    'Alpine Ski',
    'Ski alpin',
    'Snowboard',
    'Kayaking',
    'Rowing',
    // Les formes collées de l'API, au cas où l'export les écrirait ainsi.
    'EBikeRide',
    'MountainBikeRide',
    'GravelRide',
    'AlpineSki',
    'Vélomobile',
    'Cyclisme',
    'Nage en eau libre',
    'Kitesurfing',
    'Planche à roulettes',
    'Ski à roulettes',
    // « é » décomposé : une lettre et son accent à part.
    'Ve\u0301lo',
  ])('reconnaît « %s » comme un autre sport', (type) => {
    expect(sportAutreQuAPied(type)).toBe(true)
  })

  it.each([
    'Hike',
    'Walk',
    'Run',
    'Trail Run',
    'Randonnée',
    'Marche',
    'Course à pied',
    'Snowshoe',
    'Backcountry Ski',
    'BackcountrySki',
    'TrailRun',
    'StairStepper',
    'Marche nordique',
    'Ski de randonnée',
    // Le même sport dans les deux langues (#963) : on y fait le sentier.
    'Wheelchair',
    'Fauteuil roulant',
    '',
    'Quelque chose de neuf',
    // « ride » dans un mot n'est pas « Ride » : un mot se cherche entier.
    'Stride',
  ])('garde « %s »', (type) => {
    expect(sportAutreQuAPied(type)).toBe(false)
  })
})

describe('sportsDesActivites', () => {
  it('rend le type de chaque activité, rangé par son fichier', () => {
    const csv = [
      EN_TETE,
      '1,x,Tour du lac,Hike,,1,1,activities/1.gpx',
      '2,x,Boulot,Ride,,1,1,activities/2.fit.gz',
    ].join('\n')
    expect([...sportsDesActivites(csv)]).toEqual([
      ['activities/1.gpx', 'Hike'],
      ['activities/2.fit.gz', 'Ride'],
    ])
  })

  it('lit les en-têtes d’un compte en français', () => {
    const csv = [
      'ID de l’activité,Nom de l’activité,Type d’activité,Nom du fichier',
      '1,Boulot,Sortie à vélo,activities/1.gpx',
    ].join('\n')
    expect(sportsDesActivites(csv).get('activities/1.gpx')).toBe('Sortie à vélo')
  })
})

describe('ecarterLesAutresSports', () => {
  const sports = new Map([
    ['activities/1.gpx', 'Hike'],
    ['activities/2.gpx', 'Ride'],
    ['activities/3.gpx', 'Ride'],
    ['activities/4.gpx', 'Swim'],
  ])

  it('garde ce qui est à pied et ce qu’il ne connaît pas, compte le reste par sport', () => {
    const tri = ecarterLesAutresSports(
      ['activities/1.gpx', 'activities/2.gpx', 'Activities/3.GPX', 'activities/4.gpx', 'activities/9.gpx'],
      sports,
    )
    expect(tri.autresSports).toEqual([null, 'Ride', 'Ride', 'Swim', null])
    expect([...tri.ecartes]).toEqual([
      ['Ride', 2],
      ['Swim', 1],
    ])
  })

  it('retrouve une entrée sous le dossier racine d’un export rezippé', () => {
    const tri = ecarterLesAutresSports(['export_1/activities/2.gpx'], sports, 'export_1/')
    expect(tri.autresSports).toEqual(['Ride'])
  })
})

describe('une archive Strava avec d’autres sports', () => {
  const archive = () =>
    buildZip([
      {
        nom: 'activities.csv',
        contenu: [
          EN_TETE,
          '1,x,Tour du lac,Hike,,1,1,activities/1.gpx',
          '2,x,Boulot,Ride,,1,1,activities/2.gpx',
          '3,x,Retour,Ride,,1,1,activities/3.gpx',
          '4,x,Piscine,Swim,,1,1,activities/4.gpx',
        ].join('\n'),
      },
      { nom: 'activities/1.gpx', contenu: '<gpx/>' },
      { nom: 'activities/2.gpx', contenu: '<gpx/>' },
      { nom: 'activities/3.gpx', contenu: '<gpx/>' },
      { nom: 'activities/4.gpx', contenu: '<gpx/>' },
      { nom: 'activities/5.gpx', contenu: '<gpx/>' },
    ])

  it('n’importe pas le vélo ni la natation, et le dit en les comptant', async () => {
    const { fichiers, erreurs, avis } = await developperArchives(
      [new File([await archive()], 'export.zip')],
      () => undefined,
    )
    expect(fichiers.map((f) => f.name)).toEqual(['Tour du lac', '5.gpx'])
    // Un choix, pas une panne : il ne s'annonce pas parmi les erreurs.
    expect(erreurs).toEqual([])
    expect(avis).toEqual([
      'export.zip : 3 activités d’un autre sport n’ont pas été importées (2 × Ride, 1 × Swim). Sentiers compte ce qui est fait à pied.',
    ])
  })

  it('le dit encore quand tout est d’un autre sport', async () => {
    const tout = await buildZip([
      { nom: 'activities.csv', contenu: [EN_TETE, '2,x,Boulot,Ride,,1,1,activities/2.gpx'].join('\n') },
      { nom: 'activities/2.gpx', contenu: '<gpx/>' },
    ])
    const { fichiers, avis } = await developperArchives(
      [new File([tout], 'export.zip')],
      () => undefined,
    )
    expect(fichiers).toEqual([])
    expect(avis).toEqual([
      'export.zip : 1 activité d’un autre sport n’a pas été importée (1 × Ride). Sentiers compte ce qui est fait à pied.',
    ])
  })
})
