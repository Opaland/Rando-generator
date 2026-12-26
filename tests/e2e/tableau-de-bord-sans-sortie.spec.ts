import { test, expect } from '@playwright/test'
import {
  buildGpx,
  estAlEcran,
  fermerLeGuide,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * À 0 %, sans une seule sortie, le seul bouton du tableau de bord proposait
 * d'« enregistrer mon bilan en image » — le bilan de rien (#914, parcours du
 * 26/12). Il propose maintenant ce qui manque : ajouter des sorties.
 */

const TELEPHONE = { width: 390, height: 844 }

test.use({ viewport: TELEPHONE, hasTouch: true, isMobile: true })

test('sans sortie, le tableau de bord mène à l’ajout de sorties, pas au bilan', async ({
  page,
}) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'carte')
  await page.getByTestId('zone-pilat').click()
  await page.getByTestId('zone-meta').waitFor({ state: 'attached' })

  await ouvrirOnglet(page, 'progression')
  await expect(page.getByTestId('global-vide')).toBeVisible()
  await expect(page.getByTestId('share-summary')).toHaveCount(0)

  await page.getByTestId('ajouter-mes-sorties').click()
  // L'onglet a changé, et ce qu'on y cherche est peint — pas seulement monté
  // (CLAUDE.md §1bis) : la feuille met un instant à s'ouvrir.
  await expect(page.getByTestId('onglet-sorties')).toHaveAttribute('aria-current', 'page')
  // Les deux façons d'ajouter une sortie sont sous cet onglet : enregistrer,
  // tout en haut, et importer, juste dessous — atteint en faisant défiler.
  await expect.poll(() => estAlEcran(page, 'sortie-demarrer')).toBe(true)
  await page.getByTestId('gpx-browse').scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'gpx-browse')).toBe(true)

  // Une sortie plus tard, le bilan a de quoi dire : son bouton revient.
  await page.getByTestId('gpx-input').setInputFiles({
    name: 'gr7.gpx',
    mimeType: 'application/gpx+xml',
    buffer: Buffer.from(buildGpx(15), 'utf-8'),
  })
  await ouvrirOnglet(page, 'progression')
  await expect(page.getByTestId('share-summary')).toBeVisible()
  await expect(page.getByTestId('ajouter-mes-sorties')).toHaveCount(0)
})
