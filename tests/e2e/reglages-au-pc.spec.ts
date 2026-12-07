import { test, expect } from '@playwright/test'
import { afficherTousLesReseaux, buildGpx, estAlEcran, mockExternalNetwork } from './helpers.ts'
import type { Page } from '@playwright/test'

/**
 * Audit design du 02/12, U5 et U6 (issue #741) : au PC, l'onglet
 * « Réglages » sautait par-dessus « Affichage » — le gros texte, en tête
 * de Réglages au téléphone (#576), atterrissait 251 px au-dessus de
 * l'écran — et faisait défiler toute la page, en-tête compris.
 *
 * Ce qui est gardé : après le clic, le gros texte est **peint**
 * (`estAlEcran`, §1bis), et l'en-tête aussi.
 */

test.use({ viewport: { width: 1440, height: 900 } })

async function avecUneZoneEtUneTrace(page: Page): Promise<void> {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('onboarding-fermer').click()
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
  await afficherTousLesReseaux(page)
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'sortie.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await expect(page.getByTestId('global-pct')).toHaveText('54,5 %')
}

async function arriveSurAffichage(page: Page): Promise<void> {
  await page.getByTestId('onglet-reglages').click()
  // Le défilement est lisse ou non selon le navigateur : on attend l'état final (§6ter).
  await expect.poll(() => estAlEcran(page, 'gros-texte'), { timeout: 5_000 }).toBe(true)
  await expect.poll(() => estAlEcran(page, 'en-tete'), { timeout: 5_000 }).toBe(true)
  expect(await page.evaluate(() => document.scrollingElement?.scrollTop ?? 0)).toBe(0)
}

test('au PC, « Réglages » arrive sur « Affichage », en-tête compris', async ({ page }) => {
  await avecUneZoneEtUneTrace(page)
  await page.getByTestId('onglet-progression').click()
  await arriveSurAffichage(page)
})

test('au PC, « Réglages » arrive sur « Affichage » après avoir ouvert une sortie', async ({ page }) => {
  await avecUneZoneEtUneTrace(page)
  await page.getByTestId('onglet-sorties').click()
  // Déplier la sortie importée : le geste qui déclenchait U5.
  await page.getByTestId('track-toggle-sortie.gpx').click()
  await expect(page.getByTestId('track-outing')).toBeVisible()
  await arriveSurAffichage(page)
})
