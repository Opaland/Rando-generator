import { test, expect } from '@playwright/test'
import { fermerLeGuide, mockExternalNetwork } from './helpers.ts'

/** Issue #774 : la carte attendait Overpass pour aller sur la zone choisie. */
test('choisir une zone y mène la carte avant la réponse d’Overpass', async ({ page }) => {
  await mockExternalNetwork(page)
  // Overpass ne répond jamais.
  await page.route('**/api/interpreter', () => {})
  await page.goto('/')
  await fermerLeGuide(page)
  await page.getByTestId('zone-allier').click()

  // L'Allier est entre 2,2° et 4,1° est, et entre 45,9° et 46,9° nord.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const carte = (window as unknown as {
          __sentiersMap?: { getCenter: () => { lng: number; lat: number } }
        }).__sentiersMap
        const c = carte?.getCenter()
        return !!c && c.lng > 2.2 && c.lng < 4.1 && c.lat > 45.9 && c.lat < 46.9
      }),
    )
    .toBe(true)
})
