import { test, expect } from '@playwright/test'
import { mockExternalNetwork, ouvrirOnglet, waitForMapReady } from './helpers.ts'

/**
 * Une boucle locale n'a pas de référence : son titre de fiche **est** son
 * nom, et rien d'autre ne l'écrit en entier. Au premier rang des titres
 * (#730), « Le Grand tour de Givors » se lisait « Le Grand tour de Gi… ».
 *
 * La règle est celle du sous-titre (`fiche-titre.spec.ts`, constat U10) :
 * deux lignes, et on ne coupe qu'au-delà. Vu rouge avec `white-space: nowrap`.
 */
for (const vue of [
  { nom: 'téléphone', width: 390, height: 844, tactile: true },
  { nom: 'PC', width: 1280, height: 800, tactile: false },
]) {
  test.describe(vue.nom, () => {
    test.use({ viewport: { width: vue.width, height: vue.height }, hasTouch: vue.tactile })

    test('le nom d’une boucle se lit en entier dans sa fiche', async ({ page }) => {
      await mockExternalNetwork(page)
      // Les vraies boucles, par-dessus le bouchon : c'est leur nom qui se coupait.
      await page.route('**/data/boucles-metropole-lyon.json', (route) =>
        route.fulfill({ path: 'public/data/boucles-metropole-lyon.json' }),
      )
      await page.goto('/')
      await waitForMapReady(page)
      await page.getByTestId('voir-un-exemple').click()
      await expect(page.getByTestId('demo-banner')).toBeVisible({ timeout: 10_000 })
      await ouvrirOnglet(page, 'progression')
      await page
        .getByTestId('itinerary-list')
        .getByRole('button', { name: /Le Grand tour de Givors/ })
        .click()
      await page.getByTestId('itinerary-card-detail-link').click()

      const nom = page.getByTestId('itinerary-detail').locator('h2').first()
      await expect(nom).toHaveText('Le Grand tour de Givors')
      await expect
        .poll(() =>
          nom.evaluate((e) => ({
            largeur: e.scrollWidth - e.clientWidth,
            hauteur: e.scrollHeight - e.clientHeight,
          })),
        )
        .toEqual({ largeur: 0, hauteur: 0 })
    })
  })
}
