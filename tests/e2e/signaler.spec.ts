import { test, expect } from '@playwright/test'
import {
  afficherTousLesReseaux,
  estAlEcran,
  fermerLeGuide,
  hasMap,
  mockElevation,
  mockExternalNetwork,
  ouvrirLaFicheDuGr7,
} from './helpers.ts'

/**
 * Signaler un problème de balisage : la fiche renvoie vers Suricate (#800).
 *
 * Suricate ne documente aucun paramètre d'adresse (lu le 27/12) : le lien
 * ouvre son formulaire, et la fiche dit quoi y écrire. Rien n'est envoyé
 * depuis Sentiers.
 */
test('la fiche ouvre Suricate, sans rien lui envoyer, et « À propos » le dit', async ({ page }) => {
  await mockExternalNetwork(page)
  await mockElevation(page)
  await page.goto('/')
  test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
  await fermerLeGuide(page)
  await page.getByTestId('zone-pilat').click()
  await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
  await afficherTousLesReseaux(page)
  await ouvrirLaFicheDuGr7(page, false)

  const lien = page.getByTestId('detail-signaler')
  await expect(lien).toHaveAttribute('href', 'https://sentinelles.sportsdenature.fr/')
  await expect(lien).toHaveAttribute('target', '_blank')
  await expect(lien).toHaveAttribute('rel', 'noreferrer')
  await lien.scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'detail-signaler')).toBe(true)
  await expect(page.getByTestId('detail-signaler-mode')).toContainText('GR 7')
  await expect(page.getByTestId('detail-signaler-mode')).toContainText('en France')

  // Le plancher de WCAG 2.5.8, puis rien sur le papier (#552).
  expect((await lien.boundingBox())?.height).toBeGreaterThanOrEqual(24)
  await page.emulateMedia({ media: 'print' })
  await expect(lien).toBeHidden()
  await expect(page.getByTestId('detail-signaler-mode')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })

  await expect(page.getByTestId('about-sortant')).toContainText('Suricate')
})

/** Le reste de #800 : où l'on est, à recopier dans le formulaire de Suricate. */
test.describe('sur place', () => {
  test.use({
    permissions: ['geolocation', 'clipboard-read', 'clipboard-write'],
    geolocation: { latitude: 45.4, longitude: 4.505 },
  })

  test('la fiche donne les coordonnées à copier, une fois « Ma position » touché', async ({ page, context }) => {
    await mockExternalNetwork(page)
    await mockElevation(page)
    await page.goto('/')
    test.skip(!(await hasMap(page)), 'WebGL indisponible dans ce navigateur headless')
    await fermerLeGuide(page)
    await page.getByTestId('zone-pilat').click()
    await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
    await afficherTousLesReseaux(page)
    await ouvrirLaFicheDuGr7(page, false)

    const position = page.getByTestId('position-a-copier')
    await expect(position).toContainText('touchez « Ma position »')
    await page.getByTestId('locate-toggle').click()
    await expect(position).toContainText('45.40000, 4.50500')
    await position.scrollIntoViewIfNeeded()
    await expect.poll(() => estAlEcran(page, 'copier-position')).toBe(true)
    await page.getByTestId('copier-position').click()
    await expect(position).toContainText('Copié : 45.40000, 4.50500.')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('45.40000, 4.50500')

    // On marche : la position suit, la réponse garde ce qui a été copié.
    await context.setGeolocation({ latitude: 45.401, longitude: 4.505 })
    await expect(position).toContainText('Vous êtes ici : 45.40100, 4.50500')
    await expect(position).toContainText('Copié : 45.40000, 4.50500.')

    // Jamais sur la feuille imprimée.
    await page.emulateMedia({ media: 'print' })
    await expect(position).toBeHidden()
  })
})
