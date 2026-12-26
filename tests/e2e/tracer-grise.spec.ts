import { test, expect } from '@playwright/test'
import { estAlEcran, fermerLeGuide, hasMap, mockExternalNetwork, ouvrirOnglet } from './helpers.ts'

/**
 * « Tracer sur la carte » grisé dit pourquoi, au doigt (#763).
 *
 * La raison vivait dans un `title`, qu'aucun doigt n'atteint : sans zone
 * chargée, la commande était grise et muette.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('la raison est peinte tant que le bouton est grisé, et s’en va avec la zone', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'sorties')

  const bouton = page.getByTestId('custom-draw')
  await expect(bouton).toBeDisabled()
  await page.getByTestId('tracer-pourquoi').scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'tracer-pourquoi')).toBe(true)
  await expect(bouton).toHaveAccessibleDescription(/qu’une zone affiche ses chemins/)

  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
  await ouvrirOnglet(page, 'sorties')
  await expect(bouton).toBeEnabled()
  await expect(page.getByTestId('tracer-pourquoi')).toHaveCount(0)
})
