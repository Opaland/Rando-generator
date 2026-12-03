import { test, expect } from '@playwright/test'
import { fermerLeGuide, mockExternalNetwork } from './helpers.ts'

/*
  #748 (audit d'accessibilité du 02/12, A1) : le liseré de focus est rouge
  balisage (#c8102e), et sur le papier du thème sombre (#161c18) il tient
  2,94:1 — sous les 3:1 de WCAG 1.4.11 pour un indicateur non textuel.
  `src/index.css` le disait déjà pour le texte, et prévoyait
  `--rouge-balisage-lisible` ; le liseré ne l'employait pas.

  Mesuré sur ce qui est **calculé** : la couleur du contour d'un bouton
  atteint au clavier, contre le fond effectif de la page.
*/
for (const theme of ['light', 'dark'] as const) {
  test.describe(`thème ${theme === 'dark' ? 'sombre' : 'clair'}`, () => {
    test.use({ colorScheme: theme, viewport: { width: 1280, height: 800 } })

    test('le liseré de focus tient 3:1 contre le fond', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
      const bouton = page.getByTestId('about-open')
      await bouton.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await expect(bouton).toBeFocused()
      const contraste = await bouton.evaluate((el) => {
        const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number)
        const lum = ([r = 0, g = 0, b = 0]: number[]) => {
          const f = (v: number) => {
            const s = v / 255
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
          }
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
        }
        const st = getComputedStyle(el)
        if (st.outlineStyle === 'none') return 0
        const fond = getComputedStyle(document.body).backgroundColor
        const [a, b] = [lum(rgb(st.outlineColor)), lum(rgb(fond))].sort((x, y) => y - x) as [number, number]
        return (a + 0.05) / (b + 0.05)
      })
      expect(contraste, `liseré à ${contraste.toFixed(2)}:1`).toBeGreaterThanOrEqual(3)
    })
  })
}
