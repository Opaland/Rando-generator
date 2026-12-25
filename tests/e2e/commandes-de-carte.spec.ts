import { expect, test } from '@playwright/test'
import { fermerLeGuide, mockExternalNetwork } from './helpers.ts'

/**
 * #749 (audit du 02/12, A2 et A9) : MapLibre posait sur ses boutons un halo
 * bleu à la place du liseré de l'application (2,34 à 2,94:1), et nommait ses
 * commandes en anglais sur une page `lang=fr`.
 */
const BOUTONS = [
  '.maplibregl-ctrl-zoom-in',
  '.maplibregl-ctrl-zoom-out',
  '.maplibregl-ctrl-compass',
  '.maplibregl-ctrl-attrib-button',
]

for (const theme of ['light', 'dark'] as const) {
  test.describe(`thème ${theme === 'dark' ? 'sombre' : 'clair'}`, () => {
    test.use({ colorScheme: theme, viewport: { width: 1280, height: 800 } })

    test('les commandes de carte portent le liseré de focus, à 3:1 au moins', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
      // Une frappe d'abord : sans elle, `focus()` ne rend pas `:focus-visible`.
      await page.keyboard.press('Tab')
      // Le bouton « (i) » ne se montre qu'en crédit replié.
      await page.evaluate(() => {
        document.querySelector('.maplibregl-ctrl-attrib')?.classList.add('maplibregl-compact')
      })
      for (const selecteur of BOUTONS) {
        const bouton = page.locator(selecteur)
        await bouton.focus()
        await expect(bouton).toBeFocused()
        const mesure = await bouton.evaluate((el) => {
          const lum = (c: string) => {
            const [r = 0, g = 0, b = 0] = (c.match(/[\d.]+/g) ?? []).map(Number)
            const f = (v: number) => {
              const s = v / 255
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
            }
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
          }
          const st = getComputedStyle(el)
          return {
            style: st.outlineStyle,
            largeur: Number.parseFloat(st.outlineWidth),
            retrait: Number.parseFloat(st.outlineOffset),
            // Les commandes de MapLibre sont blanches dans les deux thèmes.
            contraste: 1.05 / (lum(st.outlineColor) + 0.05),
            ombre: st.boxShadow,
          }
        })
        expect(mesure.style, selecteur).toBe('solid')
        expect(mesure.largeur, selecteur).toBeGreaterThanOrEqual(2)
        // Posé à l'intérieur : le groupe de commandes écrête ce qui dépasse.
        expect(mesure.retrait, selecteur).toBeLessThanOrEqual(-mesure.largeur)
        expect(mesure.contraste, selecteur).toBeGreaterThanOrEqual(3)
        expect(mesure.ombre, selecteur).not.toContain('0, 150, 255')
      }
    })
  })
}

test('la carte et ses commandes sont nommées en français', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await expect(page.locator('.maplibregl-ctrl-zoom-in')).toHaveAttribute('aria-label', 'Zoomer')
  const noms = await page.evaluate(() =>
    [...document.querySelectorAll('.maplibregl-map [aria-label], .maplibregl-map [title]')].flatMap(
      (el) => [el.getAttribute('aria-label'), el.getAttribute('title')].filter((n): n is string => !!n),
    ),
  )
  expect(noms).toContain('Carte')
  expect(noms.filter((n) => /\b(zoom in|zoom out|toggle|attribution|drag|click|map|close|marker)\b/i.test(n))).toEqual(
    [],
  )
})
