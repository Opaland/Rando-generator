import { expect, test, type Page } from '@playwright/test'
import {
  afficherTousLesReseaux,
  estAlEcran,
  fermerLeGuide,
  mockElevation,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * #737 : « 0 % » de la zone et « 0 % » de l'itinéraire se lisaient l'un
 * au-dessus de l'autre sans dire de quoi (audit du 02/12, D11). Chaque grand
 * pourcentage porte sa portée, **peinte** à côté de lui (§1bis).
 */
const chargerLePilat = async (page: Page) => {
  await mockExternalNetwork(page)
  await mockElevation(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await page.getByTestId('zone-pilat').click()
  await page.getByTestId('zone-meta').waitFor({ state: 'attached', timeout: 15_000 })
  await afficherTousLesReseaux(page)
}

const peinte = async (page: Page, testId: string, texte: string) => {
  await expect(page.getByTestId(testId)).toHaveText(texte)
  await expect.poll(() => estAlEcran(page, testId), { message: testId }).toBe(true)
}

for (const largeur of [390, 1280]) {
  test.describe(`à ${largeur} px`, () => {
    test.use({ viewport: { width: largeur, height: largeur === 390 ? 844 : 800 } })

    test('tableau de bord, carte résumé et fiche disent leur portée', async ({ page }) => {
      await chargerLePilat(page)
      await ouvrirOnglet(page, 'progression')
      await peinte(page, 'global-portee', 'de la zone')

      await page.getByTestId('itinerary-list').getByRole('button', { name: /GR 7/ }).click()
      // Au téléphone, la carte résumé masque son chiffre : la fiche le porte.
      if (largeur === 1280) await peinte(page, 'itinerary-card-portee', 'de cet itinéraire')
      await page.getByTestId('itinerary-card-detail-link').click()
      await peinte(page, 'itinerary-detail-portee', 'de cet itinéraire')
    })
  })
}
