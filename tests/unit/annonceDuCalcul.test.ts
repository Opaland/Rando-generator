import { describe, expect, it } from 'vitest'
import { CALCUL_CHANGE_LE, annonceDuCalculVisible } from '../../src/core/annonceDuCalcul.ts'

const AVANT = '2026-12-20T10:00:00.000Z'
const APRES = '2026-12-29T10:00:00.000Z'
const cas = (change: Partial<Parameters<typeof annonceDuCalculVisible>[0]>) =>
  annonceDuCalculVisible({
    traces: [{ importedAt: AVANT }],
    declarations: [],
    demonstration: false,
    lue: false,
    ...change,
  })

describe('l’annonce du changement de calcul (#1089)', () => {
  it('s’adresse à qui avait des sorties avant le changement', () => {
    expect(cas({})).toBe(true)
    expect(cas({ traces: [{ importedAt: APRES }, { importedAt: AVANT }] })).toBe(true)
  })

  it('et à qui avait seulement coché des itinéraires', () => {
    expect(cas({ traces: [], declarations: [{ declareLe: AVANT }] })).toBe(true)
    expect(cas({ traces: [], declarations: [{ declareLe: APRES }] })).toBe(false)
  })

  it('ne dit rien à un nouvel arrivant : il n’a jamais lu l’ancien chiffre', () => {
    expect(cas({ traces: [] })).toBe(false)
    expect(cas({ traces: [{ importedAt: APRES }] })).toBe(false)
    expect(cas({ traces: [{ importedAt: CALCUL_CHANGE_LE }] })).toBe(false)
  })

  it('se tait pendant la démonstration, et une fois fermée', () => {
    expect(cas({ demonstration: true })).toBe(false)
    expect(cas({ lue: true })).toBe(false)
  })
})
