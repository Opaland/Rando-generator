import { describe, it, expect } from 'vitest'
import {
  ecrireLaRestauration,
  estInterrompue,
  resumeDeRestauration,
  type BaseDeRestauration,
} from '../../src/store/ecrireLaRestauration.ts'
import type { ParcoursDeclare } from '../../src/core/declaratif.ts'
import type { Track } from '../../src/core/types.ts'

/**
 * Revue globale du 12/12 (#842) : les déclarations déjà en base étaient lues
 * avant l'import, puis réécrites après plusieurs `await`. Une déclaration
 * décochée pendant l'import revenait donc au rechargement.
 */
describe('ecrireLaRestauration', () => {
  it('ne ramène pas une déclaration décochée pendant l’import', async () => {
    const declaree: ParcoursDeclare = {
      itineraryId: 7,
      date: '2026-12-01',
      declareLe: '2026-12-01T10:00:00Z',
    }
    const base = new Map<number, ParcoursDeclare>([[7, declaree]])
    const db: BaseDeRestauration = {
      saveTrack: () => {
        // L'utilisateur décoche le parcours pendant que la trace s'écrit.
        base.delete(7)
        return Promise.resolve()
      },
      saveCustomItinerary: () => Promise.resolve(),
      declarerParcours: (p) => {
        base.set(p.itineraryId, p)
        return Promise.resolve()
      },
    }
    const trace = { id: 't1', filename: 'a.gpx', points: [] } as unknown as Track

    const ecrit = await ecrireLaRestauration(db, {
      traces: [trace],
      persos: [],
      declarations: [],
    })

    expect(ecrit.interrompue).toBe(false)
    expect(base.has(7), 'la déclaration décochée est revenue').toBe(false)
  })
})

describe('le compte rendu d’une restauration', () => {
  const neufs = {
    traces: [{ id: 'a' }, { id: 'b' }] as unknown as Track[],
    persos: [],
    declarations: [],
  }
  const traces = { tracks: [], ajoutees: 2, ignorees: 0 }
  const persos = { itineraries: [], ajoutes: 0, ignores: 0 }

  it('sans base, tout est montré et rien n’est interrompu', async () => {
    expect(await ecrireLaRestauration(null, neufs)).toEqual({ ...neufs, interrompue: false })
  })

  it('dit l’arrêt, et ne compte que ce qui est entré', async () => {
    let ecritures = 0
    const ecrit = await ecrireLaRestauration(
      {
        saveTrack: () => (++ecritures > 1 ? Promise.reject(new Error('plein')) : Promise.resolve()),
        saveCustomItinerary: () => Promise.resolve(),
        declarerParcours: () => Promise.resolve(),
      },
      neufs,
    )
    expect(ecrit.traces.map((t) => t.id)).toEqual(['a'])
    const resume = resumeDeRestauration(ecrit, traces, persos)
    expect(estInterrompue(resume)).toBe(true)
    expect(resume).toMatch(/^Restauration interrompue : .*1 sortie/)
  })

  it('compte les rattrapés, au singulier et au pluriel', () => {
    const ecrit = { ...neufs, interrompue: false }
    const avec = (n: number) => resumeDeRestauration(ecrit, traces, persos, n)
    expect(avec(0)).not.toMatch(/enregistré/)
    expect(avec(1)).toMatch(/Un élément .* l’est maintenant/)
    expect(avec(3)).toMatch(/3 éléments .* le sont maintenant/)
    expect(estInterrompue(avec(1))).toBe(false)
  })
})
