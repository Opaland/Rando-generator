import { describe, it, expect } from 'vitest'
import {
  GEO_OPTIONS,
  GEO_PERMISSION_DENIED,
  GEO_POSITION_UNAVAILABLE,
  GEO_TIMEOUT,
  carteApresErreur,
  erreurSansRetour,
  formatAccuracy,
  isAccuracyPoor,
  messagePendantLaSortie,
  positionAncienne,
  sansSignalPerdu,
} from '../../src/core/geolocation.ts'

describe('formatAccuracy', () => {
  it('arrondit sans donner de fausse précision', () => {
    expect(formatAccuracy(4.2)).toBe('± 4 m')
    expect(formatAccuracy(12.7)).toBe('± 15 m')
    expect(formatAccuracy(63)).toBe('± 65 m')
  })

  it('ne produit rien pour une valeur inexploitable', () => {
    expect(formatAccuracy(Number.NaN)).toBe('')
    expect(formatAccuracy(-1)).toBe('')
  })
})

describe('isAccuracyPoor', () => {
  it('signale une position trop imprécise pour situer sur un sentier', () => {
    expect(isAccuracyPoor(8)).toBe(false)
    expect(isAccuracyPoor(50)).toBe(false)
    expect(isAccuracyPoor(120)).toBe(true)
    expect(isAccuracyPoor(Number.NaN)).toBe(true)
  })
})

describe('GEO_OPTIONS', () => {
  it('privilégie le GPS : une position à 500 m près ne sert à rien ici', () => {
    expect(GEO_OPTIONS.enableHighAccuracy).toBe(true)
    expect(GEO_OPTIONS.timeout).toBeGreaterThan(0)
  })
})

/*
  La norme W3C ne connaît qu'une erreur sans retour : le refus. Les deux
  autres passent, et le suivi continue (#913).
*/
describe('une erreur qui passe, une erreur sans retour', () => {
  it('seul le refus est sans retour', () => {
    expect(erreurSansRetour(GEO_PERMISSION_DENIED)).toBe(true)
    expect(erreurSansRetour(GEO_POSITION_UNAVAILABLE)).toBe(false)
    expect(erreurSansRetour(GEO_TIMEOUT)).toBe(false)
  })

  it('pendant une sortie, un signal perdu dit que l’enregistrement continue', () => {
    for (const code of [GEO_POSITION_UNAVAILABLE, GEO_TIMEOUT]) {
      expect(messagePendantLaSortie(code)).toMatch(/L’enregistrement continue/)
    }
    expect(messagePendantLaSortie(GEO_PERMISSION_DENIED)).toMatch(
      /refusée.*Autorisez/,
    )
  })

  it('la carte reste en suivi après une erreur qui passe, et dit laquelle', () => {
    // Un code inconnu n'éteint rien non plus, et ne s'affiche pas.
    for (const code of [GEO_TIMEOUT, GEO_POSITION_UNAVAILABLE, 42]) {
      expect(carteApresErreur(code)).toEqual({
        geoError: expect.stringMatching(/^Position introuvable.*La recherche continue/) as string,
      })
      expect(carteApresErreur(code).geoError).not.toMatch(/Réessayez|42/)
    }
  })

  it('la carte s’éteint et oublie la position après un refus', () => {
    expect(carteApresErreur(GEO_PERMISSION_DENIED)).toEqual({
      geoWatching: false,
      userPosition: null,
      geoError: expect.stringMatching(/refusée.*Autorisez/) as string,
    })
  })
})

describe('positionAncienne', () => {
  it.each([
    [true, 'introuvable', true],
    [true, null, false],
    // Suivi éteint par un refus : il n'y a plus de position à dater.
    [false, 'refusée', false],
  ])('suivi %s, erreur %s : %s', (geoWatching, geoError, attendu) => {
    expect(positionAncienne({ geoWatching, geoError })).toBe(attendu)
  })
})

describe('sansSignalPerdu', () => {
  it('retire l’alerte de signal perdu, et elle seule', () => {
    expect(sansSignalPerdu(messagePendantLaSortie(GEO_TIMEOUT))).toBeNull()
    expect(sansSignalPerdu('La sortie n’a pas pu être enregistrée.')).toBe(
      'La sortie n’a pas pu être enregistrée.',
    )
    expect(sansSignalPerdu(null)).toBeNull()
  })
})
