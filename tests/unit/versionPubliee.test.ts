import { describe, expect, it } from 'vitest'
import { versionPubliee } from '../../src/core/versionPubliee.ts'

describe('versionPubliee', () => {
  it('lit la version et ses nouveautés', () => {
    expect(versionPubliee({ version: '1.1.0', nouveautes: ['a', 'b'] })).toEqual({
      version: '1.1.0',
      nouveautes: ['a', 'b'],
    })
  })

  it('refuse ce qui n’a pas cette forme, plutôt que d’afficher n’importe quoi', () => {
    expect(versionPubliee(null)).toBeNull()
    expect(versionPubliee('1.1.0')).toBeNull()
    expect(versionPubliee({ version: 2, nouveautes: [] })).toBeNull()
    expect(versionPubliee({ version: '1.1.0', nouveautes: [1] })).toBeNull()
    expect(versionPubliee({ version: '1.1.0', nouveautes: [] })).toBeNull()
  })
})
