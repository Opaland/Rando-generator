import { describe, it, expect, vi, beforeEach } from 'vitest'

/*
  Revue de passage du 03/12 : le journal des demandes (#724) lisait le
  stockage dès qu'une valeur y était, même ancienne. Stockage plein, une
  vieille liste de trois demandes restait lue à chaque fois, les nouvelles
  ne vivaient qu'en mémoire — et le plafond ne s'appliquait jamais. Le
  compte doit tenir quand l'écriture échoue, et une valeur illisible ne
  doit pas le remettre à zéro.
*/
function stockage(initial: Record<string, string>, ecritureEchoue: boolean): Storage {
  const donnees = { ...initial }
  return {
    getItem: (k: string) => donnees[k] ?? null,
    setItem: (k: string, v: string) => {
      if (ecritureEchoue) throw new Error('QuotaExceededError')
      donnees[k] = v
    },
    removeItem: (k: string) => {
      Reflect.deleteProperty(donnees, k)
    },
    clear: () => {},
    key: () => null,
    length: 0,
  }
}

async function module() {
  vi.resetModules()
  return import('../../src/lib/demandesClaude.ts')
}

const T = Date.UTC(2026, 11, 3, 12, 0)

describe('le journal des demandes tient le compte', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
  })

  it('quand le stockage refuse d’écrire mais garde une vieille liste', async () => {
    const vieille = JSON.stringify([T - 30 * 60_000, T - 20 * 60_000, T - 10 * 60_000])
    vi.stubGlobal('localStorage', stockage({ 'sentiers.claude.demandes': vieille }, true))
    const { reserverUneDemande } = await module()
    // 3 anciennes + 7 nouvelles = 10 : la onzième doit être refusée.
    for (let i = 0; i < 7; i++) reserverUneDemande(T + i)
    expect(() => {
      reserverUneDemande(T + 100)
    }).toThrow(/Plafond atteint/)
  })

  it('quand la valeur stockée n’est pas une liste', async () => {
    vi.stubGlobal('localStorage', stockage({ 'sentiers.claude.demandes': '{"x":1}' }, true))
    const { reserverUneDemande } = await module()
    for (let i = 0; i < 10; i++) reserverUneDemande(T + i)
    expect(() => {
      reserverUneDemande(T + 100)
    }).toThrow(/Plafond atteint/)
  })
})
