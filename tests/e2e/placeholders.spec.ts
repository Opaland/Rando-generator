import { test, expect, type Page } from '@playwright/test'
import { fermerLeGuide, mockExternalNetwork } from './helpers.ts'

/*
  #755 (audit d'accessibilité du 02/12, A11) : en thème sombre, le texte
  d'exemple des champs tombait à 3,32:1, et à 2,43:1 pour « une boucle
  facile… » — gris du navigateur sur un fond de champ du navigateur
  (#3b3b3b), tous deux hors palette. C'est le seul indice d'usage de ces
  champs. Seuil : WCAG 1.4.3, 4,5:1.

  Mesuré sur ce qui est **calculé** pour le pseudo-élément et le fond
  effectif du champ, dans les deux thèmes.
*/
async function contrasteDuTexteDExemple(page: Page, testId: string): Promise<number> {
  return page.getByTestId(testId).evaluate((el) => {
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
    const lum = ([r = 0, g = 0, b = 0]: number[]) => {
      const f = (v: number) => {
        const s = v / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    // Le fond effectif : le premier fond opaque en remontant.
    let fond = 'rgb(255, 255, 255)'
    for (let n: Element | null = el; n; n = n.parentElement) {
      const c = getComputedStyle(n).backgroundColor
      const v = rgb(c)
      if (v.length === 3 || (v.length === 4 && v[3] === 1)) {
        fond = c
        break
      }
    }
    const texte = getComputedStyle(el, '::placeholder').color
    const [a, b] = [lum(rgb(texte)), lum(rgb(fond))].sort((x, y) => y - x) as [number, number]
    return (a + 0.05) / (b + 0.05)
  })
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`thème ${theme === 'dark' ? 'sombre' : 'clair'}`, () => {
    test.use({ colorScheme: theme, viewport: { width: 1280, height: 800 } })

    test('le texte d’exemple des champs tient 4,5:1', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
      for (const id of ['lieu-input', 'ref-input']) {
        const c = await contrasteDuTexteDExemple(page, id)
        expect(c, `${id} : texte d’exemple à ${c.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5)
      }
    })
  })
}
