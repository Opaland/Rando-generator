import { AllocateurPerso } from '../../src/core/identifiantsPerso.ts'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  trancheSauvegarde,
  type DependancesSauvegarde,
  type LectureSauvegarde,
} from '../../src/store/trancheSauvegarde.ts'
import {
  buildBackup,
  serialiserBackup,
  compresserBackup,
  lireArchiveBackup,
} from '../../src/core/backup.ts'
import type { Itinerary, Track } from '../../src/core/types.ts'
import type { ParcoursDeclare } from '../../src/core/declaratif.ts'
import { estInterrompue } from '../../src/store/ecrireLaRestauration.ts'

/**
 * La tranche « sauvegarde » du store (issue #155, cinquième tranche).
 *
 * Ces tests gardent trois choses qu'un test de bout en bout tient mal :
 *
 * 1. **l'ordre des gardes.** Exporter ou importer pendant la démonstration
 *    doit d'abord en sortir — et « d'abord » veut dire *avant de lire
 *    l'état*, pas quelque part dans la fonction. Un e2e ne peut affirmer que
 *    le résultat, jamais la séquence ;
 * 2. **la règle de fusion**, quatre fois la même : ce qui est déjà là
 *    l'emporte, la sauvegarde complète. Les traces, les itinéraires perso,
 *    les déclarations et les réglages y obéissent chacun pour une raison
 *    différente, et c'est ce qui rendait la règle invisible quand elle vivait
 *    dispersée dans mille quatre cents lignes ;
 * 3. **le refus silencieux**, qui n'en est pas un : une archive illisible
 *    rejoint la liste des erreurs d'import au lieu de remonter en exception.
 */

/*
  Les fixtures portent les **vrais** types, et c'est ce qui les rend justes.

  La première version les décrivait avec des formes écrites à la main —
  `{ itineraryId, date }` sans `declareLe`, une trace sans `importedAt`. Le
  lecteur de sauvegarde les écartait toutes en silence, parce qu'il valide ce
  qu'il relit, et trois tests tombaient sur un tableau vide sans dire
  pourquoi. Un type inventé pour la commodité d'un test teste autre chose que
  le code.
*/
const TRACE_A: Track = {
  id: 'a',
  filename: 'a.gpx',
  points: [
    [4.5, 45.4],
    [4.51, 45.4],
  ],
  date: '2026-01-01T00:00:00Z',
  importedAt: '2026-01-02T00:00:00Z',
}

/*
  Des points **différents**, et pas seulement un `fingerprint` différent.

  `fusionnerTraces` calcule l'empreinte depuis `trackFingerprint(t.points)` et
  ignore le champ porté par la trace — ce qui est le bon choix : une empreinte
  recopiée depuis un fichier ne prouve rien. La première version de cette
  fixture ne changeait que le champ, les deux traces avaient les mêmes points,
  et la fusion écartait B comme un doublon. Elle avait raison.
*/
const TRACE_B: Track = {
  ...TRACE_A,
  id: 'b',
  filename: 'b.gpx',
  points: [
    [4.6, 45.5],
    [4.61, 45.5],
  ],
}

function etatInitial(): LectureSauvegarde {
  return {
    tracks: [],
    customItineraries: [],
    parcoursDeclares: [],
    objectifs: [],
    toleranceMeters: 25,
    completionPct: 80,
  }
}

/**
 * Une base factice, qui note ce qu'on lui demande d'enregistrer.
 *
 * `baseOuverte` rend `null` par défaut dans `banc()` : sans elle, les
 * boucles d'enregistrement de `importerSauvegarde` (traces, itinéraires
 * perso, déclarations) ne sont jamais exercées.
 */
function baseFactice() {
  const tracksEnregistrees: string[] = []
  const itinerairesEnregistres: number[] = []
  const declarationsEnregistrees: number[] = []
  return {
    base: {
      saveTrack: (t: Track) => {
        tracksEnregistrees.push(t.id)
        return Promise.resolve()
      },
      saveCustomItinerary: (i: Itinerary) => {
        itinerairesEnregistres.push(i.osmRelationId)
        return Promise.resolve()
      },
      declarerParcours: (d: ParcoursDeclare) => {
        declarationsEnregistrees.push(d.itineraryId)
        return Promise.resolve()
      },
    },
    tracksEnregistrees,
    itinerairesEnregistres,
    declarationsEnregistrees,
  }
}

/** Un banc d'essai : les dépendances, plus ce qu'elles ont enregistré. */
function banc(
  etat: LectureSauvegarde = etatInitial(),
  base: ReturnType<typeof baseFactice>['base'] | null = null,
) {
  type Suivi = LectureSauvegarde & { backupMessage?: string | null; sauvegardeErreur?: string | null }
  const journal: string[] = []
  const telechargements: { nom: string; contenu: Blob }[] = []
  const ecrits: Parameters<DependancesSauvegarde['set']>[0][] = []
  const erreurs: string[] = []
  let courant: Suivi = etat

  const deps: DependancesSauvegarde = {
    set: (partiel) => {
      journal.push('set')
      ecrits.push(partiel)
      courant = { ...courant, ...partiel }
    },
    lire: () => {
      journal.push('lire')
      return courant
    },
    signalerErreurImport: (message) => {
      journal.push('erreur')
      erreurs.push(message)
    },
    quitterLaDemonstration: () => {
      journal.push('quitterLaDemonstration')
      return Promise.resolve()
    },
    baseOuverte: () =>
      Promise.resolve(
        base as unknown as Awaited<ReturnType<DependancesSauvegarde['baseOuverte']>>,
      ),
    rattraper: () => Promise.resolve(0),
    identifiantsPerso: () => Promise.resolve(new AllocateurPerso()),
    ajouterObjectifs: (ids) => {
      courant = { ...courant, objectifs: [...courant.objectifs, ...ids] }
      return Promise.resolve()
    },
    recalculer: () => {
      journal.push('recalculer')
      return Promise.resolve()
    },
    telecharger: (nom, contenu) => {
      journal.push('telecharger')
      telechargements.push({ nom, contenu })
    },
    maintenant: () => '2026-08-26T12:00:00.000Z',
  }
  return { deps, journal, ecrits, erreurs, telechargements, etat: () => courant }
}

/** Une archive de sauvegarde, dans le format que l'application produit. */
async function archive(parts: {
  tracks?: Track[]
  customItineraries?: Itinerary[]
  toleranceMeters?: number
  completionPct?: number
  parcoursDeclares?: ParcoursDeclare[]
}): Promise<File> {
  const backup = buildBackup({
    tracks: parts.tracks ?? [],
    customItineraries: parts.customItineraries ?? [],
    settings: {
      ...(parts.toleranceMeters !== undefined
        ? { toleranceMeters: parts.toleranceMeters }
        : {}),
      ...(parts.completionPct !== undefined
        ? { completionPct: parts.completionPct }
        : {}),
    },
    parcoursDeclares: parts.parcoursDeclares ?? [],
    exportedAt: '2026-08-01T00:00:00.000Z',
  })
  const octets = await compresserBackup(serialiserBackup(backup))
  return new File([octets as BlobPart], 'sauvegarde.gz')
}

beforeEach(() => {
  vi.restoreAllMocks()
})

describe('des objectifs que l’appareil refuse', () => {
  it('n’emportent pas le compte rendu du reste, et l’arrêt se dit', async () => {
    const b = banc(etatInitial(), baseFactice().base)
    b.deps.ajouterObjectifs = () => Promise.reject(new Error('quota'))
    const texte = serialiserBackup(
      buildBackup({ tracks: [TRACE_A], customItineraries: [], settings: {}, objectifs: [7], exportedAt: '' }),
    )
    await trancheSauvegarde(b.deps).importerSauvegarde(new File([texte], 's.json'))
    const message = b.etat().backupMessage ?? ''
    expect(estInterrompue(message)).toBe(true)
    expect(message).toContain('1 sortie ajoutée')
  })
})

describe('exporterSauvegarde', () => {
  // #1150 : la seule copie qui vous appartienne les oubliait.
  it('emporte les objectifs', async () => {
    const b = banc({ ...etatInitial(), objectifs: [7, -1] })
    await trancheSauvegarde(b.deps).exporterSauvegarde()
    const [remis] = b.telechargements
    const relue = await lireArchiveBackup(await new Response(remis?.contenu).arrayBuffer())
    expect(relue.objectifs).toEqual([7, -1])
  })

  it('remet un fichier daté de l’instant de l’export', async () => {
    // Le nom du fichier vient de `maintenant()`, injecté pour cette raison :
    // un nom qui change à chaque seconde ne s'asserte pas.
    const { deps, telechargements } = banc()
    await trancheSauvegarde(deps).exporterSauvegarde()
    expect(telechargements).toHaveLength(1)
    expect(telechargements[0]?.nom).toContain('2026-08-26')
    expect(telechargements[0]?.contenu.type).toBe('application/gzip')
  })

  it('dit qu’aucun fichier n’est parti, puis l’oublie quand ça marche', async () => {
    // Trop de points pour une seule chaîne, mémoire qui cède : l'échec
    // remontait dans le vide, et le bouton redevenait cliquable (#1007).
    const { deps, etat } = banc()
    const telecharger = deps.telecharger
    deps.telecharger = () => {
      throw new RangeError('Invalid string length')
    }
    await trancheSauvegarde(deps).exporterSauvegarde()
    expect(etat().sauvegardeErreur).toContain('aucun fichier n’a été enregistré')
    // Le texte du moteur n'aide personne.
    expect(etat().sauvegardeErreur).not.toContain('string length')

    deps.telecharger = telecharger
    await trancheSauvegarde(deps).exporterSauvegarde()
    expect(etat().sauvegardeErreur).toBeNull()
  })

  it('attend que la base soit relue : la copie n’oublie pas les années passées', async () => {
    // Un fichier importé pendant l'ouverture de la base rend le bouton
    // cliquable alors que l'historique n'est pas encore en mémoire.
    const { deps, telechargements } = banc({ ...etatInitial(), tracks: [TRACE_B] })
    deps.identifiantsPerso = () => {
      deps.set({ tracks: [TRACE_A, TRACE_B] })
      return Promise.resolve(new AllocateurPerso())
    }
    await trancheSauvegarde(deps).exporterSauvegarde()
    const relue = await lireArchiveBackup(await telechargements[0]!.contenu.arrayBuffer())
    expect(relue.tracks.map((t) => t.id)).toEqual(['a', 'b'])
  })

  it('une sauvegarde coupée au téléchargement est dite incomplète', async () => {
    const { deps, etat } = banc()
    const entiere = new Uint8Array(await (await archive({ tracks: [TRACE_A] })).arrayBuffer())
    await trancheSauvegarde(deps).importerSauvegarde(
      new File([entiere.slice(0, entiere.length - 20)], 'coupee.json.gz'),
    )
    expect(etat().sauvegardeErreur).toMatch(/^coupee\.json\.gz : .*incomplète/)
  })

  it('dit aussi sous « Sauvegarde » qu’un fichier ne se lit pas (#1039)', async () => {
    const { deps, etat, erreurs } = banc()
    await trancheSauvegarde(deps).importerSauvegarde(
      new File(['pas une sauvegarde'], 'abime.json.gz'),
    )
    expect(etat().sauvegardeErreur).toContain('abime.json.gz')
    expect(erreurs).toEqual([etat().sauvegardeErreur])
  })

  it('sort de la démonstration avant de lire quoi que ce soit', async () => {
    /*
      L'ordre est le test. Exporter en démonstration rapporterait des sorties
      fictives dans les vraies données au moment de relire la sauvegarde — et
      lire l'état avant d'en sortir revient au même que ne pas en sortir.
    */
    const { deps, journal } = banc()
    await trancheSauvegarde(deps).exporterSauvegarde()
    expect(journal.indexOf('quitterLaDemonstration')).toBeLessThan(
      journal.indexOf('lire'),
    )
  })

  /*
    Trouvé par mutation du 17/10 : le seul test de ce bloc ne vérifiait que
    le nom et le type MIME du fichier téléchargé, jamais son contenu. Un
    `Blob([])` vide, ou des réglages remplacés par `{}` avant la
    construction de la sauvegarde, auraient porté le même nom et le même
    type.
  */
  it('le fichier téléchargé porte vraiment les données et les réglages', async () => {
    const { deps, telechargements } = banc({
      ...etatInitial(),
      tracks: [TRACE_A],
      toleranceMeters: 42,
      completionPct: 17,
    })
    await trancheSauvegarde(deps).exporterSauvegarde()
    const [fichier] = telechargements
    expect(fichier).toBeDefined()

    const relu = await lireArchiveBackup(await fichier!.contenu.arrayBuffer())
    expect(relu.tracks.map((t) => t.id)).toEqual(['a'])
    expect(relu.settings.toleranceMeters).toBe(42)
    expect(relu.settings.completionPct).toBe(17)
  })
})

describe('importerSauvegarde', () => {
  it('sort de la démonstration avant de lire quoi que ce soit', async () => {
    // Trouvé à la revue du sprint 2 : les sorties fictives restaient en
    // mémoire, comptées dans les statistiques, jusqu'au rechargement suivant.
    const { deps, journal } = banc()
    await trancheSauvegarde(deps).importerSauvegarde(await archive({}))
    expect(journal.indexOf('quitterLaDemonstration')).toBeLessThan(
      journal.indexOf('lire'),
    )
  })

  it('signale une archive illisible au lieu de la laisser remonter', async () => {
    const { deps, erreurs, ecrits } = banc()
    const pasUneArchive = new File([new Uint8Array([1, 2, 3])], 'oups.gz')
    await expect(
      trancheSauvegarde(deps).importerSauvegarde(pasUneArchive),
    ).resolves.toBeUndefined()
    expect(erreurs).toHaveLength(1)
    expect(erreurs[0]).toContain('oups.gz')
    // Et rien n'a été écrit : un fichier illisible ne touche pas aux données.
    const cles = ecrits.flatMap((e) => Object.keys(e))
    expect(cles).not.toContain('tracks')
    expect(cles).not.toContain('customItineraries')
    expect(cles).not.toContain('parcoursDeclares')
  })

  it('ajoute ce qui manque sans toucher à ce qui est là', async () => {
    const { deps, etat } = banc({ ...etatInitial(), tracks: [TRACE_A] })
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({ tracks: [TRACE_B] }),
    )
    expect(etat().tracks.map((t) => t.id)).toEqual(['a', 'b'])
  })

  it('ne recalcule que si la fusion a apporté quelque chose', async () => {
    // Le matching coûte cher. Relire une sauvegarde qu'on vient d'écrire ne
    // doit pas relancer huit millions de distances pour zéro changement.
    const avecApport = banc()
    await trancheSauvegarde(avecApport.deps).importerSauvegarde(
      await archive({ tracks: [TRACE_A] }),
    )
    expect(avecApport.journal).toContain('recalculer')

    const sansApport = banc({ ...etatInitial(), tracks: [TRACE_A] })
    await trancheSauvegarde(sansApport.deps).importerSauvegarde(
      await archive({ tracks: [TRACE_A] }),
    )
    expect(sansApport.journal).not.toContain('recalculer')
  })

  it('recalcule aussi quand seul un itinéraire perso a été ajouté', async () => {
    /*
      Trouvé par mutation du 17/10 : `traces.ajoutees > 0 || persos.ajoutes
      > 0` avec le second membre désactivé survivait au test précédent, qui
      ne faisait varier que les traces — les deux cas y laissaient
      `persos.ajoutes` à zéro, donc ne pouvaient pas le distinguer. Ici,
      seul un itinéraire perso est apporté, aucune trace.
    */
    const itineraire: Itinerary = {
      osmRelationId: -1,
      ref: null,
      name: 'Nouveau',
      network: 'PERSO',
      ways: [
        {
          osmWayId: -1000,
          coords: [
            [4.5, 45.4],
            [4.51, 45.4],
          ],
        },
      ],
      totalMeters: 700,
      fetchedAt: '2026-01-01T00:00:00Z',
    }
    const { deps, journal } = banc()
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({ customItineraries: [itineraire] }),
    )
    expect(journal).toContain('recalculer')
  })

  it('garde la déclaration déjà faite plutôt que celle de la sauvegarde', async () => {
    /*
      Écraser ferait disparaître une déclaration faite depuis l'export —
      exactement ce qui arrivait aux traces avant qu'on le corrige. La date
      retenue doit être la locale, pas celle de l'archive.
    */
    const { deps, etat } = banc({
      ...etatInitial(),
      parcoursDeclares: [
        { itineraryId: 7, date: '2026-08-20', declareLe: '2026-08-20T10:00:00Z' },
      ],
    })
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({
        parcoursDeclares: [
          { itineraryId: 7, date: '2026-01-01', declareLe: '2026-01-01T10:00:00Z' },
          { itineraryId: 9, date: '2026-02-02', declareLe: '2026-02-02T10:00:00Z' },
        ],
      }),
    )
    expect(etat().parcoursDeclares).toEqual([
      { itineraryId: 7, date: '2026-08-20', declareLe: '2026-08-20T10:00:00Z' },
      { itineraryId: 9, date: '2026-02-02', declareLe: '2026-02-02T10:00:00Z' },
    ])
  })

  it('la déclaration d’un itinéraire perso renuméroté le suit, sans se coller à celui de l’appareil (#835)', async () => {
    const perso = (id: number, name: string, lon: number): Itinerary => ({
      osmRelationId: id,
      ref: null,
      name,
      network: 'PERSO',
      ways: [{ osmWayId: id * 1000, coords: [[lon, 45.4], [lon + 0.01, 45.4]] }],
      totalMeters: 700,
      fetchedAt: '2026-01-01T00:00:00Z',
    })
    const { deps, etat } = banc({ ...etatInitial(), customItineraries: [perso(-1, 'Boucle du lac', 4.5)] })
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({
        customItineraries: [perso(-1, 'Crêtes', 4.6)],
        parcoursDeclares: [{ itineraryId: -1, date: null, declareLe: '2026-12-01T10:00:00Z' }],
      }),
    )
    const cretes = etat().customItineraries.find((i) => i.name === 'Crêtes')
    expect(cretes?.osmRelationId).not.toBe(-1)
    expect(etat().parcoursDeclares.map((d) => d.itineraryId)).toEqual([cretes?.osmRelationId])
  })

  /*
    Ce test disait l'inverse jusqu'au 20/10 : « ne reprend un réglage que
    s'il est dans la sauvegarde ». Restaurer remettait alors la tolérance et
    le seuil de la sauvegarde, sans le dire — contre « restaurer ajoute sans
    remplacer » (Backup.tsx, PRD, PERSONAS). Tranché par Cédric le 20/10
    (#559, point 2) : le code rejoint les textes.
  */
  it('ne reprend jamais les réglages d’une sauvegarde', async () => {
    const avecReglages = banc()
    await trancheSauvegarde(avecReglages.deps).importerSauvegarde(
      await archive({ toleranceMeters: 40, completionPct: 60 }),
    )
    expect(avecReglages.etat().toleranceMeters).toBe(25)
    expect(avecReglages.etat().completionPct).toBe(80)
    expect(avecReglages.journal.some((l) => /tolerance|completion/.test(l))).toBe(false)
  })

  /*
    Trouvé par mutation du 17/10 : `baseOuverte` rend toujours `null` dans ce
    fichier — les boucles d'enregistrement en base (traces, itinéraires
    perso, déclarations) n'étaient donc jamais exercées. Les mutants sur le
    `.slice(avant...length)` qui ne garde que les nouveautés, et sur le
    filtre des déclarations déjà là, en profitaient.
  */
  it('n’enregistre en base que ce que la fusion a vraiment ajouté', async () => {
    const itineraireDejaLa: Itinerary = {
      osmRelationId: -1,
      ref: null,
      name: 'Déjà là',
      network: 'PERSO',
      ways: [
        {
          osmWayId: -1000,
          coords: [
            [4.5, 45.4],
            [4.51, 45.4],
          ],
        },
      ],
      totalMeters: 700,
      fetchedAt: '2026-01-01T00:00:00Z',
    }
    const itineraireNouveau: Itinerary = {
      ...itineraireDejaLa,
      osmRelationId: -2,
      name: 'Nouveau',
      ways: [
        {
          osmWayId: -2000,
          coords: [
            [4.6, 45.5],
            [4.61, 45.5],
          ],
        },
      ],
    }
    const { base, tracksEnregistrees, itinerairesEnregistres } = baseFactice()
    const { deps } = banc(
      {
        ...etatInitial(),
        tracks: [TRACE_A],
        customItineraries: [itineraireDejaLa],
      },
      base,
    )

    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({
        tracks: [TRACE_A, TRACE_B],
        customItineraries: [itineraireDejaLa, itineraireNouveau],
      }),
    )

    // TRACE_A et itineraireDejaLa sont déjà là : seules les nouveautés
    // doivent être écrites en base.
    expect(tracksEnregistrees).toEqual(['b'])
    expect(itinerairesEnregistres).toEqual([-2])
  })

  it('n’enregistre que les déclarations qui n’étaient pas déjà là', async () => {
    /*
      Deux déclarations déjà présentes, pas une seule : avec une seule,
      `.some` et `.every` coïncident toujours (un tableau à un élément rend
      le même résultat pour les deux), et le mutant `.every` survivait.
    */
    const { base, declarationsEnregistrees } = baseFactice()
    const { deps } = banc(
      {
        ...etatInitial(),
        parcoursDeclares: [
          { itineraryId: 7, date: '2026-08-20', declareLe: '2026-08-20T10:00:00Z' },
          { itineraryId: 8, date: '2026-08-21', declareLe: '2026-08-21T10:00:00Z' },
        ],
      },
      base,
    )

    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({
        parcoursDeclares: [
          { itineraryId: 7, date: '2026-01-01', declareLe: '2026-01-01T10:00:00Z' },
          { itineraryId: 9, date: '2026-02-02', declareLe: '2026-02-02T10:00:00Z' },
        ],
      }),
    )

    /*
      Seule la nouvelle, 9, est écrite. 7 et 8 sont déjà en base, rangées
      sous leur itinéraire : jusqu'à #842 elles étaient réécrites, lues
      avant les `await` de l'import, et une déclaration décochée pendant ce
      temps revenait au rechargement. Avec `.every` à la place de `.some`,
      7 serait réenregistrée (la garde ne l'exclurait plus, puisque la liste
      locale a un second élément, 8, qui ne correspond pas) : [7, 9].
    */
    expect(declarationsEnregistrees.sort()).toEqual([9])
  })

  it('dit ce que la fusion a rapporté, même quand c’est rien', async () => {
    // Un import silencieux est un import dont on ne sait pas s'il a marché.
    const { deps, etat } = banc({ ...etatInitial(), tracks: [TRACE_A] })
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({ tracks: [TRACE_A] }),
    )
    expect(etat().backupMessage).toBeTruthy()
  })
})

describe('clearBackupMessage', () => {
  it('efface le message et rien d’autre', () => {
    const { deps, ecrits } = banc()
    trancheSauvegarde(deps).clearBackupMessage()
    expect(ecrits).toEqual([{ backupMessage: null }])
  })
})

/*
  Issue #559, point 5 : une restauration interrompue laissait un état à
  moitié écrit. Sur une erreur de quota au deuxième `saveTrack` : une trace
  en base, aucune en mémoire, et aucun message — `Backup.tsx` lance
  l'import en `void …finally()`, l'exception ne remontait nulle part.

  Ce qui est attendu : l'écran montre ce que la base a reçu, ni plus ni
  moins, et le dit.
*/
describe('une restauration qui s’arrête en route', () => {
  function baseQuiCede(apres: number) {
    const ecrites: string[] = []
    return {
      ecrites,
      base: {
        saveTrack: (t: Track) => {
          if (ecrites.length >= apres) {
            return Promise.reject(new DOMException('plein', 'QuotaExceededError'))
          }
          ecrites.push(t.id)
          return Promise.resolve()
        },
        saveCustomItinerary: () => Promise.resolve(),
        declarerParcours: () => Promise.resolve(),
      },
    }
  }

  it('montre ce que la base a reçu, et pas le reste', async () => {
    const { base, ecrites } = baseQuiCede(1)
    const { deps, etat } = banc(etatInitial(), base)
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({ tracks: [TRACE_A, TRACE_B] }),
    )
    expect(ecrites).toEqual(['a'])
    expect(etat().tracks.map((t) => t.id)).toEqual(['a'])
  })

  it('le dit, au lieu de se taire', async () => {
    const { base } = baseQuiCede(1)
    const { deps, etat } = banc(etatInitial(), base)
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({ tracks: [TRACE_A, TRACE_B] }),
    )
    expect(etat().backupMessage).toMatch(/interrompue/)
    expect(estInterrompue(etat().backupMessage ?? '')).toBe(true)
    expect(etat().backupMessage).toMatch(/1 sortie ajoutée/)
  })

  it('ne touche pas aux réglages quand elle s’est arrêtée', async () => {
    const { base } = baseQuiCede(0)
    const { deps, journal } = banc(etatInitial(), base)
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({ tracks: [TRACE_A], toleranceMeters: 60 }),
    )
    expect(journal).not.toContain('tolerance:60')
  })
})

/*
  Revue du 20/10, sur #559 point 5 lui-même :
  (a) les déclarations n'étaient pas suivies une à une — un refus à la
      troisième sur quatre laissait deux déclarations en base et aucune à
      l'écran, contre « l'écran montre ce que la base a reçu » ;
  (b) une sauvegarde qui ne portait que des déclarations — ce que #559
      point 1 vient de rendre possible — se restaurait avec « Cette
      sauvegarde ne contenait rien de nouveau ».
*/
describe('les déclarations d’une restauration', () => {
  const declaration = (id: number): ParcoursDeclare => ({
    itineraryId: id,
    date: null,
    declareLe: '2026-08-20T10:00:00Z',
  })

  it('l’écran montre les déclarations que la base a reçues, pas plus', async () => {
    const ecrites: number[] = []
    const base = {
      saveTrack: () => Promise.resolve(),
      saveCustomItinerary: () => Promise.resolve(),
      declarerParcours: (d: ParcoursDeclare) => {
        if (ecrites.length >= 2) {
          return Promise.reject(new DOMException('plein', 'QuotaExceededError'))
        }
        ecrites.push(d.itineraryId)
        return Promise.resolve()
      },
    }
    const { deps, etat } = banc(etatInitial(), base)
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({
        parcoursDeclares: [1, 2, 3, 4].map(declaration),
      }),
    )
    expect(ecrites).toEqual([1, 2])
    expect(etat().parcoursDeclares.map((d) => d.itineraryId)).toEqual([1, 2])
    expect(etat().backupMessage).toMatch(/interrompue/)
  })

  it('une sauvegarde de déclarations seules dit ce qu’elle a ajouté', async () => {
    const { base } = baseFactice()
    const { deps, etat } = banc(etatInitial(), base)
    await trancheSauvegarde(deps).importerSauvegarde(
      await archive({ parcoursDeclares: [declaration(7)] }),
    )
    expect(etat().backupMessage).not.toMatch(/rien de nouveau/)
    expect(etat().backupMessage).toMatch(/1 déclaration ajoutée/)
  })
})
