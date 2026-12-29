import { test, expect } from '@playwright/test'
import { estAlEcran, mockExternalNetwork } from './helpers.ts'

/**
 * #914 — qui arrive par un lien ne trouvait aucune phrase disant ce qu'il
 * obtient, et un seul bouton : l'exemple. Venir avec ses sorties demandait de
 * fermer le guide, puis de deviner l'onglet.
 */
test('au bureau, « Mes sorties » repliée : le focus va à son titre', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByRole('heading', { name: 'Mes sorties' }).click()
  await page.getByTestId('guide-ajouter-sorties').click()
  await expect(page.locator('summary', { hasText: 'Mes sorties' })).toBeFocused()
})

for (const viewport of [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
]) {
  test.describe(`${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true })

    test('l’accueil dit ce qu’on obtient, et offre deux chemins', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')

      for (const id of ['guide-promesse', 'voir-un-exemple', 'guide-ajouter-sorties']) {
        await expect.poll(() => estAlEcran(page, id), { message: id }).toBe(true)
      }
      await page.getByTestId('guide-ajouter-sorties').tap()
      await expect(page.getByTestId('onboarding')).toHaveCount(0)
      await expect(page.getByTestId('onglet-sorties')).toHaveAttribute('aria-current', 'page')
      // Et l'import est là, sans défiler ni chercher.
      await expect.poll(() => estAlEcran(page, 'gpx-browse')).toBe(true)
      // Le bouton est parti avec le guide : le focus va au suivant.
      await expect(page.getByTestId('gpx-browse')).toBeFocused()
    })
  })
}
