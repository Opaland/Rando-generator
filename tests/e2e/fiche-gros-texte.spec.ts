import { test, expect } from '@playwright/test'
import {
  activerLeGrosTexte,
  afficherTousLesReseaux,
  estAlEcran,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
  ouvrirOnglet,
} from './helpers.ts'

/** Issue #1040 : en gros texte, l'action en tête de #735 passait sous la poignée. */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('au téléphone en gros texte, la fiche ouvre sur « Emporter » à l’écran', async ({ page }) => {
  await mockExternalNetwork(page)
  await mockElevation(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await activerLeGrosTexte(page, true)
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await page.getByTestId('zone-meta').waitFor({ state: 'attached' })
  await afficherTousLesReseaux(page)
  await ouvrirLaFicheDuGr7(page, true)

  await expect.poll(() => estAlEcran(page, 'itinerary-detail-emporter')).toBe(true)
})
