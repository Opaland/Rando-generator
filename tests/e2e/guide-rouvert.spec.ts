import { test, expect } from '@playwright/test'
import { estAlEcran, fermerLeGuide, mockExternalNetwork, ouvrirOnglet } from './helpers.ts'

/**
 * #767 — le guide disparaissait pour toujours à la première donnée, et
 * « À propos » et `pourquoi.html` ne se liaient pas.
 */
for (const largeur of [390, 1280]) {
  test.describe(`à ${largeur} px`, () => {
    test.use({ viewport: { width: largeur, height: 844 }, hasTouch: largeur < 800 })

    test('« À propos » rouvre le guide après une première donnée, sans proposer l’exemple', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
      await ouvrirOnglet(page, 'carte')
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
      // Le constat : plus aucun chemin vers le guide.
      await expect(page.getByTestId('onboarding-rouvrir')).toHaveCount(0)
      // Depuis un onglet dont la feuille couvre la carte.
      await ouvrirOnglet(page, 'progression')

      await page.getByTestId('about-open').click()
      await page.getByTestId('about-guide').click()
      await expect(page.getByTestId('about-dialog')).toBeHidden()
      await expect.poll(() => estAlEcran(page, 'guide-etape-1')).toBe(true)
      await expect.poll(() => estAlEcran(page, 'onboarding-fermer')).toBe(true)
      await expect(page.getByTestId('onboarding-fermer')).toBeFocused()
      await expect(page.getByTestId('guide-corps')).toContainText('Sorties › Mes sorties')
      // L'exemple prendrait la place de la zone chargée.
      await expect(page.getByTestId('voir-un-exemple')).toHaveCount(0)

      await page.getByTestId('onboarding-fermer').click()
      await expect(page.getByTestId('onboarding')).toHaveCount(0)
      await expect(page.getByTestId('about-open')).toBeFocused()
    })

    test('choisir une zone referme le guide rouvert', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)
      await page.getByTestId('about-open').click()
      await page.getByTestId('about-guide').click()
      await expect(page.getByTestId('onboarding')).toHaveCount(1)
      await ouvrirOnglet(page, 'carte')
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
      await expect(page.getByTestId('onboarding')).toHaveCount(0)
    })
  })
}

test('« À propos » et la page « Pourquoi » se lient dans les deux sens', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await page.getByTestId('about-open').click()
  await page.getByTestId('about-pourquoi').click()
  await expect(page).toHaveURL(/pourquoi\.html$/)
  await page.getByRole('link', { name: /^À propos/ }).click()
  await expect(page.getByTestId('about-dialog')).toBeVisible()
  // Fermé, il ne revient pas au rechargement.
  await page.getByTestId('about-dialog').getByRole('button', { name: 'Fermer' }).click()
  await expect(page).not.toHaveURL(/#/)
  await page.reload()
  await expect(page.getByTestId('map')).toBeVisible()
  await expect(page.getByTestId('about-dialog')).toBeHidden()
})
