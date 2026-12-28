import { describe, expect, it } from 'vitest'
import paquet from '../../package.json'
import { NOUVEAUTES, VERSION } from '../../src/core/version.ts'

describe('version affichée', () => {
  it('est celle du paquet', () => {
    expect(VERSION).toBe(paquet.version)
  })

  it('s’annonce en trois points', () => {
    expect(NOUVEAUTES).toHaveLength(3)
  })
})
