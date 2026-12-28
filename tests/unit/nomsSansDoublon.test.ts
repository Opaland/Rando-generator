import { describe, expect, it } from 'vitest'
import { nommerLesEntrees } from '../../src/core/activitesStrava.ts'
import { gpxFilename } from '../../src/core/gpxExport.ts'

describe('noms des sorties (#948)', () => {
  it('ne fabrique pas d’homonyme avec un nom déjà numéroté', () => {
    const noms = new Map([
      ['a.gpx', 'Rando'],
      ['b.gpx', 'Rando (2)'],
      ['c.gpx', 'Rando'],
    ])
    expect(new Set(nommerLesEntrees(['a.gpx', 'b.gpx', 'c.gpx'], noms)).size).toBe(3)
  })

  it('ne donne pas à une activité le nom d’un fichier gardé', () => {
    const noms = new Map([['a.gpx', '5.gpx']])
    expect(nommerLesEntrees(['a.gpx', '5.gpx'], noms)).toEqual(['5 (2).gpx', '5.gpx'])
  })

  it('numérote le même fichier présent dans deux dossiers', () => {
    expect(nommerLesEntrees(['a/5.gpx', 'b/5.gpx'], new Map())).toEqual(['5.gpx', '5 (2).gpx'])
  })

  it('laisse son nom à une activité réellement numérotée', () => {
    const noms = new Map([
      ['a.gpx', 'Rando'],
      ['c.gpx', 'Rando'],
      ['b.gpx', 'Rando (2)'],
    ])
    expect(nommerLesEntrees(['a.gpx', 'c.gpx', 'b.gpx'], noms)).toEqual([
      'Rando',
      'Rando (3)',
      'Rando (2)',
    ])
  })

  it('ne coupe pas un nom japonais à ses marques', () => {
    expect(gpxFilename('ガイド')).toBe('sentiers-ガイド.gpx')
  })

  it('ne retire les accents que des lettres latines', () => {
    expect(gpxFilename('Йога à Crêt')).toBe('sentiers-йога-a-cret.gpx')
    expect(gpxFilename('한글')).toBe('sentiers-한글.gpx')
  })

  it('garde les lettres des autres alphabets dans le nom exporté', () => {
    expect(gpxFilename('Прогулка')).toBe('sentiers-прогулка.gpx')
  })
})
