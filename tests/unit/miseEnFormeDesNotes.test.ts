import { describe, expect, it } from 'vitest'
import { mettreEnForme, notesDeVersion } from '../../scripts/release/notes.ts'
import changelog from '../../docs/CHANGELOG.md?raw'
import paquet from '../../package.json'

const SECTION = `### Moteur

#### Nouveautés — features

- Un réseau de plus (#1).

#### Nouveautés — enablers

_Rien pour l'instant._

#### Bugs corrigés

- Un total trop long, sur les
  sentiers en tronçons (#2).

#### Nouveautés — technical enablers

- Une garde (#3).

### Applicatif

#### Nouveautés — features

- Un écran (#4).

#### Nouveautés — enablers

- De quoi en faire un autre (#5).

#### Bugs corrigés

- Un bouton (#6).`

describe('notes de release mises en forme', () => {
  const notes = mettreEnForme(SECTION, ['Premier point.'])

  it("résume, puis l'application, puis le moteur, puis la technique repliée", () => {
    const reperes = [
      '## En bref',
      '- Premier point.',
      '## L’application',
      '### Nouveautés (2)',
      '### Corrections (1)',
      '- Un bouton (#6).',
      '## Le moteur (calcul et données)',
      '- Un réseau de plus (#1).',
      '<details>',
      '- Une garde (#3).',
      '</details>',
    ]
    const places = reperes.map((r) => notes.indexOf(r))
    expect(places).not.toContain(-1)
    expect(places).toEqual([...places].sort((a, b) => a - b))
  })

  it('recolle les lignes coupées, que GitHub montrerait coupées', () => {
    expect(notes).toContain('- Un total trop long, sur les sentiers en tronçons (#2).')
  })

  it('ne garde ni rubrique vide ni nom de rubrique du changelog', () => {
    expect(notes).not.toMatch(/Rien pour|enablers|features|Applicatif/)
  })

  it('refuse une rubrique inconnue au lieu de la perdre', () => {
    expect(() => mettreEnForme('### Moteur\n\n#### Divers\n\n- x', [])).toThrow(/Divers/)
  })

  it.each([
    ['une partie inconnue', '### Site\n\n#### Bugs corrigés\n\n- x'],
    ['une puce sans partie', '- x'],
    ['une puce sans rubrique', '### Moteur\n\n- x'],
    ['un paragraphe hors puce', '### Moteur\n\n#### Bugs corrigés\n\nAttention.\n\n- x'],
    ['une sous-puce', '### Moteur\n\n#### Bugs corrigés\n\n- x\n  - y'],
  ])('refuse %s au lieu de la perdre', (_, section) => {
    expect(() => mettreEnForme(section, [])).toThrow()
  })

  it('ne perd aucune ligne de la version publiée', () => {
    const section = notesDeVersion(changelog, paquet.version)
    const puces = (texte: string) => texte.split('\n').filter((l) => l.startsWith('- ')).length
    expect(puces(mettreEnForme(section, []))).toBe(puces(section))
  })
})
