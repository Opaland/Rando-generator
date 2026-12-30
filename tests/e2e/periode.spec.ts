import { test, expect, type Page } from '@playwright/test'
import {
  buildGpx,
  estAlEcran,
  fermerLeGuide,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/*
  #803 : la progression sur une période. Ce qui se garde ici, et que les
  tests de `core/periode.ts` ne voient pas : le tableau de bord recompte avec
  les seules sorties de la période, et **lui seul** — la liste, elle, compte
  toujours depuis toujours.
*/
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

const CETTE_ANNEE = new Date().getFullYear()
const AILLEURS = 30_000 // mètres : loin de tout itinéraire de la zone

const gpx = (nom: string, decalage: number, date: string) => ({
  name: nom,
  mimeType: 'application/gpx+xml',
  buffer: Buffer.from(buildGpx(decalage, date), 'utf-8'),
})

/** Le GR 7 marché en 2024, et une sortie ailleurs cette année. */
async function deuxAnnees(page: Page): Promise<void> {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await page.getByTestId('zone-meta').waitFor({ state: 'attached' })
  await ouvrirOnglet(page, 'sorties')
  await page.getByTestId('gpx-input').setInputFiles([
    gpx('gr7.gpx', 15, '2024-06-15T08:30:00Z'),
    gpx('ailleurs.gpx', AILLEURS, `${String(CETTE_ANNEE)}-01-15T12:00:00Z`),
  ])
  await expect(page.getByTestId('history-totals')).toContainText('2 sorties')
  await ouvrirOnglet(page, 'progression')
  await expect(page.getByTestId('global-pct')).toHaveText('55,3 %')
}

test('une période recompte le tableau de bord, et lui seul', async ({ page }) => {
  await deuxAnnees(page)
  const periode = page.getByTestId('bilan-periode')
  const pourcentagesDeLaListe = () =>
    page.locator('[data-testid="itinerary-list"]').textContent()
  const listeAvant = await pourcentagesDeLaListe()

  await periode.selectOption('annee')
  await expect(page.getByTestId('global-pct')).toHaveText('0 %')
  await expect(page.getByTestId('global-portee')).toHaveText(
    `de la zone en ${String(CETTE_ANNEE)}`,
  )
  await expect(page.getByTestId('global-marche')).toContainText('en 1 sortie')
  await expect(page.getByTestId('top5')).toHaveCount(0)
  expect(await pourcentagesDeLaListe()).toBe(listeAvant)

  // Deux dates autour de 2024 retrouvent le GR 7.
  await periode.selectOption('dates')
  await page.getByTestId('bilan-periode-du').fill('2024-01-01')
  await page.getByTestId('bilan-periode-au').fill('2024-12-31')
  await expect(page.getByTestId('global-pct')).toHaveText('55,3 %')
  await expect(page.getByTestId('global-km')).toContainText('parcourus en 2024, sur')
  await expect(page.getByTestId('top5')).toBeVisible()

  await periode.selectOption('toujours')
  await expect(page.getByTestId('global-portee')).toHaveText('de la zone')
  await expect(page.getByTestId('global-marche')).toContainText('en 2 sorties')
})

test('une période sans sortie le dit, et deux dates inversées aussi', async ({ page }) => {
  await deuxAnnees(page)
  await page.getByTestId('bilan-periode').selectOption('dates')
  await page.getByTestId('bilan-periode-du').fill('2020-01-01')
  await page.getByTestId('bilan-periode-au').fill('2020-12-31')
  await expect(page.getByTestId('global-vide')).toHaveText('Aucune sortie enregistrée en 2020.')
  await expect(page.getByTestId('share-summary')).toHaveCount(0)

  await page.getByTestId('bilan-periode-au').fill('2019-12-31')
  const note = page.getByTestId('bilan-periode-note')
  await expect(note).toHaveText('La date de fin est avant la date de début.')
  // Les chiffres restent ceux de la dernière période valable, et le disent.
  await expect(page.getByTestId('global-portee')).toHaveText('de la zone en 2020')
  await note.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'bilan-periode-note')).toBe(true)
})

test.describe('en grand écran', () => {
  test.use({ viewport: { width: 1280, height: 900 }, hasTouch: false, isMobile: false })

  // Le tableau de bord reste monté quand la dernière sortie s'en va : une
  // période restée choisie, sans son sélecteur, ne se quittait plus.
  test('supprimer la dernière sortie rend le tableau de bord de toujours', async ({ page }) => {
    await mockExternalNetwork(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await page.getByTestId('zone-pilat').click()
    await page.getByTestId('zone-meta').waitFor({ state: 'attached' })
    await page.getByTestId('gpx-input').setInputFiles([gpx('gr7.gpx', 15, '2024-06-15T08:30:00Z')])
    await page.getByTestId('bilan-periode').selectOption('annee')
    await expect(page.getByTestId('global-vide')).toContainText('Aucune sortie enregistrée en')
    await page.getByRole('button', { name: 'Supprimer la sortie gr7.gpx' }).click()
    await page.getByRole('button', { name: /Confirmer.*gr7\.gpx/ }).click()
    await expect(page.getByTestId('bilan-periode')).toHaveCount(0)
    await expect(page.getByTestId('global-portee')).toHaveText('de la zone')
  })
})
