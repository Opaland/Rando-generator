import { test, expect, type Page } from '@playwright/test'
import {
  buildGpx,
  estAlEcran,
  fermerLeGuide,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * « Vos pourcentages ont pu changer » (#1089) : dit une fois, à qui avait des
 * sorties avant le 28/12, et à personne d'autre.
 */
async function importerUneSortieLe(page: Page, date: string) {
  await page.clock.setFixedTime(new Date(date))
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
    timeout: 15_000,
  })
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'gr7.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await expect(page.getByTestId('global-pct')).toHaveText('55,3 %')
}

async function revenirLe(page: Page, date: string) {
  await page.clock.setFixedTime(new Date(date))
  await page.reload()
  // Le chiffre relu de la base : ce qui manque ensuite ne manque pas parce
  // que rien n'est encore chargé.
  await expect(page.getByTestId('global-pct')).toHaveText('55,3 %', { timeout: 15_000 })
}

test('qui avait des sorties lit l’annonce, la ferme, et ne la revoit pas', async ({ page }) => {
  await importerUneSortieLe(page, '2026-12-01T10:00:00Z')
  await revenirLe(page, '2026-12-30T10:00:00Z')

  const annonce = page.getByTestId('annonce-calcul')
  await annonce.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'annonce-calcul')).toBe(true)
  await annonce.getByRole('button', { name: /masquer/i }).click()
  await expect(annonce).toHaveCount(0)

  await revenirLe(page, '2026-12-31T10:00:00Z')
  await expect(annonce).toHaveCount(0)
})

test('qui arrive après le changement ne lit rien', async ({ page }) => {
  await importerUneSortieLe(page, '2026-12-30T10:00:00Z')
  await revenirLe(page, '2026-12-31T10:00:00Z')
  await expect(page.getByTestId('annonce-calcul')).toHaveCount(0)
})

test.describe('au téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('elle se lit au-dessus du chiffre, et se ferme au doigt', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-01T10:00:00Z'))
    await mockExternalNetwork(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await ouvrirOnglet(page, 'carte')
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', {
      timeout: 15_000,
    })
    await ouvrirOnglet(page, 'sorties')
    await page.getByTestId('gpx-input').setInputFiles({
      name: 'gr7.gpx',
      mimeType: 'application/gpx+xml',
      buffer: Buffer.from(buildGpx(15), 'utf-8'),
    })
    await ouvrirOnglet(page, 'progression')
    await expect(page.getByTestId('global-pct')).toHaveText('55,3 %')

    // Peinte sans avoir à la chercher : c'est l'ouverture de l'onglet.
    await expect.poll(() => estAlEcran(page, 'annonce-calcul')).toBe(true)
    const fermer = page.getByTestId('annonce-calcul').getByRole('button', { name: /masquer/i })
    const cible = await fermer.boundingBox()
    expect(Math.min(cible?.width ?? 0, cible?.height ?? 0)).toBeGreaterThanOrEqual(44)
    await fermer.click()
    await expect(page.getByTestId('annonce-calcul')).toHaveCount(0)
  })
})
