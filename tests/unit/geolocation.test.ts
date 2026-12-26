import { describe, it, expect } from 'vitest'
import {
  GEO_OPTIONS,
  GEO_PERMISSION_DENIED,
  GEO_POSITION_UNAVAILABLE,
  GEO_TIMEOUT,
  carteApresErreur,
  erreurSansRetour,
  formatAccuracy,
  geolocationErrorMessage,
  isAccuracyPoor,
  messagePendantLaSortie,
  sansSignalPerdu,
} from '../../src/core/geolocation.ts'

describe('geolocationErrorMessage', () => {
  it('explique quoi faire pour chaque cause d’échec', () => {
    expect(geolocationErrorMessage(GEO_PERMISSION_DENIED)).toMatch(/autorisez/i)
    expect(geolocationErrorMessage(GEO_POSITION_UNAVAILABLE)).toMatch(
      /signal|GPS/i,
    )
    expect(geolocationErrorMessage(GEO_TIMEOUT)).toMatch(/temps|réessayez/i)
  })

  it('reste en français et sans code technique pour un code inconnu', () => {
    const message = geolocationErrorMessage(42)
    expect(message).toMatch(/échoué/i)
    expect(message).not.toMatch(/42|error|code/i)
  })
})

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
    expect(messagePendantLaSortie(GEO_PERMISSION_DENIED)).toBe(
      geolocationErrorMessage(GEO_PERMISSION_DENIED),
    )
  })

  it('la carte reste en suivi après une erreur qui passe, et dit laquelle', () => {
    expect(carteApresErreur(GEO_TIMEOUT)).toEqual({
      geoError: geolocationErrorMessage(GEO_TIMEOUT),
    })
  })

  it('la carte s’éteint et oublie la position après un refus', () => {
    expect(carteApresErreur(GEO_PERMISSION_DENIED)).toEqual({
      geoWatching: false,
      userPosition: null,
      geoError: geolocationErrorMessage(GEO_PERMISSION_DENIED),
    })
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
