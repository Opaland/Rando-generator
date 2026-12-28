import { describe, expect, it } from 'vitest'
import { notesDeVersion } from '../../scripts/release/notes.ts'
import changelog from '../../docs/CHANGELOG.md?raw'
import paquet from '../../package.json'

const EXEMPLE = '# C\n\n## 1.0.10\n\ndix\n\n## 1.0.1 — 28/12\n\n### Moteur\n\nun\n\n## 1.0.0\n\nzéro\n'

describe('notes de version', () => {
  it('rend la seule section demandée', () => {
    expect(notesDeVersion(EXEMPLE, '1.0.1')).toBe('### Moteur\n\nun')
    expect(notesDeVersion(EXEMPLE, '1.0.0')).toBe('zéro')
  })

  it('refuse une version sans section', () => {
    expect(() => notesDeVersion(EXEMPLE, '2.0.0')).toThrow(/2\.0\.0/)
  })

  // Sans elle, la release échouerait après la fusion, trop tard.
  it('le changelog a la section de la version du paquet', () => {
    expect(notesDeVersion(changelog, paquet.version)).not.toBe('')
  })
})
