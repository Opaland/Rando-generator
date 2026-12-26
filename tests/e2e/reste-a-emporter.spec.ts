import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { afficherTousLesReseaux, mockExternalNetwork } from './helpers.ts'

/**
 * « Emporter ce qu'il reste » (#801) : depuis un objectif, un GPX des
 * portions non parcourues, à charger dans une montre.
 *
 * Le calcul est tenu par `tests/unit/resteAEmporter.test.ts`. Ici, seulement
 * ce qu'un test unitaire ne voit pas : le bouton existe sur un objectif
 * entamé ou non, le fichier téléchargé est celui de cet itinéraire, et il
 * porte la licence de sa source — il sort de l'application comme l'autre.
 */
test('un objectif s’emporte en GPX : ce qu’il reste, attribué', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')

  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)

  await page
    .getByTestId('itinerary-list')
    .getByRole('button', { name: /GR 7/ })
    .click()
  await page.getByTestId('itinerary-card-objectif').click()
  await page.getByTestId('itinerary-card-close').click()

  const bouton = page.locator('[data-testid^="objectif-reste-gpx-"]')
  await expect(bouton).toBeVisible()

  const telechargement = page.waitForEvent('download')
  await bouton.click()
  const fichier = await telechargement
  expect(fichier.suggestedFilename()).toBe('sentiers-gr-7-reste.gpx')

  const gpx = await readFile(await fichier.path(), 'utf-8')
  expect(gpx).toContain('<gpx version="1.1"')
  // Rien n'est parcouru : il reste tout, et le nom le dit.
  expect(gpx).toMatch(/<name>GR 7[^<]* — reste/)
  expect((gpx.match(/<trk>/g) ?? []).length).toBeGreaterThan(0)
  expect((gpx.match(/<trkpt /g) ?? []).length).toBeGreaterThan(1)
  expect(gpx).toContain('<copyright author="les contributeurs OpenStreetMap">')
})
