import { describe, it, expect } from 'vitest'
import socle from '../../src/index.css?raw'

/**
 * L'avis (#728) : un filet et un fond posés au socle, un ton par usage.
 *
 * `npm run listes` refuse qu'un filet soit recopié dans une feuille. Ce
 * test garde l'autre bout : **un composant qui dit `avis` nomme un ton qui
 * existe.** Sans ton, `--avis-bord` et `--avis-fond` ne valent rien : le
 * filet tombe sur la couleur du texte et le fond disparaît, sans qu'aucune
 * erreur ne le dise.
 *
 * Et une classe locale combinée à `avis` ne repeint ni le filet ni le fond —
 * c'est l'ordre de chargement des feuilles qui trancherait (voir
 * `boutons.test.ts`, même raison).
 */
const composants: Record<string, string> = import.meta.glob('../../src/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const feuilles: Record<string, string> = import.meta.glob('../../src/components/*.module.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const sansCommentaires = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')

const TONS = [...sansCommentaires(socle).matchAll(/\.avis-([a-z]+)\s*\{/g)].map(
  ([, ton = '']) => ton,
)

/** Chaque `className` qui dit `avis` : le fichier, les tons, la classe locale. */
interface Usage {
  fichier: string
  tons: string[]
  locale: string | null
  /** La feuille que le composant importe sous le nom `styles`. */
  feuille: string | null
}

function usages(): Usage[] {
  const trouves: Usage[] = []
  for (const [chemin, source] of Object.entries(composants)) {
    const feuille = /import styles from '\.\/([A-Za-z]+\.module\.css)'/.exec(source)?.[1] ?? null
    for (const [, classes = ''] of source.matchAll(/className=\{`([^`]*\bavis\b[^`]*)`\}/g)) {
      trouves.push({
        fichier: chemin.split('/').at(-1) ?? chemin,
        tons: [...classes.matchAll(/\bavis-([a-z]+)\b/g)].map(([, ton = '']) => ton),
        locale: /\$\{styles\.([A-Za-z]+)\}/.exec(classes)?.[1] ?? null,
        feuille,
      })
    }
  }
  return trouves
}

describe('l’avis du système visuel', () => {
  it('le socle pose cinq tons', () => {
    expect(TONS.sort()).toEqual(['attention', 'discret', 'echec', 'erreur', 'neutre'])
  })

  it('repère bien les avis des composants', () => {
    // Sans cela, les tests suivants passeraient en ne regardant rien.
    expect(usages().length).toBeGreaterThan(15)
  })

  it('chaque avis nomme un ton, un seul, et il existe', () => {
    const fautes = usages()
      .filter((u) => u.tons.length !== 1 || !TONS.includes(u.tons[0] ?? ''))
      .map((u) => `${u.fichier} → tons lus : ${JSON.stringify(u.tons)}`)
    expect(fautes).toEqual([])
  })

  it('aucune classe locale ne repeint le filet ni le fond d’un avis', () => {
    const fautes: string[] = []
    for (const { fichier, locale, feuille } of usages()) {
      if (!locale || !feuille) continue
      const css = Object.entries(feuilles).find(([chemin]) => chemin.endsWith(`/${feuille}`))?.[1]
      // Une feuille introuvable ferait passer ce test en ne lisant rien.
      expect(css, `${fichier} importe ${feuille}`).toBeDefined()
      const motif = new RegExp(`\\.${locale}\\b[^{}]*\\{([^}]*)\\}`, 'g')
      for (const [, corps = ''] of sansCommentaires(css ?? '').matchAll(motif)) {
        if (
          /(^|[\s;])(border|border-left|border-left-color|background|background-color)\s*:/.test(corps)
        ) {
          fautes.push(`${fichier} → .${locale} repeint un avis (${feuille})`)
        }
      }
    }
    expect(fautes).toEqual([])
  })
})
