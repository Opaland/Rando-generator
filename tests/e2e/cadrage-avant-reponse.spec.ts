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

/** La zone demandée n'arrive pas : la carte revient à celle qui est affichée. */
for (const issue of ['annulation', 'échec'] as const) {
  test(`après ${issue}, la carte revient à la zone affichée (#774)`, async ({ page }) => {
    await mockExternalNetwork(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
      timeout: 15_000,
    })
    // Le Pilat est entre 4,3° et 4,9° est ; l'Allier à l'ouest de 4,1°.
    const longitude = () =>
      page.evaluate(
        () =>
          (window as unknown as { __sentiersMap: { getCenter: () => { lng: number } } })
            .__sentiersMap.getCenter().lng,
      )
    // Chaque requête n'est répondue qu'une fois : répondre deux fois lève
    // « Route is already handled » quand l'attente reboucle.
    const enAttente: (() => void)[] = []
    await page.route('**/api/interpreter', (route) => {
      enAttente.push(() => void route.fulfill({ status: 400, body: 'non' }))
    })
    const echouer = () => enAttente.shift()?.()
    await page.getByTestId('zone-allier').click()
    await expect.poll(longitude).toBeLessThan(4.1)

    if (issue === 'annulation') await page.getByTestId('zone-cancel').click()
    else {
      await expect
        .poll(async () => {
          echouer()
          return page.getByTestId('zone-error').count()
        })
        .toBe(1)
    }
    await expect.poll(longitude).toBeGreaterThan(4.3)
  })
}
