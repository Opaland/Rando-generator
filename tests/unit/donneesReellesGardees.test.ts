// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildBackup, compresserBackup, serialiserBackup } from '../../src/core/backup.ts'
import type { LonLat, Track } from '../../src/core/types.ts'
import { oublierReglagesTouches, useAppStore } from '../../src/store/appStore.ts'
import { makeItinerary, straightLine } from '../fixtures/synthetic.ts'

/**
 * Les vraies données survivent à l'exemple, à un stockage plein et à une base
 * qui se lit mal (relecture du 29/12). Tout passe par le magasin réel : c'est
 * l'enchaînement des tranches qui perdait les sorties, aucune prise seule.
 */

vi.mock('../../src/store/sourcesLocales.ts', async (original) => ({
  ...(await original<typeof import('../../src/store/sourcesLocales.ts')>()),
  fetchLocalBoucles: () => boucles(),
}))
const telecharges: Blob[] = []
vi.mock('../../src/lib/download.ts', async (original) => ({
  ...(await original<typeof import('../../src/lib/download.ts')>()),
  downloadBlob: (_nom: string, contenu: Blob) => void telecharges.push(contenu),
}))

const BOUCLES = [1, 2, 3].map((n) =>
  makeItinerary(2_000_000_000 + n, [
    { osmWayId: n, coords: straightLine(4.8 + n / 100, 45.8, 3_000, 40) },
  ]),
)
let boucles = () => Promise.resolve(BOUCLES)

const etatInitial = { ...useAppStore.getState() }
const store = () => useAppStore.getState()
const noms = (traces: Track[]) => traces.map((t) => t.filename).sort()

function trace(id: string, lat: number): Track {
  return {
    id,
    filename: `${id}.gpx`,
    points: [[4.5, lat], [4.51, lat]] as LonLat[],
    date: null,
    importedAt: '2026-01-01T00:00:00Z',
  }
}

function gpx(nom: string, lat: number): File {
  const points = [4.5, 4.501, 4.502]
    .map((lon) => `<trkpt lat="${String(lat)}" lon="${String(lon)}"></trkpt>`)
    .join('')
  return new File(
    [`<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${points}</trkseg></trk></gpx>`],
    nom,
  )
}

async function sauvegarde(parts: Partial<Parameters<typeof buildBackup>[0]>): Promise<File> {
  const octets = await compresserBackup(
    serialiserBackup(
      buildBackup({
        tracks: [],
        customItineraries: [],
        settings: {},
        exportedAt: '2026-12-29T10:00:00Z',
        ...parts,
      }),
    ),
  )
  return new File([octets as BlobPart], 'sauvegarde.json.gz')
}

/** Ferme l'application et rend un magasin neuf sur la même base. */
function rouvrir() {
  useAppStore.setState(etatInitial, true)
  oublierReglagesTouches()
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 404 }))))
  localStorage.clear()
  boucles = () => Promise.resolve(BOUCLES)
  telecharges.length = 0
  rouvrir()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('l’exemple ne prend pas la place des vraies sorties', () => {
  it('s’efface devant une sortie importée pendant qu’il se prépare', async () => {
    await store().init()
    let arriver = () => {}
    boucles = () =>
      new Promise((resoudre) => {
        arriver = () => {
          resoudre(BOUCLES)
        }
      })
    const exemple = store().demarrerDemonstration()
    await store().importGpxFiles([gpx('ma-sortie.gpx', 45.4)])
    arriver()
    await exemple
    expect(store().demonstration).toBe(false)
    expect(noms(store().tracks)).toEqual(['ma-sortie.gpx'])
  })

  it('s’ouvre même si la base, vide, finit de s’ouvrir pendant qu’il se prépare', async () => {
    let arriver = () => {}
    boucles = () =>
      new Promise((resoudre) => {
        arriver = () => {
          resoudre(BOUCLES)
        }
      })
    const demarrage = store().init()
    const exemple = store().demarrerDemonstration()
    await demarrage
    arriver()
    await exemple
    expect(store().demonstration).toBe(true)
    expect(store().tracks).toHaveLength(3)
  })

  it('rend ce que la base portait quand il a démarré avant sa lecture', async () => {
    await store().init()
    await store().db!.saveTrack(trace('vraie', 45.4))
    rouvrir()
    // L'exemple est lancé pendant que la base s'ouvre.
    const demarrage = store().init()
    await store().demarrerDemonstration()
    await demarrage
    expect(store().demonstration).toBe(true)

    await store().exporterSauvegarde()

    expect(noms(store().tracks)).toEqual(['vraie.gpx'])
    expect(telecharges).toHaveLength(1)
  })
})

describe('restaurer une sauvegarde après un stockage plein', () => {
  it('écrit la sortie et la coche que la base avait refusées', async () => {
    await store().init()
    const db = store().db!
    const plein = () => Promise.reject(new DOMException('plein', 'QuotaExceededError'))
    const refus = [
      vi.spyOn(db, 'saveTrack').mockImplementation(plein),
      vi.spyOn(db, 'declarerParcours').mockImplementation(plein),
    ]
    await store().importGpxFiles([gpx('dimanche.gpx', 45.4)])
    await store().declarerParcours(42, null)
    expect(store().dbWarning).toMatch(/Plus de place/)
    for (const r of refus) r.mockRestore()

    await store().importerSauvegarde(
      await sauvegarde({
        tracks: store().tracks,
        parcoursDeclares: store().parcoursDeclares,
      }),
    )

    expect(noms(await db.listTracks())).toEqual(['dimanche.gpx'])
    expect((await db.listerParcoursDeclares()).map((d) => d.itineraryId)).toEqual([42])
    expect(store().tracks).toHaveLength(1)
    expect(store().backupMessage).toMatch(/2 éléments.*maintenant/)
  })

  it('garde les deux sorties de même numéro de deux sauvegardes lancées ensemble', async () => {
    await store().init()
    const fichiers = await Promise.all(
      [45.1, 45.2].map((lat) => sauvegarde({ tracks: [trace('X', lat)] })),
    )
    await Promise.all(fichiers.map((f) => store().importerSauvegarde(f)))
    const latitudes = (traces: Track[]) => traces.map((t) => t.points[0]?.[1]).sort()
    expect(latitudes(store().tracks)).toEqual([45.1, 45.2])
    expect(latitudes(await store().db!.listTracks())).toEqual([45.1, 45.2])
  })
})

describe('importer', () => {
  it('garde les itinéraires d’un fichier quand la place manque, et dit pourquoi', async () => {
    await store().init()
    const vrai = store().db!.saveCustomItinerary.bind(store().db!)
    let appels = 0
    vi.spyOn(store().db!, 'saveCustomItinerary').mockImplementation((i) =>
      ++appels === 2
        ? Promise.reject(new DOMException('plein', 'QuotaExceededError'))
        : vrai(i),
    )
    const sentiers = [45.1, 45.2, 45.3].map((lat, i) => ({
      type: 'Feature',
      properties: { name: `S${String(i + 1)}` },
      geometry: { type: 'LineString', coordinates: [[4.5, lat], [4.51, lat]] },
    }))
    await store().importCustomGpx([
      new File([JSON.stringify({ type: 'FeatureCollection', features: sentiers })], 's.geojson'),
    ])
    expect(store().customItineraries.map((i) => i.name)).toEqual(['S1', 'S2', 'S3'])
    expect(store().importErrors).toHaveLength(1)
    expect(store().importErrors[0]).toMatch(/plus de place pour enregistrer un itinéraire/)
    expect(await store().db!.listCustomItineraries()).toHaveLength(2)
  })

  it('reconnaît un fichier déjà rangé, déposé pendant le démarrage', async () => {
    await store().init()
    await store().importGpxFiles([gpx('dimanche.gpx', 45.4)])
    rouvrir()
    await Promise.all([store().init(), store().importGpxFiles([gpx('dimanche.gpx', 45.4)])])
    expect(noms(store().tracks)).toEqual(['dimanche.gpx'])
    expect(store().importDoublons).toHaveLength(1)
    expect(await store().db!.listTracks()).toHaveLength(1)
  })
})

describe('une base qui se lit mal', () => {
  it('montre ce qui se lit et le dit, au lieu d’un premier lancement', async () => {
    await store().init()
    await store().importGpxFiles([gpx('dimanche.gpx', 45.4)])
    rouvrir()
    // eslint-disable-next-line @typescript-eslint/unbound-method -- appelée par `call`, avec son magasin
    const lireTout = IDBObjectStore.prototype.getAll
    vi.spyOn(IDBObjectStore.prototype, 'getAll').mockImplementation(function (
      this: IDBObjectStore,
      ...args
    ) {
      if (this.name === 'parcoursDeclares') throw new DOMException('lu', 'UnknownError')
      return lireTout.apply(this, args)
    })
    await store().init()
    expect(noms(store().tracks)).toEqual(['dimanche.gpx'])
    expect(store().dbWarning).toMatch(/n’a pas pu être lue/)
    expect(store().demarrageFini).toBe(true)
  })
})
