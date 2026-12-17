import { test, expect } from '@playwright/test'
import { mockExternalNetwork, estAlEcran } from './helpers.ts'

/**
 * Issue #764 (audit du 02/12, I4) — sans zone, le tableau de bord, les
 * objectifs, la prochaine sortie et la liste rendent `null` : l'onglet
 * « Progression » ne montrait qu'« Affichage » et « Installer ». Rien ne
 * disait pourquoi, ni où aller.
 *
 * Ce qui est gardé : sans zone, l'onglet dit pourquoi il est vide — un texte
 * **peint** (§1bis) — et mène au choix d'une zone.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

test('sans zone, l’onglet Progression mène au choix d’une zone', async ({ page }) => {
  await mockExternalNetwork(page)
  await page.goto('/')
  await page.getByTestId('onboarding-fermer').click()
  await page.getByTestId('onglet-progression').click()

  await expect
    .poll(() => estAlEcran(page, 'progression-sans-zone'), {
      message: 'l’onglet Progression sans zone ne dit rien de peint',
    })
    .toBe(true)

  await page.getByTestId('progression-choisir-zone').click()
  await expect(page.getByTestId('onglet-carte')).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect.poll(() => estAlEcran(page, 'zone-pilat')).toBe(true)
})
