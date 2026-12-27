// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { buildBackup, serialiserBackup } from '../../src/core/backup.ts'

/**
 * Le stockage durable se demande dès qu'il y a quelque chose à perdre, et une
 * seule fois par session (#169, #1005). Éprouvé par le vrai store : chaque
 * geste y passe par sa propre tranche, et seul l'import de traces y pensait.
 */

function fichierGpx(nom: string, decalage: number): File {
  const trkpts = Array.from(
    { length: 5 },
    (_, i) =>
      `<trkpt lat="${String(45.4 + decalage)}" lon="${String(4.5 + i * 0.001)}"></trkpt>`,
  ).join('')
  const xml = `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>${trkpts}</trkseg></trk></gpx>`
  return new File([xml], nom, { type: 'application/gpx+xml' })
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('', { status: 404 }))))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Un navigateur qui compte les demandes, et un module dont le drapeau est neuf. */
async function ouvrir() {
  const persist = vi.fn(() => Promise.resolve(true))
  let recevoir: PositionCallback = () => undefined
  vi.stubGlobal('navigator', {
    geolocation: {
      watchPosition: (surPosition: PositionCallback) => {
        recevoir = surPosition
        return 1
      },
      clearWatch: () => undefined,
    },
    storage: {
      persisted: () => Promise.resolve(false),
      persist,
      estimate: () => Promise.resolve({}),
    },
  })
  vi.resetModules()
  const { useAppStore } = await import('../../src/store/appStore.ts')
  await useAppStore.getState().init()
  const marcher = (n: number) => {
    for (let i = 0; i < n; i += 1) {
      recevoir({
        coords: { longitude: 4.5 + i * 0.001, latitude: 45.4, accuracy: 5, altitude: null },
        timestamp: Date.now() + i * 1000,
      } as GeolocationPosition)
    }
  }
  return { persist, marcher, etat: () => useAppStore.getState() }
}
const demandeeUneFois = (persist: () => unknown) =>
  vi.waitFor(() => {
    expect(persist).toHaveBeenCalledTimes(1)
  })

describe('la persistance du stockage', () => {
  it('ne se demande qu’une seule fois, même après un second import', async () => {
    const { persist, etat } = await ouvrir()
    await etat().importGpxFiles([fichierGpx('a.gpx', 0)])
    await demandeeUneFois(persist)
    await etat().importGpxFiles([fichierGpx('b.gpx', 1)])
    expect(etat().tracks).toHaveLength(2)
    expect(persist).toHaveBeenCalledTimes(1)
  })

  it('ne se demande ni à l’ouverture, ni sur un import raté', async () => {
    // Elle est à un coup, et certains navigateurs posent une question : la
    // dépenser après un échec, c'est la perdre pour l'import qui réussira.
    const { persist, etat } = await ouvrir()
    await etat().importGpxFiles([new File(['ceci n’est pas du GPX'], 'cassé.gpx')])
    expect(etat().importErrors).toHaveLength(1)
    expect(persist).not.toHaveBeenCalled()
  })

  it('se demande aussi à la fin d’une sortie enregistrée, pas à son départ', async () => {
    const { persist, marcher, etat } = await ouvrir()
    etat().demarrerSortie()
    marcher(3)
    expect(persist).not.toHaveBeenCalled()
    await etat().terminerSortie()
    expect(etat().tracks).toHaveLength(1)
    await demandeeUneFois(persist)
  })

  it('se demande aussi en déclarant un parcours', async () => {
    const { persist, etat } = await ouvrir()
    await etat().declarerParcours(5, '2026-01-01')
    await demandeeUneFois(persist)
  })

  it('se demande aussi en important un itinéraire', async () => {
    const { persist, etat } = await ouvrir()
    await etat().importCustomGpx([fichierGpx('boucle.gpx', 0)])
    expect(etat().customItineraries).toHaveLength(1)
    await demandeeUneFois(persist)
  })

  it('se demande aussi en restaurant une sauvegarde', async () => {
    const premier = await ouvrir()
    await premier.etat().importGpxFiles([fichierGpx('a.gpx', 0)])
    const sauvegarde = serialiserBackup(
      buildBackup({
        tracks: premier.etat().tracks,
        customItineraries: [],
        settings: { toleranceMeters: 25 },
        exportedAt: '2026-12-27T10:00:00Z',
      }),
    )
    vi.stubGlobal('indexedDB', new IDBFactory())
    const { persist, etat } = await ouvrir()
    await etat().importerSauvegarde(new File([sauvegarde], 'sauvegarde.json'))
    expect(etat().tracks).toHaveLength(1)
    await demandeeUneFois(persist)
  })
})
