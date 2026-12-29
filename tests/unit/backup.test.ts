import { describe, it, expect } from 'vitest'
import { AllocateurPerso } from '../../src/core/identifiantsPerso.ts'
import {
  ajouterLesNeufs,
  declarationsAImporter,
  BACKUP_FORMAT,
  BACKUP_VERSION,
  BackupError,
  backupFilename,
  buildBackup,
  fusionnerItineraires,
  fusionnerTraces,
  compresserBackup,
  lireArchiveBackup,
  resumeFusion,
  serialiserBackup,
} from '../../src/core/backup.ts'
import type { Itinerary, Track } from '../../src/core/types.ts'
import { makeItinerary } from '../fixtures/synthetic.ts'

/**
 * Sauvegarde complète (issue #132).
 *
 * Tout vit dans l'IndexedDB du navigateur : rien ne suit d'un appareil à
 * l'autre, et vider le cache efface des années de traces. C'est le prix du
 * « vos traces ne quittent jamais votre navigateur » — un prix qu'on assume,
 * à condition de laisser une porte de sortie manuelle.
 */
function trace(id: string, points: [number, number][], filename = `${id}.gpx`): Track {
  return {
    id,
    filename,
    points,
    date: '2026-05-01T08:00:00Z',
    importedAt: '2026-05-01T20:00:00Z',
    elevationGain: 320,
  }
}

function perso(id: number, name: string, coords: [number, number][]): Itinerary {
  return {
    osmRelationId: id,
    ref: null,
    name,
    network: 'PERSO',
    ways: [{ osmWayId: id * 1000, coords }],
    totalMeters: 1200,
    fetchedAt: '2026-05-01T20:00:00Z',
  }
}

const TRACE_A = trace('a', [
  [4.5, 45.4],
  [4.51, 45.41],
])
const TRACE_B = trace('b', [
  [6.0, 45.9],
  [6.01, 45.91],
])

describe('buildBackup / serialiserBackup', () => {
  it('emporte les traces, les itinéraires perso et les réglages', () => {
    const backup = buildBackup({
      tracks: [TRACE_A],
      customItineraries: [perso(-1, 'Ma boucle', [[4.5, 45.4], [4.52, 45.42]])],
      settings: { toleranceMeters: 25, completionPct: 95 },
      exportedAt: '2026-08-20T10:00:00Z',
    })
    expect(backup.format).toBe(BACKUP_FORMAT)
    expect(backup.version).toBe(BACKUP_VERSION)
    expect(backup.tracks).toHaveLength(1)
    expect(backup.customItineraries[0]?.name).toBe('Ma boucle')
    expect(backup.settings.toleranceMeters).toBe(25)
  })

  it("n'emporte pas les itinéraires téléchargés depuis OpenStreetMap", () => {
    // Ils se re-téléchargent en un clic et pèsent des mégaoctets : les mettre
    // dans la sauvegarde, c'est faire payer à l'utilisateur le transport
    // d'une donnée qui ne lui appartient pas.
    const backup = buildBackup({
      tracks: [],
      customItineraries: [],
      settings: {},
      exportedAt: '2026-08-20T10:00:00Z',
    })
    expect(Object.keys(backup)).not.toContain('itineraries')
    expect(Object.keys(backup)).not.toContain('zones')
  })
})

describe('lireArchiveBackup', () => {
  it('relit ce que serialiserBackup a écrit', async () => {
    const backup = buildBackup({
      tracks: [TRACE_A, TRACE_B],
      customItineraries: [],
      settings: { toleranceMeters: 30 },
      exportedAt: '2026-08-20T10:00:00Z',
    })
    const relu = await lireArchiveBackup(serialiserBackup(backup))
    expect(relu).toEqual(backup)
  })

  it('relit une sauvegarde compressée, reconnue à son en-tête gzip', async () => {
    const backup = buildBackup({
      tracks: [TRACE_A],
      customItineraries: [],
      settings: {},
      exportedAt: '2026-08-20T10:00:00Z',
    })
    const compresse = await compresserBackup(serialiserBackup(backup))
    // Le fichier téléchargé est compressé : une trace, c'est du texte de
    // coordonnées, qui se réduit d'un ordre de grandeur.
    expect(compresse[0]).toBe(0x1f)
    expect(compresse[1]).toBe(0x8b)
    // Et le gain est réel, pas décoratif.
    expect(compresse.length).toBeLessThan(serialiserBackup(backup).length)
    expect(await lireArchiveBackup(compresse)).toEqual(backup)
  })

  it('refuse un fichier qui n’est pas du JSON', async () => {
    await expect(lireArchiveBackup('bonjour')).rejects.toBeInstanceOf(BackupError)
  })

  it('refuse un JSON qui n’est pas une sauvegarde Sentiers', async () => {
    // Un GeoJSON, un export d'une autre application : le dire, plutôt que
    // d'importer zéro trace en silence.
    await expect(
      lireArchiveBackup('{"type":"FeatureCollection","features":[]}'),
    ).rejects.toBeInstanceOf(BackupError)
  })

  it('refuse une sauvegarde d’une version future', async () => {
    const futur = JSON.stringify({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION + 1,
      exportedAt: '2027-01-01T00:00:00Z',
      tracks: [],
      customItineraries: [],
      settings: {},
    })
    await expect(lireArchiveBackup(futur)).rejects.toThrow(/version/i)
  })

  it('refuse un JSON qui n’est même pas un objet', async () => {
    await expect(lireArchiveBackup('42')).rejects.toBeInstanceOf(BackupError)
  })

  it('écarte un itinéraire perso sans géométrie, et garde les autres', async () => {
    const bancal = JSON.stringify({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: '2026-08-20T10:00:00Z',
      tracks: [],
      customItineraries: [
        { osmRelationId: -9, name: 'Sans chemin', ways: [] },
        { osmRelationId: -8, name: 'Ways abîmés', ways: [{ osmWayId: 1 }] },
        perso(-1, 'Ma boucle', [[4.5, 45.4], [4.52, 45.42]]),
      ],
      settings: {},
    })
    const relu = await lireArchiveBackup(bancal)
    expect(relu.customItineraries.map((i) => i.name)).toEqual(['Ma boucle'])
  })

  it('écarte un itinéraire dont les coordonnées ne sont pas des nombres', async () => {
    // Un fichier venu du disque n'est garanti par rien — le module le sait et
    // le vérifie partout ailleurs. Ce chemin-là y avait échappé : un `null`
    // ou une chaîne se propageait jusqu'au calcul de longueur et au rendu de
    // la carte, très loin du point d'entrée (issue #166).
    const bancal = JSON.stringify({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: '2026-08-21T10:00:00Z',
      tracks: [],
      customItineraries: [
        {
          osmRelationId: -9,
          name: 'Coordonnées piégées',
          ways: [{ osmWayId: 1, coords: [['a', 'b'], [null, {}]] }],
        },
        {
          osmRelationId: -8,
          name: 'Un point sur deux',
          ways: [{ osmWayId: 2, coords: [[4.5, 45.4], [null, 45.5]] }],
        },
        perso(-1, 'Saine', [[4.5, 45.4], [4.52, 45.42]]),
      ],
      settings: {},
    })
    const relu = await lireArchiveBackup(bancal)
    // Les deux abîmés partent, le sain reste : on récupère quatre-vingt-dix-
    // neuf itinéraires sur cent plutôt que zéro.
    expect(relu.customItineraries.map((i) => i.name)).toEqual(['Saine'])
  })

  it('refuse une coordonnée à trois valeurs', async () => {
    // `LonLat` vaut exactement deux nombres, et Sentiers n'en écrit jamais
    // d'autre forme : une coordonnée à trois valeurs signale un fichier qui
    // n'a pas été produit ici. Être strict là-dessus est un choix, pas un
    // oubli — accepter [lon, lat, altitude] demanderait de tronquer, donc de
    // transformer une donnée qu'on prétend seulement relire.
    const troisValeurs = JSON.stringify({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: '2026-08-21T10:00:00Z',
      tracks: [],
      customItineraries: [
        {
          osmRelationId: -1,
          name: 'Avec altitude',
          ways: [{ osmWayId: 1, coords: [[4.5, 45.4, 800], [4.52, 45.42, 850]] }],
        },
      ],
      settings: {},
    })
    expect((await lireArchiveBackup(troisValeurs)).customItineraries).toEqual([])
  })

  it('ne reprend d’un réglage que ce qui est un nombre', async () => {
    // Une sauvegarde bricolée à la main ne doit pas mettre la tolérance à
    // « beaucoup ».
    const bricole = JSON.stringify({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: '2026-08-20T10:00:00Z',
      tracks: [],
      customItineraries: [],
      settings: { toleranceMeters: 'beaucoup', completionPct: 95 },
    })
    const relu = await lireArchiveBackup(bricole)
    expect(relu.settings.toleranceMeters).toBeUndefined()
    expect(relu.settings.completionPct).toBe(95)
  })

  it('survit à une sauvegarde amputée de ses listes', async () => {
    const minimal = JSON.stringify({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
    })
    const relu = await lireArchiveBackup(minimal)
    expect(relu.tracks).toEqual([])
    expect(relu.customItineraries).toEqual([])
    expect(relu.exportedAt).toBe('')
    expect(relu.settings).toEqual({})
  })

  it('écarte une trace sans point plutôt que de la faire entrer', async () => {
    const bancal = JSON.stringify({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: '2026-08-20T10:00:00Z',
      tracks: [{ id: 'x', filename: 'x.gpx', points: [], importedAt: 'z' }, TRACE_A],
      customItineraries: [],
      settings: {},
    })
    const relu = await lireArchiveBackup(bancal)
    expect(relu.tracks.map((t) => t.id)).toEqual(['a'])
  })
})

describe('fusionnerTraces', () => {
  it('ajoute ce qui manque et ignore ce qu’on a déjà', () => {
    const resultat = fusionnerTraces([TRACE_A], [TRACE_A, TRACE_B])
    expect(resultat.ajoutees).toBe(1)
    expect(resultat.ignorees).toBe(1)
    expect(resultat.tracks.map((t) => t.id)).toEqual(['a', 'b'])
  })

  it('reconnaît la même sortie sous un autre nom de fichier', () => {
    // Le même GPX exporté deux fois par la montre porte deux noms. C'est
    // l'empreinte du tracé qui décide, pas le nom.
    const renommee = trace('autre-id', [
      [4.5, 45.4],
      [4.51, 45.41],
    ], 'export-2.gpx')
    const resultat = fusionnerTraces([TRACE_A], [renommee])
    expect(resultat.ajoutees).toBe(0)
    expect(resultat.tracks).toHaveLength(1)
  })

  it('ne fusionne jamais en écrasant : la trace déjà là est gardée', () => {
    const memeId = trace('a', [
      [7.0, 46.0],
      [7.01, 46.01],
    ], 'ecrase-moi.gpx')
    const resultat = fusionnerTraces([TRACE_A], [memeId])
    expect(resultat.tracks[0]?.filename).toBe('a.gpx')
    // Contenu différent, identifiant déjà pris : elle entre avec un autre id.
    expect(resultat.ajoutees).toBe(1)
    expect(resultat.tracks[1]?.id).not.toBe('a')
    expect(resultat.tracks[1]?.filename).toBe('ecrase-moi.gpx')
  })
})

describe('fusionnerItineraires', () => {
  it('ignore un itinéraire perso déjà présent à l’identique', () => {
    const boucle = perso(-1, 'Ma boucle', [[4.5, 45.4], [4.52, 45.42]])
    const resultat = fusionnerItineraires([boucle], [{ ...boucle }])
    expect(resultat.ajoutes).toBe(0)
    expect(resultat.ignores).toBe(1)
    expect(resultat.itineraries).toHaveLength(1)
  })

  it('n’ajoute qu’une fois un itinéraire que la sauvegarde porte deux fois', () => {
    // Trouvé par mutation le 18/10 : rien ne vérifiait que la signature d'un
    // entrant ajouté écarte son jumeau du même fichier.
    const boucle = perso(-4, 'Ma boucle', [[4.5, 45.4], [4.52, 45.42]])
    const resultat = fusionnerItineraires([], [boucle, { ...boucle }])
    expect(resultat.ajoutes).toBe(1)
    expect(resultat.ignores).toBe(1)
    expect(resultat.itineraries).toHaveLength(1)
  })

  it('garde son numéro à un itinéraire dont l’identifiant est libre', () => {
    const ici = perso(-1, 'Boucle du Pilat', [[4.5, 45.4], [4.52, 45.42]])
    const ailleurs = perso(-3, 'Tour du Mont Blanc', [[6.9, 45.9], [6.92, 45.92]])
    const resultat = fusionnerItineraires([ici], [ailleurs])
    expect(resultat.itineraries.map((i) => i.osmRelationId)).toEqual([-1, -3])
  })

  it('renumérote sans jamais retomber sur un numéro déjà distribué', () => {
    // Deux entrants qui portent tous deux le numéro déjà pris : le second ne
    // doit pas écraser le premier renuméroté.
    const ici = perso(-1, 'Ici', [[4.5, 45.4], [4.52, 45.42]])
    const a = perso(-1, 'A', [[6.9, 45.9], [6.92, 45.92]])
    const b = perso(-1, 'B', [[7.9, 44.9], [7.92, 44.92]])
    const resultat = fusionnerItineraires([ici], [a, b])
    const ids = resultat.itineraries.map((i) => i.osmRelationId)
    expect(new Set(ids).size).toBe(3)
  })

  it('accepte un itinéraire sans géométrie sans planter la fusion', () => {
    // La relecture les écarte déjà ; la fusion ne doit pas s'appuyer dessus.
    const vide: Itinerary = { ...perso(-2, 'Vide', [[4.5, 45.4]]), ways: [] }
    const resultat = fusionnerItineraires([], [vide])
    expect(resultat.ajoutes).toBe(1)
  })

  it('renumérote un itinéraire dont l’identifiant est déjà pris', () => {
    // Les ids perso sont attribués localement (−1, −2, …) : deux appareils
    // donnent le même numéro à deux itinéraires différents. Sans
    // renumérotation, l'import écraserait celui de l'appareil d'accueil.
    const ici = perso(-1, 'Boucle du Pilat', [[4.5, 45.4], [4.52, 45.42]])
    const ailleurs = perso(-1, 'Tour du Mont Blanc', [[6.9, 45.9], [6.92, 45.92]])
    const resultat = fusionnerItineraires([ici], [ailleurs])
    expect(resultat.ajoutes).toBe(1)
    expect(resultat.itineraries).toHaveLength(2)
    const noms = resultat.itineraries.map((i) => i.name)
    expect(noms).toContain('Boucle du Pilat')
    expect(noms).toContain('Tour du Mont Blanc')
    const ids = resultat.itineraries.map((i) => i.osmRelationId)
    expect(new Set(ids).size).toBe(2)
    expect(ids.every((id) => id < 0)).toBe(true)
  })

  it('renumérote aussi les ways, qui portent l’id de leur itinéraire', () => {
    const ici = perso(-1, 'Boucle du Pilat', [[4.5, 45.4], [4.52, 45.42]])
    const ailleurs = perso(-1, 'Tour du Mont Blanc', [[6.9, 45.9], [6.92, 45.92]])
    const resultat = fusionnerItineraires([ici], [ailleurs])
    const tousLesWays = resultat.itineraries.flatMap((i) =>
      i.ways.map((w) => w.osmWayId),
    )
    expect(new Set(tousLesWays).size).toBe(tousLesWays.length)
  })

  /*
    #543. La renumérotation des chemins se faisait par `id * 1 000 − index`,
    la formule que #440 a retirée de l'import : elle ignore les chemins déjà
    en usage, qui depuis #440 se numérotent −1, −2… indépendamment des
    relations. Un chemin importé à −2 000 — mille-et-un tronçons, un PDIPR —
    tombe sur le premier chemin d'un entrant renuméroté −2.
  */
  it('ne renumérote pas un chemin sur un chemin déjà en usage', () => {
    const ici: Itinerary = {
      ...perso(-1, 'Réseau', [[4.5, 45.4], [4.52, 45.42]]),
      ways: [{ osmWayId: -2000, coords: [[4.5, 45.4], [4.52, 45.42]] }],
    }
    const ailleurs = perso(-1, 'Tour du Mont Blanc', [[6.9, 45.9], [6.92, 45.92]])
    const resultat = fusionnerItineraires([ici], [ailleurs])
    const chemins = resultat.itineraries.flatMap((i) =>
      i.ways.map((w) => w.osmWayId),
    )
    expect(new Set(chemins).size).toBe(chemins.length)
  })

  it('renumérote le chemin d’un entrant au numéro libre quand ce chemin est pris', () => {
    // Le numéro de relation est libre, celui du chemin ne l'est pas : la
    // fusion ne regardait que le premier.
    const ici = perso(-1, 'Boucle du Pilat', [[4.5, 45.4], [4.52, 45.42]])
    const ailleurs: Itinerary = {
      ...perso(-3, 'Tour du Mont Blanc', [[6.9, 45.9], [6.92, 45.92]]),
      ways: [{ osmWayId: -1000, coords: [[6.9, 45.9], [6.92, 45.92]] }],
    }
    const resultat = fusionnerItineraires([ici], [ailleurs])
    expect(resultat.itineraries.map((i) => i.osmRelationId)).toEqual([-1, -3])
    const chemins = resultat.itineraries.flatMap((i) =>
      i.ways.map((w) => w.osmWayId),
    )
    expect(new Set(chemins).size).toBe(chemins.length)
  })

  it('ne donne pas à un entrant un numéro que le magasin vient de distribuer', () => {
    // Un import en cours a reçu −2 sans l'avoir encore déposé : la liste
    // `existants` l'ignore, l'allocateur partagé le sait.
    const allocateur = new AllocateurPerso()
    const ici = perso(-1, 'Ici', [[4.5, 45.4], [4.52, 45.42]])
    allocateur.observer([ici])
    expect(allocateur.relation()).toBe(-2)
    const ailleurs = perso(-2, 'Ailleurs', [[6.9, 45.9], [6.92, 45.92]])
    const resultat = fusionnerItineraires([ici], [ailleurs], allocateur)
    expect(resultat.itineraries.map((i) => i.osmRelationId)).not.toContain(-2)
  })
})

describe('backupFilename', () => {
  it('date le fichier du jour de l’export', () => {
    expect(backupFilename('2026-08-20T10:00:00Z')).toBe(
      'sauvegarde-sentiers-2026-08-20.json.gz',
    )
  })

  it('reste utilisable si la date est illisible', () => {
    expect(backupFilename('n’importe quoi')).toBe('sauvegarde-sentiers.json.gz')
  })
})

describe('resumeFusion', () => {
  it('dit ce qui est entré et ce qui était déjà là', () => {
    expect(
      resumeFusion(
        { tracks: [], ajoutees: 12, ignorees: 3 },
        { itineraries: [], ajoutes: 1, ignores: 0 },
      ),
    ).toBe('12 sorties ajoutées, 1 itinéraire ajouté, 3 déjà présents.')
  })

  it('accorde au singulier', () => {
    expect(
      resumeFusion(
        { tracks: [], ajoutees: 1, ignorees: 1 },
        { itineraries: [], ajoutes: 0, ignores: 0 },
      ),
    ).toBe('1 sortie ajoutée, 1 déjà présent.')
  })

  it('ne laisse pas croire à un import réussi quand rien n’est entré', () => {
    // Réimporter deux fois la même sauvegarde ne doit pas afficher un
    // message vide, ni un silence qu'on prendrait pour un échec.
    expect(
      resumeFusion(
        { tracks: [], ajoutees: 0, ignorees: 0 },
        { itineraries: [], ajoutes: 0, ignores: 0 },
      ),
    ).toMatch(/rien de nouveau/)
  })
})

/**
 * Issue #170 — le quatrième chemin.
 *
 * Trois lecteurs de fichiers portent la garde du domaine ; la restauration
 * de sauvegarde est le quatrième chemin par lequel des coordonnées entrent,
 * et c'est déjà celui qu'on avait oublié pour la garde de démonstration
 * (CLAUDE.md §4). Une sauvegarde peut venir d'une version antérieure à cette
 * borne, ou avoir été modifiée à la main.
 */
describe('domaine de validité à la restauration (issue #170)', () => {
  /** Construit l'archive gzip que `lireArchiveBackup` attend. */
  async function archiveDe(parts: {
    tracks: Track[]
    customItineraries: Itinerary[]
    settings: Record<string, never>
  }): Promise<ArrayBuffer> {
    const octets = await compresserBackup(
      serialiserBackup(
        buildBackup({ ...parts, exportedAt: '2026-01-01T00:00:00Z' }),
      ),
    )
    return octets.buffer.slice(
      octets.byteOffset,
      octets.byteOffset + octets.byteLength,
    ) as ArrayBuffer
  }

  it('écarte une trace qui franchit le méridien 180°', async () => {
    const archive = await archiveDe({
      tracks: [
        {
          id: 'pacifique',
          filename: 'fidji.gpx',
          points: [
            [179.999, -17],
            [-179.999, -17],
          ],
          date: null,
          importedAt: '2026-01-01T00:00:00Z',
        },
      ],
      customItineraries: [],
      settings: {},
    })
    const relue = await lireArchiveBackup(archive)
    expect(relue.tracks).toHaveLength(0)
  })

  /*
    Issue #559, point 4 (QA, vu trois fois) : une sauvegarde portant
    `points: [[4.5,95],[4.6,120]]` donnait « 1 sortie ajoutée », de
    2 779,9 km, toujours là après rechargement. `estPoint` vérifiait des
    nombres, pas un lieu : GPX, TCX, FIT et l'enregistreur appellent
    `estDansLeMonde`, la restauration non.
  */
  it('écarte une trace dont les points sont hors du globe', async () => {
    const archive = await archiveDe({
      tracks: [
        {
          id: 'nulle-part',
          filename: 'pole.gpx',
          points: [
            [4.5, 95],
            [4.6, 120],
          ],
          date: null,
          importedAt: '2026-01-01T00:00:00Z',
        },
      ],
      customItineraries: [],
      settings: {},
    })
    const relue = await lireArchiveBackup(archive)
    expect(relue.tracks).toHaveLength(0)
  })

  it('écarte un itinéraire perso hors du globe, ou qui franchit 180°', async () => {
    const archive = await archiveDe({
      tracks: [],
      customItineraries: [
        makeItinerary(-1, [
          {
            osmWayId: 1,
            coords: [
              [4.5, 45.4],
              [4.5, 95],
            ],
          },
        ]),
        makeItinerary(-2, [
          {
            osmWayId: 2,
            coords: [
              [179.999, -17],
              [-179.999, -17],
            ],
          },
        ]),
        makeItinerary(-3, [
          {
            osmWayId: 3,
            coords: [
              [4.5, 45.4],
              [4.501, 45.4],
            ],
          },
        ]),
      ],
      settings: {},
    })
    const relue = await lireArchiveBackup(archive)
    expect(relue.customItineraries.map((i) => i.osmRelationId)).toEqual([-3])
  })

  it('garde une trace qui longe l’antiméridien sans le franchir', async () => {
    const archive = await archiveDe({
      tracks: [
        {
          id: 'wallis',
          filename: 'wallis.gpx',
          points: [
            [179.9, -13.3],
            [179.95, -13.31],
          ],
          date: null,
          importedAt: '2026-01-01T00:00:00Z',
        },
      ],
      customItineraries: [],
      settings: {},
    })
    const relue = await lireArchiveBackup(archive)
    expect(relue.tracks).toHaveLength(1)
  })
})

/**
 * Les parcours déclarés dans la sauvegarde (issue #158).
 *
 * Sans cela, Sylvie perdrait ses quinze PR au premier changement de
 * navigateur — et la sauvegarde, qui est « la seule copie qui vous
 * appartienne », mentirait par omission.
 */
describe('parcours déclarés et sauvegarde (issue #158)', () => {
  const declare = {
    itineraryId: 42,
    date: '2024-05-01',
    declareLe: '2026-08-23T10:00:00.000Z',
  }

  it('les emporte, et les rend', async () => {
    const backup = buildBackup({
      tracks: [],
      customItineraries: [],
      settings: {},
      parcoursDeclares: [declare],
      exportedAt: '2026-01-01T00:00:00Z',
    })
    const octets = await compresserBackup(serialiserBackup(backup))
    const relue = await lireArchiveBackup(
      octets.buffer.slice(
        octets.byteOffset,
        octets.byteOffset + octets.byteLength,
      ) as ArrayBuffer,
    )
    expect(relue.parcoursDeclares).toEqual([declare])
  })

  /**
   * Une sauvegarde antérieure à #158 n'en porte aucun. Elle doit se relire
   * sans erreur et rendre une liste vide — pas `undefined`, que l'appelant
   * devrait alors garder en tête à chaque usage.
   */
  it('relit une sauvegarde écrite avant que cela existe', async () => {
    const ancienne = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: '2026-01-01T00:00:00Z',
      tracks: [],
      customItineraries: [],
      settings: {},
    }
    const octets = await compresserBackup(JSON.stringify(ancienne))
    const relue = await lireArchiveBackup(
      octets.buffer.slice(
        octets.byteOffset,
        octets.byteOffset + octets.byteLength,
      ) as ArrayBuffer,
    )
    expect(relue.parcoursDeclares).toEqual([])
  })

  /** Une entrée abîmée ne doit pas emporter toute la restauration. */
  it('écarte une entrée illisible sans rien perdre d’autre', async () => {
    const bancale = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: '2026-01-01T00:00:00Z',
      tracks: [],
      customItineraries: [],
      settings: {},
      parcoursDeclares: [declare, { itineraryId: 'quarante-deux' }, null],
    }
    const octets = await compresserBackup(JSON.stringify(bancale))
    const relue = await lireArchiveBackup(
      octets.buffer.slice(
        octets.byteOffset,
        octets.byteOffset + octets.byteLength,
      ) as ArrayBuffer,
    )
    expect(relue.parcoursDeclares).toEqual([declare])
  })
})

describe('ajouterLesNeufs', () => {
  const cle = (x: { id: string }) => x.id
  it('pose à la suite de l’état actuel ce que la fusion a ajouté, et seulement cela', () => {
    const avant = [{ id: 'a' }]
    const fusion = [...avant, { id: 'b' }, { id: 'c' }]
    // Pendant ce temps : « a » retiré, « d » et « c » arrivés d'ailleurs.
    const actuels = [{ id: 'd' }, { id: 'c' }]
    expect(ajouterLesNeufs(actuels, fusion, avant.length, cle)).toEqual([
      { id: 'd' },
      { id: 'c' },
      { id: 'b' },
    ])
  })

  it('ne remet pas ce que la fusion avait déjà, même retiré entre-temps', () => {
    const fusion = [{ id: 'a' }, { id: 'b' }]
    expect(ajouterLesNeufs([], fusion, 1, cle)).toEqual([{ id: 'b' }])
  })
})


describe('restauration : numéros perso et déclarations (#835)', () => {
  const coords = (n: number): [number, number][] => [
    [4.5 + n * 0.01, 45.4],
    [4.51 + n * 0.01, 45.41],
  ]

  it('un numéro qui n’est pas un entier n’empoisonne pas le distributeur', () => {
    const allocateur = new AllocateurPerso()
    const forge = { ...perso(-1, 'Forgé', coords(1)), osmRelationId: -Infinity }
    const sansChemin = perso(-2, 'Sans chemin', coords(2))
    sansChemin.ways = [{ coords: coords(2) } as unknown as (typeof sansChemin.ways)[number]]
    const { itineraries } = fusionnerItineraires([], [forge, sansChemin], allocateur)
    for (const it of itineraries) {
      expect(Number.isSafeInteger(it.osmRelationId)).toBe(true)
      for (const w of it.ways) expect(Number.isSafeInteger(w.osmWayId)).toBe(true)
    }
    const suivant = allocateur.relation()
    expect(Number.isSafeInteger(suivant)).toBe(true)
    expect(itineraries.map((i) => i.osmRelationId)).not.toContain(suivant)
    // Deux chemins neufs, deux numéros distincts.
    expect(allocateur.chemin()).not.toBe(allocateur.chemin())
  })

  it('une base déjà empoisonnée ne l’est plus à la relecture', () => {
    const allocateur = new AllocateurPerso()
    allocateur.observer([{ ...perso(-1, 'Ancien', coords(1)), osmRelationId: -Infinity }])
    expect(Number.isSafeInteger(allocateur.relation())).toBe(true)
  })

  it('la déclaration suit l’itinéraire renuméroté, et ne se colle pas à celui de l’appareil', () => {
    const ici = perso(-1, 'Boucle du lac', coords(1))
    const venu = perso(-1, 'Crêtes', coords(2))
    const fusion = fusionnerItineraires([ici], [venu])
    const cretes = fusion.itineraries.find((i) => i.name === 'Crêtes')
    expect(cretes?.osmRelationId).not.toBe(-1)
    const importees = declarationsAImporter(
      [],
      [{ itineraryId: -1, declareLe: '2026-12-01', date: null }],
      [venu],
      fusion.renumerotes,
    )
    expect(importees).toEqual([{ itineraryId: cretes?.osmRelationId, declareLe: '2026-12-01', date: null }])
  })

  it('un doublon écarté passe sa déclaration à l’itinéraire déjà là', () => {
    const ici = perso(-1, 'Boucle', coords(1))
    const venu = perso(-7, 'Boucle', coords(1))
    const fusion = fusionnerItineraires([ici], [venu])
    expect(fusion.ignores).toBe(1)
    const importees = declarationsAImporter([], [{ itineraryId: -7, declareLe: 'x', date: null }], [venu], fusion.renumerotes)
    expect(importees.map((d) => d.itineraryId)).toEqual([-1])
  })

  it('écarte une déclaration dont le numéro désigne deux itinéraires de la sauvegarde (relecture de #835)', () => {
    const ici = perso(-1, 'Local', coords(1))
    const a = perso(-1, 'A', coords(2))
    const b = perso(-1, 'B', coords(3))
    const fusion = fusionnerItineraires([ici], [a, b])
    expect(fusion.ajoutes).toBe(2)
    const importees = declarationsAImporter([], [{ itineraryId: -1, declareLe: 'x', date: null }], [a, b], fusion.renumerotes)
    expect(importees).toEqual([])
    // Et dans l'autre ordre, quand le second est un doublon écarté.
    const doublon = perso(-1, 'Local', coords(1))
    const fusion2 = fusionnerItineraires([ici], [a, doublon])
    expect(declarationsAImporter([], [{ itineraryId: -1, declareLe: 'x', date: null }], [a, doublon], fusion2.renumerotes)).toEqual([])
  })

  it('garde la déclaration quand les deux entrants au même numéro sont le même itinéraire (revue de passage du 13/12)', () => {
    const a = perso(-5, 'Même', coords(4))
    const b = perso(-5, 'Même', coords(4))
    const fusion = fusionnerItineraires([], [a, b])
    const importees = declarationsAImporter([], [{ itineraryId: -5, declareLe: 'x', date: null }], [a, b], fusion.renumerotes)
    expect(importees.map((d) => d.itineraryId)).toEqual([fusion.itineraries[0]?.osmRelationId])
  })

  it('écarte une déclaration perso qui ne désigne aucun itinéraire de la sauvegarde, garde les autres', () => {
    const importees = declarationsAImporter(
      [{ itineraryId: 42, declareLe: 'a', date: null }],
      [
        { itineraryId: -9, declareLe: 'b', date: null },
        { itineraryId: 42, declareLe: 'c', date: null },
        { itineraryId: 77, declareLe: 'd', date: null },
      ],
      [],
      new Map(),
    )
    // -9 : orpheline, écartée ; 42 : déjà déclarée ici ; 77 : un GR, gardé.
    expect(importees.map((d) => d.itineraryId)).toEqual([77])
  })
})
