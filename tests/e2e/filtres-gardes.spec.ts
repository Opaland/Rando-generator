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

/**
 * Relecture adverse de #761. Garder les filtres a rendu atteignable, au
 * téléphone, ce qui ne l'était qu'en disposition large : un palier de détour
 * posé sur les points d'eau d'une zone, gardé quand on en ouvre une autre.
 * Ses points d'intérêt n'y sont pas encore chargés, aucun itinéraire n'a de
 * distance à l'eau, et la liste se vidait — sans un contrôle qui montre le
 * filtre, sans le bouton « Réinitialiser ».
 */
test.describe('en disposition large', () => {
  // Le défaut y existait déjà (la liste reste montée) ; c'est là que le
  // choix d'une autre zone est à portée sans passer par la feuille.
  test.use({ viewport: { width: 1280, height: 900 }, hasTouch: false })

test('un palier de détour ne vide pas la liste d’une autre zone', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('onboarding-fermer').click()
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await afficherTousLesReseaux(page)

  await page.getByTestId('discovery-filters').locator('summary').click()
  await page.getByTestId('list-charger-pois').click()
  await expect(page.getByTestId('list-eau')).toBeVisible({ timeout: 15_000 })
  await page.getByTestId('list-eau').selectOption({ index: 1 })

  await page.getByTestId('zone-loire').click()
  await expect(page.getByTestId('zone-meta')).toContainText('itinéraire', {
    timeout: 15_000,
  })

  await expect(
    page.getByTestId('list-empty'),
    'la liste de la nouvelle zone vidée par le détour de l’ancienne',
  ).toHaveCount(0)
  await expect(page.getByTestId('itinerary-list')).toBeVisible()
})
})

test('« Réinitialiser » remet aussi le sol', async ({ page }) => {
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

  await page.getByTestId('list-sol').selectOption('roulant')
  await page.getByTestId('list-reset').click()

  await expect(page.getByTestId('list-sol')).toHaveValue('all')
  await expect(page.getByTestId('list-reset')).toHaveCount(0)
})
