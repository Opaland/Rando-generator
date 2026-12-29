import { test, expect, type Page } from '@playwright/test'
import {
  fermerLeGuide,
  mockExternalNetwork,
  mockTilesOk,
  ONGLETS,
  type CleOnglet,
} from './helpers.ts'

/**
 * Une fenêtre basse : le navigateur zoomé à 300 ou 400 % (#1109).
 *
 * Les règles d'écran varient la largeur, jamais une hauteur pareille. À
 * 320 × 256, un onglet touché ne montrait que 11 px de son contenu.
 */

/** Les pixels de contenu réellement peints dans la feuille, sur sa hauteur. */
async function hauteurDeContenuPeinte(page: Page): Promise<number> {
  return page.getByTestId('sidebar').evaluate((feuille) => {
    const poignee = feuille.querySelector('[data-testid="sheet-handle"]')
    const cadre = feuille.getBoundingClientRect()
    const x = cadre.left + cadre.width / 2
    let peints = 0
    for (let y = 0; y < innerHeight; y += 1) {
      const dessus = document.elementFromPoint(x, y)
      if (dessus && feuille.contains(dessus) && !poignee?.contains(dessus)) peints += 1
    }
    return peints
  })
}

async function toucher(page: Page, onglet: CleOnglet): Promise<void> {
  await page.getByTestId(`onglet-${onglet}`).click()
  await expect(page.getByTestId(`onglet-${onglet}`)).toHaveAttribute('aria-current', 'page')
}

/*
  100 px : quatre lignes de texte, au jugement (§2). Ce que la fenêtre de
  320 × 256 peut rendre au plus est 145 px — moins 24 de carte sur « Carte ».
*/
const PLANCHER = 100

for (const [width, height] of [
  [320, 256],
  [455, 256],
  [683, 384],
  [512, 410],
] as const) {
  test.describe(`fenêtre de ${String(width)} × ${String(height)}`, () => {
    test.use({ viewport: { width, height } })

    test('toucher un onglet montre son contenu, et l’en-tête se retrouve', async ({ page }) => {
      await mockExternalNetwork(page)
      await mockTilesOk(page)
      await page.goto('/')
      await fermerLeGuide(page)

      for (const onglet of [...ONGLETS].reverse()) {
        await toucher(page, onglet)
        await expect
          .poll(() => hauteurDeContenuPeinte(page), { message: onglet })
          .toBeGreaterThanOrEqual(PLANCHER)
      }

      // L'en-tête défile, il ne disparaît pas : au clavier, il revient.
      const aPropos = page.getByTestId('about-open')
      await aPropos.focus()
      await expect
        .poll(() =>
          aPropos.evaluate((el) => {
            const r = el.getBoundingClientRect()
            return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          }),
        )
        .toBe(true)

      // Un geste sur la poignée rend la carte, et la page ne défile plus.
      await page.getByTestId('sheet-handle').click()
      await expect(page.getByTestId('sidebar')).toHaveAttribute('data-position', 'repliee')
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight))
        .toBeLessThanOrEqual(1)
    })
  })
}

test('dézoomer rend la mi-hauteur, même après avoir touché un onglet', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 })
  await mockExternalNetwork(page)
  await mockTilesOk(page)
  await page.goto('/')
  await fermerLeGuide(page)
  const feuille = page.getByTestId('sidebar')
  await toucher(page, 'sorties')
  await expect(feuille).toHaveAttribute('data-position', 'pleine')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(feuille).toHaveAttribute('data-position', 'moitie')
})
