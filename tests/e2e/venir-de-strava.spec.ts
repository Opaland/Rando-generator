import { test, expect } from '@playwright/test'
import { estAlEcran, fermerLeGuide, mockExternalNetwork, ouvrirOnglet } from './helpers.ts'

/*
  #914, point 2. Venir de Strava était un cul-de-sac : une mention grise,
  sans mode d'emploi. Le chemin se déplie maintenant là où l'on importe.
*/
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

test('« Je viens de Strava » se déplie, au doigt, là où l’on importe', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await fermerLeGuide(page)
  await ouvrirOnglet(page, 'sorties')

  const chemin = page.getByTestId('venir-de-strava')
  const titre = chemin.locator('summary')
  await expect(titre).toHaveText('Je viens de Strava')
  // Replié : les étapes ne sont pas peintes.
  await expect(page.getByTestId('venir-de-strava-etapes')).toBeHidden()
  // Une cible qu'un doigt atteint (WCAG 2.5.5).
  expect((await titre.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)

  await titre.tap()
  // La liste est plus haute que la feuille à mi-hauteur : la première étape
  // se lit tout de suite, la dernière en faisant défiler.
  await expect.poll(() => estAlEcran(page, 'venir-de-strava-premiere')).toBe(true)
  await page.getByTestId('venir-de-strava-derniere').scrollIntoViewIfNeeded()
  await expect.poll(() => estAlEcran(page, 'venir-de-strava-derniere')).toBe(true)
  const etapes = page.getByTestId('venir-de-strava-etapes').locator('li')
  await expect(etapes).toHaveCount(4)
  // Les libellés sont ceux de l'aide de Strava en français : c'est ce que
  // la personne aura sous les yeux.
  await expect(etapes.nth(1)).toContainText('Télécharger votre compte')
  await expect(etapes.nth(1)).toContainText('Demander le téléchargement')
  await expect(etapes.nth(3)).toContainText('.zip')
})
