import { describe, it, expect } from 'vitest'
import socle from '../../src/index.css?raw'
import source from '../../src/components/Avis.tsx?raw'

/**
 * L'avis (#728, #1098) : un filet et un fond posés au socle, un signe et un
 * premier mot en gras posés par `Avis.tsx`, un ton par usage.
 *
 * `npm run listes` refuse qu'un filet soit recopié dans une feuille, et le
 * compilateur exige un ton et un mot. Ce test garde le reste : le CSS et le
 * TypeScript nomment les mêmes tons, personne ne dessine un avis à la main,
 * et le signe se voit.
 */
const composants: Record<string, string> = import.meta.glob('../../src/**/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const feuilles: Record<string, string> = import.meta.glob('../../src/**/*.module.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const sansCommentaires = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const css = sansCommentaires(socle)

const DU_CSS = [...css.matchAll(/\.avis-[a-z]+\s*\{\s*--avis-bord/g)].map(
  ([regle]) => /avis-([a-z]+)/.exec(regle)?.[1] ?? '',
)
const DU_TYPE = [...(/type TonDAvis = (.*)/.exec(source)?.[1] ?? '').matchAll(/'([a-z]+)'/g)].map(
  ([, ton = '']) => ton,
)

/** Chaque balise d'avis posée dans un composant : le fichier et sa classe locale. */
function usages(): { fichier: string; locale: string | null; feuille: string | null }[] {
  return Object.entries(composants).flatMap(([chemin, tsx]) => {
    const feuille = /import styles from '\.\/(?:components\/)?([A-Za-z]+\.module\.css)'/.exec(tsx)?.[1]
    return [...tsx.matchAll(/<(?:Avis|AvisDuMessage|ReponseAmenee)\s([^<]*)/g)].map(([, attributs = '']) => ({
      fichier: chemin.split('/').at(-1) ?? chemin,
      locale: /className=\{styles\.([A-Za-z]+)\}/.exec(attributs)?.[1] ?? null,
      feuille: feuille ?? null,
    }))
  })
}

/** La valeur d'un jeton, dans un thème, renvois suivis. */
function jeton(nom: string, theme: 'clair' | 'sombre'): string {
  const debutSombre = css.indexOf('@media (prefers-color-scheme: dark)')
  const lire = (bloc: string) => new RegExp(`${nom}:\\s*([^;]+);`).exec(bloc)?.[1]?.trim()
  const valeur = (theme === 'sombre' ? lire(css.slice(debutSombre)) : undefined) ?? lire(css)
  if (valeur === undefined) throw new Error(`${nom} introuvable`)
  const renvoi = /^var\((--[a-z-]+)\)$/.exec(valeur)?.[1]
  return renvoi ? jeton(renvoi, theme) : valeur
}

function luminance(hex: string): number {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex
  const [r = 0, v = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * v + 0.0722 * b
}

function contraste(a: string, b: string): number {
  const [clair = 0, fonce = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (clair + 0.05) / (fonce + 0.05)
}

describe('l’avis du système visuel', () => {
  it('le socle et le composant nomment les mêmes six tons', () => {
    expect(DU_CSS).toHaveLength(6)
    expect([...DU_TYPE].sort()).toEqual([...DU_CSS].sort())
  })

  it('repère bien les avis des composants', () => {
    // Sans cela, les tests suivants passeraient en ne regardant rien.
    expect(usages().length).toBeGreaterThan(25)
    expect(usages().filter((u) => u.locale !== null).length).toBeGreaterThan(10)
  })

  it('personne ne dessine un avis à la main', () => {
    const fautes = Object.entries(composants)
      .filter(([chemin, tsx]) => !chemin.endsWith('/Avis.tsx') && /['"`]avis avis-/.test(tsx))
      .map(([chemin]) => chemin)
    expect(fautes).toEqual([])
  })

  it('aucune classe locale ne repeint le filet ni le fond d’un avis', () => {
    const fautes: string[] = []
    for (const { fichier, locale, feuille } of usages()) {
      if (!locale || !feuille) continue
      const locales = Object.entries(feuilles).find(([chemin]) => chemin.endsWith(`/${feuille}`))?.[1]
      // Une feuille ou une règle introuvable ferait passer ce test en ne lisant rien.
      expect(locales, `${fichier} importe ${feuille}`).toBeDefined()
      const regles = [
        ...sansCommentaires(locales ?? '').matchAll(new RegExp(`\\.${locale}\\b[^{}]*\\{([^}]*)\\}`, 'g')),
      ]
      expect(regles.length, `.${locale} dans ${feuille}`).toBeGreaterThan(0)
      for (const [, corps = ''] of regles) {
        if (/(^|[\s;])(border|border-left|border-left-color|background|background-color)\s*:/.test(corps)) {
          fautes.push(`${fichier} → .${locale} repeint un avis (${feuille})`)
        }
      }
    }
    expect(fautes).toEqual([])
  })

  // WCAG 1.4.11 : 3:1 pour un signe qui porte un sens. Le jaune du PR en
  // donnait 2,1 sur le fond d'attention.
  it.each(['clair', 'sombre'] as const)('chaque signe se voit sur son fond, en thème %s', (theme) => {
    for (const ton of DU_CSS) {
      const regle = new RegExp(`\\.avis-${ton}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? ''
      const [, bord = ''] = /--avis-bord: var\((--[a-z-]+)\)/.exec(regle) ?? []
      const [, fond = ''] = /--avis-fond: var\((--[a-z-]+)\)/.exec(regle) ?? []
      expect(contraste(jeton(bord, theme), jeton(fond, theme)), ton).toBeGreaterThanOrEqual(3)
    }
  })
})
