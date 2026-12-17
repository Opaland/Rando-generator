import { test, expect } from '@playwright/test'
import { afficherTousLesReseaux, mockExternalNetwork } from './helpers.ts'

/**
 * Issue #761 (audit du 02/12, I6) — en disposition compacte, une section hors
 * de l'onglet actif n'est pas montée (`App.tsx`). Les filtres de « Trouver une
 * sortie » vivaient dans des `useState` d'`ItineraryList` : aller voir la
 * carte puis revenir les remettait tous à zéro, sans un mot.
 *
 * Ce qui est gardé : un filtre posé survit à un aller-retour d'onglet.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('un filtre posé survit à un aller-retour d’onglet', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('onboarding-fermer').click()
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)

  await page.getByTestId('onglet-progression').click()
  await page.getByTestId('discovery-filters').locator('summary').click()
  await page.getByTestId('list-length').selectOption({ index: 2 })
  await page.getByTestId('list-sort').selectOption('name')
  const longueur = await page.getByTestId('list-length').inputValue()
  expect(longueur).not.toBe('0')

  await page.getByTestId('onglet-carte').click()
  // Démontée pour de bon, sans quoi l'aller-retour ne prouverait rien.
  await expect(page.getByTestId('list-sort')).toHaveCount(0)
  await page.getByTestId('onglet-progression').click()

  await expect(page.getByTestId('list-length')).toHaveValue(longueur)
  await expect(page.getByTestId('list-sort')).toHaveValue('name')
})
