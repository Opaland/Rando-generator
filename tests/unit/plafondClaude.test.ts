import { describe, it, expect } from 'vitest'
import { decider, elaguer, echeance, messageDePlafond, PLAFOND_HEURE, PLAFOND_JOUR } from '../../src/core/plafondClaude.ts'

const MIN = 60 * 1000
const H = 60 * MIN
const T = Date.UTC(2026, 11, 3, 12, 0)

/** n demandes, une toutes les `pas` ms, la dernière à `fin`. */
const serie = (n: number, pas: number, fin: number) => Array.from({ length: n }, (_, i) => fin - (n - 1 - i) * pas)

describe('decider — le plafond de #724 (Cédric, 02/12 : 10 par heure, 30 par jour)', () => {
  it('tient les valeurs tranchées', () => {
    expect(PLAFOND_HEURE).toBe(10)
    expect(PLAFOND_JOUR).toBe(30)
  })

  it('autorise sous les deux plafonds', () => {
    expect(decider(serie(9, MIN, T - MIN), T)).toEqual({ autorise: true })
  })

  it('refuse la onzième demande de l’heure, et dit quand la suivante sera possible', () => {
    const passees = serie(10, MIN, T - MIN) // de T-10 min à T-1 min
    const d = decider(passees, T)
    expect(d).toEqual({ autorise: false, raison: 'heure', possibleA: T - 10 * MIN + H })
  })

  it('relâche dès que la plus ancienne sort de l’heure glissante', () => {
    const passees = serie(10, MIN, T - MIN)
    expect(decider(passees, T - 10 * MIN + H).autorise).toBe(true)
    expect(decider(passees, T - 10 * MIN + H - 1).autorise).toBe(false)
  })

  it('refuse la trente et unième demande des 24 heures, même espacées', () => {
    const passees = serie(30, 40 * MIN, T - MIN) // 30 demandes sur 19 h 20
    const d = decider(passees, T)
    expect(d.autorise).toBe(false)
    if (!d.autorise) {
      expect(d.raison).toBe('jour')
      expect(d.possibleA).toBe((passees[0] as number) + 24 * H)
    }
  })

  /*
    Relecture adverse de #724 : 20 demandes à T0, 10 à T0 + 23 h 30. À
    T0 + 23 h 45, le plafond du jour annonçait T0 + 24 h — où celui de
    l'heure refusait encore, jusqu'à T0 + 24 h 30. L'échéance annoncée est
    celle où **les deux** laissent passer.
  */
  it('annonce une échéance où les deux plafonds laissent passer', () => {
    const t0 = T - 24 * H
    const passees = [...serie(20, 0, t0), ...serie(10, 0, t0 + 23.5 * H)]
    const d = decider(passees, t0 + 23.75 * H)
    expect(d.autorise).toBe(false)
    if (!d.autorise) {
      expect(d.possibleA).toBe(t0 + 24.5 * H)
      expect(decider(passees, d.possibleA).autorise).toBe(true)
      expect(decider(passees, d.possibleA - 1).autorise).toBe(false)
    }
  })

  it('oublie une demande d’exactement 24 heures, pas une de 24 heures moins une ms', () => {
    expect(decider(serie(30, 0, T - 24 * H), T).autorise).toBe(true)
    expect(decider(serie(30, 0, T - 24 * H + 1), T).autorise).toBe(false)
  })

  it('oublie ce qui a plus de 24 heures', () => {
    expect(decider(serie(30, MIN, T - 25 * H), T)).toEqual({ autorise: true })
  })

  it('compte comme récente une demande datée dans le futur (horloge reculée)', () => {
    expect(decider(serie(10, MIN, T + 5 * H), T).autorise).toBe(false)
  })

  it('ignore une valeur illisible du journal', () => {
    expect(decider([...serie(9, MIN, T - MIN), Number.NaN], T).autorise).toBe(true)
  })
})

describe('elaguer', () => {
  it('ne garde que les 24 dernières heures', () => {
    expect(elaguer([T - 25 * H, T - 23 * H, Number.NaN], T)).toEqual([T - 23 * H])
  })
})

/*
  Relecture adverse de #724 : le plafond du jour peut lever le blocage le
  lendemain, et « 09:15 » seul se lit « ce matin ».
*/
describe('echeance', () => {
  const ici = (j: number, h: number, m = 0) => new Date(2026, 11, j, h, m).getTime()

  it('l’heure seule, le jour même', () => {
    expect(echeance(ici(3, 13, 5), ici(3, 12))).toBe('13:05')
  })

  it('« demain » le lendemain', () => {
    expect(echeance(ici(4, 9, 15), ici(3, 23))).toBe('demain à 09:15')
  })

  it('la date au-delà', () => {
    expect(echeance(ici(5, 0, 30), ici(3, 23))).toBe('le 05/12 à 00:30')
  })
})

describe('messageDePlafond', () => {
  it('dit pourquoi, que rien n’est parti, et jusqu’à quand', () => {
    const m = messageDePlafond({ autorise: false, raison: 'heure', possibleA: T }, () => '13 h 00')
    expect(m).toContain('10 demandes en une heure')
    expect(m).toContain('Rien n’a été envoyé')
    expect(m).toContain('13 h 00')
  })
})
