// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  buildBackup,
  lireArchiveBackup,
  objectifsAImporter,
  serialiserBackup,
} from '../../src/core/backup.ts'
import { oublierReglagesTouches, useAppStore } from '../../src/store/appStore.ts'
import type { Itinerary } from '../../src/core/types.ts'

/** Les objectifs partent dans la sauvegarde et en reviennent (#1150). */

const perso = (id: number, lon: number): Itinerary => ({
  osmRelationId: id,
  ref: null,
  name: `perso ${String(lon)}`,
  network: 'PERSO',
  ways: [{ osmWayId: id, coords: [[lon, 45.4], [lon + 0.01, 45.4]] }],
  totalMeters: 780,
  fetchedAt: '2026-12-30T00:00:00Z',
})

const texte = (objectifs: unknown, customItineraries: Itinerary[] = []) => {
  const backup = buildBackup({
    tracks: [],
    customItineraries,
    settings: {},
    exportedAt: '2026-12-30T00:00:00Z',
  })
  return serialiserBackup({ ...backup, objectifs } as typeof backup)
}

beforeEach(() => {
  localStorage.clear()
  oublierReglagesTouches()
  useAppStore.setState({ objectifs: [], customItineraries: [], backupMessage: null })
})

describe('les objectifs d’une sauvegarde', () => {
  it('font l’aller-retour', async () => {
    const backup = buildBackup({
      tracks: [],
      customItineraries: [],
      settings: {},
      objectifs: [7, -1],
      exportedAt: '',
    })
    expect((await lireArchiveBackup(serialiserBackup(backup))).objectifs).toEqual([7, -1])
  })

  it('sont vides pour une sauvegarde d’avant, et débarrassés de ce qui n’est pas un numéro', async () => {
    const lire = async (o: unknown) => (await lireArchiveBackup(texte(o))).objectifs
    expect(await lire(undefined)).toEqual([])
    expect(await lire('7')).toEqual([])
    expect(await lire([7, '8', null, 1.5])).toEqual([7])
  })

  it('suivent leur itinéraire personnel, ou sont écartés s’il n’est pas là', () => {
    const renumerotes = new Map([[-1, -4], [-2, Number.NaN]])
    expect(
      objectifsAImporter([7], [7, 8, 8, -1, -2, -3], [perso(-1, 4), perso(-2, 5)], renumerotes),
    ).toEqual([8, -4])
  })

  it('s’ajoutent à ceux de l’appareil, survivent au rechargement, et se comptent', async () => {
    await useAppStore.getState().init()
    // L'appareil a déjà un itinéraire −1, autre que celui de la sauvegarde.
    useAppStore.setState({ customItineraries: [perso(-1, 4)] })
    await useAppStore.getState().basculerObjectif(7)

    await useAppStore.getState().importerSauvegarde(
      new File([texte([7, 8, -1], [perso(-1, 5)])], 'sauvegarde.json'),
    )

    const etat = useAppStore.getState()
    const venu = etat.customItineraries.find((i) => i.name === 'perso 5')
    expect(venu?.osmRelationId).not.toBe(-1)
    expect(etat.objectifs).toEqual([7, 8, venu?.osmRelationId])
    expect(Object.values(localStorage).join()).toContain(JSON.stringify(etat.objectifs))
    expect(etat.backupMessage).toMatch(/^1 itinéraire ajouté, 2 objectifs ajoutés\./)
  })

  // Sans base, la liste en mémoire est vide : l'écrire effaçait la vraie.
  it('sans base, ne remplacent pas ceux que l’appareil garde', async () => {
    const cle = 'sentiers.reglage.objectifs'
    localStorage.setItem(cle, 'intact')
    await useAppStore.getState().ajouterObjectifs([8], false)
    expect(useAppStore.getState().objectifs).toEqual([8])
    expect(localStorage.getItem(cle)).toBe('intact')
    await useAppStore.getState().ajouterObjectifs([10], true)
    expect(localStorage.getItem(cle)).toContain('[8,10]')
  })
})
