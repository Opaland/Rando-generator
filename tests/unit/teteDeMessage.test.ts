import { describe, expect, it } from 'vitest'
import { teteDeMessage } from '../../src/core/teteDeMessage.ts'

describe('teteDeMessage', () => {
  it.each([
    ['Localisation refusée. Autorisez l’accès.', 'Localisation refusée.', ' Autorisez l’accès.'],
    ['Position introuvable : le signal est faible.', 'Position introuvable', ' : le signal est faible.'],
    ['Stockage plein\u00a0: libérez de la place.', 'Stockage plein', '\u00a0: libérez de la place.'],
    ['La localisation a échoué.', 'La localisation a échoué.', ''],
    ['Fichier trace.v2.gpx illisible. Réessayez.', 'Fichier trace.v2.gpx illisible.', ' Réessayez.'],
    ['Reste 12:30 à attendre. Merci.', 'Reste 12:30 à attendre.', ' Merci.'],
  ])('« %s »', (message, tete, reste) => {
    expect(teteDeMessage(message, 'Échec.')).toEqual({ tete, reste })
  })

  it('prend le mot par défaut quand le début est trop long, sans rien perdre', () => {
    const long = `${'mot '.repeat(18)}fin.` // 76 caractères
    expect(teteDeMessage(long, 'Échec.')).toEqual({ tete: 'Échec.', reste: ` ${long}` })
    const juste = `${'mot '.repeat(17)}fin.` // 72, la borne comprise
    expect(teteDeMessage(juste, 'Échec.')).toEqual({ tete: juste, reste: '' })
  })
})
