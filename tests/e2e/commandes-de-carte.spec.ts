import { expect, test } from '@playwright/test'
import { clickOnMap, fermerLeGuide, mockExternalNetwork } from './helpers.ts'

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
          // Le fond réellement peint sous l'anneau : le bouton, sinon ce
          // qui le porte. Il doit être opaque, sans quoi on mesurerait une
          // couleur que la carte peut changer.
          let porteur: Element | null = el
          let fond = 'rgba(0, 0, 0, 0)'
          while (porteur && /, 0\)$|^transparent$/.test(fond)) {
            fond = getComputedStyle(porteur).backgroundColor
            porteur = porteur.parentElement
          }
          const sous = lum(fond)
          const anneau = lum(st.outlineColor)
          return {
            fond,
            style: st.outlineStyle,
            largeur: Number.parseFloat(st.outlineWidth),
            retrait: Number.parseFloat(st.outlineOffset),
            contraste: (Math.max(sous, anneau) + 0.05) / (Math.min(sous, anneau) + 0.05),
            ombre: st.boxShadow,
          }
        })
        expect(mesure.style, selecteur).toBe('solid')
        expect(mesure.largeur, selecteur).toBeGreaterThanOrEqual(2)
        // Posé à l'intérieur : le groupe de commandes écrête ce qui dépasse.
        expect(mesure.retrait, selecteur).toBeLessThanOrEqual(-mesure.largeur)
        expect(mesure.fond, selecteur).toMatch(/^rgb\(/)
        expect(mesure.contraste, selecteur).toBeGreaterThanOrEqual(3)
        expect(mesure.ombre, selecteur).not.toContain('0, 150, 255')
      }
    })

    test('un clic sur le « (i) » ne laisse pas le halo bleu', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
      await page.evaluate(() => {
        document.querySelector('.maplibregl-ctrl-attrib')?.classList.add('maplibregl-compact')
      })
      const bouton = page.locator('.maplibregl-ctrl-attrib-button')
      await bouton.click()
      await expect(bouton).toBeFocused()
      await expect(bouton).toHaveCSS('box-shadow', 'none')
    })

    test('la croix d’une bulle porte le même liseré et se nomme en français', async ({
      page,
    }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toContainText('itinéraire', { timeout: 15_000 })
      const croix = page.locator('.maplibregl-popup-close-button')
      // Les points d'intérêt arrivent après les tracés : on reclique jusqu'à
      // ce que la bulle s'ouvre (CLAUDE.md §6ter).
      await expect(async () => {
        await clickOnMap(page, 4.51, 45.4)
        await expect(croix).toBeVisible({ timeout: 1_000 })
      }).toPass()
      // La bulle est blanche : son texte doit s'y lire dans les deux thèmes
      // (#895, mesuré à 1,2:1 en sombre ; WCAG 1.4.3).
      const contraste = await page.locator('.maplibregl-popup-content').evaluate((el) => {
        const lum = (c: string) => {
          const [r = 0, g = 0, b = 0] = (c.match(/[\d.]+/g) ?? []).map(Number)
          const f = (v: number) => {
            const s = v / 255
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
          }
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
        }
        const textes = [el, ...el.querySelectorAll('*:not(button, button *)')]
        return Math.min(
          ...textes.map((t) => {
            const clair = lum(getComputedStyle(el).backgroundColor)
            const sombre = lum(getComputedStyle(t).color)
            return (Math.max(clair, sombre) + 0.05) / (Math.min(clair, sombre) + 0.05)
          }),
        )
      })
      expect(contraste).toBeGreaterThanOrEqual(4.5)
      await page.keyboard.press('Tab')
      await croix.focus()
      await expect(croix).toHaveAttribute('aria-label', 'Fermer la bulle')
      // La bulle de MapLibre est blanche dans les deux thèmes.
      await expect(croix).toHaveCSS('outline-style', 'solid')
      await expect(croix).toHaveCSS('outline-color', 'rgb(200, 16, 46)')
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
