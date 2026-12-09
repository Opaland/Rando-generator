import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { afficherTousLesReseaux, mockExternalNetwork, ouvrirOnglet } from './helpers.ts'

/**
 * Issue #752 (audit du 02/12, A6, WCAG 2.4.3) : après une activation au
 * clavier qui retire ou désactive le bouton activé, le focus retombait sur
 * `BODY` — au clavier, on repartait du haut de la page.
 *
 * La règle : **après une telle activation, le focus n'est pas sur `BODY`**,
 * et il est sur la cible attendue. Mesuré à deux largeurs, comme l'audit.
 */

const focusSur = (page: Page) =>
  page.evaluate(() => {
    const a = document.activeElement
    return a === null || a === document.body ? 'BODY' : (a.getAttribute('data-testid') ?? a.tagName)
  })

async function activerAuClavier(page: Page, testId: string): Promise<void> {
  await page.getByTestId(testId).focus()
  await page.keyboard.press('Enter')
}

for (const largeur of [390, 1280]) {
  test.describe(`à ${largeur} px`, () => {
    test.use({ viewport: { width: largeur, height: largeur === 390 ? 844 : 800 } })

    test('fermer puis rouvrir le guide rend le focus au bouton qui fait l’inverse', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await activerAuClavier(page, 'onboarding-fermer')
      await expect.poll(() => focusSur(page)).toBe('onboarding-rouvrir')
      await activerAuClavier(page, 'onboarding-rouvrir')
      await expect.poll(() => focusSur(page)).toBe('onboarding-fermer')
    })

    test('charger une zone au clavier rend le focus à sa zone', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await page.getByTestId('onboarding-fermer').click()
      await activerAuClavier(page, 'zone-pilat')
      await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
      await expect.poll(() => focusSur(page)).toBe('zone-pilat')
    })

    test('toute commande du choix de zone retrouve le focus après le chargement (§4)', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await page.getByTestId('onboarding-fermer').click()
      // Un grand itinéraire mis en avant, chargé par sa ref.
      await activerAuClavier(page, 'featured-gr65')
      await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
      await expect.poll(() => focusSur(page)).toBe('featured-gr65')
      // Une ref tapée, validée par Entrée dans le champ.
      await page.getByTestId('ref-input').fill('GR 7')
      await page.getByTestId('ref-input').press('Enter')
      await expect(page.getByTestId('zone-meta')).toBeVisible({ timeout: 15_000 })
      await expect.poll(() => focusSur(page)).not.toBe('BODY')
    })

    test('quitter le mode tracé rend le focus à ce qui le rouvre', async ({ page }) => {
      await mockExternalNetwork(page)
      await page.goto('/')
      await page.getByTestId('onboarding-fermer').click()
      await page.getByTestId('zone-pilat').click()
      await expect(page.getByTestId('zone-meta')).toContainText('3 itinéraires', { timeout: 15_000 })
      await afficherTousLesReseaux(page)
      await ouvrirOnglet(page, 'sorties')
      await activerAuClavier(page, 'custom-draw')
      await expect(page.getByTestId('route-drawer')).toBeVisible()
      await activerAuClavier(page, 'route-drawer-close')
      await expect.poll(() => focusSur(page)).not.toBe('BODY')
      // Au téléphone, le tracé a replié la feuille : « Tracer » y est hors
      // d'atteinte, la poignée qui la rouvre prend le relais.
      await expect.poll(() => focusSur(page)).toBe(largeur === 390 ? 'sheet-handle' : 'custom-draw')
    })
  })
}
