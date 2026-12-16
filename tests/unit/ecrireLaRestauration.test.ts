import { describe, it, expect } from 'vitest'
import {
  ecrireLaRestauration,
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
