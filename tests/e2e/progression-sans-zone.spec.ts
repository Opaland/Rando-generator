import { test, expect } from '@playwright/test'
import {
  activerLeModeSimple,
  afficherTousLesReseaux,
  estAlEcran,
  mockExternalNetwork,
} from './helpers.ts'

/**
 * Issue #764 (audit du 02/12, I4) — sans zone, le tableau de bord, les
 * objectifs, la prochaine sortie et la liste rendent `null` : l'onglet
 * « Progression » ne montrait qu'« Affichage » et « Installer ». Rien ne
 * disait pourquoi, ni où aller.
 *
 * Ce qui est gardé : sans zone, l'onglet dit pourquoi il est vide — un texte
 * **peint** (§1bis) — et mène au choix d'une zone.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('sans zone, l’onglet Progression mène au choix d’une zone', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('onboarding-fermer').click()
  await page.getByTestId('onglet-progression').click()

  await expect
    .poll(() => estAlEcran(page, 'progression-sans-zone'), {
      message: 'l’onglet Progression sans zone ne dit rien de peint',
    })
    .toBe(true)

  await page.getByTestId('progression-choisir-zone').click()
  await expect(page.getByTestId('onglet-carte')).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect.poll(() => estAlEcran(page, 'zone-pilat')).toBe(true)
})

/**
 * Relecture adverse du 17/12 : une zone **choisie** qui n'a rien rendu
 * (Overpass vide, ou en erreur) n'est pas « aucune zone ». Lui dire
 * « choisissez-en une » était faux ; l'onglet Carte dit pourquoi elle est
 * vide.
 */
test('une zone choisie mais vide n’est pas « aucune zone »', async ({ page }) => {
  const overpass = await mockExternalNetwork(page)
  overpass.setFixture({ version: 0.6, elements: [] })
  await page.goto('/')
  await page.getByTestId('onboarding-fermer').click()
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-error')).toBeVisible({ timeout: 15_000 })

  await page.getByTestId('onglet-progression').click()
  const vide = page.getByTestId('progression-sans-zone')
  await expect(vide).toContainText('aucun itinéraire à mesurer')
  await expect(vide).not.toContainText('Choisissez-en une')
})

test.describe('avec un objectif épinglé', () => {
  test.use({ viewport: { width: 1280, height: 900 }, hasTouch: false })

  /*
    Relecture adverse du 17/12 : les objectifs se montrent sans zone
    (« votre objectif est dans une autre zone »). L'onglet n'est alors pas
    vide, et l'invite au-dessus de la réponse la contredisait.
  */
  test('l’onglet n’invite pas à choisir une zone', async ({ page }) => {
    const overpass = await mockExternalNetwork(page)
    await page.goto('/')
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
      timeout: 15_000,
    })
    await afficherTousLesReseaux(page)
    await page
      .getByTestId('itinerary-list')
      .getByRole('button', { name: /GR 7 —/ })
      .click()
    await page.getByTestId('itinerary-card-objectif').click()
    await expect(page.getByTestId('objectifs')).toBeVisible()

    overpass.setFixture({ version: 0.6, elements: [] })
    await page.getByTestId('zone-loire').click()
    await expect(page.getByTestId('zone-error')).toBeVisible({ timeout: 15_000 })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByTestId('onglet-progression').click()
    await expect(page.getByTestId('objectifs')).toBeVisible()
    await expect(page.getByTestId('progression-sans-zone')).toHaveCount(0)
  })
})

/**
 * Revue de fin de passage du 17/12. Une zone en **erreur** ne pose pas
 * `zoneKey` (seul `setItineraries` le fait) : la première zone demandée qui
 * échoue recevait encore « choisissez-en une ».
 */
test('une première zone en erreur n’est pas « aucune zone »', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.route('**/api/interpreter**', (route) =>
    route.fulfill({ status: 500, body: 'erreur' }),
  )
  await page.goto('/')
  await page.getByTestId('onboarding-fermer').click()
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-error')).toBeVisible({ timeout: 30_000 })

  await page.getByTestId('onglet-progression').click()
  const vide = page.getByTestId('progression-sans-zone')
  await expect(vide).toContainText('aucun itinéraire à mesurer')
})

test.describe('en mode simple, avec un objectif épinglé', () => {
  test.use({ viewport: { width: 1280, height: 900 }, hasTouch: false })

  /*
    Revue de fin de passage du 17/12 : le mode simple cache la section des
    objectifs (`core/affichage.ts`). L'invite, retenue parce qu'un objectif
    existe, laissait l'onglet vide — le défaut même de #764.
  */
  test('l’onglet dit encore pourquoi il est vide', async ({ page }) => {
    const overpass = await mockExternalNetwork(page)
    await page.goto('/')
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
      timeout: 15_000,
    })
    await afficherTousLesReseaux(page)
    await page
      .getByTestId('itinerary-list')
      .getByRole('button', { name: /GR 7 —/ })
      .click()
    await page.getByTestId('itinerary-card-objectif').click()
    await expect(page.getByTestId('objectifs')).toBeVisible()
    await activerLeModeSimple(page, false)
    await expect(page.getByTestId('objectifs')).toHaveCount(0)

    overpass.setFixture({ version: 0.6, elements: [] })
    await page.getByTestId('zone-loire').click()
    await expect(page.getByTestId('zone-error')).toBeVisible({ timeout: 15_000 })

    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByTestId('onglet-progression').click()
    await expect(page.getByTestId('progression-sans-zone')).toBeVisible()
  })
})
