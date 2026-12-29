import { test, expect, type Page } from '@playwright/test'
import {
  estAlEcran,
  fermerLeGuide,
  hasMap,
  mockExternalNetwork,
  ouvrirOnglet,
  pilatTroisGr,
} from './helpers.ts'

/**
 * #759 — au téléphone, la carte ne disait pas que des GR étaient masqués :
 * la seule annonce vivait dans l'onglet « Progression ».
 *
 * Tout se passe ici sur l'onglet « Carte », sans jamais ouvrir la liste.
 */
async function ouvrirLePilat(page: Page, itineraires: number, fixture?: unknown) {
  const overpass = await mockExternalNetwork(page)
  if (fixture !== undefined) overpass.setFixture(fixture)
  await page.goto('/')
  await fermerLeGuide(page)
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText(
    `${String(itineraires)} itinéraires`,
    { timeout: 15_000 },
  )
  await ouvrirOnglet(page, 'carte')
}

for (const width of [390, 320]) {
  test.describe(`au téléphone, ${String(width)} px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true })

    test('la carte dit ce qui est masqué, et un toucher le rend', async ({ page }) => {
      await ouvrirLePilat(page, 5, pilatTroisGr())
      const ligne = page.getByRole('button', { name: '3 GR masqués — afficher' })
      const legende = page.getByTestId('map-legend')

      await expect.poll(() => estAlEcran(page, 'carte-masques')).toBe(true)
      await expect(legende.locator('[data-reseau="GR"]')).toHaveCount(0)
      // WCAG 2.5.5 : 44 px au doigt.
      const boite = await ligne.boundingBox()
      expect(boite?.height).toBeGreaterThanOrEqual(44)

      await ligne.tap()

      await expect(page.getByTestId('carte-masques')).toHaveCount(0)
      await expect(legende.locator('[data-reseau="GR"]')).toBeVisible()
      // Le focus n'est pas perdu avec la ligne.
      await expect(page.locator('.maplibregl-canvas')).toBeFocused()
    })

    test('rien n’est masqué : pas de ligne', async ({ page }) => {
      // L'unique GR du Pilat est montré d'emblée (#594).
      await ouvrirLePilat(page, 3)
      // La légende est peinte, réseaux compris : l'absence veut dire quelque chose.
      await expect(
        page.getByTestId('map-legend').locator('[data-reseau="GR"]'),
      ).toBeVisible()
      await expect(page.getByTestId('carte-masques')).toHaveCount(0)
    })
  })
}
