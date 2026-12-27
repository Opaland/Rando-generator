import { test, expect, type Page } from '@playwright/test'
import {
  activerLeGrosTexte,
  estAlEcran,
  fermerLeGuide,
  mockExternalNetwork,
  ouvrirOnglet,
} from './helpers.ts'

/**
 * #738 — au téléphone, l'élément le plus saillant du premier écran était un
 * ▶ sans mot. Le nom était dans l'arbre d'accessibilité, rogné à un pixel :
 * c'est donc la place que prend le mot qui se mesure, pas sa présence.
 */
/** La largeur peinte du mot, et non celle du texte rogné. */
const placeDuMot = (page: Page) =>
  page
    .getByTestId('demarrer-rapide')
    .getByText('Démarrer', { exact: true })
    .evaluate((e) => e.getBoundingClientRect().width)

for (const largeur of [390, 320]) {
  test.describe(`${largeur} px`, () => {
    test.use({ viewport: { width: largeur, height: 740 }, hasTouch: true, isMobile: true })

    test('le bouton de départ porte un mot peint', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await fermerLeGuide(page)

      const bouton = page.getByRole('button', { name: 'Démarrer une sortie' })
      await expect.poll(() => estAlEcran(page, 'demarrer-rapide')).toBe(true)
      expect(await placeDuMot(page)).toBeGreaterThan(40)
      await expect(bouton).toBeVisible()

      // La légende arrive avec la zone et occupe cette place : ▶ seul.
      await ouvrirOnglet(page, 'carte')
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toBeAttached({ timeout: 15_000 })
      expect(await placeDuMot(page)).toBeLessThanOrEqual(1)
      await expect(bouton).toHaveCount(1)
    })
  })
}

test.describe('320 × 640, gros texte', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true })

  test('« Guide de démarrage » ne recouvre pas le bouton de départ', async ({ page }) => {
    await mockExternalNetwork(page)
    await page.goto('/')
    await fermerLeGuide(page)
    await activerLeGrosTexte(page, true)
    await ouvrirOnglet(page, 'carte')
    const guide = await page.getByTestId('onboarding-rouvrir').boundingBox()
    const depart = await page.getByTestId('demarrer-rapide').boundingBox()
    expect(guide).not.toBeNull()
    expect((guide?.x ?? Infinity) + (guide?.width ?? 0)).toBeLessThanOrEqual(depart?.x ?? 0)
  })
})
