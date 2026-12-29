import { describe, expect, it } from 'vitest'
import { colonneDuDbf } from '../../src/core/dbf.ts'

/** Un dBase III de deux champs, encodé en Latin-1 comme les shapefiles reçus. */
function dbf(valeurs: [string, string][]): ArrayBuffer {
  const champs: [string, number][] = [['NUM', 3], ['OBS', 20]]
  const entete = 32 + 32 * champs.length + 1
  const taille = 1 + champs.reduce((s, [, l]) => s + l, 0)
  const octets = new Uint8Array(entete + taille * valeurs.length).fill(32)
  const v = new DataView(octets.buffer)
  octets.fill(0, 0, entete)
  v.setUint8(0, 3)
  v.setUint32(4, valeurs.length, true)
  v.setUint16(8, entete, true)
  v.setUint16(10, taille, true)
  const ecrire = (o: number, s: string) => {
    octets.set(Uint8Array.from({ length: s.length }, (_, i) => s.charCodeAt(i)), o)
  }
  champs.forEach(([nom, l], i) => {
    ecrire(32 + 32 * i, nom)
    v.setUint8(32 + 32 * i + 16, l)
  })
  octets[entete - 1] = 13
  valeurs.forEach(([num, obs], i) => {
    ecrire(entete + taille * i + 1, num.padEnd(3))
    ecrire(entete + taille * i + 4, obs.padEnd(20))
  })
  return octets.buffer
}

describe('colonneDuDbf', () => {
  const octets = dbf([['1', ''], ['2', 'Chemin supprimé']])

  it('rend les valeurs d’un champ, dans l’ordre des enregistrements', () => {
    expect(colonneDuDbf(octets, 'OBS')).toEqual(['', 'Chemin supprimé'])
  })

  it('refuse un champ absent au lieu de tout laisser passer', () => {
    expect(() => colonneDuDbf(octets, 'AUTRE')).toThrow(/AUTRE/)
  })

  it('refuse un fichier tronqué', () => {
    expect(() => colonneDuDbf(octets.slice(0, 100), 'OBS')).toThrow()
  })
})
