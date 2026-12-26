import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * La balise du logo est un rectangle blanc sur rouge. Jusqu'au 26/12, sa
 * bande blanche était peinte en `--blanc-carte` — le blanc des **surfaces**,
 * qui s'assombrit avec le thème. En sombre elle valait rgb(31, 39, 35) sur
 * un en-tête rgb(30, 43, 35) : le logo perdait sa moitié (mesuré à l'écran,
 * audit design du 26/12).
 *
 * C'est le défaut de rôle déjà rencontré pour `--encre-balisage` : une
 * balise ne change pas de couleur la nuit. `--blanc-balisage` existe pour
 * ça, et aucun bloc de thème ne doit le redéfinir.
 */
const css = readFileSync('src/index.css', 'utf8')

describe('la balise du logo', () => {
  it('peint sa bande blanche au blanc du balisage, pas à celui des surfaces', () => {
    const corps = /\.balise > span:first-child\s*\{([^}]*)\}/.exec(css)?.[1]
    expect(corps).toBeDefined()
    expect(corps).toMatch(/background:\s*var\(--blanc-balisage\)/)
  })

  it('garde un blanc de balisage que nul thème ne redéfinit', () => {
    const definitions = css.match(/^\s*--blanc-balisage:/gm) ?? []
    expect(definitions).toHaveLength(1)
  })
})
