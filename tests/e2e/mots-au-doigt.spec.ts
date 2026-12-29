import { test, expect } from '@playwright/test'
import {
  afficherTousLesReseaux,
  estAlEcran,
  fermerLeGuide,
  hasMap,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * GR, PR, « ≈ », « facile » : leur sens se lit au doigt (#763).
 *
 * Il vivait dans des `title`, qu'aucun doigt n'atteint. On demande ce qui est
 * peint, avant et après la touche : `toBeVisible` accepterait un texte écrêté.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('la légende et la liste expliquent leurs mots à la touche', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
  await afficherTousLesReseaux(page)

  // La liste : une explication, repliée, qui se touche.
  await ouvrirOnglet(page, 'progression')
  const titre = page.getByTestId('signes-titre')
  expect(await estAlEcran(page, 'signes-explication')).toBe(false)
  await titre.scrollIntoViewIfNeeded()
  expect((await titre.boundingBox())?.height).toBeGreaterThanOrEqual(44)
  await titre.tap()
  await page.getByTestId('signes-explication').scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'signes-explication')).toBe(true)
  await expect(page.getByTestId('signes-explication')).toContainText('Durée estimée')

  // La légende : la rangée des réseaux déplie leurs définitions.
  await ouvrirOnglet(page, 'carte')
  const reseaux = page.getByTestId('legende-reseaux')
  await expect.poll(() => estAlEcran(page, 'legende-reseaux')).toBe(true)
  expect(await estAlEcran(page, 'legende-definitions')).toBe(false)
  expect((await reseaux.boundingBox())?.height).toBeGreaterThanOrEqual(44)
  await reseaux.tap()
  await expect.poll(() => estAlEcran(page, 'legende-definitions')).toBe(true)
  await expect(page.getByTestId('legende-definitions')).toContainText('Promenade et Randonnée')

  // Une seconde touche rend la carte.
  await reseaux.tap()
  await expect.poll(() => estAlEcran(page, 'legende-definitions')).toBe(false)
})
