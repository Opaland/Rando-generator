import { describe, expect, it } from 'vitest'
import { CLES_A_PROPOS } from '../../src/core/sommaireAPropos.ts'

const sources: Record<string, string> = import.meta.glob('../../src/components/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const lire = (nom: string) => sources[`../../src/components/${nom}.tsx`] ?? ''

/** Les sections, dans l'ordre où « À propos » les peint, sous-composants compris. */
function sectionsPeintes(): string[] {
  const CORPS = /<SectionDAPropos cle="([a-z]+)"|<(SortiesReseau|CeQuiSort|DonneesEtLicences)\b/g
  return [...lire('About').matchAll(CORPS)].flatMap(([, cle, composant]) =>
    cle !== undefined
      ? [cle]
      : [...lire(composant ?? '').matchAll(/<SectionDAPropos cle="([a-z]+)"/g)].map(
          ([, c = '']) => c,
        ),
  )
}

/** Un sommaire qui oublie une section, ou la range ailleurs, ment (#768). */
describe('le sommaire d’« À propos »', () => {
  it('nomme chaque section, dans l’ordre de la page', () => {
    expect(sectionsPeintes()).toEqual(CLES_A_PROPOS)
  })

  it('aucune section n’écrit son titre à la main', () => {
    for (const nom of ['About', 'SortiesReseau', 'CeQuiSort', 'DonneesEtLicences']) {
      expect(lire(nom), nom).not.toMatch(/<h3|<section/)
    }
  })
})
