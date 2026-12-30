import { describe, expect, it } from 'vitest'
import {
  bornesDe,
  bornesInversees,
  garderLaPeriode,
  libelleDesBornes,
  phraseSansDate,
  TOUJOURS,
  type Periode,
} from '../../src/core/periode.ts'

const LE_29_DECEMBRE = new Date(2026, 11, 29, 12)
const dates = (du: string, au: string): Periode => ({ genre: 'dates', du, au })
const sortie = (date: string | null) => ({ date })

describe('les bornes d’une période (#803)', () => {
  it('« depuis toujours » ne borne rien', () => {
    expect(bornesDe(TOUJOURS, LE_29_DECEMBRE)).toBeNull()
  })

  it('cette année et l’an dernier sont des années entières', () => {
    expect(bornesDe({ ...TOUJOURS, genre: 'annee' }, LE_29_DECEMBRE)).toEqual({
      du: '2026-01-01',
      au: '2026-12-31',
    })
    expect(bornesDe({ ...TOUJOURS, genre: 'annee-passee' }, LE_29_DECEMBRE)).toEqual({
      du: '2025-01-01',
      au: '2025-12-31',
    })
  })

  it('deux dates vides, ou illisibles, ne bornent rien ; une seule borne un côté', () => {
    expect(bornesDe(dates('', ''), LE_29_DECEMBRE)).toBeNull()
    expect(bornesDe(dates('hier', ''), LE_29_DECEMBRE)).toBeNull()
    expect(bornesDe(dates('2026-04-01', ''), LE_29_DECEMBRE)).toEqual({
      du: '2026-04-01',
      au: null,
    })
    expect(bornesDe(dates('', '2026-09-30'), LE_29_DECEMBRE)).toEqual({
      du: null,
      au: '2026-09-30',
    })
  })

  it('voit deux dates dans le désordre, et pas un seul jour', () => {
    expect(bornesInversees({ du: '2026-05-02', au: '2026-05-01' })).toBe(true)
    expect(bornesInversees({ du: '2026-05-01', au: '2026-05-01' })).toBe(false)
    expect(bornesInversees({ du: '2026-05-01', au: null })).toBe(false)
  })
})

describe('« en 2026 » ne se dit que de l’année entière', () => {
  it.each([
    [{ du: '2026-01-01', au: '2026-12-31' }, 'en 2026'],
    [{ du: '2026-03-01', au: '2026-12-31' }, 'du 01/03/2026 au 31/12/2026'],
    [{ du: '2026-01-01', au: '2026-06-30' }, 'du 01/01/2026 au 30/06/2026'],
    [{ du: '2025-01-01', au: '2026-12-31' }, 'du 01/01/2025 au 31/12/2026'],
  ])('%o', (bornes, attendu) => {
    expect(libelleDesBornes(bornes)).toBe(attendu)
  })
})

describe('les sorties de la période', () => {
  const annee = { du: '2026-01-01', au: '2026-12-31' }

  it('garde le premier et le dernier jour, en heure locale', () => {
    const premier = sortie(new Date(2026, 0, 1, 0, 5).toISOString())
    const dernier = sortie(new Date(2026, 11, 31, 23, 55).toISOString())
    const veille = sortie(new Date(2025, 11, 31, 23, 55).toISOString())
    const lendemain = sortie(new Date(2027, 0, 1, 0, 5).toISOString())
    expect(garderLaPeriode([veille, premier, dernier, lendemain], annee)).toEqual({
      gardes: [premier, dernier],
      sansDate: 0,
    })
  })

  it('compte à part ce qui n’a pas de date lisible', () => {
    const datee = sortie('2026-06-15')
    expect(garderLaPeriode([sortie(null), datee, sortie('un jour')], annee)).toEqual({
      gardes: [datee],
      sansDate: 2,
    })
  })

  it('une borne ouverte laisse passer de son côté seulement', () => {
    const avant = sortie('2024-06-01')
    const apres = sortie('2026-06-01')
    expect(garderLaPeriode([avant, apres], { du: '2025-01-01', au: null }).gardes).toEqual([apres])
    expect(garderLaPeriode([avant, apres], { du: null, au: '2025-01-01' }).gardes).toEqual([avant])
  })
})

describe('le nom de la période', () => {
  it.each([
    [{ du: '2026-01-01', au: '2026-12-31' }, 'en 2026'],
    [{ du: '2026-04-01', au: '2026-09-30' }, 'du 01/04/2026 au 30/09/2026'],
    [{ du: '2025-01-01', au: '2026-12-31' }, 'du 01/01/2025 au 31/12/2026'],
    [{ du: '2026-04-01', au: null }, 'depuis le 01/04/2026'],
    [{ du: null, au: '2026-09-30' }, 'jusqu’au 30/09/2026'],
  ])('%o se dit « %s »', (bornes, attendu) => {
    expect(libelleDesBornes(bornes)).toBe(attendu)
  })
})

describe('ce qui n’a pas de date', () => {
  it.each([
    [0, 0, null],
    [1, 0, 'Sans date, 1 sortie ne compte dans aucune période.'],
    [2, 0, 'Sans date, 2 sorties ne comptent dans aucune période.'],
    [0, 1, 'Sans date, 1 itinéraire coché à la main ne compte dans aucune période.'],
    [1, 2, 'Sans date, 1 sortie et 2 itinéraires cochés à la main ne comptent dans aucune période.'],
  ])('%i sorties et %i itinéraires cochés', (sorties, coches, attendu) => {
    expect(phraseSansDate(sorties, coches)).toBe(attendu)
  })
})
